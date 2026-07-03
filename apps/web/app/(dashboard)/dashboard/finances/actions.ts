"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

import { friendlyDbError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

const VALID_METHOD = new Set([
  "cash",
  "yape",
  "plin",
  "card",
  "transfer",
  "prepaid",
]);
const VALID_STATUS = new Set(["paid", "pending", "refunded"]);

// Registro manual de un pago (botón "Registrar pago" del mockup de Finanzas).
export async function createPayment(formData: FormData) {
  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const patientId = String(formData.get("patient_id") ?? "").trim() || null;
  const amount = Number(formData.get("amount") ?? 0);
  const method = String(formData.get("method") ?? "");
  const status = String(formData.get("status") ?? "paid");
  const dateStr = String(formData.get("paid_at") ?? "").trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    redirect(
      "/dashboard/finances?error=" +
        encodeURIComponent("Indica un monto válido."),
    );
  }

  const paidAt =
    status === "paid"
      ? dateStr
        ? `${dateStr}T12:00:00-05:00`
        : new Date().toISOString()
      : null;

  const { error } = await supabase.from("payments").insert({
    professional_id: user.id,
    patient_id: patientId,
    amount,
    currency: "PEN",
    method: VALID_METHOD.has(method) ? method : null,
    status: VALID_STATUS.has(status) ? status : "paid",
    paid_at: paidAt,
  });

  if (error) {
    redirect(
      "/dashboard/finances?error=" +
        encodeURIComponent(friendlyDbError(error, "el pago")),
    );
  }

  revalidatePath("/dashboard/finances");
  redirect("/dashboard/finances");
}
