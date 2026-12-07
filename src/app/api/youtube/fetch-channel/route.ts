import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { channelResponseError, getChannelVideosPage, getChannelPlaylists, resolveYouTubeChannel, classifyVideo } from "@/lib/youtube/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to add a channel." }, { status: 401 });
    const body = await request.json() as { input?: string; channelId?: string };
    const input = body.input?.trim() || body.channelId?.trim() || "";
    if (!input || input.length > 300) return NextResponse.json({ error: "Provide a channel URL, handle, or ID." }, { status: 400 });

    const channel = await resolveYouTubeChannel(input);
    const thumbnail = channel.snippet.thumbnails?.high?.url ?? channel.snippet.thumbnails?.medium?.url ?? channel.snippet.thumbnails?.default?.url ?? "";
    const { data: savedChannel, error: channelError } = await supabase.from("channels").upsert({
      user_id: user.id,
      youtube_channel_id: channel.id,
      title: channel.snippet.title,
      description: channel.snippet.description ?? "",
      custom_url: channel.snippet.customUrl ?? null,
      thumbnail_url: thumbnail,
      country: channel.snippet.country ?? null,
      uploads_playlist_id: channel.contentDetails?.relatedPlaylists?.uploads ?? null,
      subscriber_count: channel.statistics?.hiddenSubscriberCount ? null : Number(channel.statistics?.subscriberCount ?? 0),
      video_count: Number(channel.statistics?.videoCount ?? 0),
      view_count: Number(channel.statistics?.viewCount ?? 0),
      last_synced_at: new Date().toISOString()
    }, { onConflict: "user_id,youtube_channel_id" }).select("id,youtube_channel_id,title,description,custom_url,thumbnail_url,country,uploads_playlist_id,subscriber_count,video_count,view_count,last_synced_at").single();
    if (channelError) throw channelError;

    const channelVideoPage = channel.contentDetails?.relatedPlaylists?.uploads
      ? await getChannelVideosPage(channel.contentDetails.relatedPlaylists.uploads, null, 50)
      : { videos: [], nextPageToken: null };
    const videos = channelVideoPage.videos;
    if (videos.length) {
      const ids = videos.map(video => video.id);
      const { data: existingRows, error: existingError } = await supabase.from("videos")
        .select("youtube_video_id,is_saved,playlist_id,playlist_position").eq("user_id",user.id).in("youtube_video_id",ids);
      if (existingError) throw existingError;
      const savedFlags = new Map((existingRows ?? []).map(row => [row.youtube_video_id,row]));
      const rows = videos.map(video => ({
        user_id: user.id,
        channel_id: savedChannel.id,
        playlist_id: savedFlags.get(video.id)?.playlist_id ?? null,
        playlist_position: savedFlags.get(video.id)?.playlist_position ?? null,
        youtube_video_id: video.id,
        title: video.snippet.title,
        description: video.snippet.description ?? "",
        thumbnail_url: video.snippet.thumbnails?.high?.url ?? video.snippet.thumbnails?.medium?.url ?? video.snippet.thumbnails?.default?.url ?? "",
        published_at: video.snippet.publishedAt ?? null,
        duration_seconds: video.contentDetails?.duration ? parseDuration(video.contentDetails.duration) : null,
        video_type: classifyVideo(video),
        view_count: numberOrNull(video.statistics?.viewCount),
        like_count: numberOrNull(video.statistics?.likeCount),
        comment_count: numberOrNull(video.statistics?.commentCount),
        tags: video.snippet.tags ?? [],
        is_saved: savedFlags.get(video.id)?.is_saved ?? false
      }));
      const { error: videosError } = await supabase.from("videos").upsert(rows, { onConflict: "user_id,youtube_video_id" });
      if (videosError) throw videosError;
    }
    const channelPlaylists = await getChannelPlaylists(channel.id, 50);
    if (channelPlaylists.length) {
      const playlistIds = channelPlaylists.map(playlist => playlist.id);
      const { data: existingPlaylists, error: existingPlaylistsError } = await supabase.from("playlists")
        .select("youtube_playlist_id,is_saved").eq("user_id", user.id).in("youtube_playlist_id", playlistIds);
      if (existingPlaylistsError) throw existingPlaylistsError;
      const savedPlaylistFlags = new Map((existingPlaylists ?? []).map(row => [row.youtube_playlist_id,row.is_saved]));
      const playlistRows = channelPlaylists.map(playlist => ({
        user_id: user.id,
        channel_id: savedChannel.id,
        youtube_playlist_id: playlist.id,
        title: playlist.snippet.title,
        description: playlist.snippet.description ?? "",
        thumbnail_url: playlist.snippet.thumbnails?.high?.url ?? playlist.snippet.thumbnails?.medium?.url ?? playlist.snippet.thumbnails?.default?.url ?? "",
        item_count: playlist.contentDetails?.itemCount ?? 0,
        is_saved: savedPlaylistFlags.get(playlist.id) ?? false
      }));
      const { error: playlistsError } = await supabase.from("playlists").upsert(playlistRows, { onConflict: "user_id,youtube_playlist_id" });
      if (playlistsError) throw playlistsError;
    }
    return NextResponse.json({ channel: savedChannel, syncedVideos: videos.length, syncedPlaylists: channelPlaylists.length, nextPageToken: channelVideoPage.nextPageToken });
  } catch (error) {
    return channelResponseError(error);
  }
}

function numberOrNull(value: string | undefined): number | null {
  if (value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseDuration(value: string): number | null {
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}