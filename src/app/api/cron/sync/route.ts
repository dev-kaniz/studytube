import { NextRequest, NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { classifyVideo, getChannelVideos, resolveYouTubeChannel } from "@/lib/youtube/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authorization = request.headers.get("authorization");
  if (!secret || authorization !== "Bearer " + secret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Server database credentials are not configured." }, { status: 503 });
  }

  const supabase = createSupabaseClient<Database>(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const { data: channels, error: listError } = await supabase
    .from("channels")
    .select("id,user_id,youtube_channel_id")
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(10);
  if (listError) return NextResponse.json({ error: listError.message }, { status: 500 });

  let synced = 0;
  const failures: Array<{ channelId: string; error: string }> = [];
  for (const saved of channels ?? []) {
    try {
      const channel = await resolveYouTubeChannel(saved.youtube_channel_id);
      const { error: channelError } = await supabase.from("channels").update({
        title: channel.snippet.title,
        description: channel.snippet.description ?? "",
        custom_url: channel.snippet.customUrl ?? null,
        thumbnail_url: channel.snippet.thumbnails?.high?.url ?? channel.snippet.thumbnails?.medium?.url ?? channel.snippet.thumbnails?.default?.url ?? "",
        country: channel.snippet.country ?? null,
        uploads_playlist_id: channel.contentDetails?.relatedPlaylists?.uploads ?? null,
        subscriber_count: channel.statistics?.hiddenSubscriberCount ? null : numberOrNull(channel.statistics?.subscriberCount),
        video_count: numberOrNull(channel.statistics?.videoCount),
        view_count: numberOrNull(channel.statistics?.viewCount),
        last_synced_at: new Date().toISOString()
      }).eq("id", saved.id);
      if (channelError) throw channelError;

      const videos = channel.contentDetails?.relatedPlaylists?.uploads
        ? await getChannelVideos(channel.contentDetails.relatedPlaylists.uploads, 50)
        : [];
      if (videos.length) {
        const ids = videos.map(video => video.id);
        const { data: existingRows, error: existingError } = await supabase.from("videos")
          .select("youtube_video_id,is_saved").eq("user_id",saved.user_id).in("youtube_video_id",ids);
        if (existingError) throw existingError;
        const savedFlags = new Map((existingRows ?? []).map(row => [row.youtube_video_id,row.is_saved]));
        const rows = videos.map(video => ({
          user_id: saved.user_id,
          channel_id: saved.id,
          youtube_video_id: video.id,
          title: video.snippet.title,
          description: video.snippet.description ?? "",
          thumbnail_url: video.snippet.thumbnails?.high?.url ?? video.snippet.thumbnails?.medium?.url ?? video.snippet.thumbnails?.default?.url ?? "",
          published_at: video.snippet.publishedAt ?? null,
          duration_seconds: parseDuration(video.contentDetails?.duration),
          video_type: classifyVideo(video),
          view_count: numberOrNull(video.statistics?.viewCount),
          like_count: numberOrNull(video.statistics?.likeCount),
          comment_count: numberOrNull(video.statistics?.commentCount),
          tags: video.snippet.tags ?? [],
          is_saved: savedFlags.get(video.id) ?? false
        }));
        const { error: videosError } = await supabase.from("videos").upsert(rows, { onConflict: "user_id,youtube_video_id" });
        if (videosError) throw videosError;
      }
      synced += 1;
    } catch (error) {
      failures.push({ channelId: saved.youtube_channel_id, error: error instanceof Error ? error.message : "Sync failed." });
    }
  }
  return NextResponse.json({ processed: channels?.length ?? 0, synced, failures });
}

function numberOrNull(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDuration(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}
