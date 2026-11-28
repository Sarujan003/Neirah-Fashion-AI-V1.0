import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import cloudinaryPackage from "cloudinary";

const cloudinary = cloudinaryPackage.v2;

export async function GET(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in to preview this video." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!supabaseUrl || !anonKey || !cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: "Supabase or Cloudinary server configuration is incomplete." }, { status: 503 });
  }

  const projectId = new URL(request.url).searchParams.get("projectId");
  if (!projectId || !/^[0-9a-f-]{36}$/i.test(projectId)) {
    return NextResponse.json({ error: "A valid project ID is required." }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  const { data: project, error } = await supabase
    .from("video_projects")
    .select("output_public_id, output_format, status")
    .eq("id", projectId)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load the video project." }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  if (project.status !== "rendered" || !project.output_public_id || !project.output_format) {
    return NextResponse.json({ error: "This project has no completed render yet." }, { status: 409 });
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret, secure: true });
  const url = cloudinary.utils.private_download_url(project.output_public_id, project.output_format, {
    resource_type: "video",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
  return NextResponse.json({ url, expiresInSeconds: 300 });
}
