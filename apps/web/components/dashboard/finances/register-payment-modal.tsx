"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { createPayment } from "@/app/(dashboard)/dashboard/finances/actions";

// Modal "Registrar pago" del mockup de Finanzas. Crea un pago manual.
export function RegisterPaymentModal({
  patients,
}: {
  patients: { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("paid");

  return (
    <>
      <Button onClick={() => setOpen(true)} variant="primary" size="sm">
        <Plus aria-hidden="true" /> Registrar pago
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display-sans text-lg font-semibold text-ink">
                Registrar pago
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

            <form action={createPayment} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="patient_id">Paciente</Label>
                <Select id="patient_id" name="patient_id" defaultValue="">
                  <option value="">Sin asignar</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="amount">Monto (S/)</Label>
                  <Input
                    id="amount"
                    name="amount"
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    placeholder="120"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="method">Método</Label>
                  <Select id="method" name="method" defaultValue="yape">
                    <option value="yape">Yape</option>
                    <option value="plin">Plin</option>
                    <option value="card">Tarjeta (Culqi)</option>
                    <option value="transfer">Transferencia</option>
                    <option value="cash">Efectivo</option>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="status">Estado</Label>
                  <Select
                    id="status"
                    name="status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                  >
                    <option value="paid">Cobrado</option>
                    <option value="pending">Pendiente</option>
                  </Select>
                </div>
                {status === "paid" ? (
                  <div className="space-y-2">
                    <Label htmlFor="paid_at">Fecha</Label>
                    <Input id="paid_at" name="paid_at" type="date" />
                  </div>
                ) : null}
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
                  Guardar pago
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
