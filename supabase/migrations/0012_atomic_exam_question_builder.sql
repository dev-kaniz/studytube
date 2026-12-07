-- Create a scheduled exam and all its questions atomically.
-- This avoids partial inserts when RLS, validation, or exam creation fails.
create or replace function public.create_job_exam_with_questions(
  p_exam jsonb,
  p_questions jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_exam_id uuid;
  v_question_ids uuid[] := array[]::uuid[];
  v_question jsonb;
  v_options jsonb;
  v_answer_index integer;
  v_difficulty text;
  v_question_id uuid;
  v_title text;
  v_starts_at timestamptz;
  v_ends_at timestamptz;
  v_duration integer;
  v_negative numeric;
begin
  if v_user_id is null then
    raise exception 'আপনাকে প্রথমে লগইন করতে হবে।';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = v_user_id and role = 'admin'
  ) then
    raise exception 'এই পরীক্ষা তৈরি করার জন্য Admin অনুমতি প্রয়োজন।';
  end if;

  if jsonb_typeof(p_questions) <> 'array'
     or jsonb_array_length(p_questions) < 1
     or jsonb_array_length(p_questions) > 100 then
    raise exception '১ থেকে ১০০টি প্রশ্ন পাঠাতে হবে।';
  end if;

  v_title := nullif(btrim(p_exam->>'title'), '');
  v_starts_at := (p_exam->>'starts_at')::timestamptz;
  v_ends_at := (p_exam->>'ends_at')::timestamptz;
  v_duration := (p_exam->>'duration_minutes')::integer;
  v_negative := coalesce((p_exam->>'negative_mark')::numeric, 0.25);

  if v_title is null then raise exception 'পরীক্ষার নাম লিখুন।'; end if;
  if v_ends_at <= v_starts_at then raise exception 'পরীক্ষার শেষ সময় শুরুর সময়ের পরে হতে হবে।'; end if;
  if v_duration < 1 or v_duration > 300 then raise exception 'পরীক্ষার সময় ১ থেকে ৩০০ মিনিটের মধ্যে হতে হবে।'; end if;
  if v_negative < 0 or v_negative > 1 then raise exception 'নেগেটিভ মার্ক ০ থেকে ১-এর মধ্যে হতে হবে।'; end if;

  for v_question in select value from jsonb_array_elements(p_questions)
  loop
    v_options := v_question->'options';
    v_answer_index := (v_question->>'answer_index')::integer;
    v_difficulty := coalesce(nullif(v_question->>'difficulty',''), 'medium');

    if nullif(btrim(v_question->>'question'), '') is null then raise exception 'প্রতিটি প্রশ্নের লেখা পূরণ করুন।'; end if;
    if jsonb_typeof(v_options) <> 'array' or jsonb_array_length(v_options) <> 4 then raise exception 'প্রতিটি প্রশ্নে ঠিক চারটি অপশন দিতে হবে।'; end if;
    if exists (select 1 from jsonb_array_elements_text(v_options) as opt(value) where btrim(opt.value) = '') then raise exception 'কোনো অপশন খালি রাখা যাবে না।'; end if;
    if v_answer_index is null or v_answer_index < 0 or v_answer_index > 3 then raise exception 'প্রতিটি প্রশ্নের সঠিক উত্তর A, B, C অথবা D নির্ধারণ করুন।'; end if;
    if v_difficulty not in ('easy','medium','hard') then raise exception 'প্রশ্নের কঠিনতার মান সঠিক নয়।'; end if;

    insert into public.job_questions (
      subject, topic, difficulty, question, options, answer_index,
      explanation, source_label, is_published
    ) values (
      coalesce(nullif(v_question->>'subject',''), 'বাংলাদেশ বিষয়াবলি'),
      coalesce(nullif(v_question->>'topic',''), nullif(v_question->>'subject',''), 'বাংলাদেশ বিষয়াবলি'),
      v_difficulty, btrim(v_question->>'question'), v_options, v_answer_index,
      coalesce(v_question->>'explanation',''), 'Scheduled Exam: ' || v_title, true
    )
    returning id into v_question_id;

    v_question_ids := array_append(v_question_ids, v_question_id);
  end loop;

  insert into public.job_exams (
    title, description, exam_category, status, starts_at, ends_at,
    duration_minutes, negative_mark, question_ids, created_by
  ) values (
    v_title, coalesce(p_exam->>'description',''),
    coalesce(nullif(p_exam->>'exam_category',''),'BCS'), 'upcoming',
    v_starts_at, v_ends_at, v_duration, v_negative, v_question_ids, v_user_id
  )
  returning id into v_exam_id;

  return v_exam_id;
end;
$$;

revoke all on function public.create_job_exam_with_questions(jsonb, jsonb) from public;
revoke all on function public.create_job_exam_with_questions(jsonb, jsonb) from anon;
grant execute on function public.create_job_exam_with_questions(jsonb, jsonb) to authenticated;
