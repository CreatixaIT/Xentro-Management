import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/projects/[id] - Get project details with members, milestones, and tasks
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  // Fetch project
  const { data: project, error: projectError } = await supabase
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
    .eq('id', id)
    .single();

  if (projectError || !project) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  // Fetch members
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
        designation,
        avatar_path
      )
    `)
    .eq('project_id', id);

  const isSuperAdmin = profile.role === 'SUPER_ADMIN';
  const isMember = members?.some(m => m.profile_id === user.id) || project.lead_id === user.id;

  if (!isSuperAdmin && !isMember) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Fetch milestones
  const { data: milestones } = await supabase
    .from('project_milestones')
    .select('*')
    .eq('project_id', id)
    .order('order_index', { ascending: true })
    .order('due_date', { ascending: true });

  // Fetch tasks belonging to this project
  const { data: tasks } = await supabase
    .from('tasks')
    .select(`
      id,
      title,
      description,
      status,
      priority,
      category,
      start_date,
      due_date,
      duration_days,
      milestone_id,
      created_at,
      task_assignments (
        id,
        employee_id,
        status,
        progress_percentage,
        actual_hours,
        profiles (
          id,
          full_name,
          username
        )
      )
    `)
    .eq('project_id', id)
    .order('created_at', { ascending: false });

  // Calculate task summary
  const totalTasks = tasks?.length || 0;
  const completedTasks = tasks?.filter(t => t.status === 'COMPLETED').length || 0;
  const inProgressTasks = tasks?.filter(t => t.status === 'IN_PROGRESS').length || 0;
  const reviewTasks = tasks?.filter(t => t.status === 'REVIEW').length || 0;
  const todoTasks = tasks?.filter(t => t.status === 'TODO').length || 0;

  // Calculate total hours logged from assignments
  let calculatedHours = 0;
  tasks?.forEach(t => {
    t.task_assignments?.forEach((a: any) => {
      calculatedHours += Number(a.actual_hours || 0);
    });
  });

  const calculatedProgress = totalTasks > 0
    ? Math.round((completedTasks / totalTasks) * 100)
    : project.progress || 0;

  const leadMember = members?.find(m => m.profile_id === project.lead_id);

  return NextResponse.json({
    project: {
      ...project,
      progress: calculatedProgress,
      total_logged_hours: calculatedHours > 0 ? calculatedHours : project.total_logged_hours,
      members: members || [],
      lead: leadMember?.profiles || null,
      milestones: milestones || [],
      tasks: tasks || [],
      stats: {
        total: totalTasks,
        completed: completedTasks,
        in_progress: inProgressTasks,
        review: reviewTasks,
        todo: todoTasks,
        total_hours: calculatedHours,
      },
    },
  });
}

// PATCH /api/projects/[id] - Update project details (Super Admin or Project Lead)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  // Check if project exists and check permission
  const { data: existingProject } = await supabase
    .from('projects')
    .select('id, lead_id')
    .eq('id', id)
    .single();

  if (!existingProject) {
    return NextResponse.json({ error: 'Project not found' }, { status: 404 });
  }

  const isSuperAdmin = profile.role === 'SUPER_ADMIN' && profile.status === 'ACTIVE';
  const isLead = existingProject.lead_id === user.id;

  if (!isSuperAdmin && !isLead) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const {
    name,
    description,
    status,
    priority,
    category,
    start_date,
    end_date,
    budget,
    lead_id,
  } = body;

  const updateData: any = {};
  if (name !== undefined) updateData.name = name.trim();
  if (description !== undefined) updateData.description = description?.trim() || null;
  if (status !== undefined) updateData.status = status;
  if (priority !== undefined) updateData.priority = priority;
  if (category !== undefined) updateData.category = category;
  if (start_date !== undefined) updateData.start_date = start_date || null;
  if (end_date !== undefined) updateData.end_date = end_date || null;
  if (budget !== undefined) updateData.budget = parseFloat(budget) || 0;
  if (lead_id !== undefined && isSuperAdmin) updateData.lead_id = lead_id || null;

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  updateData.updated_at = new Date().toISOString();

  const { data: updatedProject, error: updateError } = await supabase
    .from('projects')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (updateError) {
    return NextResponse.json({ error: updateError.message }, { status: 500 });
  }

  return NextResponse.json({ project: updatedProject });
}

// DELETE /api/projects/[id] - Delete project (Super Admin only)
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'Forbidden - active Super Admin required' }, { status: 403 });
  }

  const { id } = await context.params;

  // Unlink tasks assigned to this project (or delete them if preferred; setting project_id = null is safest)
  await supabase
    .from('tasks')
    .update({ project_id: null })
    .eq('project_id', id);

  // Delete project (cascade will delete project_members and project_milestones)
  const { error: deleteError } = await supabase
    .from('projects')
    .delete()
    .eq('id', id);

  if (deleteError) {
    return NextResponse.json({ error: deleteError.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
