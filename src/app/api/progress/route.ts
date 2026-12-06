import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

type ProgressBody = {
  youtubeVideoId?: string;
  positionSeconds?: number;
  durationSeconds?: number | null;
  watchedSeconds?: number;
  completed?: boolean;
  title?: string;
  description?: string;
  thumbnailUrl?: string;
  sessionDate?: string;
};

function boundedInteger(value: number | undefined, fallback: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, Math.floor(value)));
}

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to save playback progress." }, { status: 401 });

    const body = await request.json() as ProgressBody;
    const youtubeVideoId = body.youtubeVideoId?.trim() ?? "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId)) {
      return NextResponse.json({ error: "A valid YouTube video ID is required." }, { status: 400 });
    }

    const { data: existing, error: lookupError } = await supabase.from("videos")
      .select("id,title,description,thumbnail_url")
      .eq("user_id", user.id)
      .eq("youtube_video_id", youtubeVideoId)
      .maybeSingle();
    if (lookupError) throw lookupError;

    const existingVideoId = (existing as unknown as { id?: string } | null)?.id;
    let videoId: string | undefined = existingVideoId;
    if (!videoId) {
      const { data: inserted, error: insertError } = await supabase.from("videos").insert({
        user_id: user.id,
        youtube_video_id: youtubeVideoId,
        title: body.title?.slice(0, 500) || "YouTube video",
        description: body.description?.slice(0, 5000) || "",
        thumbnail_url: body.thumbnailUrl?.slice(0, 1000) || "https://i.ytimg.com/vi/" + youtubeVideoId + "/hqdefault.jpg",
        video_type: "video"
      }).select("id").single();
      if (insertError) throw insertError;
      videoId = (inserted as { id: string }).id;
    }

    const [{ data: previousHistory, error: previousHistoryError }, { data: profile, error: profileError }] = await Promise.all([
      supabase.from("watch_history").select("watched_seconds").eq("user_id", user.id).eq("video_id", videoId).maybeSingle(),
      supabase.from("profiles").select("timezone").eq("id", user.id).maybeSingle()
    ]);
    if (previousHistoryError) throw previousHistoryError;
    if (profileError) throw profileError;

    const positionSeconds = boundedInteger(body.positionSeconds, 0, 86400);
    const durationSeconds = body.durationSeconds === null ? null : boundedInteger(body.durationSeconds, 0, 86400);
    const previousWatchedSeconds = previousHistory?.watched_seconds ?? 0;
    const watchedSeconds = Math.max(previousWatchedSeconds, boundedInteger(body.watchedSeconds, previousWatchedSeconds, 86400));
    const newlyWatchedSeconds = Math.max(0, watchedSeconds - previousWatchedSeconds);
    const completed = body.completed === true || (durationSeconds !== null && durationSeconds > 0 && positionSeconds >= durationSeconds * 0.95);
    const now = new Date();
    const requestedDate = body.sessionDate?.trim() ?? "";
    const parsedRequestedDate = /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)
      ? new Date(requestedDate + "T00:00:00.000Z")
      : null;
    const validRequestedDate = Boolean(parsedRequestedDate && Number.isFinite(parsedRequestedDate.getTime())
      && parsedRequestedDate.toISOString().slice(0, 10) === requestedDate);
    let sessionDate: string;
    if (validRequestedDate) {
      sessionDate = requestedDate;
    } else {
      try {
        sessionDate = new Intl.DateTimeFormat("en-CA", { timeZone: profile?.timezone || "UTC" }).format(now);
      } catch {
        sessionDate = now.toISOString().slice(0, 10);
      }
    }

    const { error: historyError } = await supabase.from("watch_history").upsert({
      user_id: user.id,
      video_id: videoId,
      position_seconds: positionSeconds,
      duration_seconds: durationSeconds,
      watched_seconds: watchedSeconds,
      completed,
      last_watched_at: now.toISOString(),
      completed_at: completed ? now.toISOString() : null
    }, { onConflict: "user_id,video_id" });
    if (historyError) throw historyError;

    if (newlyWatchedSeconds > 0) {
      const { data: existingSession, error: sessionLookupError } = await supabase.from("study_sessions")
        .select("watched_seconds").eq("user_id", user.id).eq("video_id", videoId).eq("session_date", sessionDate).maybeSingle();
      if (sessionLookupError) throw sessionLookupError;
      const sessionTotal = (existingSession?.watched_seconds ?? 0) + newlyWatchedSeconds;
      const { error: sessionError } = await supabase.from("study_sessions").upsert({
        user_id: user.id,
        video_id: videoId,
        session_date: sessionDate,
        watched_seconds: sessionTotal,
        updated_at: now.toISOString()
      }, { onConflict: "user_id,video_id,session_date" });
      if (sessionError) throw sessionError;

      const { data: dailySessions, error: dailySessionsError } = await supabase.from("study_sessions")
        .select("watched_seconds").eq("user_id", user.id).eq("session_date", sessionDate);
      if (dailySessionsError) throw dailySessionsError;
      const completedMinutes = Math.floor((dailySessions ?? []).reduce((sum, item) => sum + item.watched_seconds, 0) / 60);
      const { data: goal, error: goalLookupError } = await supabase.from("study_goals")
        .select("id").eq("user_id", user.id).eq("goal_date", sessionDate).maybeSingle();
      if (goalLookupError) throw goalLookupError;
      if (goal) {
        const { error: goalError } = await supabase.from("study_goals").update({ completed_minutes: completedMinutes }).eq("id", goal.id);
        if (goalError) throw goalError;
      }
    }

    return NextResponse.json({ success: true, videoId, positionSeconds, completed, newlyWatchedSeconds });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save playback progress.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to load playback progress." }, { status: 401 });
    const youtubeVideoId = request.nextUrl.searchParams.get("videoId") ?? "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId)) return NextResponse.json({ error: "A valid video ID is required." }, { status: 400 });

    const { data: video, error: videoError } = await supabase.from("videos").select("id")
      .eq("user_id", user.id).eq("youtube_video_id", youtubeVideoId).maybeSingle();
    if (videoError) throw videoError;
    if (video) {
      const { data: history, error } = await supabase.from("watch_history").select("position_seconds,duration_seconds,watched_seconds,completed")
        .eq("user_id", user.id).eq("video_id", video.id).maybeSingle();
      if (error) throw error;
      return NextResponse.json({ progress: history });
    }
    return NextResponse.json({ progress: null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load playback progress.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
