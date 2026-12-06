import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

type YouTubeThumbnail = { url: string; width?: number; height?: number };
type YouTubeSearchItem = {
  id: { kind: string; videoId?: string; channelId?: string; playlistId?: string };
  snippet: { title: string; description: string; channelTitle: string; publishedAt: string; thumbnails: { medium?: YouTubeThumbnail; high?: YouTubeThumbnail } };
};
type YouTubeSearchResponse = { items?: YouTubeSearchItem[]; nextPageToken?: string; error?: { message?: string; errors?: Array<{ reason?: string }> } };

export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to search YouTube." }, { status: 401 });

  const key = process.env.YOUTUBE_API_KEY;
  if (!key) return NextResponse.json({ error: "YouTube API is not configured. Add YOUTUBE_API_KEY in your deployment settings." }, { status: 503 });
  const query = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const pageToken = request.nextUrl.searchParams.get("pageToken");
  const type = request.nextUrl.searchParams.get("type") ?? "video";
  if (query.length < 2 || query.length > 100) return NextResponse.json({ error: "Enter a search term between 2 and 100 characters." }, { status: 400 });
  if (!["video", "channel", "playlist"].includes(type)) return NextResponse.json({ error: "Unsupported search type." }, { status: 400 });
  if (pageToken && !/^[a-zA-Z0-9_-]{1,500}$/.test(pageToken)) return NextResponse.json({ error: "Invalid page token." }, { status: 400 });

  try {
    const params = new URLSearchParams({ part: "snippet", q: query, type, maxResults: "18", key, safeSearch: "moderate" });
    if (pageToken) params.set("pageToken", pageToken);
    const response = await fetch("https://www.googleapis.com/youtube/v3/search?" + params.toString(), { next: { revalidate: 60 } });
    const payload = await response.json() as YouTubeSearchResponse;
    if (!response.ok) {
      const reason = payload.error?.errors?.[0]?.reason;
      const status = reason === "quotaExceeded" || reason === "dailyLimitExceeded" ? 429 : response.status;
      const message = status === 429 ? "YouTube API daily quota has been reached. Please try again tomorrow." : payload.error?.message ?? "YouTube search failed.";
      return NextResponse.json({ error: message }, { status });
    }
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
  } catch {
    return NextResponse.json({ error: "Could not reach YouTube. Check your connection and try again." }, { status: 502 });
  }
}
