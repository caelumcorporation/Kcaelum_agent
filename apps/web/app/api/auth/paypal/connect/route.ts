import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { buildPaypalAuthUrl } from "@/lib/oauth/paypal";
import { OAuthError, appBaseUrl } from "@/lib/oauth/providers";

// GET /api/auth/paypal/connect — inicia el flow OAuth de PayPal.

export async function GET() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", appBaseUrl()));
  }

  try {
    return NextResponse.redirect(buildPaypalAuthUrl(user.id));
  } catch (err) {
    const message =
      err instanceof OAuthError
        ? err.message
        : "No se pudo iniciar la vinculación con PayPal.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
