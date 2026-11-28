import { createClient } from "@supabase/supabase-js";
import cloudinaryPackage from "cloudinary";
import { NextResponse } from "next/server";
import { decryptXToken, encryptXToken, xApiRequest, xErrorMessage, xOAuthConfig } from "@/lib/x-integration";

export const maxDuration = 300;

const cloudinary = cloudinaryPackage.v2;
const MAX_VIDEO_BYTES = 256 * 1024 * 1024;
const CHUNK_BYTES = 4 * 1024 * 1024;

class PublishError extends Error {
  status: number;
  constructor(message: string, status = 502) { super(message); this.status = status; }
}

async function readXJson(response: Response, label: string) {
  let body: Record<string, unknown> = {};
  try { body = await response.json() as Record<string, unknown>; } catch { /* Some successful chunk requests return no JSON. */ }
  if (!response.ok) throw new PublishError(`${label}: ${xErrorMessage(body, `X returned HTTP ${response.status}.`)}`, response.status === 401 ? 409 : 502);
  return body;
}

async function getValidAccessToken(connection: Record<string, unknown>) {
  const expiresAt = new Date(String(connection.token_expires_at)).getTime();
  if (expiresAt > Date.now() + 60_000) return { accessToken: decryptXToken(String(connection.access_token_ciphertext)), refreshed: null, revoked: false };
  if (typeof connection.refresh_token_ciphertext !== "string") throw new PublishError("X authorization expired. Connect your X account again.", 409);

  let config: ReturnType<typeof xOAuthConfig>;
  try { config = xOAuthConfig(); } catch { throw new PublishError("X OAuth configuration is incomplete.", 503); }
  const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
  const refreshToken = decryptXToken(connection.refresh_token_ciphertext);
  const response = await fetch("https://api.x.com/2/oauth2/token", {
    method: "POST",
    headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: refreshToken }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    return { accessToken: "", refreshed: null, revoked: true };
  }
  const tokens = await response.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
  if (!tokens.access_token || !tokens.expires_in) throw new PublishError("X did not return refreshed credentials. Reconnect the account.", 409);
  return { accessToken: tokens.access_token, refreshed: tokens, revoked: false };
}

async function uploadVideo(accessToken: string, bytes: Buffer) {
  const initializeResponse = await xApiRequest("/2/media/upload/initialize", accessToken, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ media_type: "video/mp4", total_bytes: bytes.length, media_category: "tweet_video" }),
    signal: AbortSignal.timeout(45_000),
  });
  const initialized = await readXJson(initializeResponse, "X video initialization failed");
  const mediaId = (initialized.data as { id?: string } | undefined)?.id;
  if (!mediaId) throw new PublishError("X did not return a video upload ID.");

  for (let offset = 0, segmentIndex = 0; offset < bytes.length; offset += CHUNK_BYTES, segmentIndex += 1) {
    const form = new FormData();
    form.set("segment_index", String(segmentIndex));
    const chunk = new Uint8Array(bytes.subarray(offset, Math.min(offset + CHUNK_BYTES, bytes.length)));
    form.set("media", new Blob([chunk.buffer as ArrayBuffer], { type: "video/mp4" }), "campaign.mp4");
    const appendResponse = await xApiRequest(`/2/media/upload/${encodeURIComponent(mediaId)}/append`, accessToken, {
      method: "POST", body: form, signal: AbortSignal.timeout(90_000),
    });
    await readXJson(appendResponse, "X video upload failed");
  }

  const finalizeResponse = await xApiRequest(`/2/media/upload/${encodeURIComponent(mediaId)}/finalize`, accessToken, { method: "POST" });
  let finalized = await readXJson(finalizeResponse, "X could not finalize the video");
  let info = (finalized.data as { processing_info?: { state?: string; check_after_secs?: number; error?: { message?: string } } } | undefined)?.processing_info;
  const deadline = Date.now() + 240_000;
  while (info && info.state !== "succeeded") {
    if (info.state === "failed") throw new PublishError(info.error?.message || "X could not process this video.");
    if (Date.now() >= deadline) throw new PublishError("X is still processing the video. Try publishing again in a moment.", 504);
    const waitSeconds = Math.max(1, Math.min(info.check_after_secs || 2, 8));
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000));
    const statusUrl = `/2/media/upload?${new URLSearchParams({ command: "STATUS", media_id: mediaId })}`;
    const statusResponse = await xApiRequest(statusUrl, accessToken);
    finalized = await readXJson(statusResponse, "Could not check X video processing status");
    info = (finalized.data as { processing_info?: typeof info } | undefined)?.processing_info;
  }
  return mediaId;
}

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before publishing to X." }, { status: 401 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const cloudKey = process.env.CLOUDINARY_API_KEY;
  const cloudSecret = process.env.CLOUDINARY_API_SECRET;
  if (!supabaseUrl || !anonKey || !serviceKey || !cloudName || !cloudKey || !cloudSecret) {
    return NextResponse.json({ error: "Supabase or Cloudinary server configuration is incomplete." }, { status: 503 });
  }

  let body: { projectId?: unknown; language?: unknown; text?: unknown };
  try { body = await request.json() as typeof body; } catch { return NextResponse.json({ error: "Invalid publish request." }, { status: 400 }); }
  if (typeof body.projectId !== "string" || !/^[0-9a-f-]{36}$/i.test(body.projectId) || (body.language !== "en" && body.language !== "ta") || typeof body.text !== "string") {
    return NextResponse.json({ error: "Choose a valid project, caption language, and caption." }, { status: 400 });
  }
  const text = body.text.trim();
  if (!text || text.length > 1500) return NextResponse.json({ error: "Caption must contain 1 to 1,500 characters." }, { status: 400 });

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
  const { data: project, error: projectError } = await userClient.from("video_projects")
    .select("id,business_id,status,output_public_id,output_format,output_bytes")
    .eq("id", body.projectId).maybeSingle();
  if (projectError) return NextResponse.json({ error: "Could not load this video project." }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  if (project.status !== "rendered" || !project.output_public_id || project.output_format !== "mp4") {
    return NextResponse.json({ error: "Render this project as an MP4 before publishing it to X." }, { status: 409 });
  }
  if (Number(project.output_bytes || 0) > MAX_VIDEO_BYTES) return NextResponse.json({ error: "This rendered video exceeds the 256 MB publishing limit." }, { status: 413 });

  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: connection, error: connectionError } = await admin.from("x_connections").select("x_username,access_token_ciphertext,refresh_token_ciphertext,token_expires_at").eq("business_id", project.business_id).maybeSingle();
  if (connectionError) return NextResponse.json({ error: "X connection storage is not ready. Apply migration 006." }, { status: 503 });
  if (!connection) return NextResponse.json({ error: "Connect an X account before publishing." }, { status: 409 });

  try {
    const tokenState = await getValidAccessToken(connection);
    if (tokenState.revoked) {
      await admin.from("x_connections").delete().eq("business_id", project.business_id);
      throw new PublishError("X authorization expired. Connect your X account again.", 409);
    }
    const accessToken = tokenState.accessToken;
    if (tokenState.refreshed) {
      const refreshed = tokenState.refreshed;
      const { error } = await admin.from("x_connections").update({
        access_token_ciphertext: encryptXToken(refreshed.access_token!),
        refresh_token_ciphertext: refreshed.refresh_token ? encryptXToken(refreshed.refresh_token) : connection.refresh_token_ciphertext,
        token_expires_at: new Date(Date.now() + refreshed.expires_in! * 1000).toISOString(),
      }).eq("business_id", project.business_id);
      if (error) throw new PublishError("Could not securely update X authorization. Try again.", 500);
    }
    cloudinary.config({ cloud_name: cloudName, api_key: cloudKey, api_secret: cloudSecret, secure: true });
    const downloadUrl = cloudinary.utils.private_download_url(project.output_public_id, "mp4", {
      resource_type: "video", type: "authenticated", expires_at: Math.floor(Date.now() / 1000) + 600,
    });
    const videoResponse = await fetch(downloadUrl, { signal: AbortSignal.timeout(120_000) });
    if (!videoResponse.ok) throw new PublishError("Could not retrieve the rendered video from private storage.", 502);
    const media = Buffer.from(await videoResponse.arrayBuffer());
    if (!media.length || media.length > MAX_VIDEO_BYTES) throw new PublishError("Rendered video is empty or exceeds the 256 MB publishing limit.", 413);

    const mediaId = await uploadVideo(accessToken, media);
    const postResponse = await xApiRequest("/2/tweets", accessToken, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, media: { media_ids: [mediaId] } }),
      signal: AbortSignal.timeout(45_000),
    });
    const postResult = await readXJson(postResponse, "X could not publish this post");
    const postData = postResult.data as { id?: string; text?: string } | undefined;
    if (!postData?.id) throw new PublishError("X did not confirm the published post.");

    const { error: saveError } = await admin.from("x_posts").insert({
      business_id: project.business_id, project_id: project.id, language: body.language,
      x_username: connection.x_username, x_post_id: postData.id, post_text: postData.text || text,
    });
    if (!saveError) await admin.from("project_events").insert({ project_id: project.id, actor_user_id: user.id, event_type: "x_posted", details: { postId: postData.id, username: connection.x_username, language: body.language } });
    return NextResponse.json({ postId: postData.id, username: connection.x_username, historySaved: !saveError, url: `https://x.com/${encodeURIComponent(connection.x_username)}/status/${postData.id}` });
  } catch (error) {
    const message = error instanceof Error ? error.message : "X publishing failed. Try again.";
    const status = error instanceof PublishError ? error.status : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
