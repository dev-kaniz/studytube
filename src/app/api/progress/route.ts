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
};

function boundedInteger(value: number | undefined, fallback: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, Math.floor(value)));
}

export async function POST(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to save playback progress." }, { status: 401 });

    const body = await request.json() as ProgressBody;
    const youtubeVideoId = body.youtubeVideoId?.trim() ?? "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId)) {
      return NextResponse.json({ error: "A valid YouTube video ID is required." }, { status: 400 });
    }

    const { data: existing, error: lookupError } = await (supabase.from("videos") as any)
      .select("id,title,description,thumbnail_url")
      .eq("user_id", user.id)
      .eq("youtube_video_id", youtubeVideoId)
      .maybeSingle();
    if (lookupError) throw lookupError;

    const existingVideoId = (existing as unknown as { id?: string } | null)?.id;
    let videoId: string | undefined = existingVideoId;
    if (!videoId) {
      const { data: inserted, error: insertError } = await (supabase.from("videos") as any).insert({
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

    const positionSeconds = boundedInteger(body.positionSeconds, 0, 86400);
    const durationSeconds = body.durationSeconds === null ? null : boundedInteger(body.durationSeconds, 0, 86400);
    const watchedSeconds = boundedInteger(body.watchedSeconds, 0, 86400);
    const completed = body.completed === true || (durationSeconds !== null && durationSeconds > 0 && positionSeconds >= durationSeconds * 0.95);

    const { error: historyError } = await (supabase.from("watch_history") as any).upsert({
      user_id: user.id,
      video_id: videoId,
      position_seconds: positionSeconds,
      duration_seconds: durationSeconds,
      watched_seconds: watchedSeconds,
      completed,
      last_watched_at: new Date().toISOString(),
      ...(completed ? { completed_at: new Date().toISOString() } : {})
    }, { onConflict: "user_id,video_id" });
    if (historyError) throw historyError;

    const { error: libraryError } = await ((supabase.from("library_items") as any) as any).update({
      position_seconds: completed ? 0 : positionSeconds,
      duration_seconds: durationSeconds,
      status: completed ? "completed" : positionSeconds > 0 ? "in_progress" : "unwatched"
    }).eq("user_id", user.id).eq("youtube_id", youtubeVideoId);
    if (libraryError && libraryError.code !== "PGRST116") throw libraryError;

    return NextResponse.json({ success: true, videoId, positionSeconds, completed });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save playback progress.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to load playback progress." }, { status: 401 });
    const youtubeVideoId = request.nextUrl.searchParams.get("videoId") ?? "";
    if (!/^[A-Za-z0-9_-]{11}$/.test(youtubeVideoId)) return NextResponse.json({ error: "A valid video ID is required." }, { status: 400 });

    const { data: video, error: videoError } = await (supabase.from("videos") as any).select("id")
      .eq("user_id", user.id).eq("youtube_video_id", youtubeVideoId).maybeSingle();
    if (videoError) throw videoError;
    if (video) {
      const { data: history, error } = await (supabase.from("watch_history") as any).select("position_seconds,duration_seconds,watched_seconds,completed")
        .eq("user_id", user.id).eq("video_id", video.id).maybeSingle();
      if (error) throw error;
      return NextResponse.json({ progress: history });
    }
    const { data: library, error: libraryError } = await (supabase.from("library_items") as any).select("position_seconds,duration_seconds,status")
      .eq("user_id", user.id).eq("youtube_id", youtubeVideoId).maybeSingle();
    if (libraryError) throw libraryError;
    return NextResponse.json({ progress: library ? {
      position_seconds: library.position_seconds,
      duration_seconds: library.duration_seconds,
      watched_seconds: 0,
      completed: library.status === "completed"
    } : null });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load playback progress.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
