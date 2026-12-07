-- 0005_plan_choices.sql — save the student's plan choices in their account.
-- Run once in the Supabase SQL Editor, after 0004_course_name.sql.
--
-- Why: the load (light / medium / heavy) and the courses the student removed from
-- their plan were kept only in the browser (localStorage), so they were lost on
-- another phone, or when a guest signed out. These are the student's choices, not
-- computed results: the plan itself is still computed every time, never stored.
--
-- study_load: null = the default (heavy, 19 hours).
-- removed_courses: course codes the student removed from next term's plan.
-- RLS: the existing policies on plans already cover these columns (own row only).

alter table public.plans
  add column study_load text check (study_load in ('light', 'medium', 'heavy')),
  add column removed_courses text[] not null default '{}'
    check (cardinality(removed_courses) <= 40);
