import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type LogoConfirmation = { publicId?: unknown; version?: unknown; signature?: unknown; format?: unknown };

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before saving a logo." }, { status: 401 });
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!supabaseUrl || !supabaseKey || !serviceKey || !apiSecret) return NextResponse.json({ error: "Supabase or Cloudinary server configuration is incomplete." }, { status: 503 });

  let payload: LogoConfirmation;
  try {
    payload = await request.json() as LogoConfirmation;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const { publicId, version, signature, format } = payload;
  if (typeof publicId !== "string" || typeof version !== "number" || !Number.isInteger(version)
    || typeof signature !== "string" || typeof format !== "string" || !/^(png|jpe?g|webp)$/i.test(format)) {
    return NextResponse.json({ error: "Logo upload metadata is invalid." }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
  if (!publicId.startsWith(`neirah/${user.id}/brand/`)) return NextResponse.json({ error: "This logo does not belong to your account." }, { status: 403 });

  const expected = createHash("sha1").update(`public_id=${publicId}&version=${version}${apiSecret}`).digest();
  const actual = Buffer.from(signature, "hex");
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    return NextResponse.json({ error: "Cloudinary could not verify the logo asset." }, { status: 400 });
  }

  const serviceClient = createClient(supabaseUrl, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: business, error: businessError } = await serviceClient
    .from("businesses")
    .update({ logo_public_id: publicId, logo_format: format.toLowerCase() })
    .eq("owner_user_id", user.id)
    .select("id")
    .maybeSingle();
  if (businessError) return NextResponse.json({ error: "Could not save the business logo. Confirm migration 002 has been applied." }, { status: 400 });
  if (!business) return NextResponse.json({ error: "Create your business profile before adding a logo." }, { status: 409 });
  return NextResponse.json({ success: true }, { status: 200 });
}
