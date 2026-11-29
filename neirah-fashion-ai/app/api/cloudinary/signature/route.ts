import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: Request) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!cloudName || !apiKey || !apiSecret || !supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Cloudinary or Supabase server configuration is incomplete." }, { status: 503 });
  }

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before uploading." }, { status: 401 });

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  let assetType = "video";
  try {
    const body = await request.json() as { assetType?: unknown };
    if (body.assetType === "logo") assetType = "logo";
    else if (body.assetType === "music") assetType = "music";
    else if (body.assetType !== undefined && body.assetType !== "video") {
      return NextResponse.json({ error: "Unsupported asset type." }, { status: 400 });
    }
  } catch {
    // Existing video upload clients may send an empty body.
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const resourceType = assetType === "logo" ? "image" : "video";
  const folder = assetType === "logo" ? `neirah/${user.id}/brand` : assetType === "music" ? `neirah/${user.id}/music` : `neirah/${user.id}/raw`;
  const publicId = `${folder}/${randomUUID()}`;
  const signedParameters = { folder, public_id: publicId, timestamp, type: "authenticated" };
  const signatureBase = Object.entries(signedParameters)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
    .join("&");
  const signature = createHash("sha1").update(`${signatureBase}${apiSecret}`).digest("hex");

  return NextResponse.json({ cloudName, apiKey, timestamp, folder, publicId, type: "authenticated", resourceType, signature });
}
