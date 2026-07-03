import { NextResponse, type NextRequest } from "next/server";

// Verifica el header X-Service-Token contra DAILY_COACH_SERVICE_TOKEN.
//
// Uso desde un handler de Route Handler:
//
//   export async function POST(request: NextRequest) {
//     const denied = requireDailyCoachToken(request);
//     if (denied) return denied;
//     // ... lógica del endpoint
//   }
//
// Devuelve null si el token coincide, o un NextResponse de error si no.

export function requireDailyCoachToken(
  request: NextRequest,
): NextResponse | null {
  const expected = process.env.DAILY_COACH_SERVICE_TOKEN;
  if (!expected) {
    return NextResponse.json(
      { error: "service_misconfigured", detail: "DAILY_COACH_SERVICE_TOKEN no definido" },
      { status: 500 },
    );
  }

  const received = request.headers.get("x-service-token");
  if (!received) {
    return NextResponse.json(
      { error: "unauthorized", detail: "Falta header X-Service-Token" },
      { status: 401 },
    );
  }

  // Comparación constant-time para no filtrar el largo del token vía timing.
  if (!constantTimeEqual(received, expected)) {
    return NextResponse.json(
      { error: "forbidden", detail: "X-Service-Token inválido" },
      { status: 403 },
    );
  }

  return null;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
