-- Allow authenticated users to read published live exams and their own registrations.
-- Row-level security policies continue to control which rows users can access.
grant select, insert, update, delete on table public.job_exams to authenticated;
grant select, insert, update, delete on table public.job_exam_registrations to authenticated;
