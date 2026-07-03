"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Copy, KeyRound, Plus, ShieldAlert, Trash2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CreateApiKeyResult } from "@/app/(dashboard)/dashboard/settings/api-keys-actions";

export type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  last_used_at: string | null;
  expires_at: string | null;
  created_at: string | null;
};

const SCOPE_LABEL: Record<string, string> = {
  "patients:read": "Leer pacientes",
};

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("es-PE", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function keyStatus(expiresAt: string | null): {
  label: string;
  expired: boolean;
} {
  if (!expiresAt) return { label: "Activa", expired: false };
  const exp = new Date(expiresAt);
  if (Number.isNaN(exp.getTime())) return { label: "Activa", expired: false };
  if (exp.getTime() < Date.now()) return { label: "Expirada", expired: true };
  return { label: `Expira ${formatDate(expiresAt)}`, expired: false };
}

export function ApiKeysManager({
  keys,
  createAction,
  revokeAction,
}: {
  keys: ApiKeyRow[];
  createAction: (formData: FormData) => Promise<CreateApiKeyResult>;
  revokeAction: (formData: FormData) => void;
}) {
  const confirm = useConfirm();
  const confirmedRef = useRef(false);
  const [showCreate, setShowCreate] = useState(false);

  // Confirma antes de revocar: la clave deja de funcionar al instante.
  const onRevokeSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    if (confirmedRef.current) {
      confirmedRef.current = false;
      return;
    }
    e.preventDefault();
    const form = e.currentTarget;
    void confirm({
      title: "¿Revocar esta clave?",
      description:
        "Las integraciones que la usen dejarán de funcionar de inmediato. No se puede deshacer.",
      confirmLabel: "Revocar",
      variant: "danger",
    }).then((ok) => {
      if (ok) {
        confirmedRef.current = true;
        form.requestSubmit();
      }
    });
  };

  return (
    <div className="space-y-6">
      {/* Lista de claves existentes (solo prefix, nunca el key completo) */}
      {keys.length === 0 ? (
        <p className="text-sm text-ink-muted">
          Aún no tienes claves API. Crea la primera para empezar a consumir la
          API pública.
        </p>
      ) : (
        <ul className="space-y-2">
          {keys.map((k) => {
            const status = keyStatus(k.expires_at);
            return (
              <li
                key={k.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface p-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-ink">{k.name}</p>
                    <span
                      className={
                        status.expired
                          ? "inline-flex items-center rounded-full bg-destructive/10 px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-destructive"
                          : "inline-flex items-center rounded-full bg-accent-glow px-2 py-0.5 font-mono text-[9px] uppercase tracking-wide text-accent"
                      }
                    >
                      {status.label}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-xs text-ink-muted">
                    {k.prefix}
                    <span className="text-ink-faint">…</span>
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    {k.scopes.length > 0
                      ? k.scopes.map((s) => SCOPE_LABEL[s] ?? s).join(" · ")
                      : "Sin scopes"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-ink-faint">
                    Último uso: {formatDate(k.last_used_at)} · Creada:{" "}
                    {formatDate(k.created_at)}
                  </p>
                </div>
                <form action={revokeAction} onSubmit={onRevokeSubmit}>
                  <input type="hidden" name="id" value={k.id} />
                  <Tooltip content="Revocar clave">
                    <Button
                      type="submit"
                      variant="ghost"
                      size="icon"
                      aria-label="Revocar clave"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </Tooltip>
                </form>
              </li>
            );
          })}
        </ul>
      )}

      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setShowCreate(true)}
      >
        <Plus className="size-4" /> Crear nueva clave
      </Button>

      {showCreate ? (
        <CreateKeyModal
          createAction={createAction}
          onClose={() => setShowCreate(false)}
        />
      ) : null}
    </div>
  );
}

function CreateKeyModal({
  createAction,
  onClose,
}: {
  createAction: (formData: FormData) => Promise<CreateApiKeyResult>;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{
    plaintextKey: string;
    name: string;
  } | null>(null);

  const onSubmit = (formData: FormData) => {
    setError(null);
    startTransition(async () => {
      const result = await createAction(formData);
      if (result.ok) {
        setCreated({ plaintextKey: result.plaintextKey, name: result.name });
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Cerrar"
        className="absolute inset-0 bg-ink/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-lg">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h3 className="flex items-center gap-2 font-display-sans text-lg font-semibold text-ink">
            <KeyRound className="size-5 text-accent" aria-hidden="true" />
            {created ? "Tu nueva clave API" : "Crear clave API"}
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Cerrar"
            onClick={onClose}
          >
            <X className="size-4" />
          </Button>
        </div>

        {created ? (
          <RevealKey plaintextKey={created.plaintextKey} onClose={onClose} />
        ) : (
          <form action={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="api_key_name">Nombre</Label>
              <Input
                id="api_key_name"
                name="name"
                placeholder="Ej. Integración con mi CRM"
                required
                autoFocus
              />
            </div>

            <div className="space-y-2">
              <Label>Permisos</Label>
              <label className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink">
                <input
                  type="checkbox"
                  name="scopes"
                  value="patients:read"
                  defaultChecked
                  className="size-4 accent-accent"
                />
                Leer pacientes (<code className="font-mono text-xs">patients:read</code>)
              </label>
            </div>

            <div className="space-y-2">
              <Label htmlFor="api_key_expires">Expiración (opcional)</Label>
              <Input id="api_key_expires" name="expires_at" type="date" />
              <p className="text-xs text-ink-faint">
                Déjala en blanco para que no expire.
              </p>
            </div>

            {error ? (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
              >
                {error}
              </p>
            ) : null}

            <div className="flex justify-end gap-2 border-t border-border pt-4">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onClose}
                disabled={pending}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                disabled={pending}
              >
                {pending ? "Creando…" : "Crear clave"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function RevealKey({
  plaintextKey,
  onClose,
}: {
  plaintextKey: string;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(plaintextKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="flex items-start gap-2 rounded-lg border border-amber-300/40 bg-amber-50 px-3 py-2 text-sm text-amber-800">
        <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
        Copia esta clave ahora. No se volverá a mostrar y no se puede recuperar.
      </p>

      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface-soft p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-xs text-ink">
          {plaintextKey}
        </code>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={copy}
          aria-label="Copiar clave"
        >
          {copied ? (
            <>
              <Check className="size-4" /> Copiada
            </>
          ) : (
            <>
              <Copy className="size-4" /> Copiar
            </>
          )}
        </Button>
      </div>

      <p className="text-xs text-ink-muted">
        Úsala en el header{" "}
        <code className="font-mono">Authorization: Bearer &lt;clave&gt;</code>{" "}
        al llamar a la API pública.
      </p>

      <div className="flex justify-end border-t border-border pt-4">
        <Button type="button" variant="primary" size="sm" onClick={onClose}>
          Entendido, ya la copié
        </Button>
      </div>
    </div>
  );
}
