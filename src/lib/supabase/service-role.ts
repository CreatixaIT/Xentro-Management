import 'server-only';
import { createClient } from '@supabase/supabase-js'

/**
 * Create a service-role Supabase client for privileged operations
 * This client bypasses RLS and should ONLY be used for:
 * - Activity log insertion after authorization checks
 * - Other explicitly authorized privileged operations
 */
export function createServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;

  if (!url || !key) {
    throw new Error(
      'Missing required environment variables for service-role client: ' +
      'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required'
    );
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Insert an activity log entry using service-role client
 * This function should only be called AFTER successful authorization and validation
 * @param logData - The activity log data to insert
 * @returns Object with success status and error details if failed
 */
export async function insertActivityLog(logData: {
  task_id: string
  assignment_id?: string
  actor_id: string
  event_type: string
  description: string
  metadata?: any
}) {
  try {
    const supabase = createServiceRoleClient()
    const { error } = await supabase
      .from('task_activity_log')
      .insert(logData)
    
    if (error) {
      console.error('[Activity Log] Failed to insert activity log:', error)
      return { success: false, error: error.message }
    }
    
    return { success: true }
  } catch (error) {
    console.error('[Activity Log] Exception during log insertion:', error)
    return { success: false, error: 'Unexpected error' }
  }
}
