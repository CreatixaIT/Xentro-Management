import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// POST /api/projects/[id]/recalculate - Trigger stats recalculation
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

  // Execute RPC function
  const { data: result, error } = await supabase.rpc('recalculate_project_stats', {
    target_project_id: id,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ stats: result });
}
