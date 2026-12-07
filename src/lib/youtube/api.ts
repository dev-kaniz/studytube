import { NextResponse } from "next/server";

export type YouTubeChannel = {
  id: string;
  snippet: { title: string; description: string; customUrl?: string; country?: string; thumbnails?: { high?: { url: string }; medium?: { url: string }; default?: { url: string } } };
  statistics?: { subscriberCount?: string; videoCount?: string; viewCount?: string; hiddenSubscriberCount?: boolean };
  contentDetails?: { relatedPlaylists?: { uploads?: string } };
};

export type YouTubePlaylist = {
  id: string;
  snippet: { title: string; description?: string; thumbnails?: { high?: { url: string }; medium?: { url: string }; default?: { url: string } } };
  contentDetails?: { itemCount?: number };
};

export type YouTubeVideo = {
  id: string;
  snippet: { title: string; description: string; channelId: string; publishedAt?: string; thumbnails?: { high?: { url: string }; medium?: { url: string }; default?: { url: string } }; tags?: string[]; liveBroadcastContent?: "none" | "live" | "upcoming" };
  contentDetails?: { duration?: string };
  statistics?: { viewCount?: string; likeCount?: string; commentCount?: string };
  liveStreamingDetails?: { actualStartTime?: string; actualEndTime?: string; scheduledStartTime?: string };
};

type ApiErrorPayload = { error?: { message?: string; errors?: Array<{ reason?: string }> } };
const API_BASE = "https://www.googleapis.com/youtube/v3";

export function getYouTubeApiKey(): string | null {
  return process.env.YOUTUBE_API_KEY?.trim() || null;
}

export function parseChannelInput(input: string): { kind: "id" | "handle" | "username" | "custom"; value: string } | null {
  const value = input.trim();
  if (!value || value.length > 300) return null;
  if (/^UC[a-zA-Z0-9_-]{22}$/.test(value)) return { kind: "id", value };
  if (/^@?[a-zA-Z0-9._-]{3,100}$/.test(value) && !value.includes(".")) {
    return value.startsWith("@") ? { kind: "handle", value: value.slice(1) } : { kind: "handle", value };
  }
  try {
    const url = new URL(value.startsWith("http") ? value : "https://" + value);
    if (!/(^|\.)youtube\.com$/i.test(url.hostname) && !/(^|\.)youtube-nocookie\.com$/i.test(url.hostname)) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (!parts.length) return null;
    if (parts[0].startsWith("@")) return { kind: "handle", value: parts[0].slice(1) };
    if (parts[0] === "channel" && parts[1] && /^UC[a-zA-Z0-9_-]{22}$/.test(parts[1])) return { kind: "id", value: parts[1] };
    if (parts[0] === "user" && parts[1]) return { kind: "username", value: parts[1] };
    if (parts[0] === "c" && parts[1]) return { kind: "custom", value: parts[1] };
    return null;
  } catch {
    return null;
  }
}

export function parseIsoDuration(value: string | undefined): number | null {
  if (!value) return null;
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

export function classifyVideo(video: YouTubeVideo): "video" | "short" | "live" | "upcoming" | "past_live" {
  const broadcast = video.snippet.liveBroadcastContent;
  if (broadcast === "live") return "live";
  if (broadcast === "upcoming") return "upcoming";
  if (video.liveStreamingDetails?.actualStartTime) return "past_live";
  const duration = parseIsoDuration(video.contentDetails?.duration);
  return duration !== null && duration <= 180 ? "short" : "video";
}

async function youtubeGet<T>(resource: string, params: Record<string, string>, revalidate = 900): Promise<T> {
  const key = getYouTubeApiKey();
  if (!key) throw new Error("YouTube API is not configured. Add YOUTUBE_API_KEY to your environment.");
  const query = new URLSearchParams({ ...params, key });
  const response = await fetch(API_BASE + "/" + resource + "?" + query.toString(), {
    next: { revalidate },
    headers: { Accept: "application/json" }
  });
  const payload = await response.json() as T & ApiErrorPayload;
  if (!response.ok) {
    const reason = payload.error?.errors?.[0]?.reason;
    if (response.status === 403 && (reason === "quotaExceeded" || reason === "dailyLimitExceeded")) {
      throw new Error("YouTube API daily quota has been reached. Please try again tomorrow.");
    }
    throw new Error(payload.error?.message ?? "YouTube API request failed (" + response.status + ").");
  }
  return payload;
}

export async function resolveYouTubeChannel(input: string): Promise<YouTubeChannel> {
  const parsed = parseChannelInput(input);
  if (!parsed) throw new Error("Enter a valid YouTube channel URL, @handle, or channel ID.");
  const params: Record<string, string> = { part: "snippet,statistics,contentDetails", maxResults: "1" };
  if (parsed.kind === "id") params.id = parsed.value;
  if (parsed.kind === "handle") params.forHandle = parsed.value;
  if (parsed.kind === "username") params.forUsername = parsed.value;
  if (parsed.kind === "custom") {
    const search = await youtubeGet<{ items?: Array<{ id?: { channelId?: string } }> }>("search", {
      part: "snippet", type: "channel", q: parsed.value, maxResults: "5"
    }, 3600);
    const channelId = search.items?.[0]?.id?.channelId;
    if (!channelId) throw new Error("No channel was found for that custom URL.");
    params.id = channelId;
  }
  const result = await youtubeGet<{ items?: YouTubeChannel[] }>("channels", params);
  const channel = result.items?.[0];
  if (!channel) throw new Error("YouTube channel not found. Check the URL or handle.");
  return channel;
}

export async function getChannelPlaylists(channelId: string, maxResults = 50): Promise<YouTubePlaylist[]> {
  const result = await youtubeGet<{ items?: YouTubePlaylist[] }>("playlists", {
    part: "snippet,contentDetails",
    channelId,
    maxResults: String(Math.min(Math.max(maxResults, 1), 50))
  });
  return result.items ?? [];
}

export async function getPlaylistDetails(playlistId: string): Promise<YouTubePlaylist> {
  const result = await youtubeGet<{ items?: YouTubePlaylist[] }>("playlists", {
    part: "snippet,contentDetails",
    id: playlistId,
    maxResults: "1"
  });
  const playlist = result.items?.[0];
  if (!playlist) throw new Error("YouTube playlist not found or it is private.");
  return playlist;
}

export async function getPlaylistVideos(playlistId: string, maxResults = 50): Promise<YouTubeVideo[]> {
  const playlist = await youtubeGet<{ items?: Array<{ contentDetails?: { videoId?: string } }> }>("playlistItems", {
    part: "contentDetails",
    playlistId,
    maxResults: String(Math.min(Math.max(maxResults, 1), 50))
  });
  const ids = (playlist.items ?? []).map(item => item.contentDetails?.videoId).filter((id): id is string => Boolean(id));
  if (!ids.length) return [];
  const details = await youtubeGet<{ items?: YouTubeVideo[] }>("videos", {
    part: "snippet,contentDetails,statistics,liveStreamingDetails",
    id: ids.join(",")
  });
  const byId = new Map((details.items ?? []).map(video => [video.id, video]));
  return ids.map(id => byId.get(id)).filter((video): video is YouTubeVideo => Boolean(video));
}

export async function getYouTubeVideo(videoId: string): Promise<YouTubeVideo> {
  const result = await youtubeGet<{ items?: YouTubeVideo[] }>("videos", {
    part: "snippet,contentDetails,statistics,liveStreamingDetails",
    id: videoId
  });
  const video = result.items?.[0];
  if (!video) throw new Error("YouTube video not found or it is unavailable.");
  return video;
}

export function parseYouTubeSource(input: string): { type: "playlist"; id: string } | { type: "video"; id: string } | null {
  const value = input.trim();
  if (!value || value.length > 500) return null;
  try {
    const url = new URL(value.startsWith("http") ? value : "https://" + value);
    const host = url.hostname.toLowerCase().replace(/^www\./, "").replace(/^m\./, "");
    if (host !== "youtube.com" && host !== "youtu.be" && host !== "youtube-nocookie.com") return null;
    const playlistId = url.searchParams.get("list");
    if (playlistId && /^[A-Za-z0-9_-]{10,80}$/.test(playlistId)) return { type: "playlist", id: playlistId };
    const pathSegments = url.pathname.split("/").filter(Boolean);
    const videoId = host === "youtu.be" ? pathSegments[0] : url.searchParams.get("v") ?? pathSegments[pathSegments.length - 1];
    if (videoId && /^[A-Za-z0-9_-]{11}$/.test(videoId)) return { type: "video", id: videoId };
    return null;
  } catch {
    if (/^[A-Za-z0-9_-]{11}$/.test(value)) return { type: "video", id: value };
    return null;
  }
}

export async function getChannelVideosPage(
  uploadsPlaylistId: string,
  pageToken?: string | null,
  maxResults = 50
): Promise<{ videos: YouTubeVideo[]; nextPageToken: string | null }> {
  const playlist = await youtubeGet<{ items?: Array<{ contentDetails?: { videoId?: string } }>; nextPageToken?: string }>("playlistItems", {
    part: "contentDetails",
    playlistId: uploadsPlaylistId,
    maxResults: String(Math.min(Math.max(maxResults, 1), 50)),
    ...(pageToken ? { pageToken } : {})
  });
  const ids = (playlist.items ?? []).map(item => item.contentDetails?.videoId).filter((id): id is string => Boolean(id));
  if (!ids.length) return { videos: [], nextPageToken: playlist.nextPageToken ?? null };
  const details = await youtubeGet<{ items?: YouTubeVideo[] }>("videos", {
    part: "snippet,contentDetails,statistics,liveStreamingDetails", id: ids.join(",")
  });
  const byId = new Map((details.items ?? []).map(video => [video.id, video]));
  return {
    videos: ids.map(id => byId.get(id)).filter((video): video is YouTubeVideo => Boolean(video)),
    nextPageToken: playlist.nextPageToken ?? null
  };
}

export async function getChannelVideos(uploadsPlaylistId: string, maxResults = 50): Promise<YouTubeVideo[]> {
  return (await getChannelVideosPage(uploadsPlaylistId, null, maxResults)).videos;
}

export function channelResponseError(error: unknown) {
  const message = error instanceof Error ? error.message : "Unexpected YouTube API error.";
  const status = message.includes("not configured") ? 503 : message.includes("not found") || message.includes("not found") ? 404 : message.includes("quota") ? 429 : 400;
  return NextResponse.json({ error: message }, { status });
}
