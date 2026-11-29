import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before queueing a render." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return NextResponse.json({ error: "Supabase server configuration is incomplete." }, { status: 503 });
  }

  let body: { projectId?: unknown; template?: unknown; accentColor?: unknown; textColor?: unknown; panelColor?: unknown; panelEnabled?: unknown; panelOpacity?: unknown; muteSourceAudio?: unknown; music?: unknown };
  try {
    body = await request.json() as { projectId?: unknown; template?: unknown; accentColor?: unknown; textColor?: unknown; panelColor?: unknown; panelEnabled?: unknown; panelOpacity?: unknown; muteSourceAudio?: unknown; music?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof body.projectId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.projectId)) {
    return NextResponse.json({ error: "A valid project ID is required." }, { status: 400 });
  }
  const templates = ["elegant", "luxury", "modern"] as const;
  const template = templates.find((key) => key === body.template) || "elegant";
  const accentColor = typeof body.accentColor === "string" && /^#[0-9a-f]{6}$/i.test(body.accentColor)
    ? body.accentColor.toLowerCase()
    : "#7654d6";
  const textColor = typeof body.textColor === "string" && /^#[0-9a-f]{6}$/i.test(body.textColor) ? body.textColor.toLowerCase() : "#ffffff";
  const panelColor = typeof body.panelColor === "string" && /^#[0-9a-f]{6}$/i.test(body.panelColor) ? body.panelColor.toLowerCase() : "#111820";
  const panelEnabled = typeof body.panelEnabled === "boolean" ? body.panelEnabled : true;
  const panelOpacity = typeof body.panelOpacity === "number" && Number.isInteger(body.panelOpacity) && body.panelOpacity >= 10 && body.panelOpacity <= 90 ? body.panelOpacity : 58;
  const muteSourceAudio = typeof body.muteSourceAudio === "boolean" ? body.muteSourceAudio : false;

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  const { data: project, error: projectError } = await userClient
    .from("video_projects")
    .select("id, status, source_public_id, render_music_public_id, render_music_format, render_music_bytes, render_music_name")
    .eq("id", body.projectId)
    .maybeSingle();
  if (projectError) return NextResponse.json({ error: "Could not read the video project." }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  if (!project.source_public_id) return NextResponse.json({ error: "This project has no source video." }, { status: 400 });
  if (project.status === "queued" || project.status === "processing") {
    return NextResponse.json({ error: "This video is already queued or rendering." }, { status: 409 });
  }
  if (project.status !== "draft" && project.status !== "failed" && project.status !== "rendered") {
    return NextResponse.json({ error: "Only draft, failed, or completed renders can be queued." }, { status: 409 });
  }

  let musicPublicId: string | null = null;
  let musicFormat: string | null = null;
  let musicBytes: number | null = null;
  let musicName: string | null = null;
  let musicVolume = 70;
  if (body.music !== null && body.music !== undefined) {
    if (!body.music || typeof body.music !== "object") return NextResponse.json({ error: "Invalid music track selection." }, { status: 400 });
    const music = body.music as Record<string, unknown>;
    if (typeof music.publicId !== "string" || !music.publicId.startsWith(`neirah/${user.id}/music/`)
      || typeof music.format !== "string" || !/^(mp3|wav|m4a|aac|ogg|flac)$/i.test(music.format)
      || typeof music.bytes !== "number" || !Number.isSafeInteger(music.bytes) || music.bytes <= 0 || music.bytes > 20 * 1024 * 1024
      || typeof music.name !== "string" || music.name.trim().length < 1 || music.name.length > 160
      || typeof music.volume !== "number" || !Number.isInteger(music.volume) || music.volume < 0 || music.volume > 100) {
      return NextResponse.json({ error: "Music must be MP3, WAV, M4A, AAC, OGG, or FLAC and no larger than 20 MB." }, { status: 400 });
    }
    const alreadySaved = project.render_music_public_id === music.publicId && project.render_music_format === music.format && Number(project.render_music_bytes) === music.bytes;
    if (!alreadySaved) {
      const version = music.version;
      const signature = music.signature;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      if (typeof version !== "number" || !Number.isInteger(version) || typeof signature !== "string" || !apiSecret) {
        return NextResponse.json({ error: "The uploaded music could not be verified. Upload it again." }, { status: 400 });
      }
      const expected = createHash("sha1").update(`public_id=${music.publicId}&version=${version}${apiSecret}`).digest();
      const received = Buffer.from(signature, "hex");
      if (received.length !== expected.length || !timingSafeEqual(received, expected)) return NextResponse.json({ error: "Cloudinary could not verify the music upload." }, { status: 400 });
    }
    musicPublicId = music.publicId;
    musicFormat = music.format;
    musicBytes = music.bytes;
    musicName = music.name.trim();
    musicVolume = music.volume;
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: queued, error: queueError } = await serviceClient
    .from("video_projects")
    .update({ status: "queued", cancel_requested: false, last_error: null, template_key: template, render_color: accentColor, render_text_color: textColor, render_panel_color: panelColor, render_panel_enabled: panelEnabled, render_panel_opacity: panelOpacity, render_music_public_id: musicPublicId, render_music_format: musicFormat, render_music_bytes: musicBytes, render_music_name: musicName, render_music_volume: musicVolume, render_mute_source_audio: muteSourceAudio })
    .eq("id", project.id)
    .eq("status", project.status)
    .select("id, status")
    .maybeSingle();
  if (queueError) return NextResponse.json({ error: "Could not queue this render." }, { status: 500 });
  if (!queued) return NextResponse.json({ error: "The project status changed. Refresh and try again." }, { status: 409 });

  await serviceClient.from("project_events").insert({
    project_id: project.id,
    actor_user_id: user.id,
    event_type: "render_queued",
    details: { template, accentColor, textColor, panelColor, panelEnabled, panelOpacity, music: Boolean(musicPublicId), musicVolume, muteSourceAudio },
  });

  return NextResponse.json({ project: queued }, { status: 202 });
}
