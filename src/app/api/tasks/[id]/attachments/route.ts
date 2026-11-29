import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/tasks/[id]/attachments - List attachments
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

  const { data: attachments, error } = await supabase
    .from('task_attachments')
    .select(`
      id,
      task_id,
      assignment_id,
      file_name,
      file_path,
      file_size,
      file_type,
      uploaded_by,
      created_at,
      profiles (
        id,
        full_name,
        username
      )
    `)
    .eq('task_id', id)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Generate signed URLs for safe download/preview
  const signedAttachments = await Promise.all(
    (attachments || []).map(async (att) => {
      const { data: signedData } = await supabase
        .storage
        .from('task-attachments')
        .createSignedUrl(att.file_path, 3600); // 1 hour validity

      return {
        ...att,
        download_url: signedData?.signedUrl || null,
      };
    })
  );

  return NextResponse.json({ attachments: signedAttachments });
}

// POST /api/tasks/[id]/attachments - Upload attachment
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
  const { file_name, file_data, file_type, file_size, assignment_id } = body;

  if (!file_name || !file_data) {
    return NextResponse.json({ error: 'file_name and file_data are required' }, { status: 400 });
  }

  // Extract base64 payload
  let base64Payload = file_data;
  let mimeType = file_type || 'application/octet-stream';

  if (file_data.startsWith('data:')) {
    const matches = file_data.match(/^data:([^;]+);base64,(.+)$/);
    if (matches) {
      mimeType = matches[1];
      base64Payload = matches[2];
    }
  }

  const safeFileName = file_name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${id}/${Date.now()}_${safeFileName}`;

  const { error: uploadError } = await supabase
    .storage
    .from('task-attachments')
    .upload(storagePath, Buffer.from(base64Payload, 'base64'), {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    return NextResponse.json({ error: `Upload failed: ${uploadError.message}` }, { status: 500 });
  }

  // Insert database record
  const { data: attachment, error: dbError } = await supabase
    .from('task_attachments')
    .insert({
      task_id: id,
      assignment_id: assignment_id || null,
      file_name,
      file_path: storagePath,
      file_size: file_size || 0,
      file_type: mimeType,
      uploaded_by: user.id,
    })
    .select(`
      id,
      task_id,
      assignment_id,
      file_name,
      file_path,
      file_size,
      file_type,
      uploaded_by,
      created_at
    `)
    .single();

  if (dbError) {
    return NextResponse.json({ error: dbError.message }, { status: 500 });
  }

  return NextResponse.json({ attachment }, { status: 201 });
}
