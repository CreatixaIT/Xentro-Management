import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/projects/[id]/milestones - Get milestones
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

  const { data: milestones, error } = await supabase
    .from('project_milestones')
    .select('*')
    .eq('project_id', id)
    .order('order_index', { ascending: true })
    .order('due_date', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ milestones: milestones || [] });
}

// POST /api/projects/[id]/milestones - Create milestone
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const { title, description, due_date, status = 'PENDING', order_index = 0 } = body;

  if (!title || title.trim() === '') {
    return NextResponse.json({ error: 'Milestone title is required' }, { status: 400 });
  }

  const { data: milestone, error } = await supabase
    .from('project_milestones')
    .insert({
      project_id: id,
      title: title.trim(),
      description: description?.trim() || null,
      due_date: due_date || null,
      status,
      order_index,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ milestone }, { status: 201 });
}

// PATCH /api/projects/[id]/milestones - Update milestone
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

  if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const body = await request.json();
  const { milestone_id, title, description, due_date, status, order_index } = body;

  if (!milestone_id) {
    return NextResponse.json({ error: 'milestone_id is required' }, { status: 400 });
  }

  const updateData: any = {};
  if (title !== undefined) updateData.title = title.trim();
  if (description !== undefined) updateData.description = description?.trim() || null;
  if (due_date !== undefined) updateData.due_date = due_date || null;
  if (status !== undefined) updateData.status = status;
  if (order_index !== undefined) updateData.order_index = order_index;
  updateData.updated_at = new Date().toISOString();

  const { data: milestone, error } = await supabase
    .from('project_milestones')
    .update(updateData)
    .eq('id', milestone_id)
    .eq('project_id', id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ milestone });
}
