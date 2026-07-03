"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";

// El nutri responde a un mensaje del paciente (chat del portal). Bajo RLS:
// el cliente normal escribe con auth.uid() = professional_id (policy 0048).
export async function sendNutriMessage(patientId: string, formData: FormData) {
  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 4000) return;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  if (!(await assertPatientOwnership(patientId, user.id))) return;

  await supabase.from("portal_messages").insert({
    patient_id: patientId,
    professional_id: user.id,
    sender: "professional",
    body,
  });

  revalidatePath(`/dashboard/patients/${patientId}`);
}
