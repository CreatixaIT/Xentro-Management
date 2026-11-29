-- Migration 031: Projects and Tasks Enhancements
-- Adds project management columns, milestones, subtasks, task attachments, comments,
-- Super Admin RLS policies, storage bucket for task attachments, and auto-progress calculation.

-- ============================================================================
-- 0. ENSURE AUTHORIZATION HELPER FUNCTIONS EXIST
-- ============================================================================
CREATE OR REPLACE FUNCTION public.is_active_super_admin(p_user_id uuid)
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = p_user_id
    AND role = 'SUPER_ADMIN'
    AND status = 'ACTIVE'
  );
$$;

REVOKE ALL ON FUNCTION public.is_active_super_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_active_super_admin(uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_current_user_active_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT public.is_active_super_admin(auth.uid());
$$;

REVOKE ALL ON FUNCTION public.is_current_user_active_super_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_current_user_active_super_admin() TO authenticated;

-- ============================================================================
-- 1. EXTEND PROJECTS TABLE
-- ============================================================================
ALTER TABLE public.projects
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'GENERAL',
  ADD COLUMN IF NOT EXISTS budget NUMERIC(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_logged_hours NUMERIC(10,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS lead_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_projects_lead_id ON public.projects(lead_id);
CREATE INDEX IF NOT EXISTS idx_projects_category ON public.projects(category);

-- ============================================================================
-- 2. SUPER ADMIN RLS POLICIES FOR PROJECTS & PROJECT MEMBERS
-- ============================================================================

-- Drop if already created to allow clean re-runs
DROP POLICY IF EXISTS "Super Admins can manage all projects" ON public.projects;
DROP POLICY IF EXISTS "Super Admins can view all projects" ON public.projects;
DROP POLICY IF EXISTS "Super Admins can manage all project members" ON public.project_members;
DROP POLICY IF EXISTS "Super Admins can view all project members" ON public.project_members;

-- Super Admins can do everything on projects
CREATE POLICY "Super Admins can manage all projects"
  ON public.projects
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Super Admins can do everything on project members
CREATE POLICY "Super Admins can manage all project members"
  ON public.project_members
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

-- Members can view their project's member list
DROP POLICY IF EXISTS "Members can view project members" ON public.project_members;
CREATE POLICY "Members can view project members"
  ON public.project_members
  FOR SELECT
  TO authenticated
  USING (
    project_id IN (
      SELECT pm.project_id FROM public.project_members pm WHERE pm.profile_id = auth.uid()
    )
  );

-- ============================================================================
-- 3. PROJECT MILESTONES TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.project_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED')),
  order_index INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_milestones_project_id ON public.project_milestones(project_id);

ALTER TABLE public.project_milestones ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admins can manage milestones"
  ON public.project_milestones
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

CREATE POLICY "Project members can view milestones"
  ON public.project_milestones
  FOR SELECT
  TO authenticated
  USING (
    project_id IN (
      SELECT project_id FROM public.project_members WHERE profile_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage milestones"
  ON public.project_milestones
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 4. EXTEND TASKS TABLE
-- ============================================================================
ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS milestone_id UUID REFERENCES public.project_milestones(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS recurrence_interval TEXT CHECK (recurrence_interval IN ('DAILY', 'WEEKLY', 'MONTHLY', NULL));

CREATE INDEX IF NOT EXISTS idx_tasks_milestone_id ON public.tasks(milestone_id);

-- ============================================================================
-- 5. TASK SUBTASKS / CHECKLIST TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.task_subtasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_subtasks_task_id ON public.task_subtasks(task_id);

ALTER TABLE public.task_subtasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admins can manage all subtasks"
  ON public.task_subtasks
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

CREATE POLICY "Task assignees can view subtasks"
  ON public.task_subtasks
  FOR SELECT
  TO authenticated
  USING (
    task_id IN (
      SELECT task_id FROM public.task_assignments WHERE employee_id = auth.uid()
    )
  );

CREATE POLICY "Task assignees can update subtasks"
  ON public.task_subtasks
  FOR UPDATE
  TO authenticated
  USING (
    task_id IN (
      SELECT task_id FROM public.task_assignments WHERE employee_id = auth.uid()
    )
  )
  WITH CHECK (
    task_id IN (
      SELECT task_id FROM public.task_assignments WHERE employee_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage subtasks"
  ON public.task_subtasks
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 6. TASK ATTACHMENTS TABLE & STORAGE BUCKET
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.task_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  assignment_id UUID REFERENCES public.task_assignments(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER,
  file_type TEXT,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_attachments_task_id ON public.task_attachments(task_id);
CREATE INDEX IF NOT EXISTS idx_task_attachments_assignment_id ON public.task_attachments(assignment_id);

ALTER TABLE public.task_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admins can manage all task attachments"
  ON public.task_attachments
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

CREATE POLICY "Assignees can view and create task attachments"
  ON public.task_attachments
  FOR ALL
  TO authenticated
  USING (
    uploaded_by = auth.uid() OR
    task_id IN (
      SELECT task_id FROM public.task_assignments WHERE employee_id = auth.uid()
    )
  )
  WITH CHECK (uploaded_by = auth.uid());

CREATE POLICY "Service role can manage task attachments"
  ON public.task_attachments
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Ensure task-attachments storage bucket exists
INSERT INTO storage.buckets (id, name, public)
VALUES ('task-attachments', 'task-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for task-attachments
DROP POLICY IF EXISTS "Authenticated users can upload task attachments" ON storage.objects;
CREATE POLICY "Authenticated users can upload task attachments"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'task-attachments');

DROP POLICY IF EXISTS "Authenticated users can view task attachments" ON storage.objects;
CREATE POLICY "Authenticated users can view task attachments"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'task-attachments');

-- ============================================================================
-- 7. TASK COMMENTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.task_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_task_comments_task_id ON public.task_comments(task_id);

ALTER TABLE public.task_comments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Super Admins can manage all task comments"
  ON public.task_comments
  FOR ALL
  TO authenticated
  USING (public.is_active_super_admin(auth.uid()))
  WITH CHECK (public.is_active_super_admin(auth.uid()));

CREATE POLICY "Assignees and members can view task comments"
  ON public.task_comments
  FOR SELECT
  TO authenticated
  USING (
    task_id IN (
      SELECT task_id FROM public.task_assignments WHERE employee_id = auth.uid()
    ) OR
    task_id IN (
      SELECT t.id FROM public.tasks t
      JOIN public.project_members pm ON t.project_id = pm.project_id
      WHERE pm.profile_id = auth.uid()
    )
  );

CREATE POLICY "Assignees and members can insert task comments"
  ON public.task_comments
  FOR INSERT
  TO authenticated
  WITH CHECK (author_id = auth.uid());

CREATE POLICY "Service role can manage task comments"
  ON public.task_comments
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 8. AUTO-PROGRESS & LOGGED HOURS RECALCULATION RPC FUNCTION
-- ============================================================================
CREATE OR REPLACE FUNCTION public.recalculate_project_stats(target_project_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_total_tasks INTEGER := 0;
  v_completed_tasks INTEGER := 0;
  v_progress INTEGER := 0;
  v_total_hours NUMERIC(10,2) := 0;
BEGIN
  -- Count total and completed tasks for this project
  SELECT 
    COUNT(*),
    COUNT(*) FILTER (WHERE status = 'COMPLETED')
  INTO 
    v_total_tasks,
    v_completed_tasks
  FROM public.tasks
  WHERE project_id = target_project_id;

  IF v_total_tasks > 0 THEN
    v_progress := ROUND((v_completed_tasks::NUMERIC / v_total_tasks::NUMERIC) * 100);
  ELSE
    v_progress := 0;
  END IF;

  -- Sum actual hours from task_assignments belonging to this project's tasks
  SELECT COALESCE(SUM(ta.actual_hours), 0)
  INTO v_total_hours
  FROM public.task_assignments ta
  JOIN public.tasks t ON ta.task_id = t.id
  WHERE t.project_id = target_project_id;

  -- Update project stats
  UPDATE public.projects
  SET 
    progress = v_progress,
    total_logged_hours = v_total_hours,
    updated_at = NOW()
  WHERE id = target_project_id;

  RETURN jsonb_build_object(
    'project_id', target_project_id,
    'total_tasks', v_total_tasks,
    'completed_tasks', v_completed_tasks,
    'progress', v_progress,
    'total_logged_hours', v_total_hours
  );
END;
$$;

-- Grant EXECUTE to authenticated and service_role
REVOKE ALL ON FUNCTION public.recalculate_project_stats(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.recalculate_project_stats(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.recalculate_project_stats(UUID) TO service_role;
