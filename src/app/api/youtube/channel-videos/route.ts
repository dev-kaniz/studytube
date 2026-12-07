import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { channelResponseError, getChannelVideosPage, classifyVideo, parseIsoDuration } from "@/lib/youtube/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to load more channel videos." }, { status: 401 });

    const body = await request.json() as { channelId?: string; pageToken?: string | null };
    const channelId = body.channelId?.trim() ?? "";
    const pageToken = body.pageToken?.trim() ?? "";
    if (!/^[0-9a-f-]{36}$/i.test(channelId)) return NextResponse.json({ error: "A valid channel is required." }, { status: 400 });
    if (pageToken.length > 1000) return NextResponse.json({ error: "Invalid YouTube page token." }, { status: 400 });

    const { data: channel, error: channelError } = await supabase.from("channels")
      .select("id,uploads_playlist_id").eq("id", channelId).eq("user_id", user.id).maybeSingle();
    if (channelError) throw channelError;
    if (!channel?.uploads_playlist_id) return NextResponse.json({ error: "This channel has no public uploads playlist." }, { status: 404 });

    const page = await getChannelVideosPage(channel.uploads_playlist_id, pageToken || null, 50);
    if (page.videos.length) {
      const ids = page.videos.map(video => video.id);
      const { data: existingRows, error: existingError } = await supabase.from("videos")
        .select("youtube_video_id,is_saved,playlist_id,playlist_position").eq("user_id", user.id).in("youtube_video_id", ids);
      if (existingError) throw existingError;
      const existingMap = new Map((existingRows ?? []).map(row => [row.youtube_video_id, row]));
      const rows = page.videos.map(video => ({
        user_id: user.id,
        channel_id: channel.id,
        playlist_id: existingMap.get(video.id)?.playlist_id ?? null,
        playlist_position: existingMap.get(video.id)?.playlist_position ?? null,
        youtube_video_id: video.id,
        title: video.snippet.title,
        description: video.snippet.description ?? "",
        thumbnail_url: video.snippet.thumbnails?.high?.url ?? video.snippet.thumbnails?.medium?.url ?? video.snippet.thumbnails?.default?.url ?? "",
        published_at: video.snippet.publishedAt ?? null,
        duration_seconds: parseIsoDuration(video.contentDetails?.duration),
        video_type: classifyVideo(video),
        view_count: video.statistics?.viewCount ? Number(video.statistics.viewCount) : null,
        like_count: video.statistics?.likeCount ? Number(video.statistics.likeCount) : null,
        comment_count: video.statistics?.commentCount ? Number(video.statistics.commentCount) : null,
        tags: video.snippet.tags ?? [],
        is_saved: existingMap.get(video.id)?.is_saved ?? false
      }));
      const { error: upsertError } = await supabase.from("videos").upsert(rows, { onConflict: "user_id,youtube_video_id" });
      if (upsertError) throw upsertError;
    }

    return NextResponse.json({ syncedVideos: page.videos.length, nextPageToken: page.nextPageToken });
  } catch (error) {
    return channelResponseError(error);
  }
}
