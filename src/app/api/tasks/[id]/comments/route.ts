import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/tasks/[id]/comments - List all comments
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

  const { data: comments, error } = await supabase
    .from('task_comments')
    .select(`
      id,
      task_id,
      comment,
      created_at,
      profiles (
        id,
        full_name,
        username,
        designation,
        avatar_path,
        role
      )
    `)
    .eq('task_id', id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comments: comments || [] });
}

// POST /api/tasks/[id]/comments - Add a new comment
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
  const { comment } = body;

  if (!comment || comment.trim() === '') {
    return NextResponse.json({ error: 'Comment text is required' }, { status: 400 });
  }

  const { data: newComment, error } = await supabase
    .from('task_comments')
    .insert({
      task_id: id,
      author_id: user.id,
      comment: comment.trim(),
    })
    .select(`
      id,
      task_id,
      comment,
      created_at,
      profiles (
        id,
        full_name,
        username,
        designation,
        avatar_path,
        role
      )
    `)
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ comment: newComment }, { status: 201 });
}
