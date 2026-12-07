import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { channelResponseError, getPlaylistDetails, getPlaylistVideos, getYouTubeVideo, parseYouTubeSource, classifyVideo, parseIsoDuration } from "@/lib/youtube/api";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to add a YouTube source." }, { status: 401 });
    const body = await request.json() as { input?: string };
    const source = parseYouTubeSource(body.input ?? "");
    if (!source) return NextResponse.json({ error: "Paste a valid YouTube video URL, youtu.be link, or playlist URL." }, { status: 400 });

    if (source.type === "video") {
      const video = await getYouTubeVideo(source.id);
      const { data: existing, error: lookupError } = await supabase.from("videos")
        .select("id,is_saved").eq("user_id", user.id).eq("youtube_video_id", video.id).maybeSingle();
      if (lookupError) throw lookupError;
      const row = {
        user_id: user.id,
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
        is_saved: true
      };
      const { error } = existing
        ? await supabase.from("videos").update(row).eq("id", existing.id).eq("user_id", user.id)
        : await supabase.from("videos").insert(row);
      if (error) throw error;
      return NextResponse.json({ type: "video", id: video.id, title: video.snippet.title, syncedVideos: 1 });
    }

    const playlist = await getPlaylistDetails(source.id);
    const { data: existingPlaylist, error: playlistLookupError } = await supabase.from("playlists")
      .select("id,is_saved,channel_id").eq("user_id", user.id).eq("youtube_playlist_id", playlist.id).maybeSingle();
    if (playlistLookupError) throw playlistLookupError;
    const { data: savedPlaylist, error: playlistError } = await supabase.from("playlists").upsert({
      user_id: user.id,
      channel_id: existingPlaylist?.channel_id ?? null,
      youtube_playlist_id: playlist.id,
      title: playlist.snippet.title,
      description: playlist.snippet.description ?? "",
      thumbnail_url: playlist.snippet.thumbnails?.high?.url ?? playlist.snippet.thumbnails?.medium?.url ?? playlist.snippet.thumbnails?.default?.url ?? "",
      item_count: playlist.contentDetails?.itemCount ?? 0,
      is_saved: true
    }, { onConflict: "user_id,youtube_playlist_id" }).select("id").single();
    if (playlistError) throw playlistError;

    const videos = await getPlaylistVideos(playlist.id, 50);
    if (videos.length) {
      const ids = videos.map(video => video.id);
      const { data: existingRows, error: existingError } = await supabase.from("videos")
        .select("youtube_video_id,is_saved,channel_id").eq("user_id", user.id).in("youtube_video_id", ids);
      if (existingError) throw existingError;
      const savedFlags = new Map((existingRows ?? []).map(row => [row.youtube_video_id, row]));
      const rows = videos.map((video, playlistPosition) => ({
        user_id: user.id,
        playlist_id: savedPlaylist.id,
        playlist_position: playlistPosition,
        channel_id: savedFlags.get(video.id)?.channel_id ?? null,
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
        is_saved: savedFlags.get(video.id)?.is_saved ?? false
      }));
      const { error } = await supabase.from("videos").upsert(rows, { onConflict: "user_id,youtube_video_id" });
      if (error) throw error;
    }
    return NextResponse.json({ type: "playlist", id: playlist.id, title: playlist.snippet.title, syncedVideos: videos.length });
  } catch (error) {
    return channelResponseError(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to view this playlist." }, { status: 401 });
    const playlistId = request.nextUrl.searchParams.get("id") ?? "";
    if (!/^[A-Za-z0-9_-]{10,80}$/.test(playlistId)) return NextResponse.json({ error: "Invalid YouTube playlist ID." }, { status: 400 });
    const { data: playlist, error: playlistError } = await supabase.from("playlists")
      .select("id,youtube_playlist_id,title,description,thumbnail_url,item_count,is_saved")
      .eq("user_id", user.id).eq("youtube_playlist_id", playlistId).maybeSingle();
    if (playlistError) throw playlistError;
    if (!playlist) return NextResponse.json({ error: "Playlist is not in your workspace. Add its YouTube URL first." }, { status: 404 });
    let { data: videos, error: videosError } = await supabase.from("videos")
      .select("id,youtube_video_id,title,description,thumbnail_url,published_at,duration_seconds,video_type,view_count,playlist_position")
      .eq("user_id", user.id).eq("playlist_id", playlist.id).order("playlist_position", { ascending: true, nullsFirst: false }).order("published_at", { ascending: false });
    if (videosError) throw videosError;
    if (!videos?.length) {
      const remoteVideos = await getPlaylistVideos(playlistId, 50);
      if (remoteVideos.length) {
        const ids = remoteVideos.map(video => video.id);
        const { data: existingRows, error: existingError } = await supabase.from("videos")
          .select("youtube_video_id,is_saved,channel_id").eq("user_id", user.id).in("youtube_video_id", ids);
        if (existingError) throw existingError;
        const existingMap = new Map((existingRows ?? []).map(row => [row.youtube_video_id, row]));
        const rows = remoteVideos.map((video, playlistPosition) => ({
          user_id: user.id,
          playlist_id: playlist.id,
          playlist_position: playlistPosition,
          channel_id: existingMap.get(video.id)?.channel_id ?? null,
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
        const { error: syncError } = await supabase.from("videos").upsert(rows, { onConflict: "user_id,youtube_video_id" });
        if (syncError) throw syncError;
        const refreshed = await supabase.from("videos")
          .select("id,youtube_video_id,title,description,thumbnail_url,published_at,duration_seconds,video_type,view_count,playlist_position")
          .eq("user_id", user.id).eq("playlist_id", playlist.id).order("playlist_position", { ascending: true, nullsFirst: false }).order("published_at", { ascending: false });
        if (refreshed.error) throw refreshed.error;
        videos = refreshed.data;
      }
    }
    return NextResponse.json({ playlist, videos: videos ?? [] });
  } catch (error) {
    return channelResponseError(error);
  }
}
