"use client";

import { useState } from "react";
import { CalendarPlus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DateField } from "@/components/ui/date-field";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createAppointment } from "@/app/(dashboard)/dashboard/appointments/actions";

// Modal "+ Agendar" del calendario de Citas. Crea una cita manual ligada a un
// paciente (o invitado). Si es virtual, captura el link de la videollamada.
// Soporta modo controlado (open/onOpenChange) para que el calendario lo abra al
// hacer click en una celda, con fecha/hora pre-rellenadas (defaultDate/Time).
export function NewAppointmentModal({
  patients,
  open: openProp,
  onOpenChange,
  defaultDate,
  defaultTime,
  hideTrigger = false,
}: {
  patients: { id: string; name: string }[];
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Fecha pre-rellenada en formato YYYY-MM-DD. */
  defaultDate?: string;
  /** Hora pre-rellenada en formato HH:MM. */
  defaultTime?: string;
  /** Oculta el botón "Agendar" propio (cuando lo controla el calendario). */
  hideTrigger?: boolean;
}) {
  const isControlled = openProp !== undefined;
  const [internalOpen, setInternalOpen] = useState(false);
  const open = isControlled ? openProp : internalOpen;
  const setOpen = (o: boolean) => {
    if (!isControlled) setInternalOpen(o);
    onOpenChange?.(o);
  };
  const [modality, setModality] = useState("in_person");

  return (
    <>
      {hideTrigger ? null : (
        <Button onClick={() => setOpen(true)} variant="primary" size="default">
          <CalendarPlus aria-hidden="true" /> Agendar
        </Button>
      )}

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display-sans text-lg font-semibold text-ink">
                Nueva cita
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-ink-faint hover:text-ink"
                aria-label="Cerrar"
              >
                <X className="size-5" />
              </button>
            </div>

            <form action={createAppointment} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="patient_id">Paciente</Label>
                <Select id="patient_id" name="patient_id" defaultValue="">
                  <option value="">Sin asignar (invitado)</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="date">Fecha</Label>
                  <DateField
                    id="date"
                    name="date"
                    required
                    defaultValue={defaultDate}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="time">Hora</Label>
                  <Input
                    id="time"
                    name="time"
                    type="time"
                    required
                    defaultValue={defaultTime}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="type">Tipo</Label>
                  <Select id="type" name="type" defaultValue="consultation">
                    <option value="first_visit">Primera consulta</option>
                    <option value="consultation">Consulta</option>
                    <option value="follow_up">Seguimiento</option>
                    <option value="check_in">Control</option>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="duration">Duración (min)</Label>
                  <Input
                    id="duration"
                    name="duration"
                    type="number"
                    min="10"
                    step="5"
                    defaultValue={30}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="modality">Modalidad</Label>
                <Select
                  id="modality"
                  name="modality"
                  value={modality}
                  onChange={(e) => setModality(e.target.value)}
                >
                  <option value="in_person">Presencial</option>
                  <option value="online">Virtual</option>
                </Select>
              </div>

              {modality === "online" ? (
                <div className="space-y-2">
                  <Label htmlFor="meeting_url">Link de videollamada</Label>
                  <Input
                    id="meeting_url"
                    name="meeting_url"
                    type="url"
                    placeholder="https://meet.google.com/…"
                  />
                </div>
              ) : null}

              <div className="space-y-2">
                <Label htmlFor="guest_name">
                  Nombre del invitado (si no elegiste paciente)
                </Label>
                <Input
                  id="guest_name"
                  name="guest_name"
                  placeholder="Opcional"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setOpen(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" variant="primary">
                  Agendar cita
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
