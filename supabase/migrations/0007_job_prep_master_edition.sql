-- StudyTube Job Prep Master Edition
create table if not exists public.job_questions (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  topic text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy','medium','hard')),
  question text not null,
  options jsonb not null check (jsonb_typeof(options)='array' and jsonb_array_length(options)=4),
  answer_index smallint not null check (answer_index between 0 and 3),
  explanation text not null default '',
  source_label text not null default 'StudyTube Practice Bank',
  exam_year integer,
  tags text[] not null default '{}',
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_questions_filter_idx on public.job_questions(subject,topic,difficulty) where is_published=true;
create table if not exists public.job_resources (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'BCS',
  description text not null default '',
  resource_type text not null default 'pdf' check(resource_type in ('pdf','document','link')),
  file_url text not null,
  exam_name text not null default '',
  published_year integer,
  is_published boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists job_resources_category_idx on public.job_resources(category,published_year desc) where is_published=true;
create table if not exists public.job_exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  exam_title text not null default 'BCS Model Test',
  exam_mode text not null default 'practice' check(exam_mode in ('practice','timed','full')),
  total_questions integer not null check(total_questions>0),
  correct_count integer not null default 0,
  wrong_count integer not null default 0,
  skipped_count integer not null default 0,
  raw_score numeric(8,2) not null default 0,
  negative_marks numeric(8,2) not null default 0,
  final_score numeric(8,2) not null default 0,
  time_taken_seconds integer not null default 0,
  answers jsonb not null default '[]'::jsonb,
  completed_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);
create index if not exists job_exam_attempts_user_recent_idx on public.job_exam_attempts(user_id,completed_at desc);
create table if not exists public.job_question_bookmarks (
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.job_questions(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(user_id,question_id)
);
alter table public.profiles add column if not exists role text not null default 'student' check(role in ('student','admin'));
create or replace function public.prevent_profile_role_change()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role and current_user not in ('postgres','service_role','supabase_admin') then
    raise exception 'Only a database administrator can change account roles';
  end if;
  return new;
end;
$$;
drop trigger if exists prevent_profile_role_change on public.profiles;
create trigger prevent_profile_role_change before update on public.profiles
for each row execute function public.prevent_profile_role_change();
alter table public.job_questions enable row level security;
alter table public.job_resources enable row level security;
alter table public.job_exam_attempts enable row level security;
alter table public.job_question_bookmarks enable row level security;
drop policy if exists "Published questions readable" on public.job_questions;
create policy "Published questions readable" on public.job_questions for select to authenticated using (is_published or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));
drop policy if exists "Admins manage questions" on public.job_questions;
create policy "Admins manage questions" on public.job_questions for all to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));
drop policy if exists "Published resources readable" on public.job_resources;
create policy "Published resources readable" on public.job_resources for select to authenticated using (is_published or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));
drop policy if exists "Admins manage resources" on public.job_resources;
create policy "Admins manage resources" on public.job_resources for all to authenticated using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')) with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'));
drop policy if exists "Users read own exam attempts" on public.job_exam_attempts;
create policy "Users read own exam attempts" on public.job_exam_attempts for select to authenticated using ((select auth.uid())=user_id);
drop policy if exists "Users create own exam attempts" on public.job_exam_attempts;
create policy "Users create own exam attempts" on public.job_exam_attempts for insert to authenticated with check ((select auth.uid())=user_id);
drop policy if exists "Users manage own question bookmarks" on public.job_question_bookmarks;
create policy "Users manage own question bookmarks" on public.job_question_bookmarks for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
grant select on public.job_questions,public.job_resources to authenticated;
grant insert,update,delete on public.job_questions,public.job_resources to authenticated;
grant select,insert on public.job_exam_attempts to authenticated;
grant select,insert,delete on public.job_question_bookmarks to authenticated;
grant usage on schema public to authenticated;
