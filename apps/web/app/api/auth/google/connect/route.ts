import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { createClient } from "@/lib/supabase/server";
import { buildGoogleAuthUrl } from "@/lib/oauth/google";
import { OAuthError } from "@/lib/oauth/providers";

// GET /api/auth/google/connect — inicia el flow OAuth de Google.
// Requiere sesión: el `state` lleva el id del nutri para el callback.

export async function GET() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(
      new URL("/login", process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"),
    );
  }

  try {
    const url = buildGoogleAuthUrl(user.id);
    return NextResponse.redirect(url);
  } catch (err) {
    const message =
      err instanceof OAuthError
        ? err.message
        : "No se pudo iniciar la vinculación con Google.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
