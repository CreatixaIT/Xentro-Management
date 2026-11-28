import { createClient } from '@/lib/supabase/server';
import { insertActivityLog } from '@/lib/supabase/service-role';
import { NextResponse } from 'next/server';

// GET /api/tasks/[id] - Get single task with assignments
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

  // Get task with assignments
  const { data: task, error } = await supabase
    .from('tasks')
    .select(`
      *,
      task_assignments (
        id,
        employee_id,
        assigned_by,
        assigned_at,
        start_date,
        due_date,
        status,
        progress_percentage,
        actual_hours,
        completion_notes,
        submitted_at,
        reviewed_by,
        reviewed_at,
        review_notes,
        profiles (
          id,
          full_name,
          username
        )
      ),
      projects (
        id,
        name
      )
    `)
    .eq('id', id)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (!task) {
    return NextResponse.json({ error: 'Task not found' }, { status: 404 });
  }

  // Filter assignments based on role
  let filteredAssignments = task.task_assignments;
  if (profile.role !== 'SUPER_ADMIN') {
    filteredAssignments = task.task_assignments?.filter(
      (a: any) => a.employee_id === user.id
    );
  }

  return NextResponse.json({
    ...task,
    task_assignments: filteredAssignments,
  });
}

// PATCH /api/tasks/[id] - Update task (basic fields only)
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const body = await request.json();
  const { title, description, category, priority, due_date } = body;

  const updateData: any = {};
  if (title) updateData.title = title.trim();
  if (description !== undefined) updateData.description = description;
  if (category !== undefined) updateData.category = category;
  if (priority) updateData.priority = priority;
  if (due_date) updateData.due_date = due_date;

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json({ error: 'No valid fields to update' }, { status: 400 });
  }

  const { data: task, error } = await supabase
    .from('tasks')
    .update(updateData)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Log activity using service-role client
  const logResult = await insertActivityLog({
    task_id: id,
    actor_id: user.id,
    event_type: 'TASK_UPDATED',
    description: 'Task updated',
    metadata: updateData,
  });
  
  if (!logResult.success) {
    console.error('[PATCH /tasks/[id]] Activity log failed:', logResult.error);
  }

  return NextResponse.json({ task });
}

// DELETE /api/tasks/[id] - Delete task (soft delete for safety)
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;

  // Check if task has any completed or reviewed assignments
  const { data: assignments } = await supabase
    .from('task_assignments')
    .select('id, status')
    .eq('task_id', id);

  const hasCompletedWork = assignments?.some((a: any) => 
    a.status === 'COMPLETED' || a.status === 'REVIEW' || a.reviewed_at
  );

  if (hasCompletedWork) {
    // Soft delete - mark task as cancelled
    const { error } = await supabase
      .from('tasks')
      .update({ status: 'CANCELLED' })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Cancel only non-completed assignments
    // Preserve COMPLETED assignments for portfolio and historical records
    await supabase
      .from('task_assignments')
      .update({ status: 'CANCELLED' })
      .eq('task_id', id)
      .neq('status', 'COMPLETED');

    // Log activity
    const logResult = await insertActivityLog({
      task_id: id,
      actor_id: user.id,
      event_type: 'TASK_CANCELLED',
      description: 'Task cancelled (soft delete due to completed work). COMPLETED assignments preserved.',
    });

    if (!logResult.success) {
      console.error('[DELETE /tasks/[id]] Activity log failed:', logResult.error);
    }

    return NextResponse.json({ success: true, softDelete: true });
  }

  // Hard delete - no completed work, safe to delete permanently
  const { error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Log activity
  const logResult = await insertActivityLog({
    task_id: id,
    actor_id: user.id,
    event_type: 'TASK_DELETED',
    description: 'Task permanently deleted',
  });
  
  if (!logResult.success) {
    console.error('[DELETE /tasks/[id]] Activity log failed:', logResult.error);
  }

  return NextResponse.json({ success: true, softDelete: false });
}
