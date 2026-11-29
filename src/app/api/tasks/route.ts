import { createClient } from '@/lib/supabase/server';
import { insertActivityLog } from '@/lib/supabase/service-role';
import { NextResponse } from 'next/server';

// GET /api/tasks - List tasks with filtering
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get user profile with role
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const employee = searchParams.get('employee');
  const status = searchParams.get('status');
  const category = searchParams.get('category');
  const priority = searchParams.get('priority');
  const projectId = searchParams.get('project_id');

  // Execute query using manual join approach (Supabase nested select is problematic)
  let query = supabase
    .from('tasks')
    .select(`
      id,
      title,
      description,
      category,
      priority,
      project_id,
      milestone_id,
      start_date,
      due_date,
      duration_days,
      created_by,
      status,
      created_at,
      updated_at
    `)
    .order('created_at', { ascending: false });

  if (projectId) {
    query = query.eq('project_id', projectId);
  }
  if (status && status !== 'all') {
    query = query.eq('status', status);
  }
  if (priority && priority !== 'all') {
    query = query.eq('priority', priority);
  }
  if (category && category !== 'all') {
    query = query.eq('category', category);
  }

  const { data: tasks, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch assignments for all tasks
  const taskIds = tasks?.map((t: any) => t.id) || [];
  let assignments: any[] = [];
  if (taskIds.length > 0) {
    const { data: assignmentData, error: assignmentError } = await supabase
      .from('task_assignments')
      .select(`
        id,
        task_id,
        employee_id,
        assigned_by,
        assigned_at,
        start_date,
        due_date,
        status,
        progress_percentage,
        actual_hours
      `)
      .in('task_id', taskIds);

    if (!assignmentError) {
      assignments = assignmentData || [];
    }
  }

  // Fetch employee profiles
  const employeeIds = new Set(assignments.map((a: any) => a.employee_id));
  let employeeProfiles: Record<string, any> = {};
  if (employeeIds.size > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, username')
      .in('id', Array.from(employeeIds));
    
    profiles?.forEach((profile: any) => {
      employeeProfiles[profile.id] = profile;
    });
  }

  // Fetch project names
  const projectIds = Array.from(new Set(tasks?.map((t: any) => t.project_id).filter(Boolean)));
  let projectMap: Record<string, any> = {};
  if (projectIds.length > 0) {
    const { data: projectsData } = await supabase
      .from('projects')
      .select('id, name')
      .in('id', projectIds);

    projectsData?.forEach((p: any) => {
      projectMap[p.id] = p;
    });
  }

  // Attach assignments and projects to tasks
  const tasksWithAssignments = tasks?.map((task: any) => ({
    ...task,
    projects: task.project_id ? projectMap[task.project_id] || null : null,
    task_assignments: assignments
      .filter((a: any) => a.task_id === task.id)
      .map((assignment: any) => ({
        ...assignment,
        assignment_status: assignment.status,
        assignment_progress: assignment.progress_percentage,
        profiles: employeeProfiles[assignment.employee_id] || null
      }))
  }));

  // Filter by employee after fetching (for employee view or Super Admin filtering)
  let filteredTasks = tasksWithAssignments;
  if (profile.role !== 'SUPER_ADMIN' || employee) {
    const targetEmployeeId = employee || user.id;
    filteredTasks = tasksWithAssignments?.filter((task: any) => {
      return task.task_assignments?.some((assignment: any) => assignment.employee_id === targetEmployeeId);
    });
  }

  return NextResponse.json({ tasks: filteredTasks });
}

// POST /api/tasks - Create a new task
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Check active Super Admin status using RPC
  const { data: isActiveSuperAdmin, error: rpcError } = await supabase.rpc('is_current_user_active_super_admin');
  
  if (rpcError || isActiveSuperAdmin !== true) {
    return NextResponse.json({ error: 'Forbidden - active Super Admin required' }, { status: 403 });
  }

  const body = await request.json();
  const {
    title,
    description,
    category,
    priority,
    project_id,
    start_date,
    due_date,
    assigned_employees,
  } = body;

  // Validation
  if (!title || title.trim() === '') {
    return NextResponse.json({ error: 'Title is required' }, { status: 400 });
  }

  if (!due_date) {
    return NextResponse.json({ error: 'Due date is required' }, { status: 400 });
  }

  if (start_date && new Date(start_date) > new Date(due_date)) {
    return NextResponse.json({ error: 'Start date cannot be after due date' }, { status: 400 });
  }

  // Calculate duration
  const duration_days = start_date && due_date
    ? Math.ceil((new Date(due_date).getTime() - new Date(start_date).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  // Create task using authenticated client
  const { data: task, error: taskError } = await supabase
    .from('tasks')
    .insert({
      title: title.trim(),
      description,
      category,
      priority: priority || 'MEDIUM',
      project_id: project_id || null,
      start_date,
      due_date,
      duration_days,
      created_by: user.id,
      status: 'TODO',
    })
    .select()
    .single();

  if (taskError) {
    return NextResponse.json({ error: taskError.message }, { status: 500 });
  }

  // Log task creation using service-role client
  const logResult = await insertActivityLog({
    task_id: task.id,
    actor_id: user.id,
    event_type: 'TASK_CREATED',
    description: `Task "${title}" created`,
    metadata: { title, category, priority },
  });
  
  if (!logResult.success) {
    console.error('[POST /tasks] Activity log failed:', logResult.error);
  }

  // Create assignments for each employee
  if (assigned_employees && assigned_employees.length > 0) {
    for (const employeeId of assigned_employees) {
      const assignmentStartDate = start_date || due_date;
      
      const { error: assignmentError } = await supabase
        .from('task_assignments')
        .insert({
          task_id: task.id,
          employee_id: employeeId,
          assigned_by: user.id,
          start_date: assignmentStartDate,
          due_date,
          status: 'ASSIGNED',
        });

      if (!assignmentError) {
        const assignmentLogResult = await insertActivityLog({
          task_id: task.id,
          actor_id: user.id,
          event_type: 'EMPLOYEE_ASSIGNED',
          description: `Task assigned to employee ${employeeId}`,
          metadata: { employee_id: employeeId },
        });
        
        if (!assignmentLogResult.success) {
          console.error('[POST /tasks] Assignment activity log failed:', assignmentLogResult.error);
        }
      }
    }
  }

  // Recalculate project stats if task is linked to a project
  if (project_id) {
    try {
      await supabase.rpc('recalculate_project_stats', { target_project_id: project_id });
    } catch (e) {
      console.error('Failed to recalculate project stats:', e);
    }
  }

  return NextResponse.json({ task });
}
