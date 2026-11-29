import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/tasks/[id]/subtasks - List all subtasks for a task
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

  const { data: subtasks, error } = await supabase
    .from('task_subtasks')
    .select(`
      id,
      task_id,
      title,
      is_completed,
      completed_by,
      completed_at,
      created_at
    `)
    .eq('task_id', id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subtasks: subtasks || [] });
}

// POST /api/tasks/[id]/subtasks - Create a subtask
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const body = await request.json();
  const { title } = body;

  if (!title || title.trim() === '') {
    return NextResponse.json({ error: 'Subtask title is required' }, { status: 400 });
  }

  const { data: subtask, error } = await supabase
    .from('task_subtasks')
    .insert({
      task_id: id,
      title: title.trim(),
      is_completed: false,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subtask }, { status: 201 });
}

// PATCH /api/tasks/[id]/subtasks - Toggle completion or edit subtask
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
  const body = await request.json();
  const { subtask_id, is_completed, title } = body;

  if (!subtask_id) {
    return NextResponse.json({ error: 'subtask_id is required' }, { status: 400 });
  }

  const updateData: any = {};
  if (title !== undefined) updateData.title = title.trim();
  if (is_completed !== undefined) {
    updateData.is_completed = Boolean(is_completed);
    updateData.completed_by = is_completed ? user.id : null;
    updateData.completed_at = is_completed ? new Date().toISOString() : null;
  }
  updateData.updated_at = new Date().toISOString();

  const { data: subtask, error } = await supabase
    .from('task_subtasks')
    .update(updateData)
    .eq('id', subtask_id)
    .eq('task_id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ subtask });
}

// DELETE /api/tasks/[id]/subtasks - Remove subtask
export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;
  const { searchParams } = new URL(request.url);
  const subtask_id = searchParams.get('subtask_id');

  if (!subtask_id) {
    return NextResponse.json({ error: 'subtask_id is required' }, { status: 400 });
  }

  const { error } = await supabase
    .from('task_subtasks')
    .delete()
    .eq('id', subtask_id)
    .eq('task_id', id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
