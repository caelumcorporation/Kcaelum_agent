"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";
import { assertPatientOwnership } from "@/lib/authz/assert-patient-ownership";

async function client() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

export async function createTag(formData: FormData) {
  const name = String(formData.get("name") ?? "").trim();
  const color = String(formData.get("color") ?? "").trim() || "#1F4E3D";
  if (!name) return;
  const { supabase, user } = await client();
  if (!user) return;
  await supabase
    .from("patient_tag_catalog")
    .insert({ professional_id: user.id, name, color });
  revalidatePath("/dashboard/patients");
}

export async function deleteTag(tagId: string) {
  const { supabase, user } = await client();
  if (!user) return;
  await supabase
    .from("patient_tag_catalog")
    .delete()
    .eq("id", tagId)
    .eq("professional_id", user.id);
  revalidatePath("/dashboard/patients");
}

export async function assignTag(patientId: string, tagId: string) {
  const { supabase, user } = await client();
  if (!user) return;
  if (!(await assertPatientOwnership(patientId, user.id))) return;
  await supabase
    .from("patient_tag_assignments")
    .insert({ patient_id: patientId, tag_id: tagId });
  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath("/dashboard/patients");
}

export async function unassignTag(patientId: string, tagId: string) {
  const { supabase, user } = await client();
  if (!user) return;
  if (!(await assertPatientOwnership(patientId, user.id))) return;
  await supabase
    .from("patient_tag_assignments")
    .delete()
    .eq("patient_id", patientId)
    .eq("tag_id", tagId);
  revalidatePath(`/dashboard/patients/${patientId}`);
  revalidatePath("/dashboard/patients");
}
