"use client";

import { useRouter } from "next/navigation";
import { ChevronDown, Dumbbell, Sparkles } from "lucide-react";

import { Menu, MenuItem, MenuDivider } from "@/components/ui/menu";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Dropdown "Armar plan": 4 modalidades + Generar con IA + Plan deportivo. La
// opción deportiva solo se habilita si el paciente está marcado como deportista
// (is_athlete); si no, se muestra atenuada con un tooltip explicativo.
export function ArmarPlanMenu({
  patientId,
  patientIsAthlete = false,
}: {
  patientId: string;
  patientIsAthlete?: boolean;
}) {
  const router = useRouter();
  const base = `/dashboard/patients/${patientId}/plans`;

  const modes: { label: string; hint: string; href: string }[] = [
    {
      label: "Por intercambios",
      hint: "Grupos por porciones · estilo INTA",
      href: `${base}/builder?mode=intercambios`,
    },
    {
      label: "Por equivalencias",
      hint: "Cambia un alimento por otro de su grupo",
      href: `${base}/builder?mode=equivalencias`,
    },
    {
      label: "Estricto",
      hint: "Gramaje exacto · sin sustituciones",
      href: `${base}/builder?mode=estricto`,
    },
    {
      label: "Menú semanal",
      hint: "7 días definidos · sin opciones",
      href: `${base}/builder?mode=menu`,
    },
  ];

  return (
    <Menu
      align="end"
      triggerClassName={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
      triggerContent={
        <>
          Armar plan
          <ChevronDown className="size-4" aria-hidden="true" />
        </>
      }
    >
      {modes.map((m) => (
        <MenuItem
          key={m.label}
          onClick={() => router.push(m.href)}
          className="flex-col items-start gap-0.5"
        >
          <span className="font-medium">{m.label}</span>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
            {m.hint}
          </span>
        </MenuItem>
      ))}
      <MenuDivider />
      <MenuItem
        onClick={() => router.push(`${base}/new`)}
        className="text-accent"
      >
        <Sparkles className="size-4" aria-hidden="true" />
        <span className="font-medium">Generar con IA</span>
      </MenuItem>
      <MenuItem
        onClick={
          patientIsAthlete
            ? () => router.push(`${base}/new?mode=athlete`)
            : undefined
        }
        disabled={!patientIsAthlete}
        title={
          patientIsAthlete
            ? undefined
            : "Marca a este paciente como deportista en su ficha clínica para desbloquear el plan deportivo"
        }
        className={cn(
          "flex-col items-start gap-0.5",
          !patientIsAthlete && "cursor-not-allowed opacity-50 hover:bg-transparent",
        )}
      >
        <span className="flex items-center gap-2 font-medium">
          <Dumbbell className="size-4" aria-hidden="true" />
          Plan deportivo
        </span>
        <span className="pl-6 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-faint">
          Sub-protocolos por deporte (carbs, hidratación, suplementos)
        </span>
      </MenuItem>
    </Menu>
  );
}
