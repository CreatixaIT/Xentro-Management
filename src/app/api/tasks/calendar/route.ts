import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/tasks/calendar - Get calendar data for task view
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const start_date = searchParams.get('start_date');
  const end_date = searchParams.get('end_date');
  const employee = searchParams.get('employee');

  // Default to current month if no dates provided
  const now = new Date();
  const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const defaultEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];

  const startDate = start_date || defaultStart;
  const endDate = end_date || defaultEnd;

  // Get tasks with assignments within date range
  let query = supabase
    .from('tasks')
    .select(`
      id,
      title,
      description,
      category,
      priority,
      start_date,
      due_date,
      duration_days,
      status,
      task_assignments (
        id,
        employee_id,
        status as assignment_status,
        progress_percentage,
        start_date as assignment_start_date,
        due_date as assignment_due_date,
        profiles (
          id,
          full_name,
          username
        )
      )
    `)
    .or(`start_date.lte.${endDate} AND due_date.gte.${startDate}`);

  // Filter by employee if specified
  if (profile.role === 'SUPER_ADMIN' && employee) {
    const { data: taskIds } = await supabase
      .from('task_assignments')
      .select('task_id')
      .eq('employee_id', employee);
    
    if (taskIds) {
      const ids = taskIds.map((t: any) => t.task_id);
      query = query.in('id', ids);
    }
  }

  // Employees see only their own assignments
  if (profile.role !== 'SUPER_ADMIN') {
    const { data: taskIds } = await supabase
      .from('task_assignments')
      .select('task_id')
      .eq('employee_id', user.id);
    
    if (taskIds) {
      const ids = taskIds.map((t: any) => t.task_id);
      query = query.in('id', ids);
    }
  }

  const { data: tasks, error } = await query.order('start_date', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const todayStr = new Date().toISOString().split('T')[0];

  // Process tasks for calendar display
  const calendarTasks = tasks?.map((task: any) => {
    const assignments = task.task_assignments || [];
    
    // Determine overall task status based on assignments
    const statuses = assignments.map((a: any) => a.assignment_status);
    const hasCompleted = statuses.includes('COMPLETED');
    const hasReview = statuses.includes('REVIEW');
    const hasRevision = statuses.includes('REVISION_REQUESTED');
    const hasInProgress = statuses.includes('IN_PROGRESS');
    
    let overallStatus = 'ASSIGNED';
    if (hasCompleted && !hasInProgress && !hasReview && !hasRevision) {
      overallStatus = 'COMPLETED';
    } else if (hasReview) {
      overallStatus = 'REVIEW';
    } else if (hasRevision) {
      overallStatus = 'REVISION_REQUESTED';
    } else if (hasInProgress) {
      overallStatus = 'IN_PROGRESS';
    }

    // Check if overdue (based on due date, not start date)
    const isOverdue = task.due_date < todayStr && overallStatus !== 'COMPLETED';

    return {
      id: task.id,
      title: task.title,
      description: task.description,
      category: task.category,
      priority: task.priority,
      start_date: task.start_date,
      due_date: task.due_date,
      duration_days: task.duration_days,
      status: overallStatus,
      is_overdue: isOverdue,
      assignments: assignments.map((a: any) => ({
        id: a.id,
        employee_id: a.employee_id,
        employee_name: a.profiles?.full_name || 'Unknown',
        status: a.assignment_status,
        progress_percentage: a.progress_percentage,
        start_date: a.assignment_start_date,
        due_date: a.assignment_due_date,
      })),
    };
  });

  return NextResponse.json({
    tasks: calendarTasks,
    start_date: startDate,
    end_date: endDate,
  });
}
