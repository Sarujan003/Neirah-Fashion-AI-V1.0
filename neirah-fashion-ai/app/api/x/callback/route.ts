import { createClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { encryptXToken, verifyOAuthState, xApiRequest, xOAuthConfig } from "@/lib/x-integration";

function returnToProducts(request: NextRequest, status: string) {
  // X must return to the same hostname that started OAuth so the state cookie
  // remains available. Use the configured callback origin instead of a proxy's
  // possibly rewritten Host header when building the post-callback redirect.
  const callbackUrl = process.env.X_OAUTH_REDIRECT_URI;
  let origin = request.nextUrl.origin;
  if (callbackUrl) {
    try { origin = new URL(callbackUrl).origin; } catch { /* use request origin */ }
  }
  const target = new URL("/dashboard/products", origin);
  target.searchParams.set("x", status);
  const response = NextResponse.redirect(target);
  response.cookies.set("neirah_x_oauth", "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/x/callback", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const returnedState = request.nextUrl.searchParams.get("state");
  const signedState = request.cookies.get("neirah_x_oauth")?.value;
  if (!code || !returnedState) return returnToProducts(request, "connect-error");
  if (!signedState) {
    console.error(JSON.stringify({ event: "x_oauth_state_cookie_missing", callbackHost: request.nextUrl.hostname }));
    return returnToProducts(request, "state-error");
  }

  let oauthState: ReturnType<typeof verifyOAuthState>;
  try { oauthState = verifyOAuthState(signedState); } catch { return returnToProducts(request, "config-error"); }
  if (!oauthState || oauthState.state !== returnedState) return returnToProducts(request, "state-error");

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceKey) return returnToProducts(request, "config-error");

  let stage = "configuration";
  try {
    const config = xOAuthConfig();
    const basic = Buffer.from(`${config.clientId}:${config.clientSecret}`).toString("base64");
    stage = "token_exchange";
    const tokenResponse = await fetch("https://api.x.com/2/oauth2/token", {
      method: "POST",
      headers: { Authorization: `Basic ${basic}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: config.redirectUri, code_verifier: oauthState.verifier }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!tokenResponse.ok) {
      const errorBody = await tokenResponse.text();
      console.error(JSON.stringify({ event: "x_oauth_token_exchange_failed", status: tokenResponse.status, body: errorBody.slice(0, 1000) }));
      return returnToProducts(request, "token-error");
    }
    const tokenBody = await tokenResponse.json() as { access_token?: string; refresh_token?: string; expires_in?: number };
    if (!tokenBody.access_token || !tokenBody.expires_in) return returnToProducts(request, "token-error");

    stage = "profile_lookup";
    const profileResponse = await xApiRequest("/2/users/me?user.fields=username,name", tokenBody.access_token);
    if (!profileResponse.ok) {
      const errorBody = await profileResponse.text();
      console.error(JSON.stringify({ event: "x_oauth_profile_lookup_failed", status: profileResponse.status, body: errorBody.slice(0, 1000) }));
      return returnToProducts(request, "profile-error");
    }
    const profile = await profileResponse.json() as { data?: { id?: string; username?: string } };
    if (!profile.data?.id || !profile.data.username) return returnToProducts(request, "profile-error");

    stage = "connection_save";
    const admin = createClient(supabaseUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error: saveError } = await admin.from("x_connections").upsert({
      business_id: oauthState.businessId,
      x_user_id: profile.data.id,
      x_username: profile.data.username,
      access_token_ciphertext: encryptXToken(tokenBody.access_token),
      refresh_token_ciphertext: tokenBody.refresh_token ? encryptXToken(tokenBody.refresh_token) : null,
      token_expires_at: new Date(Date.now() + tokenBody.expires_in * 1000).toISOString(),
      connected_at: new Date().toISOString(),
    }, { onConflict: "business_id" });
    if (saveError) {
      console.error(JSON.stringify({ event: "x_oauth_connection_save_failed", code: saveError.code, message: saveError.message }));
      return returnToProducts(request, "save-error");
    }

    return returnToProducts(request, "connected");
  } catch (error) {
    console.error(JSON.stringify({ event: "x_oauth_callback_failed", stage, message: error instanceof Error ? error.message : "Unknown callback error" }));
    return returnToProducts(request, "connect-error");
  }
}
