-- Phase 3.1: Add assignment-based task visibility RLS policy
-- This policy allows employees to view tasks assigned to them through task_assignments
-- It works alongside the existing policies and does not replace them

-- New policy: Employees can view tasks via their assignments
CREATE POLICY "Employees can view tasks via assignments"
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (
    id IN (
      SELECT task_id FROM public.task_assignments
      WHERE employee_id = auth.uid()
    )
  );
