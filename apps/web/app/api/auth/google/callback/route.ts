import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { exchangeGoogleCode } from "@/lib/oauth/google";
import { OAuthError, appBaseUrl } from "@/lib/oauth/providers";
import { upsertOAuthConnection } from "@/lib/oauth/persist";

// GET /api/auth/google/callback — recibe el code, lo intercambia por
// tokens, los cifra y los guarda en professional_oauth_connections.

function settingsRedirect(query: string): NextResponse {
  return NextResponse.redirect(
    new URL(`/dashboard/settings?tab=apps&${query}`, appBaseUrl()),
  );
}

export async function GET(request: Request) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", appBaseUrl()));
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const state = searchParams.get("state");

  if (oauthError) {
    return settingsRedirect(`error=${encodeURIComponent(oauthError)}`);
  }
  if (!code) {
    return settingsRedirect("error=Falta%20el%20c%C3%B3digo%20de%20Google");
  }
  // `state` debe coincidir con el usuario que inició el flow (anti-CSRF).
  if (state && state !== user.id) {
    return settingsRedirect("error=Estado%20OAuth%20inv%C3%A1lido");
  }

  try {
    const tokens = await exchangeGoogleCode(code);
    const { error } = await upsertOAuthConnection(
      supabase,
      user.id,
      "google",
      tokens,
    );
    if (error) {
      return settingsRedirect(
        "error=No%20se%20pudo%20guardar%20(falta%20migraci%C3%B3n%200055)",
      );
    }
    return settingsRedirect("saved=1");
  } catch (err) {
    const message =
      err instanceof OAuthError
        ? err.message
        : "Error al vincular Google.";
    return settingsRedirect(`error=${encodeURIComponent(message)}`);
  }
}
