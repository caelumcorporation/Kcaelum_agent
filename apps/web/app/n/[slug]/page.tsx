import Link from "next/link";
import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  CalendarCheck,
  CheckCircle2,
  MapPin,
  ShieldCheck,
} from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

import { bookAppointmentBySlug } from "./actions";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { slug } = await params;
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: prof } = await supabase
    .rpc("find_professional_by_slug", { slug })
    .maybeSingle<{
      full_name: string;
      specialty: string | null;
      bio: string | null;
      city: string | null;
      country: string | null;
    }>();

  if (!prof) {
    return {
      title: "Profesional no encontrado",
      robots: { index: false, follow: false },
    };
  }

  const title = `${prof.full_name} — Reserva tu cita`;
  const where = [prof.city, prof.country].filter(Boolean).join(", ");
  const description =
    prof.bio ??
    `${prof.full_name} (${prof.specialty ?? "nutricionista"}) en ${where || "Perú"}. Reserva tu consulta online.`;

  return {
    title,
    description,
    openGraph: {
      type: "profile",
      title,
      description,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}
type SearchParams = Promise<{
  error?: string;
  reserved?: string;
  slot?: string;
  pick?: string;
}>;

type PublicProfile = {
  id: string;
  full_name: string;
  specialty: string | null;
  avatar_url: string | null;
  bio: string | null;
  country: string | null;
  city: string | null;
  public_slug: string;
};

type Slot = {
  slot_at: string;
  duration_minutes: number;
};

const SPECIALTY_LABEL: Record<string, string> = {
  nutricionista: "Nutricionista",
  entrenador: "Entrenador personal",
  nutricionista_deportivo: "Nutricionista deportivo",
  ambos: "Nutricionista y entrenador",
};

export default async function PublicProfessionalPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const { error, reserved, slot: reservedSlot, pick } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: rawProfile, error: profileError } = await supabase
    .rpc("find_professional_by_slug", { slug })
    .maybeSingle();

  if (profileError || !rawProfile) {
    notFound();
  }

  const profile = rawProfile as unknown as PublicProfile;

  const { data: rawSlots } = await supabase.rpc("find_available_slots", {
    p_slug: slug,
    p_days_ahead: 14,
  });

  const slots = ((rawSlots ?? []) as unknown as Slot[]).slice(0, 60);

  const slotsByDate = new Map<string, Slot[]>();
  slots.forEach((s) => {
    const key = new Date(s.slot_at).toISOString().slice(0, 10);
    const arr = slotsByDate.get(key) ?? [];
    arr.push(s);
    slotsByDate.set(key, arr);
  });

  async function bookAction(formData: FormData) {
    "use server";
    await bookAppointmentBySlug(slug, formData);
  }

  return (
    <div className="flex min-h-screen flex-col bg-secondary">
      <header className="w-full border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Kcaelum
          </Link>
          <Link
            href="/signup"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            ¿Eres nutricionista?
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        {reserved && (
          <div className="mb-6 flex items-start gap-3 rounded-md border border-primary/30 bg-accent p-4 text-sm text-accent-foreground">
            <CheckCircle2
              className="mt-0.5 size-5 shrink-0"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Reserva confirmada</p>
              {reservedSlot && (
                <p className="mt-1">
                  Te esperamos el {formatSlotLong(reservedSlot)}. Recibirás un
                  correo con los detalles.
                </p>
              )}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <section className="lg:col-span-2 space-y-6">
            <div className="rounded-lg border border-border bg-background p-8">
              <div className="flex items-center gap-2 text-sm font-medium text-accent-foreground">
                <ShieldCheck className="size-4" aria-hidden="true" />
                Profesional verificado
              </div>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                {profile.full_name}
              </h1>
              <p className="mt-1 text-base text-muted-foreground">
                {SPECIALTY_LABEL[profile.specialty as string] ??
                  profile.specialty}
              </p>
              {(profile.city || profile.country) && (
                <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <MapPin className="size-4" aria-hidden="true" />
                  {[profile.city, profile.country].filter(Boolean).join(", ")}
                </p>
              )}
              {profile.bio && (
                <p className="mt-6 leading-relaxed text-foreground">
                  {profile.bio}
                </p>
              )}
            </div>

            <div className="rounded-lg border border-border bg-background p-6">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Próximos horarios disponibles
              </h2>
              {slotsByDate.size === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  No hay horarios disponibles en los próximos 14 días.
                  Contáctalo por WhatsApp para coordinar una cita.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  {Array.from(slotsByDate.entries())
                    .slice(0, 7)
                    .map(([day, daySlots]) => (
                      <div key={day}>
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {formatDayLong(day)}
                        </p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {daySlots.map((s) => {
                            const isPicked = pick === s.slot_at;
                            return (
                              <Link
                                key={s.slot_at}
                                href={{
                                  pathname: `/n/${slug}`,
                                  query: { pick: s.slot_at },
                                }}
                                replace
                                scroll={false}
                                className={cn(
                                  "rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-150",
                                  isPicked
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-border bg-background text-foreground hover:bg-secondary",
                                )}
                              >
                                {formatSlotTime(s.slot_at)}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </section>

          <aside>
            <div className="rounded-lg border border-border bg-background p-6">
              <h2 className="text-base font-semibold tracking-tight text-foreground">
                Reserva tu cita
              </h2>
              {pick ? (
                <>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Has seleccionado{" "}
                    <span className="font-medium text-foreground">
                      {formatSlotLong(pick)}
                    </span>
                    .
                  </p>
                  <form action={bookAction} className="mt-5 space-y-3">
                    <input type="hidden" name="slot_at" value={pick} />
                    <Field label="Nombre completo" htmlFor="guest_name" required>
                      <Input id="guest_name" name="guest_name" required />
                    </Field>
                    <Field label="Correo" htmlFor="guest_email" required>
                      <Input
                        id="guest_email"
                        name="guest_email"
                        type="email"
                        required
                      />
                    </Field>
                    <Field label="WhatsApp / teléfono" htmlFor="guest_phone">
                      <Input
                        id="guest_phone"
                        name="guest_phone"
                        placeholder="+51 999 999 999"
                      />
                    </Field>
                    <Field label="Mensaje (opcional)" htmlFor="notes">
                      <Textarea id="notes" name="notes" rows={2} />
                    </Field>
                    {error && (
                      <p
                        role="alert"
                        className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                      >
                        {error}
                      </p>
                    )}
                    <Button type="submit" size="default" className="w-full">
                      Confirmar reserva
                    </Button>
                  </form>
                </>
              ) : (
                <p className="mt-3 text-sm text-muted-foreground">
                  Elige un horario de la lista para reservar.
                </p>
              )}
              <p className="mt-6 text-xs text-muted-foreground">
                Powered by{" "}
                <Link
                  href="/"
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Kcaelum
                </Link>
              </p>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarCheck className="size-3.5" aria-hidden="true" />
              Reservas online, sin llamadas.
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}

function formatDayLong(iso: string): string {
  return new Date(iso + "T12:00:00").toLocaleDateString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
function formatSlotTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("es-PE", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
function formatSlotLong(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}
