import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

async function getContext(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!token) return { response: NextResponse.json({ error: "Sign in to manage X." }, { status: 401 }) };
  if (!supabaseUrl || !anonKey || !serviceKey) return { response: NextResponse.json({ error: "Supabase server configuration is incomplete." }, { status: 503 }) };

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return { response: NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 }) };
  const { data: business, error } = await userClient.from("businesses").select("id").eq("owner_user_id", user.id).maybeSingle();
  if (error) return { response: NextResponse.json({ error: "Could not load your business profile." }, { status: 400 }) };
  if (!business) return { response: NextResponse.json({ connected: false, username: null }) };
  const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  return { admin, businessId: business.id };
}

export async function GET(request: Request) {
  const context = await getContext(request);
  if ("response" in context) return context.response;
  const { data, error } = await context.admin.from("x_connections").select("x_username,token_expires_at").eq("business_id", context.businessId).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not check X connection status. Apply migration 006." }, { status: 503 });
  return NextResponse.json({ connected: Boolean(data), username: data?.x_username || null, expiresAt: data?.token_expires_at || null });
}

export async function DELETE(request: Request) {
  const context = await getContext(request);
  if ("response" in context) return context.response;
  const { error } = await context.admin.from("x_connections").delete().eq("business_id", context.businessId);
  if (error) return NextResponse.json({ error: "Could not disconnect X." }, { status: 500 });
  return NextResponse.json({ connected: false });
}
