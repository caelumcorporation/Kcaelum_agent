import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { buildZoomAuthUrl } from "@/lib/oauth/zoom";
import { OAuthError, appBaseUrl } from "@/lib/oauth/providers";

// GET /api/auth/zoom/connect — inicia el flow OAuth de Zoom.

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
    return NextResponse.redirect(buildZoomAuthUrl(user.id));
  } catch (err) {
    const message =
      err instanceof OAuthError
        ? err.message
        : "No se pudo iniciar la vinculación con Zoom.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
