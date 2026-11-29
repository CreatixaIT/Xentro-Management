import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/projects - List projects with membership and task summaries
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get user profile
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const status = searchParams.get('status');
  const priority = searchParams.get('priority');
  const category = searchParams.get('category');
  const search = searchParams.get('search');

  let query = supabase
    .from('projects')
    .select(`
      id,
      name,
      description,
      status,
      priority,
      category,
      budget,
      progress,
      total_logged_hours,
      start_date,
      end_date,
      lead_id,
      created_by,
      created_at,
      updated_at
    `)
    .order('created_at', { ascending: false });

  if (status && status !== 'all') {
    query = query.eq('status', status);
  }
  if (priority && priority !== 'all') {
    query = query.eq('priority', priority);
  }
  if (category && category !== 'all') {
    query = query.eq('category', category);
  }
  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  const { data: allProjects, error: projectsError } = await query;

  if (projectsError) {
    return NextResponse.json({ error: projectsError.message }, { status: 500 });
  }

  // Fetch all project members
  const projectIds = allProjects?.map(p => p.id) || [];
  let membersData: any[] = [];
  if (projectIds.length > 0) {
    const { data: members, error: membersError } = await supabase
      .from('project_members')
      .select(`
        id,
        project_id,
        profile_id,
        role,
        joined_at,
        profiles (
          id,
          full_name,
          username,
          avatar_path,
          designation
        )
      `)
      .in('project_id', projectIds);

    if (!membersError && members) {
      membersData = members;
    }
  }

  // Fetch task summary per project (total tasks and completed tasks)
  let taskCounts: Record<string, { total: number; completed: number }> = {};
  if (projectIds.length > 0) {
    const { data: tasks, error: tasksError } = await supabase
      .from('tasks')
      .select('id, project_id, status')
      .in('project_id', projectIds);

    if (!tasksError && tasks) {
      tasks.forEach((t: any) => {
        if (!t.project_id) return;
        if (!taskCounts[t.project_id]) {
          taskCounts[t.project_id] = { total: 0, completed: 0 };
        }
        taskCounts[t.project_id].total += 1;
        if (t.status === 'COMPLETED') {
          taskCounts[t.project_id].completed += 1;
        }
      });
    }
  }

  // If user is not SUPER_ADMIN, filter projects to only those where user is member or lead
  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  const filteredProjects = (allProjects || []).filter(project => {
    if (isSuperAdmin) return true;
    if (project.lead_id === user.id) return true;
    return membersData.some(m => m.project_id === project.id && m.profile_id === user.id);
  });

  // Attach members and task summary to each project
  const projectsWithDetails = filteredProjects.map(project => {
    const members = membersData.filter(m => m.project_id === project.id);
    const leadMember = members.find(m => m.profile_id === project.lead_id) || null;
    const taskSummary = taskCounts[project.id] || { total: 0, completed: 0 };

    // Auto-calculate progress percentage if there are tasks
    const calculatedProgress = taskSummary.total > 0
      ? Math.round((taskSummary.completed / taskSummary.total) * 100)
      : project.progress || 0;

    return {
      ...project,
      progress: calculatedProgress,
      members,
      member_count: members.length,
      lead: leadMember?.profiles || null,
      task_summary: taskSummary,
    };
  });

  return NextResponse.json({ projects: projectsWithDetails });
}

// POST /api/projects - Create a new project (Super Admin only)
export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Verify Super Admin
  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'Forbidden - active Super Admin required' }, { status: 403 });
  }

  const body = await request.json();
  const {
    name,
    description,
    category,
    priority,
    status,
    start_date,
    end_date,
    budget,
    lead_id,
    members, // Array of profile_ids
  } = body;

  if (!name || name.trim() === '') {
    return NextResponse.json({ error: 'Project name is required' }, { status: 400 });
  }

  if (start_date && end_date && new Date(start_date) > new Date(end_date)) {
    return NextResponse.json({ error: 'Start date cannot be after end date' }, { status: 400 });
  }

  // Insert project
  const { data: project, error: insertError } = await supabase
    .from('projects')
    .insert({
      name: name.trim(),
      description: description?.trim() || null,
      category: category || 'GENERAL',
      priority: priority || 'MEDIUM',
      status: status || 'ACTIVE',
      start_date: start_date || null,
      end_date: end_date || null,
      budget: budget ? parseFloat(budget) : 0,
      lead_id: lead_id || null,
      created_by: user.id,
      progress: 0,
    })
    .select()
    .single();

  if (insertError) {
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  // Add members if provided
  const memberEntries: Array<{ project_id: string; profile_id: string; role: string }> = [];

  // If lead is specified, ensure lead is in members list with role 'LEAD'
  if (lead_id) {
    memberEntries.push({
      project_id: project.id,
      profile_id: lead_id,
      role: 'LEAD',
    });
  }

  // Add other members
  if (Array.isArray(members)) {
    members.forEach((memberId: string) => {
      if (memberId && memberId !== lead_id) {
        memberEntries.push({
          project_id: project.id,
          profile_id: memberId,
          role: 'MEMBER',
        });
      }
    });
  }

  if (memberEntries.length > 0) {
    const { error: membersError } = await supabase
      .from('project_members')
      .insert(memberEntries);

    if (membersError) {
      console.error('Error inserting project members:', membersError);
    }
  }

  return NextResponse.json({ project }, { status: 201 });
}
