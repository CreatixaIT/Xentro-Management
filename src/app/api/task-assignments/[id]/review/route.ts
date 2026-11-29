import { createClient } from '@/lib/supabase/server';
import { insertActivityLog } from '@/lib/supabase/service-role';
import { NextResponse } from 'next/server';

// POST /api/task-assignments/[id]/review - Review completion
export async function POST(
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
  const { action, review_notes } = body;

  if (!action || !['APPROVE', 'REQUEST_REVISION'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  // Get assignment
  const { data: assignment } = await supabase
    .from('task_assignments')
    .select('employee_id, task_id, status, completion_notes')
    .eq('id', id)
    .single();

  if (!assignment) {
    return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
  }

  if (assignment.status !== 'REVIEW') {
    return NextResponse.json({ error: 'Assignment is not in review status' }, { status: 400 });
  }

  // Prevent self-approval
  if (assignment.employee_id === user.id) {
    return NextResponse.json({ error: 'Cannot approve your own assignment' }, { status: 403 });
  }

  if (action === 'APPROVE') {
    const { error } = await supabase
      .from('task_assignments')
      .update({
        status: 'COMPLETED',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_notes,
        completed_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log activity using service-role client
    const logResult = await insertActivityLog({
      task_id: assignment.task_id,
      assignment_id: id,
      actor_id: user.id,
      event_type: 'COMPLETION_APPROVED',
      description: 'Assignment completion approved',
      metadata: { review_notes },
    });
    
    if (!logResult.success) {
      console.error('[POST /task-assignments/[id]/review] Activity log failed:', logResult.error);
    }

    // Check if all assignments for the task are now COMPLETED
    const { data: allTaskAssignments } = await supabase
      .from('task_assignments')
      .select('id, status')
      .eq('task_id', assignment.task_id);

    const allCompleted = allTaskAssignments && allTaskAssignments.length > 0 &&
      allTaskAssignments.every(a => a.status === 'COMPLETED' || a.id === id);

    if (allCompleted) {
      await supabase
        .from('tasks')
        .update({ status: 'COMPLETED', completed_at: new Date().toISOString() })
        .eq('id', assignment.task_id);
    }

    // Recalculate project stats if linked to a project
    const { data: parentTask } = await supabase
      .from('tasks')
      .select('project_id')
      .eq('id', assignment.task_id)
      .single();

    if (parentTask?.project_id) {
      try {
        await supabase.rpc('recalculate_project_stats', { target_project_id: parentTask.project_id });
      } catch (e) {
        console.error('Failed to recalculate project stats:', e);
      }
    }
  } else if (action === 'REQUEST_REVISION') {
    const { error } = await supabase
      .from('task_assignments')
      .update({
        status: 'REVISION_REQUESTED',
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        review_notes,
      })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Log activity using service-role client
    const logResult = await insertActivityLog({
      task_id: assignment.task_id,
      assignment_id: id,
      actor_id: user.id,
      event_type: 'REVISION_REQUESTED',
      description: 'Revision requested',
      metadata: { review_notes },
    });
    
    if (!logResult.success) {
      console.error('[POST /task-assignments/[id]/review] Activity log failed:', logResult.error);
    }
  }

  return NextResponse.json({ success: true });
}
