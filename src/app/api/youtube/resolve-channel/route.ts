import { NextRequest, NextResponse } from "next/server";
import { channelResponseError, resolveYouTubeChannel } from "@/lib/youtube/api";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to resolve a channel." }, { status: 401 });
    const body = await request.json() as { input?: string };
    const input = body.input?.trim() ?? "";
    if (!input || input.length > 300) return NextResponse.json({ error: "Provide a YouTube channel URL, handle, or channel ID." }, { status: 400 });
    const channel = await resolveYouTubeChannel(input);
    return NextResponse.json({
      channel: {
        id: channel.id,
        title: channel.snippet.title,
        description: channel.snippet.description,
        customUrl: channel.snippet.customUrl ?? null,
        thumbnail: channel.snippet.thumbnails?.high?.url ?? channel.snippet.thumbnails?.medium?.url ?? channel.snippet.thumbnails?.default?.url ?? "",
        country: channel.snippet.country ?? null,
        uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads ?? null,
        subscriberCount: channel.statistics?.hiddenSubscriberCount ? null : Number(channel.statistics?.subscriberCount ?? 0),
        videoCount: Number(channel.statistics?.videoCount ?? 0),
        viewCount: Number(channel.statistics?.viewCount ?? 0)
      }
    });
  } catch (error) {
    return channelResponseError(error);
  }
}
