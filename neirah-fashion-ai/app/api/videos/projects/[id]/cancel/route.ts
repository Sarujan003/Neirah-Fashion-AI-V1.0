import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before stopping a render." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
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
    .select("id, status, cancel_requested")
    .eq("id", id)
    .maybeSingle();
  if (projectError) return NextResponse.json({ error: "Could not read the video project." }, { status: 400 });
  if (!project) return NextResponse.json({ error: "Video project not found." }, { status: 404 });
  if (project.status !== "queued" && project.status !== "processing") {
    return NextResponse.json({ error: "Only queued or processing renders can be stopped." }, { status: 409 });
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  if (project.status === "queued") {
    const { data: stopped, error: stopError } = await serviceClient
      .from("video_projects")
      .update({ status: "draft", cancel_requested: false, last_error: null })
      .eq("id", project.id)
      .eq("status", "queued")
      .select("id, status")
      .maybeSingle();
    if (stopError) return NextResponse.json({ error: "Could not stop this queued render." }, { status: 500 });
    if (stopped) {
      await serviceClient.from("project_events").insert({
        project_id: project.id,
        actor_user_id: user.id,
        event_type: "render_cancelled",
        details: { previousStatus: "queued" },
      });
      return NextResponse.json({ status: stopped.status });
    }
    // The worker claimed the job between the read and update; fall through to processing cancellation.
  }

  if (project.cancel_requested) return NextResponse.json({ status: "processing" }, { status: 202 });

  const { data: stopping, error: stopError } = await serviceClient
    .from("video_projects")
    .update({ cancel_requested: true })
    .eq("id", project.id)
    .eq("status", "processing")
    .select("id, status")
    .maybeSingle();
  if (stopError) return NextResponse.json({ error: "Could not stop this render." }, { status: 500 });
  if (!stopping) return NextResponse.json({ error: "The project is no longer rendering. Refresh and try again." }, { status: 409 });

  return NextResponse.json({ status: "processing" }, { status: 202 });
}
