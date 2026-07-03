"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";

type FieldDef = {
  id: string;
  field_type: string;
};

function fichaRedirect(patientId: string, query: string): never {
  redirect(`/dashboard/patients/${patientId}?tab=ficha&${query}`);
}

export async function savePatientCustomFields(
  patientId: string,
  formData: FormData,
) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    fichaRedirect(
      patientId,
      "error=" + encodeURIComponent("Sesión expirada. Vuelve a iniciar sesión."),
    );
  }
  if (!(await assertPatientOwnership(patientId, user.id))) {
    fichaRedirect(patientId, "error=" + encodeURIComponent("Paciente no encontrado."));
  }

  const { data: defs, error: defsError } = await supabase
    .from("professional_custom_fields")
    .select("id, field_type")
    .eq("professional_id", user.id)
    .eq("applies_to", "patient")
    .order("display_order", { ascending: true });
  if (defsError) {
    fichaRedirect(patientId, "error=" + encodeURIComponent(defsError.message));
  }

  const fields = (defs ?? []) as FieldDef[];

  for (const field of fields) {
    const raw = formData.get(`cf_${field.id}`);
    const text = typeof raw === "string" ? raw : null;

    const row: {
      patient_id: string;
      custom_field_id: string;
      value_text: string | null;
      value_number: number | null;
      value_date: string | null;
      value_boolean: boolean | null;
    } = {
      patient_id: patientId,
      custom_field_id: field.id,
      value_text: null,
      value_number: null,
      value_date: null,
      value_boolean: null,
    };

    switch (field.field_type) {
      case "number": {
        const trimmed = text?.trim() ?? "";
        const parsed = trimmed === "" ? null : Number(trimmed);
        row.value_number =
          parsed != null && Number.isFinite(parsed) ? parsed : null;
        break;
      }
      case "date": {
        row.value_date = text && text.trim() ? text.trim() : null;
        break;
      }
      case "boolean": {
        // El checkbox solo aparece en el FormData cuando está marcado.
        row.value_boolean = raw != null;
        break;
      }
      case "select":
      case "text":
      default: {
        row.value_text = text && text.trim() ? text.trim() : null;
        break;
      }
    }

    const { error: upsertError } = await supabase
      .from("patient_custom_field_values")
      .upsert(row, { onConflict: "patient_id,custom_field_id" });
    if (upsertError) {
      fichaRedirect(
        patientId,
        "error=" + encodeURIComponent(upsertError.message),
      );
    }
  }

  revalidatePath(`/dashboard/patients/${patientId}`);
  fichaRedirect(patientId, "ok=1");
}
