import { createClient } from '@/lib/supabase/server';
import { insertActivityLog } from '@/lib/supabase/service-role';
import { NextResponse } from 'next/server';

// POST /api/task-assignments/[id]/submit - Submit completion
export async function POST(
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
    .select('id, role')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const { completion_notes } = body;

  // Verify ownership
  const { data: assignment } = await supabase
    .from('task_assignments')
    .select('employee_id, task_id, status, progress_percentage, submitted_at, reviewed_by, reviewed_at, review_notes')
    .eq('id', id)
    .single();

  if (!assignment) {
    return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
  }

  // Only assigned employee can submit
  if (assignment.employee_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Reject submission from completed or cancelled assignments
  if (assignment.status === 'COMPLETED' || assignment.status === 'CANCELLED') {
    return NextResponse.json({ error: 'Assignment already completed or cancelled' }, { status: 400 });
  }

  // Reject repeated submission from REVIEW
  if (assignment.status === 'REVIEW') {
    return NextResponse.json({ error: 'Assignment is already in review' }, { status: 400 });
  }

  // Require 100% progress
  if (assignment.progress_percentage !== 100) {
    return NextResponse.json({ error: 'Complete the task before submitting (progress must be 100%)' }, { status: 400 });
  }

  // Allow submission only from ASSIGNED, IN_PROGRESS, or REVISION_REQUESTED
  if (!['ASSIGNED', 'IN_PROGRESS', 'REVISION_REQUESTED'].includes(assignment.status)) {
    return NextResponse.json({ error: 'Invalid status for submission' }, { status: 400 });
  }

  // Prepare update data - server controls all sensitive fields
  const updateData: any = {
    status: 'REVIEW',
    submitted_at: new Date().toISOString(),
  };

  // Add completion_notes if provided
  if (completion_notes !== undefined) {
    updateData.completion_notes = completion_notes;
  }

  // For resubmission from REVISION_REQUESTED, preserve reviewer fields
  if (assignment.status === 'REVISION_REQUESTED') {
    // Keep existing reviewer fields - don't let client modify them
    // (we don't include them in updateData, so they remain unchanged)
  }

  const { error } = await supabase
    .from('task_assignments')
    .update(updateData)
    .eq('id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Log activity using service-role client
  const logResult = await insertActivityLog({
    task_id: assignment.task_id,
    assignment_id: id,
    actor_id: user.id,
    event_type: 'COMPLETION_SUBMITTED',
    description: assignment.status === 'REVISION_REQUESTED' ? 'Assignment resubmitted for review' : 'Assignment submitted for review',
    metadata: { completion_notes, previous_status: assignment.status },
  });
  
  if (!logResult.success) {
    console.error('[POST /task-assignments/[id]/submit] Activity log failed:', logResult.error);
  }

  return NextResponse.json({ success: true });
}
