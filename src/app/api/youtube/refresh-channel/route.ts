import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { channelResponseError } from "@/lib/youtube/api";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to refresh your channel." }, { status: 401 });
    const body = await request.json() as { channelId?: string };
    const channelId = body.channelId?.trim() ?? "";
    if (!channelId) return NextResponse.json({ error: "A saved channel ID is required." }, { status: 400 });
    const { data: channel, error } = await supabase.from("channels").select("youtube_channel_id").eq("id", channelId).eq("user_id", user.id).maybeSingle();
    if (error) throw error;
    if (!channel) return NextResponse.json({ error: "Channel not found in your account." }, { status: 404 });
    const response = await fetch(new URL("/api/youtube/fetch-channel", request.url), {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie: request.headers.get("cookie") ?? "" },
      body: JSON.stringify({ channelId: channel.youtube_channel_id }),
      cache: "no-store"
    });
    const payload = await response.json() as { error?: string; channel?: unknown; syncedVideos?: number };
    return NextResponse.json(payload, { status: response.status });
  } catch (error) {
    return channelResponseError(error);
  }
}
