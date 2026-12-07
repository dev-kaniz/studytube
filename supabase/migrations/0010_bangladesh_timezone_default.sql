-- StudyTube's default audience timezone is Bangladesh.
-- Each account may still choose a different timezone in profile settings.
alter table public.profiles
  alter column timezone set default 'Asia/Dhaka';
