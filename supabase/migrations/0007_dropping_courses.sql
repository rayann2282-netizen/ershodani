-- 0007_dropping_courses.sql — courses the student plans to drop (حذف) this term.
-- Run once in the Supabase SQL Editor, after 0006_current_courses.sql.
--
-- Why: from the home page the student can press ✕ on a course he is taking now.
-- The site shows what it would lock first; if he confirms, the plan treats the
-- course as withdrawn (ع): it becomes "late" next term, and the courses that
-- need it are locked, so the plan fills in the next available courses instead.
-- A subset of current_courses. Reset to empty on each new upload.
-- RLS: the existing policies on plans already cover this column (own row only).

alter table public.plans
  add column dropping_courses text[] not null default '{}'
    check (cardinality(dropping_courses) <= 15);
