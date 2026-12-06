import { NextRequest, NextResponse } from "next/server";

type YouTubeThumbnail = { url: string; width?: number; height?: number };
type YouTubeSearchItem = {
  id: { kind: string; videoId?: string; channelId?: string; playlistId?: string };
  snippet: { title: string; description: string; channelTitle: string; publishedAt: string; thumbnails: { medium?: YouTubeThumbnail; high?: YouTubeThumbnail } };
};
type YouTubeSearchResponse = { items?: YouTubeSearchItem[]; nextPageToken?: string; error?: { message?: string } };

export async function GET(request: NextRequest) {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return NextResponse.json({ error: "YouTube API is not configured. Add YOUTUBE_API_KEY in your deployment settings." }, { status: 503 });
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const pageToken = request.nextUrl.searchParams.get("pageToken");
  const type = request.nextUrl.searchParams.get("type") ?? "video";
  if (query.length < 2 || query.length > 100) return NextResponse.json({ error: "Enter a search term between 2 and 100 characters." }, { status: 400 });
  if (!["video", "channel", "playlist"].includes(type)) return NextResponse.json({ error: "Unsupported search type." }, { status: 400 });
  const params = new URLSearchParams({ part: "snippet", q: query, type, maxResults: "18", key, safeSearch: "moderate" });
  if (pageToken) params.set("pageToken", pageToken);
  const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params.toString(), { next: { revalidate: 60 } });
  const payload = await response.json() as YouTubeSearchResponse;
  if (!response.ok) return NextResponse.json({ error: payload.error?.message ?? "YouTube search failed." }, { status: response.status });
  const items = (payload.items ?? []).map(item => ({
    id: item.id.videoId ?? item.id.channelId ?? item.id.playlistId ?? "",
    kind: item.id.kind,
    title: item.snippet.title,
    description: item.snippet.description,
    channelTitle: item.snippet.channelTitle,
    publishedAt: item.snippet.publishedAt,
    thumbnail: item.snippet.thumbnails.high?.url ?? item.snippet.thumbnails.medium?.url ?? ""
  }));
  return NextResponse.json({ items, nextPageToken: payload.nextPageToken ?? null });
}