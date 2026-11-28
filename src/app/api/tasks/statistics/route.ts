import { createClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';

// GET /api/tasks/statistics - Get task completion statistics
export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, status')
    .eq('id', user.id)
    .single();

  if (!profile) {
    return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || 'monthly'; // daily, weekly, monthly, yearly
  const employee = searchParams.get('employee');

  // Calculate date range based on period
  const now = new Date();
  let startDate: Date;
  
  switch (period) {
    case 'daily':
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      break;
    case 'weekly':
      startDate = new Date(now);
      startDate.setDate(now.getDate() - 7);
      break;
    case 'monthly':
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'yearly':
      startDate = new Date(now.getFullYear(), 0, 1);
      break;
    default:
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  const startDateStr = startDate.toISOString().split('T')[0];

  // Build query based on role
  let query = supabase
    .from('task_assignments')
    .select('status, progress_percentage, due_date, created_at, employee_id')
    .gte('created_at', startDateStr);

  // Filter by employee if specified (Super Admin viewing specific employee)
  if (profile.role === 'SUPER_ADMIN' && employee) {
    query = query.eq('employee_id', employee);
  }

  // Employees can only see their own statistics
  if (profile.role !== 'SUPER_ADMIN') {
    query = query.eq('employee_id', user.id);
  }

  const { data: assignments, error } = await query;

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Fetch employee profiles for statistics
  const employeeIds = new Set<string>();
  assignments?.forEach((assignment: any) => {
    employeeIds.add(assignment.employee_id);
  });

  let employeeProfiles: Record<string, any> = {};
  if (employeeIds.size > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, role')
      .in('id', Array.from(employeeIds));
    
    profiles?.forEach((profile: any) => {
      employeeProfiles[profile.id] = profile;
    });
  }

  // Calculate statistics
  const stats = {
    total_assigned: 0,
    total_completed: 0,
    in_progress: 0,
    pending_review: 0,
    overdue: 0,
    completion_percentage: 0,
    employee_stats: [] as any[],
  };

  const todayStr = new Date().toISOString().split('T')[0];

  assignments?.forEach((assignment: any) => {
    stats.total_assigned++;

    // Count by status
    if (assignment.status === 'COMPLETED') {
      stats.total_completed++;
    } else if (assignment.status === 'IN_PROGRESS') {
      stats.in_progress++;
    } else if (assignment.status === 'REVIEW') {
      stats.pending_review++;
    }

    // Count overdue (only if not completed and due date has passed)
    if (assignment.status !== 'COMPLETED' && assignment.due_date && assignment.due_date < todayStr) {
      stats.overdue++;
    }
  });

  // Calculate completion percentage
  if (stats.total_assigned > 0) {
    stats.completion_percentage = Math.round((stats.total_completed / stats.total_assigned) * 100);
  }

  // Employee-wise statistics (only for Super Admin)
  if (profile.role === 'SUPER_ADMIN' && !employee) {
    const employeeMap = new Map();
    
    assignments?.forEach((assignment: any) => {
      const empId = assignment.employee_id;
      const empProfile = employeeProfiles[empId];
      const empName = empProfile?.full_name || 'Unknown';
      const empRole = empProfile?.role;

      // Exclude Super Admin accounts from employee statistics
      if (empRole === 'SUPER_ADMIN') return;

      if (!employeeMap.has(empId)) {
        employeeMap.set(empId, {
          employee_id: empId,
          employee_name: empName,
          total_assigned: 0,
          completed: 0,
          in_progress: 0,
          pending_review: 0,
          overdue: 0,
        });
      }

      const empStats = employeeMap.get(empId);
      empStats.total_assigned++;

      if (assignment.status === 'COMPLETED') {
        empStats.completed++;
      } else if (assignment.status === 'IN_PROGRESS') {
        empStats.in_progress++;
      } else if (assignment.status === 'REVIEW') {
        empStats.pending_review++;
      }

      if (assignment.status !== 'COMPLETED' && assignment.due_date && assignment.due_date < todayStr) {
        empStats.overdue++;
      }
    });

    stats.employee_stats = Array.from(employeeMap.values()).map(emp => ({
      ...emp,
      completion_percentage: emp.total_assigned > 0 ? Math.round((emp.completed / emp.total_assigned) * 100) : 0,
    }));
  }

  return NextResponse.json({ stats, period, start_date: startDateStr });
}
