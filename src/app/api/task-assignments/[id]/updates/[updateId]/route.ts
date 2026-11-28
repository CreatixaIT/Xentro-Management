import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// PATCH /api/task-assignments/[id]/updates/[updateId] - Edit daily update
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; updateId: string }> }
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

  const { id, updateId } = await context.params;
  const body = await request.json();
  const { hours_spent, progress_percentage, work_description, blockers } = body;

  // Verify ownership of assignment
  const { data: assignment } = await supabase
    .from('task_assignments')
    .select('employee_id, task_id, status')
    .eq('id', id)
    .single();

  if (!assignment) {
    return NextResponse.json({ error: 'Assignment not found' }, { status: 404 });
  }

  if (assignment.employee_id !== user.id) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Get current update to calculate hours difference
  const { data: currentUpdate } = await supabase
    .from('task_daily_updates')
    .select('hours_spent')
    .eq('id', updateId)
    .eq('assignment_id', id)
    .single();

  if (!currentUpdate) {
    return NextResponse.json({ error: 'Update not found' }, { status: 404 });
  }

  // Update the daily update
  const updateData: any = {};
  if (hours_spent !== undefined) {
    if (hours_spent < 0) {
      return NextResponse.json({ error: 'Hours must be non-negative' }, { status: 400 });
    }
    updateData.hours_spent = hours_spent;
  }
  if (progress_percentage !== undefined) {
    if (progress_percentage < 0 || progress_percentage > 100) {
      return NextResponse.json({ error: 'Progress must be between 0 and 100' }, { status: 400 });
    }
    updateData.progress_percentage = progress_percentage;
  }
  if (work_description !== undefined) updateData.work_description = work_description;
  if (blockers !== undefined) updateData.blockers = blockers;

  const { data: updatedUpdate, error } = await supabase
    .from('task_daily_updates')
    .update(updateData)
    .eq('id', updateId)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Recalculate assignment actual_hours from all daily updates
  const { data: allUpdates } = await supabase
    .from('task_daily_updates')
    .select('hours_spent')
    .eq('assignment_id', id);

  const totalHours = allUpdates?.reduce((sum: number, u: any) => sum + parseFloat(u.hours_spent || 0), 0) || 0;

  await supabase
    .from('task_assignments')
    .update({ actual_hours: totalHours })
    .eq('id', id);

  return NextResponse.json({ update: updatedUpdate });
}
