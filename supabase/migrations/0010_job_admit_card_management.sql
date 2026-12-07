create table if not exists public.job_admit_cards (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid not null references public.job_exams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  roll_number text not null,
  candidate_name text not null,
  exam_title text not null,
  exam_date date not null,
  reporting_time text not null,
  center_name text not null,
  center_address text not null,
  seat_number text not null default '',
  instructions text not null default '',
  status text not null default 'published' check (status in ('published','revoked')),
  issued_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (exam_id, user_id),
  unique (exam_id, roll_number)
);
create index if not exists job_admit_cards_user_idx on public.job_admit_cards(user_id, created_at desc);
create index if not exists job_admit_cards_exam_idx on public.job_admit_cards(exam_id, roll_number);
alter table public.job_admit_cards enable row level security;
create policy "Candidates view their own published admit cards"
  on public.job_admit_cards for select to authenticated
  using (auth.uid() = user_id and status = 'published');
create policy "Admins manage admit cards"
  on public.job_admit_cards for all to authenticated
  using (public.is_job_admin())
  with check (public.is_job_admin());
grant select, insert, update, delete on public.job_admit_cards to authenticated;
