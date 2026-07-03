import { cookies } from "next/headers";
import { CheckCircle2, ExternalLink, Trash2 } from "lucide-react";

import { PageHeader } from "@/components/dashboard/page-header";
import { AccentColorPicker } from "@/components/dashboard/settings/accent-color-picker";
import {
  AnamnesisTemplatesManager,
  type AnamnesisTemplate,
} from "@/components/dashboard/settings/anamnesis-templates-manager";
import {
  CustomFieldsManager,
  type CustomFieldItem,
} from "@/components/dashboard/settings/custom-fields-manager";
import { ImageUploader } from "@/components/dashboard/settings/image-uploader";
import { FoodDatabasesPanel } from "@/components/dashboard/settings/food-databases-panel";
import { LinkedAccountsPanel } from "@/components/dashboard/settings/linked-accounts-panel";
import { BodyFatMethodPanel } from "@/components/dashboard/settings/body-fat-method-panel";
import { FfqPanel } from "@/components/dashboard/settings/ffq-panel";
import { ApiKeysPanel } from "@/components/dashboard/settings/api-keys-panel";
import {
  SettingsTabs,
  type SettingsTab,
} from "@/components/dashboard/settings/settings-tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { PhoneInput } from "@/components/ui/phone-input";
import { UrlSyncInput } from "@/components/dashboard/settings/url-sync-input";
import { ProfileLocationFields } from "@/components/dashboard/settings/profile-location-fields";
import { PublicLinkField } from "@/components/dashboard/settings/public-link-field";
import { createClient } from "@/lib/supabase/server";

import { updateProfile, autosaveProfile } from "./actions";
import { AutosaveForm } from "@/components/ui/autosave-form";
import {
  createAnamnesisTemplate,
  deleteAnamnesisTemplate,
  setDefaultAnamnesisTemplate,
  updateAnamnesisTemplate,
} from "./anamnesis-template-actions";
import { saveAvailability } from "./availability-actions";
import {
  createCustomField,
  deleteCustomField,
  reorderCustomField,
  updateCustomField,
} from "./custom-fields-actions";
import {
  addLocation,
  deleteLocation,
  updateBranding,
  autosaveBranding,
  updateLegal,
  updatePayments,
  updateWhatsappTemplate,
} from "./branding-actions";

type SearchParams = Promise<{ error?: string; saved?: string; tab?: string }>;

const WEEKDAYS = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
];

// ── Defaults tolerantes a migraciones no aplicadas (0028/0029) ───────
type Branding = {
  brand_name: string;
  logo_url: string;
  photo_url: string;
  accent_color: string;
  app_theme: string;
  display_font: string;
  default_video_app: string;
  default_followup_days: number;
  patient_language: string;
  legal_disclaimer: string;
  accepted_payment_methods: string[];
  consultation_pricing: {
    first: number;
    control: number;
    home: number;
    questionnaire: number;
  };
};

const BRANDING_DEFAULTS: Branding = {
  brand_name: "",
  logo_url: "",
  photo_url: "",
  accent_color: "#1F4E3D",
  app_theme: "cream",
  display_font: "big-shoulders",
  default_video_app: "meet",
  default_followup_days: 30,
  patient_language: "es",
  legal_disclaimer: "",
  accepted_payment_methods: ["cash", "yape", "plin"],
  consultation_pricing: { first: 150, control: 80, home: 200, questionnaire: 60 },
};

type LocationRow = {
  id: string;
  name: string;
  address: string | null;
  maps_url: string | null;
};

type WhatsappRow = {
  id: string;
  kind: string | null;
  name: string | null;
  body: string;
};

type QuestionnaireRow = {
  id: string;
  name: string;
  kind: string | null;
  section_count: number;
};

const PAYMENT_METHODS: { value: string; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "yape", label: "Yape" },
  { value: "plin", label: "Plin" },
  { value: "card", label: "Tarjeta" },
  { value: "transfer", label: "Transferencia" },
];

const QUESTIONNAIRE_KIND_LABEL: Record<string, string> = {
  first_consultation: "Primera consulta",
  follow_up: "Seguimiento",
  custom: "Personalizado",
};

const WHATSAPP_KIND_LABEL: Record<string, string> = {
  welcome: "Bienvenida",
  reminder: "Recordatorio",
  onboarding_link: "Link de cuestionario",
  plan_delivery: "Entrega de plan",
  followup: "Seguimiento",
  custom: "Personalizado",
};

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { error, saved, tab } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Query 1: campos EXISTENTES (siempre presentes). No incluye branding nuevo.
  const { data: profile } = await supabase
    .from("professionals")
    .select("*")
    .eq("id", user!.id)
    .maybeSingle();

  // Query 2: campos NUEVOS de branding (migraciones 0028/0029). Tolerante:
  // si las columnas no existen, Supabase devuelve error → usamos defaults.
  const branding: Branding = { ...BRANDING_DEFAULTS };
  const { data: brandingRow } = await supabase
    .from("professionals")
    .select(
      "brand_name, logo_url, photo_url, accent_color, app_theme, display_font, default_video_app, default_followup_days, patient_language, legal_disclaimer, accepted_payment_methods, consultation_pricing",
    )
    .eq("id", user!.id)
    .maybeSingle();

  if (brandingRow) {
    const r = brandingRow as unknown as Record<string, unknown>;
    branding.brand_name = typeof r.brand_name === "string" ? r.brand_name : "";
    branding.logo_url = typeof r.logo_url === "string" ? r.logo_url : "";
    branding.photo_url = typeof r.photo_url === "string" ? r.photo_url : "";
    branding.accent_color =
      typeof r.accent_color === "string" && r.accent_color
        ? r.accent_color
        : BRANDING_DEFAULTS.accent_color;
    branding.app_theme =
      typeof r.app_theme === "string" && r.app_theme
        ? r.app_theme
        : BRANDING_DEFAULTS.app_theme;
    branding.display_font =
      typeof r.display_font === "string" && r.display_font
        ? r.display_font
        : BRANDING_DEFAULTS.display_font;
    branding.default_video_app =
      typeof r.default_video_app === "string" && r.default_video_app
        ? r.default_video_app
        : BRANDING_DEFAULTS.default_video_app;
    branding.default_followup_days =
      typeof r.default_followup_days === "number"
        ? r.default_followup_days
        : BRANDING_DEFAULTS.default_followup_days;
    branding.patient_language =
      typeof r.patient_language === "string" && r.patient_language
        ? r.patient_language
        : BRANDING_DEFAULTS.patient_language;
    branding.legal_disclaimer =
      typeof r.legal_disclaimer === "string" ? r.legal_disclaimer : "";
    branding.accepted_payment_methods = Array.isArray(r.accepted_payment_methods)
      ? (r.accepted_payment_methods as unknown[]).filter(
          (m): m is string => typeof m === "string",
        )
      : BRANDING_DEFAULTS.accepted_payment_methods;
    const pricing = r.consultation_pricing;
    if (pricing && typeof pricing === "object") {
      const p = pricing as Record<string, unknown>;
      branding.consultation_pricing = {
        first:
          typeof p.first === "number"
            ? p.first
            : BRANDING_DEFAULTS.consultation_pricing.first,
        control:
          typeof p.control === "number"
            ? p.control
            : BRANDING_DEFAULTS.consultation_pricing.control,
        home:
          typeof p.home === "number"
            ? p.home
            : BRANDING_DEFAULTS.consultation_pricing.home,
        questionnaire:
          typeof p.questionnaire === "number"
            ? p.questionnaire
            : BRANDING_DEFAULTS.consultation_pricing.questionnaire,
      };
    }
  }

  // Disponibilidad (existente).
  const { data: availability } = await supabase
    .from("professional_availability")
    .select("weekday, start_time, end_time, slot_duration_minutes, active")
    .eq("professional_id", user!.id)
    .eq("active", true);

  const availabilityByDay = new Map<
    number,
    { start_time: string; end_time: string; slot_duration_minutes: number }
  >();
  (availability ?? []).forEach((a) =>
    availabilityByDay.set(a.weekday, {
      start_time: String(a.start_time).slice(0, 5),
      end_time: String(a.end_time).slice(0, 5),
      slot_duration_minutes: a.slot_duration_minutes,
    }),
  );
  const defaultSlotDuration = availability?.[0]?.slot_duration_minutes ?? 30;

  // Tablas NUEVAS (tolerantes): si hay error → lista vacía + nota de migración.
  const { data: locationsData, error: locationsErr } = await supabase
    .from("professional_locations")
    .select("id, name, address, maps_url")
    .eq("professional_id", user!.id)
    .order("created_at", { ascending: true });
  const locations: LocationRow[] = Array.isArray(locationsData)
    ? (locationsData as LocationRow[])
    : [];
  const locationsMissing = Boolean(locationsErr);

  const { data: whatsappData, error: whatsappErr } = await supabase
    .from("whatsapp_templates")
    .select("id, kind, name, body")
    .eq("professional_id", user!.id)
    .order("created_at", { ascending: true });
  const whatsappTemplates: WhatsappRow[] = Array.isArray(whatsappData)
    ? (whatsappData as WhatsappRow[])
    : [];
  const whatsappMissing = Boolean(whatsappErr);

  const { data: questionnaireData, error: questionnaireErr } = await supabase
    .from("questionnaire_templates")
    .select("id, name, kind, sections")
    .eq("professional_id", user!.id)
    .order("created_at", { ascending: true });
  const questionnaires: QuestionnaireRow[] = Array.isArray(questionnaireData)
    ? questionnaireData.map((q) => {
        const row = q as Record<string, unknown>;
        return {
          id: String(row.id),
          name: typeof row.name === "string" ? row.name : "Sin nombre",
          kind: typeof row.kind === "string" ? row.kind : null,
          section_count: Array.isArray(row.sections) ? row.sections.length : 0,
        };
      })
    : [];
  const questionnaireMissing = Boolean(questionnaireErr);

  // Plantillas de anamnesis (migración 0052). Tolerante.
  const { data: anamnesisData, error: anamnesisErr } = await supabase
    .from("anamnesis_templates")
    .select("id, name, kind, sections, is_default")
    .eq("professional_id", user!.id)
    .order("created_at", { ascending: true });
  const anamnesisTemplates: AnamnesisTemplate[] = Array.isArray(anamnesisData)
    ? anamnesisData.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id),
          name: typeof r.name === "string" ? r.name : "Sin nombre",
          kind: typeof r.kind === "string" ? r.kind : null,
          sections: Array.isArray(r.sections)
            ? (r.sections as unknown[]).map((s) => String(s))
            : [],
          is_default: Boolean(r.is_default),
        };
      })
    : [];
  const anamnesisMissing = Boolean(anamnesisErr);

  // Campos propios (migración 0064). Tolerante.
  const { data: customFieldsData, error: customFieldsErr } = await supabase
    .from("professional_custom_fields")
    .select(
      "id, name, field_type, options, applies_to, is_required, display_order",
    )
    .eq("professional_id", user!.id)
    .order("display_order", { ascending: true });
  const customFields: CustomFieldItem[] = Array.isArray(customFieldsData)
    ? customFieldsData.map((row) => {
        const r = row as Record<string, unknown>;
        return {
          id: String(r.id),
          name: typeof r.name === "string" ? r.name : "",
          fieldType: typeof r.field_type === "string" ? r.field_type : "text",
          options: Array.isArray(r.options)
            ? (r.options as unknown[]).map((o) => String(o))
            : null,
          appliesTo:
            typeof r.applies_to === "string" ? r.applies_to : "patient",
          isRequired: Boolean(r.is_required),
          displayOrder:
            typeof r.display_order === "number" ? r.display_order : 0,
        };
      })
    : [];
  const customFieldsMissing = Boolean(customFieldsErr);

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const publicLink = profile?.public_slug
    ? `${appUrl}/n/${profile.public_slug}`
    : null;

  const trialEndsAt = profile?.trial_ends_at
    ? new Date(profile.trial_ends_at)
    : null;
  const trialDaysLeft = trialEndsAt
    ? Math.max(
        0,
        Math.ceil((trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)),
      )
    : null;

  const savedNotice = saved ? <SavedNotice /> : null;
  const errorNotice = error ? <ErrorNotice message={error} /> : null;

  // ── Paneles ────────────────────────────────────────────────────────
  const tabs: SettingsTab[] = [
    {
      key: "marca",
      label: "Mi marca",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}

          <Panel
            eyebrow="Identidad visual"
            title="Mi marca"
            sub="Cómo se ve tu portal y los materiales que recibe el paciente."
          >
            <AutosaveForm
              action={updateBranding}
              autosaveAction={autosaveBranding}
              className="space-y-6"
            >
              {/* Las URLs viven en estos campos (ocultos por defecto): el
                  ImageUploader las escribe por id, y el <details> de abajo
                  permite editarlas a mano. Un único input por campo evita
                  nombres duplicados en el FormData. */}
              <input
                type="hidden"
                id="logo_url"
                name="logo_url"
                defaultValue={branding.logo_url}
              />
              <input
                type="hidden"
                id="photo_url"
                name="photo_url"
                defaultValue={branding.photo_url}
              />

              <div className="grid grid-cols-1 gap-x-6 gap-y-6 lg:grid-cols-[1.3fr_1fr]">
                {/* Columna identidad */}
                <div className="space-y-6">
                  <Field label="Nombre de marca" htmlFor="brand_name">
                    <Input
                      id="brand_name"
                      name="brand_name"
                      placeholder="Ej. KCAELUM Nutrition"
                      defaultValue={branding.brand_name}
                    />
                  </Field>

                  <AccentColorPicker defaultValue={branding.accent_color} />

                  <Field label="Tema del portal del paciente" htmlFor="">
                    <div className="flex flex-wrap gap-2.5">
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white">
                        <input
                          type="radio"
                          name="app_theme"
                          value="cream"
                          defaultChecked={branding.app_theme !== "dark"}
                          className="sr-only"
                        />
                        Crema (claro)
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2 text-sm text-ink has-[:checked]:border-ink has-[:checked]:bg-ink has-[:checked]:text-white">
                        <input
                          type="radio"
                          name="app_theme"
                          value="dark"
                          defaultChecked={branding.app_theme === "dark"}
                          className="sr-only"
                        />
                        Oscuro
                      </label>
                    </div>
                  </Field>

                  <Field label="Fuente de titulares" htmlFor="display_font">
                    <Select
                      id="display_font"
                      name="display_font"
                      defaultValue={branding.display_font}
                    >
                      <option value="big-shoulders">
                        Big Shoulders (condensada, fuerte)
                      </option>
                      <option value="fraunces">Fraunces (serif moderna)</option>
                      <option value="dm-serif">DM Serif (serif elegante)</option>
                      <option value="editorial-new">
                        Editorial New (serif editorial)
                      </option>
                    </Select>
                  </Field>
                </div>

                {/* Columna logo + vista previa */}
                <div className="space-y-6">
                  <Field label="Logo" htmlFor="">
                    <ImageUploader
                      targetInputId="logo_url"
                      kind="logo"
                      currentUrl={branding.logo_url || undefined}
                      brandName={branding.brand_name}
                    />
                  </Field>
                  <Field label="Tu foto" htmlFor="">
                    <ImageUploader
                      targetInputId="photo_url"
                      kind="photo"
                      currentUrl={branding.photo_url || undefined}
                      brandName={branding.brand_name}
                    />
                  </Field>
                </div>
              </div>

              <details className="text-xs text-ink-faint">
                <summary className="cursor-pointer select-none text-ink-muted hover:text-ink">
                  ¿Prefieres pegar una URL? Editar manualmente
                </summary>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <UrlSyncInput
                    targetInputId="logo_url"
                    defaultValue={branding.logo_url}
                    placeholder="https://…/logo.png"
                    ariaLabel="URL del logo"
                  />
                  <UrlSyncInput
                    targetInputId="photo_url"
                    defaultValue={branding.photo_url}
                    placeholder="https://…/foto.jpg"
                    ariaLabel="URL de la foto"
                  />
                </div>
                <p className="mt-2">
                  Pega la URL de una imagen ya alojada. Lo último que escribas o
                  subas es lo que se guarda.
                </p>
              </details>

            </AutosaveForm>
          </Panel>

          <Panel
            eyebrow="Datos profesionales"
            title="Perfil"
            sub="Aparecen en tu página pública y en los PDFs de los planes."
            index={1}
          >
            <AutosaveForm
              action={updateProfile}
              autosaveAction={autosaveProfile}
              className="space-y-4"
            >
              <input type="hidden" name="_tab" value="marca" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Nombre completo" htmlFor="full_name" required>
                  <Input
                    id="full_name"
                    name="full_name"
                    defaultValue={profile?.full_name ?? ""}
                    required
                  />
                </Field>
                <Field label="Especialidad" htmlFor="specialty">
                  <Select
                    id="specialty"
                    name="specialty"
                    defaultValue={profile?.specialty ?? "nutricionista"}
                  >
                    <option value="nutricionista">Nutricionista</option>
                    <option value="entrenador">Entrenador</option>
                    <option value="nutricionista_deportivo">
                      Nutricionista deportivo
                    </option>
                    <option value="ambos">Ambos</option>
                  </Select>
                </Field>
                <div className="space-y-2">
                  <Label htmlFor="whatsapp_number">WhatsApp</Label>
                  <PhoneInput
                    name="whatsapp_number"
                    defaultValue={profile?.whatsapp_number ?? ""}
                    defaultCountry={(profile?.country ?? "PE").toLowerCase()}
                  />
                  <p className="text-xs text-ink-muted">
                    También se usa como teléfono de contacto.
                  </p>
                </div>
                <ProfileLocationFields
                  initialCountry={profile?.country ?? "PE"}
                  initialCity={profile?.city ?? ""}
                />
                <Field
                  label="Colegiatura / licencia"
                  htmlFor="professional_license"
                >
                  <Input
                    id="professional_license"
                    name="professional_license"
                    placeholder="CNP 1234"
                    defaultValue={profile?.professional_license ?? ""}
                  />
                </Field>
              </div>

              <Field label="Sobre ti" htmlFor="bio">
                <Textarea
                  id="bio"
                  name="bio"
                  rows={3}
                  defaultValue={profile?.bio ?? ""}
                  placeholder="Lo que aparecerá en tu página pública. 2-3 oraciones."
                />
              </Field>

              <Field label="Tu enlace público" htmlFor="public_slug">
                <PublicLinkField
                  id="public_slug"
                  name="public_slug"
                  placeholder="maria-garcia"
                  defaultValue={profile?.public_slug ?? ""}
                />
              </Field>

              <div className="space-y-4 rounded-lg border border-border bg-surface-soft p-4">
                <div>
                  <h3 className="font-display-sans text-sm font-semibold text-ink">
                    Marca del PDF del plan
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    Personaliza el PDF que el paciente recibe: tema, color de
                    acento y frase del pie de página.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Tema" htmlFor="pdf_theme">
                    <Select
                      id="pdf_theme"
                      name="pdf_theme"
                      defaultValue={profile?.pdf_theme ?? "editorial_dark"}
                    >
                      <option value="editorial_dark">Editorial oscuro</option>
                      <option value="clinical_light">Clínico claro</option>
                    </Select>
                  </Field>
                  <Field
                    label="Color de acento (hex)"
                    htmlFor="pdf_accent_color"
                  >
                    <Input
                      id="pdf_accent_color"
                      name="pdf_accent_color"
                      type="text"
                      pattern="^#[0-9a-fA-F]{6}$"
                      placeholder="#C8A24B"
                      defaultValue={profile?.pdf_accent_color ?? "#C8A24B"}
                    />
                  </Field>
                </div>
                <Field label="Frase del pie de página" htmlFor="pdf_tagline">
                  <Textarea
                    id="pdf_tagline"
                    name="pdf_tagline"
                    rows={2}
                    placeholder="Ej. Nutrirse bien no es restricción, es estrategia."
                    defaultValue={profile?.pdf_tagline ?? ""}
                  />
                </Field>
              </div>

            </AutosaveForm>
          </Panel>
        </div>
      ),
    },
    {
      key: "sedes",
      label: "Sedes",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Presencial"
            title="Sedes"
            sub="Consultorios físicos donde atiendes consultas presenciales."
          >
            {locationsMissing ? (
              <MigrationNote feature="Las sedes" migration="0029" />
            ) : locations.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Aún no has agregado ninguna sede.
              </p>
            ) : (
              <ul className="space-y-2">
                {locations.map((loc) => (
                  <li
                    key={loc.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">{loc.name}</p>
                      {loc.address ? (
                        <p className="text-xs text-ink-muted">{loc.address}</p>
                      ) : null}
                      {loc.maps_url ? (
                        <a
                          href={loc.maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-accent hover:underline"
                        >
                          Ver en mapa
                          <ExternalLink className="size-3" aria-hidden="true" />
                        </a>
                      ) : null}
                    </div>
                    <form action={deleteLocation}>
                      <input type="hidden" name="id" value={loc.id} />
                      <Button
                        type="submit"
                        variant="ghost"
                        size="icon"
                        aria-label="Eliminar sede"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            )}

            {!locationsMissing ? (
              <form
                action={addLocation}
                className="mt-6 space-y-4 rounded-lg border border-border bg-surface-soft p-4"
              >
                <h3 className="font-display-sans text-sm font-semibold text-ink">
                  Agregar sede
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Field label="Nombre" htmlFor="loc_name" required>
                    <Input
                      id="loc_name"
                      name="name"
                      placeholder="Consultorio Miraflores"
                      required
                    />
                  </Field>
                  <Field label="Dirección" htmlFor="loc_address">
                    <Input
                      id="loc_address"
                      name="address"
                      placeholder="Av. Larco 123"
                    />
                  </Field>
                </div>
                <Field label="Link de Google Maps" htmlFor="loc_maps">
                  <Input
                    id="loc_maps"
                    name="maps_url"
                    type="url"
                    placeholder="https://maps.google.com/…"
                  />
                </Field>
                <div className="flex justify-end">
                  <Button type="submit" variant="primary">
                    Agregar sede
                  </Button>
                </div>
              </form>
            ) : null}
          </Panel>
        </div>
      ),
    },
    {
      key: "apps",
      label: "Apps vinculadas",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <LinkedAccountsPanel defaultVideoApp={branding.default_video_app} />
        </div>
      ),
    },
    {
      key: "pagos",
      label: "Pagos y tarifas",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Cobros"
            title="Pagos y tarifas"
            sub="Métodos de pago que aceptas y precio de cada tipo de consulta."
          >
            <form action={updatePayments} className="space-y-6">
              <Field label="Métodos de pago aceptados" htmlFor="">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {PAYMENT_METHODS.map((m) => (
                    <label
                      key={m.value}
                      className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink"
                    >
                      <input
                        type="checkbox"
                        name={`payment_${m.value}`}
                        defaultChecked={branding.accepted_payment_methods.includes(
                          m.value,
                        )}
                        className="size-4 accent-accent"
                      />
                      {m.label}
                    </label>
                  ))}
                </div>
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label="Primera consulta" htmlFor="price_first">
                  <Input
                    id="price_first"
                    name="price_first"
                    type="number"
                    min={0}
                    defaultValue={branding.consultation_pricing.first}
                  />
                </Field>
                <Field label="Control / seguimiento" htmlFor="price_control">
                  <Input
                    id="price_control"
                    name="price_control"
                    type="number"
                    min={0}
                    defaultValue={branding.consultation_pricing.control}
                  />
                </Field>
                <Field label="Consulta a domicilio" htmlFor="price_home">
                  <Input
                    id="price_home"
                    name="price_home"
                    type="number"
                    min={0}
                    defaultValue={branding.consultation_pricing.home}
                  />
                </Field>
                <Field
                  label="Solo cuestionario"
                  htmlFor="price_questionnaire"
                >
                  <Input
                    id="price_questionnaire"
                    name="price_questionnaire"
                    type="number"
                    min={0}
                    defaultValue={branding.consultation_pricing.questionnaire}
                  />
                </Field>
              </div>
              <SaveBar />
            </form>
          </Panel>
        </div>
      ),
    },
    {
      key: "whatsapp",
      label: "Plantillas WhatsApp",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Comunicación"
            title="Plantillas de WhatsApp"
            sub="Mensajes reutilizables con placeholders {{nombre}}, {{link}}, {{fecha}}."
          >
            {whatsappMissing ? (
              <MigrationNote feature="Las plantillas de WhatsApp" migration="0031" />
            ) : whatsappTemplates.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No hay plantillas todavía.
              </p>
            ) : (
              <div className="space-y-5">
                {whatsappTemplates.map((t) => (
                  <form
                    key={t.id}
                    action={updateWhatsappTemplate}
                    className="space-y-3 rounded-lg border border-border bg-surface p-4"
                  >
                    <input type="hidden" name="id" value={t.id} />
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display-sans text-sm font-semibold text-ink">
                        {t.name ??
                          (t.kind
                            ? (WHATSAPP_KIND_LABEL[t.kind] ?? t.kind)
                            : "Plantilla")}
                      </h3>
                      {t.kind ? (
                        <span className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">
                          {t.kind}
                        </span>
                      ) : null}
                    </div>
                    <Textarea name="body" rows={3} defaultValue={t.body} />
                    <div className="flex justify-end">
                      <Button type="submit" variant="secondary" size="sm">
                        Guardar
                      </Button>
                    </div>
                  </form>
                ))}
              </div>
            )}
          </Panel>
        </div>
      ),
    },
    {
      key: "cuestionarios",
      label: "Plantillas cuestionario",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Onboarding"
            title="Plantillas de cuestionario"
            sub="Cuestionarios que envías al paciente antes de la consulta."
          >
            {questionnaireMissing ? (
              <MigrationNote
                feature="Las plantillas de cuestionario"
                migration="0030"
              />
            ) : questionnaires.length === 0 ? (
              <p className="text-sm text-ink-muted">
                No hay plantillas todavía.
              </p>
            ) : (
              <ul className="space-y-2">
                {questionnaires.map((q) => (
                  <li
                    key={q.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">{q.name}</p>
                      <p className="text-xs text-ink-muted">
                        {q.kind
                          ? (QUESTIONNAIRE_KIND_LABEL[q.kind] ?? q.kind)
                          : "—"}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-ink-faint">
                      {q.section_count}{" "}
                      {q.section_count === 1 ? "sección" : "secciones"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      ),
    },
    {
      key: "anamnesis",
      label: "Plantillas anamnesis",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Clínico"
            title="Plantillas de anamnesis"
            sub="Tus secciones y preguntas favoritas para primera consulta y seguimiento."
          >
            {anamnesisMissing ? (
              <MigrationNote
                feature="Las plantillas de anamnesis"
                migration="0052"
              />
            ) : (
              <AnamnesisTemplatesManager
                templates={anamnesisTemplates}
                createAction={createAnamnesisTemplate}
                updateAction={updateAnamnesisTemplate}
                deleteAction={deleteAnamnesisTemplate}
                setDefaultAction={setDefaultAnamnesisTemplate}
              />
            )}
          </Panel>
        </div>
      ),
    },
    {
      key: "campos-propios",
      label: "Campos propios",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Personalización"
            title="Campos propios"
            sub="Crea campos a medida para tu ficha de paciente."
          >
            {customFieldsMissing ? (
              <MigrationNote feature="Los campos propios" migration="0064" />
            ) : (
              <CustomFieldsManager
                fields={customFields}
                createAction={createCustomField}
                updateAction={updateCustomField}
                deleteAction={deleteCustomField}
                reorderAction={reorderCustomField}
              />
            )}
          </Panel>
        </div>
      ),
    },
    {
      key: "alimentos",
      label: "Bases de alimentos",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <FoodDatabasesPanel userId={user!.id} />
        </div>
      ),
    },
    {
      key: "ciencia",
      label: "Herramientas científicas",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <BodyFatMethodPanel userId={user!.id} />
          <Panel
            eyebrow="FFQ"
            title="Formulario de frecuencia de consumo"
            sub="Grupos de alimentos que el paciente evalúa por frecuencia de consumo."
            index={1}
          >
            <FfqPanel />
          </Panel>
        </div>
      ),
    },
    {
      key: "api",
      label: "Claves API",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <ApiKeysPanel userId={user!.id} />
        </div>
      ),
    },
    {
      key: "reservas",
      label: "Reservas",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}

          <Panel
            eyebrow="Link público"
            title="Reservas online"
            sub="Comparte este link con tus pacientes para que reserven cita contigo."
          >
            {publicLink ? (
              <a
                href={publicLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm font-medium text-ink underline-offset-4 hover:underline"
              >
                {publicLink}
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </a>
            ) : (
              <p className="text-sm text-ink-muted">
                Configura tu slug en la pestaña{" "}
                <span className="font-medium text-ink">Mi marca</span> para
                activar el link público.
              </p>
            )}
          </Panel>

          <Panel
            eyebrow="Agenda"
            title="Disponibilidad"
            sub="Días y horarios en los que aceptas citas desde tu página pública."
            index={1}
          >
            <form action={saveAvailability} className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field
                  label="Duración de cada cita"
                  htmlFor="slot_duration_minutes"
                >
                  <Select
                    id="slot_duration_minutes"
                    name="slot_duration_minutes"
                    defaultValue={String(defaultSlotDuration)}
                  >
                    <option value="20">20 minutos</option>
                    <option value="30">30 minutos</option>
                    <option value="45">45 minutos</option>
                    <option value="60">60 minutos</option>
                    <option value="90">90 minutos</option>
                  </Select>
                </Field>
                <Field
                  label="Días para el siguiente control"
                  htmlFor="default_followup_days"
                >
                  <Select
                    id="default_followup_days"
                    name="default_followup_days"
                    defaultValue={String(branding.default_followup_days)}
                  >
                    <option value="7">7 días</option>
                    <option value="15">15 días</option>
                    <option value="30">30 días</option>
                    <option value="45">45 días</option>
                    <option value="60">60 días</option>
                  </Select>
                </Field>
              </div>

              <div className="space-y-2">
                {WEEKDAYS.map((d) => {
                  const current = availabilityByDay.get(d.value);
                  return (
                    <div
                      key={d.value}
                      className="grid grid-cols-1 items-center gap-3 rounded-lg border border-border px-3 py-2 sm:grid-cols-[140px_1fr_auto_1fr]"
                    >
                      <label className="flex items-center gap-2 text-sm font-medium text-ink">
                        <input
                          type="checkbox"
                          name={`enabled_${d.value}`}
                          defaultChecked={Boolean(current)}
                          className="size-4 accent-accent"
                        />
                        {d.label}
                      </label>
                      <Input
                        type="time"
                        name={`start_${d.value}`}
                        defaultValue={current?.start_time ?? "09:00"}
                      />
                      <span className="text-center text-xs text-ink-muted sm:px-2">
                        a
                      </span>
                      <Input
                        type="time"
                        name={`end_${d.value}`}
                        defaultValue={current?.end_time ?? "18:00"}
                      />
                    </div>
                  );
                })}
              </div>
              <SaveBar label="Guardar disponibilidad" />
            </form>
          </Panel>

          <Panel
            eyebrow="Cuenta"
            title="Suscripción"
            sub="Estado de tu plan en KCAELUM."
            index={2}
          >
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <Stat label="Plan" value={profile?.subscription_plan ?? "—"} />
              <Stat
                label="Estado"
                value={profile?.subscription_status ?? "—"}
              />
              <Stat
                label="Trial restante"
                value={trialDaysLeft != null ? `${trialDaysLeft} días` : "—"}
              />
            </div>
            <p className="mt-4 rounded-lg border border-border bg-surface-soft p-3 text-xs text-ink-muted">
              La gestión de planes y pagos (Stripe) se conecta cuando añadas{" "}
              <code className="font-mono">STRIPE_SECRET_KEY</code> al .env.
            </p>
          </Panel>
        </div>
      ),
    },
    {
      key: "legal",
      label: "Legal",
      panel: (
        <div className="space-y-8">
          {savedNotice}
          {errorNotice}
          <Panel
            eyebrow="Cumplimiento"
            title="Legal e idioma"
            sub="Aviso legal que se muestra al paciente e idioma de su contenido."
          >
            <form action={updateLegal} className="space-y-4">
              <Field label="Idioma del paciente" htmlFor="patient_language">
                <Select
                  id="patient_language"
                  name="patient_language"
                  defaultValue={branding.patient_language}
                  className="max-w-xs"
                >
                  <option value="es">Español</option>
                  <option value="en">Inglés</option>
                </Select>
              </Field>
              <Field label="Aviso legal / descargo" htmlFor="legal_disclaimer">
                <Textarea
                  id="legal_disclaimer"
                  name="legal_disclaimer"
                  rows={5}
                  placeholder="Ej. La información de este plan tiene fines orientativos y no sustituye una consulta médica."
                  defaultValue={branding.legal_disclaimer}
                />
              </Field>
              <SaveBar />
            </form>
          </Panel>
        </div>
      ),
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        eyebrow="Cuenta"
        title="Configuración"
        sub="Tu marca, sedes, pagos, plantillas y reservas."
      />
      <SettingsTabs tabs={tabs} defaultKey={tab} />
    </div>
  );
}

// ── Subcomponentes locales ──────────────────────────────────────────
function Panel({
  eyebrow,
  title,
  sub,
  index = 0,
  children,
}: {
  eyebrow: string;
  title: string;
  sub?: string;
  index?: number;
  children: React.ReactNode;
}) {
  return (
    <section
      className="kc-enter-item space-y-5 rounded-xl border border-border bg-card p-6"
      style={{ "--kc-i": index } as React.CSSProperties}
    >
      <header>
        <p className="kc-eyebrow mb-2">{eyebrow}</p>
        <h2 className="font-display-sans text-xl font-semibold tracking-tight text-ink">
          {title}
        </h2>
        {sub ? <p className="mt-1 text-sm text-ink-muted">{sub}</p> : null}
      </header>
      {children}
    </section>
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
    <div className="space-y-2">
      <Label htmlFor={htmlFor || undefined}>
        {label}
        {required && <span className="ml-0.5 text-destructive">*</span>}
      </Label>
      {children}
    </div>
  );
}

function SaveBar({ label = "Guardar" }: { label?: string }) {
  return (
    <div className="flex justify-end border-t border-border pt-4">
      <Button type="submit" variant="primary">
        {label}
      </Button>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-wide text-ink-faint">
        {label}
      </p>
      <p className="mt-1 font-medium text-ink">{value}</p>
    </div>
  );
}

function SavedNotice() {
  return (
    <p className="flex items-center gap-2 rounded-lg border border-accent/30 bg-accent-glow px-3 py-2 text-sm text-accent">
      <CheckCircle2 className="size-4" aria-hidden="true" />
      Cambios guardados.
    </p>
  );
}

function ErrorNotice({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
    >
      {message}
    </p>
  );
}

function MigrationNote({
  feature,
  migration,
}: {
  feature: string;
  migration: string;
}) {
  return (
    <p className="rounded-lg border border-border bg-surface-soft p-4 text-sm text-ink-muted">
      {feature} estarán disponibles tras aplicar las migraciones (
      <code className="font-mono">{migration}</code>).
    </p>
  );
}
