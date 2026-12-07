-- 0006_current_courses.sql — the courses the student is taking this term.
-- Run once in the Supabase SQL Editor, after 0005_plan_choices.sql.
--
-- Why: students download their files while the term is still running, and the
-- files do not say clearly which courses they are taking now. So the student
-- ticks them by hand («وش تدرس هالترم؟»), and the plan treats them as in
-- progress: it starts from the next term, assuming the student passes them.
--
-- A separate column, not rows in student_courses: uploading new files replaces
-- the transcript rows, and this list must survive that.
-- RLS: the existing policies on plans already cover this column (own row only).

alter table public.plans
  add column current_courses text[] not null default '{}'
    check (cardinality(current_courses) <= 15);
