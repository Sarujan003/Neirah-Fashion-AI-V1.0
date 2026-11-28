import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { newPkceVerifier, pkceChallenge, signOAuthState, xOAuthConfig } from "@/lib/x-integration";

export async function POST(request: Request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ error: "Sign in before connecting X." }, { status: 401 });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) return NextResponse.json({ error: "Supabase configuration is incomplete." }, { status: 503 });

  let config: ReturnType<typeof xOAuthConfig>;
  try { config = xOAuthConfig(); } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "X OAuth configuration is incomplete." }, { status: 503 });
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: { user }, error: authError } = await userClient.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your session is invalid or expired." }, { status: 401 });
  const { data: business, error } = await userClient.from("businesses").select("id").eq("owner_user_id", user.id).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load your business profile." }, { status: 400 });
  if (!business) return NextResponse.json({ error: "Set up your business profile before connecting X." }, { status: 409 });

  const verifier = newPkceVerifier();
  const state = newPkceVerifier();
  let signedState: string;
  try {
    signedState = signOAuthState({ userId: user.id, businessId: business.id, state, verifier, expiresAt: Date.now() + 10 * 60_000 });
  } catch (stateError) {
    return NextResponse.json({ error: stateError instanceof Error ? stateError.message : "X security configuration is incomplete." }, { status: 503 });
  }

  const authorize = new URL("https://x.com/i/oauth2/authorize");
  authorize.search = new URLSearchParams({
    response_type: "code",
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: "tweet.read tweet.write users.read media.write offline.access",
    state,
    code_challenge: pkceChallenge(verifier),
    code_challenge_method: "S256",
  }).toString();

  const response = NextResponse.json({ authorizationUrl: authorize.toString() });
  response.cookies.set("neirah_x_oauth", signedState, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/x/callback",
    maxAge: 600,
  });
  return response;
}
