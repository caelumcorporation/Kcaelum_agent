import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { PatientForm } from "@/components/dashboard/patient-form";
import { createClient } from "@/lib/supabase/server";

import { updatePatient, autosaveUpdatePatient } from "../actions";

type Params = Promise<{ id: string }>;
type SearchParams = Promise<{ error?: string }>;

export default async function EditPatientPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const { error } = await searchParams;

  const cookieStore = await cookies();
  const supabase = createClient(cookieStore);

  const { data: patient } = await supabase
    .from("patients")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!patient) {
    notFound();
  }

  async function action(formData: FormData) {
    "use server";
    await updatePatient(id, formData);
  }

  async function autosaveAction(formData: FormData) {
    "use server";
    return autosaveUpdatePatient(id, formData);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href={`/dashboard/patients/${id}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-150 hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a la ficha
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
          Editar paciente
        </h1>
        <p className="mt-2 text-muted-foreground">
          Actualiza los datos del paciente. Los cambios se reflejan al
          instante en su ficha y en los planes que generes a partir de ahora.
        </p>
      </div>

      <PatientForm
        action={action}
        autosaveAction={autosaveAction}
        defaults={patient}
        submitLabel="Guardar cambios"
        cancelHref={`/dashboard/patients/${id}`}
        error={error}
      />
    </div>
  );
}
