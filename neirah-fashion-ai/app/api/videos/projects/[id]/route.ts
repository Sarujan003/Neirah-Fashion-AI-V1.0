import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import cloudinaryPackage from "cloudinary";

const cloudinary = cloudinaryPackage.v2;

const deletableStatuses = ["draft", "queued", "rendered", "failed", "needs_changes", "approved"];

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before deleting a project." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!supabaseUrl || !anonKey || !serviceKey) {
    return NextResponse.json({ error: "Supabase server configuration is incomplete." }, { status: 503 });
  }

  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "A valid project ID is required." }, { status: 400 });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  const { data: project, error: projectError } = await userClient
    .from("video_projects")
    .select("id, status, source_public_id, output_public_id, render_music_public_id")
    .eq("id", id)
    .maybeSingle();
  if (projectError) return NextResponse.json({ error: "Could not read the video project." }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  if (project.status === "processing") {
    return NextResponse.json({ error: "Stop the render before deleting this project." }, { status: 409 });
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: deleted, error: deleteError } = await serviceClient
    .from("video_projects")
    .delete()
    .eq("id", project.id)
    .in("status", deletableStatuses)
    .select("id")
    .maybeSingle();
  if (deleteError) return NextResponse.json({ error: "Could not delete this project." }, { status: 500 });
  if (!deleted) {
    return NextResponse.json({ error: "The project is being rendered. Stop the render before deleting it." }, { status: 409 });
  }

  if (cloudName && apiKey && apiSecret) {
    cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
    const publicIds = [project.source_public_id, project.output_public_id, project.render_music_public_id]
      .filter((value): value is string => Boolean(value));
    await Promise.all(publicIds.map(async (publicId) => {
      try {
        await cloudinary.uploader.destroy(publicId, { resource_type: "video", type: "authenticated", invalidate: true });
      } catch (error) {
        console.error(JSON.stringify({
          event: "project_media_cleanup_failed",
          projectId: project.id,
          publicId,
          message: error instanceof Error ? error.message : "Unknown cleanup error",
        }));
      }
    }));
  }

  return NextResponse.json({ ok: true });
}
