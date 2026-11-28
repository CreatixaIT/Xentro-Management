-- Phase 2.12: Fix task assignment submission and Super Admin active status
-- This migration fixes the employee submission workflow, prevents repeated submission,
-- ensures inactive Super Admins cannot modify assignments, and adds Super Admin RLS policies

-- ============================================================================
-- PART 1: Fix assignment status lifecycle trigger to allow employee submission
-- ============================================================================

DROP TRIGGER IF EXISTS enforce_assignment_status_lifecycle_trigger ON public.task_assignments;

CREATE OR REPLACE FUNCTION public.enforce_assignment_status_lifecycle()
RETURNS TRIGGER AS $$
DECLARE
  is_service_role BOOLEAN;
  is_super_admin BOOLEAN;
BEGIN
  -- NULL-safe service-role detection
  SELECT COALESCE(
    auth.jwt() ->> 'role' = 'service_role',
    FALSE
  ) INTO is_service_role;
  
  -- Use helper function for SUPER_ADMIN detection (checks ACTIVE status)
  SELECT public.is_active_super_admin(auth.uid()) INTO is_super_admin;
  
  IF TG_OP = 'INSERT' THEN
    -- On INSERT, only allow ASSIGNED or IN_PROGRESS
    IF NEW.status NOT IN ('ASSIGNED', 'IN_PROGRESS') AND NOT (is_service_role OR is_super_admin) THEN
      RAISE EXCEPTION 'Initial assignment status must be ASSIGNED or IN_PROGRESS';
    END IF;
    
  ELSIF TG_OP = 'UPDATE' THEN
    -- COMPLETED requires review fields
    IF NEW.status = 'COMPLETED' AND (NEW.reviewed_by IS NULL OR NEW.reviewed_at IS NULL) THEN
      RAISE EXCEPTION 'COMPLETED status requires reviewed_by and reviewed_at';
    END IF;
    
    -- REVIEW status does NOT require review fields (for employee submission)
    -- But if review fields are being set, they must be set together
    IF NEW.status = 'REVIEW' AND (NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL) THEN
      IF NEW.reviewed_by IS NULL OR NEW.reviewed_at IS NULL THEN
        RAISE EXCEPTION 'REVIEW status with review fields requires both reviewed_by and reviewed_at';
      END IF;
    END IF;
    
    -- Prevent non-privileged users from setting privileged statuses
    IF NEW.status IN ('COMPLETED', 'REVIEW', 'CANCELLED', 'REVISION_REQUESTED') AND 
       NOT (is_service_role OR is_super_admin) THEN
      RAISE EXCEPTION 'Only SUPER_ADMIN or service role can set privileged statuses';
    END IF;
    
    -- Prevent reopening completed or cancelled assignments
    IF OLD.status IN ('COMPLETED', 'CANCELLED') AND NEW.status NOT IN ('COMPLETED', 'CANCELLED') AND
       NOT (is_service_role OR is_super_admin) THEN
      RAISE EXCEPTION 'Cannot reopen completed or cancelled assignment';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;

CREATE TRIGGER enforce_assignment_status_lifecycle_trigger
  BEFORE INSERT OR UPDATE ON public.task_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_assignment_status_lifecycle();

-- ============================================================================
-- PART 2: Fix assignment field protection triggers to allow employee submission
-- ============================================================================

DROP TRIGGER IF EXISTS protect_assignment_fields_on_update_trigger ON public.task_assignments;

CREATE OR REPLACE FUNCTION public.protect_assignment_fields_on_update()
RETURNS TRIGGER AS $$
DECLARE
  is_service_role BOOLEAN;
  is_super_admin BOOLEAN;
BEGIN
  -- NULL-safe service-role detection
  SELECT COALESCE(
    auth.jwt() ->> 'role' = 'service_role',
    FALSE
  ) INTO is_service_role;
  
  -- Use helper function for SUPER_ADMIN detection (checks ACTIVE status)
  SELECT public.is_active_super_admin(auth.uid()) INTO is_super_admin;
  
  -- Only apply restrictions to non-privileged users
  IF NOT (is_service_role OR is_super_admin) THEN
    -- Always protect id (primary key)
    IF OLD.id IS DISTINCT FROM NEW.id THEN
      RAISE EXCEPTION 'Cannot modify assignment id';
    END IF;
    
    -- Always protect employee_id (ownership)
    IF OLD.employee_id IS DISTINCT FROM NEW.employee_id THEN
      RAISE EXCEPTION 'Cannot modify employee_id';
    END IF;
    
    -- Always protect assigned_by (creator)
    IF OLD.assigned_by IS DISTINCT FROM NEW.assigned_by THEN
      RAISE EXCEPTION 'Cannot modify assigned_by';
    END IF;
    
    -- Always protect task_id (assignment relationship)
    IF OLD.task_id IS DISTINCT FROM NEW.task_id THEN
      RAISE EXCEPTION 'Cannot modify task_id';
    END IF;
    
    -- Always protect assigned_at (assignment timestamp)
    IF OLD.assigned_at IS DISTINCT FROM NEW.assigned_at THEN
      RAISE EXCEPTION 'Cannot modify assigned_at';
    END IF;
    
    -- Protect submitted_at (completion submission metadata)
    IF OLD.submitted_at IS DISTINCT FROM NEW.submitted_at THEN
      RAISE EXCEPTION 'Cannot modify submitted_at';
    END IF;
    
    -- Protect completion_notes (completion metadata)
    IF OLD.completion_notes IS DISTINCT FROM NEW.completion_notes THEN
      RAISE EXCEPTION 'Cannot modify completion_notes';
    END IF;
    
    -- Protect reviewer fields
    IF OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by OR
       OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at OR
       OLD.review_notes IS DISTINCT FROM NEW.review_notes THEN
      RAISE EXCEPTION 'Cannot modify review fields';
    END IF;
    
    -- Always protect dates (start_date, due_date)
    IF OLD.start_date IS DISTINCT FROM NEW.start_date OR
       OLD.due_date IS DISTINCT FROM NEW.due_date THEN
      RAISE EXCEPTION 'Cannot modify assignment dates';
    END IF;
    
    -- Always protect created_at
    IF OLD.created_at IS DISTINCT FROM NEW.created_at THEN
      RAISE EXCEPTION 'Cannot modify created_at';
    END IF;
    
    -- Always protect updated_at (auto-updated by separate trigger)
    IF OLD.updated_at IS DISTINCT FROM NEW.updated_at THEN
      RAISE EXCEPTION 'Cannot modify updated_at';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;

CREATE TRIGGER protect_assignment_fields_on_update_trigger
  BEFORE UPDATE ON public.task_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_assignment_fields_on_update();

DROP TRIGGER IF EXISTS protect_assignment_fields_on_insert_trigger ON public.task_assignments;

CREATE OR REPLACE FUNCTION public.protect_assignment_fields_on_insert()
RETURNS TRIGGER AS $$
DECLARE
  is_service_role BOOLEAN;
  is_super_admin BOOLEAN;
BEGIN
  -- NULL-safe service-role detection
  SELECT COALESCE(
    auth.jwt() ->> 'role' = 'service_role',
    FALSE
  ) INTO is_service_role;
  
  -- Use helper function for SUPER_ADMIN detection (checks ACTIVE status)
  SELECT public.is_active_super_admin(auth.uid()) INTO is_super_admin;
  
  IF NOT (is_service_role OR is_super_admin) THEN
    -- employee_id must match auth.uid() for self-assignment
    IF NEW.employee_id IS NOT NULL AND NEW.employee_id != auth.uid() THEN
      RAISE EXCEPTION 'Cannot assign to another employee';
    END IF;
    
    -- assigned_by must match auth.uid()
    IF NEW.assigned_by IS NOT NULL AND NEW.assigned_by != auth.uid() THEN
      RAISE EXCEPTION 'Cannot set assigned_by to another user';
    END IF;
    
    -- Status must be ASSIGNED or IN_PROGRESS on INSERT
    IF NEW.status NOT IN ('ASSIGNED', 'IN_PROGRESS') THEN
      RAISE EXCEPTION 'Initial status must be ASSIGNED or IN_PROGRESS';
    END IF;
    
    -- Review fields must be NULL on INSERT
    IF NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL OR NEW.review_notes IS NOT NULL THEN
      RAISE EXCEPTION 'Review fields must be NULL on INSERT';
    END IF;
    
    -- submitted_at must be NULL on INSERT (set by server during submission)
    IF NEW.submitted_at IS NOT NULL THEN
      RAISE EXCEPTION 'submitted_at must be NULL on INSERT';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public;

CREATE TRIGGER protect_assignment_fields_on_insert_trigger
  BEFORE INSERT ON public.task_assignments
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_assignment_fields_on_insert();

-- ============================================================================
-- PART 3: Add Super Admin RLS policies for complete admin access
-- ============================================================================

-- Tasks: Allow active Super Admins to view all tasks
DROP POLICY IF EXISTS "Active Super Admin can view all tasks" ON public.tasks;
CREATE POLICY "Active Super Admin can view all tasks"
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()));

-- Tasks: Allow active Super Admins to create tasks
DROP POLICY IF EXISTS "Active Super Admin can create tasks" ON public.tasks;
CREATE POLICY "Active Super Admin can create tasks"
  ON public.tasks
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Tasks: Allow active Super Admins to update tasks
DROP POLICY IF EXISTS "Employees can update own tasks" ON public.tasks;
CREATE POLICY "Active Super Admin can update tasks"
  ON public.tasks
  FOR UPDATE
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Task Assignments: Allow active Super Admins to view all assignments
DROP POLICY IF EXISTS "Active Super Admin can view all assignments" ON public.task_assignments;
CREATE POLICY "Active Super Admin can view all assignments"
  ON public.task_assignments
  FOR SELECT
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()));

-- Task Assignments: Allow active Super Admins to create assignments
DROP POLICY IF EXISTS "Active Super Admin can create assignments" ON public.task_assignments;
CREATE POLICY "Active Super Admin can create assignments"
  ON public.task_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Task Assignments: Allow active Super Admins to update assignments (for approval/revision)
DROP POLICY IF EXISTS "Active Super Admin can update assignments" ON public.task_assignments;
CREATE POLICY "Active Super Admin can update assignments"
  ON public.task_assignments
  FOR UPDATE
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Task Daily Updates: Allow active Super Admins to view all updates
DROP POLICY IF EXISTS "Active Super Admin can view all daily updates" ON public.task_daily_updates;
CREATE POLICY "Active Super Admin can view all daily updates"
  ON public.task_daily_updates
  FOR SELECT
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()));

-- Task Activity Log: Allow active Super Admins to view all activity
DROP POLICY IF EXISTS "Active Super Admin can view all activity logs" ON public.task_activity_log;
CREATE POLICY "Active Super Admin can view all activity logs"
  ON public.task_activity_log
  FOR SELECT
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()));
