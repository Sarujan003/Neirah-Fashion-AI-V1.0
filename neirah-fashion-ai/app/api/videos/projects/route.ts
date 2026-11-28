import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type UploadConfirmation = {
  publicId?: unknown;
  version?: unknown;
  signature?: unknown;
  format?: unknown;
  bytes?: unknown;
  productId?: unknown;
  title?: unknown;
};

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before saving a video project." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!supabaseUrl || !supabaseKey || !cloudName || !apiSecret) {
    return NextResponse.json({ error: "Supabase or Cloudinary server configuration is incomplete." }, { status: 503 });
  }

  let payload: UploadConfirmation;
  try {
    payload = await request.json() as UploadConfirmation;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { publicId, version, signature, format, bytes, productId, title } = payload;
  if (typeof publicId !== "string" || typeof signature !== "string" || typeof version !== "number" || !Number.isInteger(version)
    || typeof format !== "string" || !/^[a-z0-9]{1,10}$/i.test(format)
    || typeof bytes !== "number" || !Number.isSafeInteger(bytes) || bytes <= 0
    || typeof productId !== "string" || !/^[0-9a-f-]{36}$/i.test(productId)
    || typeof title !== "string" || title.trim().length < 1 || title.trim().length > 160) {
    return NextResponse.json({ error: "Upload confirmation is missing valid video or product details." }, { status: 400 });
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });

  const expectedPrefix = `neirah/${user.id}/raw/`;
  if (!publicId.startsWith(expectedPrefix)) {
    return NextResponse.json({ error: "This uploaded video does not belong to your account." }, { status: 403 });
  }

  const expectedSignature = createHash("sha1")
    .update(`public_id=${publicId}&version=${version}${apiSecret}`)
    .digest();
  const receivedSignature = Buffer.from(signature, "hex");
  if (receivedSignature.length !== expectedSignature.length || !timingSafeEqual(receivedSignature, expectedSignature)) {
    return NextResponse.json({ error: "Cloudinary could not verify the uploaded asset." }, { status: 400 });
  }

  const { data: business, error: businessError } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_user_id", user.id)
    .maybeSingle();
  if (businessError) return NextResponse.json({ error: "Could not load your business profile." }, { status: 400 });
  if (!business) return NextResponse.json({ error: "Create your business profile before uploading a campaign." }, { status: 409 });

  const { data: product, error: productError } = await supabase
    .from("products")
    .select("id")
    .eq("id", productId)
    .eq("business_id", business.id)
    .eq("is_active", true)
    .maybeSingle();
  if (productError) return NextResponse.json({ error: "Could not verify the selected product." }, { status: 400 });
  if (!product) return NextResponse.json({ error: "Choose an active product from your business." }, { status: 400 });

  const { data: project, error: insertError } = await supabase
    .from("video_projects")
    .insert({
      business_id: business.id,
      product_id: product.id,
      title: title.trim(),
      source_public_id: publicId,
      source_resource_type: "video",
      source_format: format,
      source_bytes: bytes,
      status: "draft",
    })
    .select("id, title, status")
    .single();

  if (insertError) return NextResponse.json({ error: "Video uploaded, but the draft could not be saved. Please contact support before retrying the upload." }, { status: 400 });
  return NextResponse.json({ project }, { status: 201 });
}
