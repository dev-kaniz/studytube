create or replace function public.is_job_admin()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;
revoke all on function public.is_job_admin() from public;
grant execute on function public.is_job_admin() to authenticated;
create table if not exists public.job_exams (
 id uuid primary key default gen_random_uuid(), title text not null, description text not null default '',
 exam_category text not null default 'BCS', status text not null default 'upcoming' check (status in ('draft','upcoming','live','completed','cancelled')),
 starts_at timestamptz not null, ends_at timestamptz not null, duration_minutes integer not null default 60 check (duration_minutes between 1 and 300),
 negative_mark numeric(4,2) not null default 0.25 check (negative_mark between 0 and 1), question_ids uuid[] not null default '{}',
 max_participants integer, created_by uuid references auth.users(id) on delete set null, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), constraint job_exams_valid_window check (ends_at > starts_at)
);
create table if not exists public.job_exam_registrations (
 exam_id uuid not null references public.job_exams(id) on delete cascade, user_id uuid not null references auth.users(id) on delete cascade,
 registered_at timestamptz not null default now(), primary key (exam_id,user_id)
);
create index if not exists job_exams_schedule_idx on public.job_exams(status,starts_at);
create index if not exists job_exam_registrations_user_idx on public.job_exam_registrations(user_id,registered_at desc);
alter table public.job_exams enable row level security;
alter table public.job_exam_registrations enable row level security;
create policy "Published exams visible to authenticated users" on public.job_exams for select to authenticated using (status <> 'draft' or public.is_job_admin());
create policy "Admins manage exams" on public.job_exams for all to authenticated using (public.is_job_admin()) with check (public.is_job_admin());
create policy "Users view own registrations" on public.job_exam_registrations for select to authenticated using (auth.uid() = user_id or public.is_job_admin());
create policy "Users register themselves" on public.job_exam_registrations for insert to authenticated with check (auth.uid() = user_id);
create policy "Admins manage registrations" on public.job_exam_registrations for all to authenticated using (public.is_job_admin()) with check (public.is_job_admin());
create or replace function public.get_job_leaderboard(limit_count integer default 50)
returns table (rank bigint, display_name text, exams_completed bigint, total_score numeric, best_score numeric)
language sql stable security definer set search_path = public as $$
 select row_number() over (order by sum(a.final_score) desc, max(a.final_score) desc, count(*) desc),
 coalesce(nullif(p.display_name,''),'StudyTube Learner'), count(*), round(sum(a.final_score),2), round(max(a.final_score),2)
 from public.job_exam_attempts a left join public.profiles p on p.id=a.user_id group by a.user_id,p.display_name
 order by sum(a.final_score) desc,max(a.final_score) desc,count(*) desc limit greatest(1,least(coalesce(limit_count,50),100))
$$;
revoke all on function public.get_job_leaderboard(integer) from public;
grant execute on function public.get_job_leaderboard(integer) to authenticated;
