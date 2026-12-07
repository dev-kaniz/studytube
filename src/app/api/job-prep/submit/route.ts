import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const payloadSchema = z.object({
  exam_title: z.string().trim().min(1).max(120),
  exam_mode: z.enum(["practice", "timed", "full"]),
  negative_mark: z.number().min(0).max(1),
  time_taken_seconds: z.number().int().min(0).max(24 * 60 * 60),
  answers: z.array(z.object({
    question_id: z.string().uuid(),
    selected: z.number().int().min(0).max(3).nullable()
  })).min(1).max(100)
});

export async function POST(request: NextRequest) {
  try {
    const parsed = payloadSchema.safeParse(await request.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid exam submission." }, { status: 400 });
    }
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ error: "Please sign in to submit your exam." }, { status: 401 });
    }

    const { answers, exam_title, exam_mode, negative_mark, time_taken_seconds } = parsed.data;
    const ids = answers.map(item => item.question_id);
    if (new Set(ids).size !== ids.length) {
      return NextResponse.json({ error: "Duplicate question IDs are not allowed." }, { status: 400 });
    }

    const { data: questions, error: questionError } = await supabase
      .from("job_questions")
      .select("id,question,options,answer_index,explanation")
      .in("id", ids)
      .eq("is_published", true);
    if (questionError) throw questionError;
    if (!questions || questions.length !== ids.length) {
      return NextResponse.json({ error: "One or more questions are no longer available." }, { status: 400 });
    }

    const byId = new Map(questions.map(question => [question.id, question]));
    let correct = 0;
    let wrong = 0;
    let skipped = 0;
    const details = answers.map(answer => {
      const question = byId.get(answer.question_id)!;
      if (answer.selected === null) skipped++;
      else if (answer.selected === question.answer_index) correct++;
      else wrong++;
      return {
        question_id: question.id,
        question: question.question,
        options: question.options,
        selected: answer.selected,
        answer_index: question.answer_index,
        explanation: question.explanation
      };
    });
    const rawScore = correct;
    const negativeMarks = wrong * negative_mark;
    const finalScore = Math.max(0, rawScore - negativeMarks);

    const { data: attempt, error: saveError } = await supabase
      .from("job_exam_attempts")
      .insert({
        user_id: user.id,
        exam_title,
        exam_mode,
        total_questions: ids.length,
        correct_count: correct,
        wrong_count: wrong,
        skipped_count: skipped,
        raw_score: rawScore,
        negative_marks: negativeMarks,
        final_score: finalScore,
        time_taken_seconds,
        answers: details.map(({ question_id, selected, answer_index }) => ({ question_id, selected, correct: answer_index }))
      })
      .select("id,completed_at")
      .single();
    if (saveError) throw saveError;

    return NextResponse.json({
      summary: {
        id: attempt.id,
        completed_at: attempt.completed_at,
        total_questions: ids.length,
        correct_count: correct,
        wrong_count: wrong,
        skipped_count: skipped,
        raw_score: rawScore,
        negative_marks: negativeMarks,
        final_score: finalScore,
        time_taken_seconds
      },
      details
    });
  } catch (error) {
    console.error("Job prep exam submission failed:", error);
    return NextResponse.json({ error: "পরীক্ষার ফলাফল সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।" }, { status: 500 });
  }
}
