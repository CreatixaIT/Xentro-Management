import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// POST /api/projects/[id]/members - Add member(s) to project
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
  const { profile_id, role = 'MEMBER' } = body;

  if (!profile_id) {
    return NextResponse.json({ error: 'profile_id is required' }, { status: 400 });
  }

  const { data: member, error } = await supabase
    .from('project_members')
    .upsert(
      { project_id: id, profile_id, role },
      { onConflict: 'project_id,profile_id' }
    )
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
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ member });
}

// DELETE /api/projects/[id]/members - Remove member from project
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

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile || profile.role !== 'SUPER_ADMIN' || profile.status !== 'ACTIVE') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const profile_id = searchParams.get('profile_id');

  if (!profile_id) {
    return NextResponse.json({ error: 'profile_id parameter is required' }, { status: 400 });
  }

  const { error } = await supabase
    .from('project_members')
    .delete()
    .eq('project_id', id)
    .eq('profile_id', profile_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
