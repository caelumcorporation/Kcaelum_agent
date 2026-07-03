"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { createClient } from "@/lib/supabase/server";

export async function markAlertSeen(actionId: string) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  await supabase
    .from("agent_actions")
    .update({ seen_at: new Date().toISOString() })
    .eq("id", actionId)
    .is("seen_at", null);

  revalidatePath("/dashboard/inbox");
  redirect("/dashboard/inbox");
}

export async function markAllAlertsSeen() {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("agent_actions")
    .update({ seen_at: new Date().toISOString() })
    .eq("professional_id", user.id)
    .is("seen_at", null)
    .in("action_type", [
      "alert_clinical",
      "alert_tca",
      "alert_suplemento_prohibido",
      "alert_plan_change_request",
    ]);

  revalidatePath("/dashboard/inbox");
  redirect("/dashboard/inbox");
}
