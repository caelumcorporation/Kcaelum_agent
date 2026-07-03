"use client";

import { useState } from "react";
import { Link2, Copy, Check } from "lucide-react";

import { Button } from "@/components/ui/button";

// Panel "Compartir con paciente": genera/lista/revoca tokens del HTML
// compartible. Generación y revocación son server actions (forms); el copiado
// del enlace es client-side.

export type ShareToken = {
  id: string;
  token: string;
  created_at: string;
};

type Props = {
  appUrl: string;
  tokens: ShareToken[];
  generateAction: () => Promise<void>;
  revokeAction: (formData: FormData) => Promise<void>;
};

export function SharePlanPanel({
  appUrl,
  tokens,
  generateAction,
  revokeAction,
}: Props) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(url: string, id: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
    } catch {
      // Clipboard puede fallar sin https; ignoramos silenciosamente.
    }
  }

  return (
    <section className="space-y-3 rounded-lg border border-border bg-background p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Compartir con paciente
          </h2>
          <p className="text-xs text-muted-foreground">
            Genera un enlace público para que el paciente vea el plan y marque
            sus comidas.
          </p>
        </div>
        <form action={generateAction}>
          <Button type="submit" variant="outline" size="sm">
            <Link2 className="size-4" aria-hidden="true" />
            Generar enlace
          </Button>
        </form>
      </div>

      {tokens.length > 0 && (
        <ul className="space-y-2">
          {tokens.map((t) => {
            const url = `${appUrl}/plan/${t.token}`;
            return (
              <li
                key={t.id}
                className="flex items-center gap-2 rounded-md border border-border bg-secondary/30 p-2"
              >
                <input
                  readOnly
                  value={url}
                  className="min-w-0 flex-1 truncate bg-transparent text-xs text-foreground outline-none"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void copy(url, t.id)}
                  aria-label="Copiar enlace"
                >
                  {copied === t.id ? (
                    <Check className="size-4" aria-hidden="true" />
                  ) : (
                    <Copy className="size-4" aria-hidden="true" />
                  )}
                </Button>
                <form action={revokeAction}>
                  <input type="hidden" name="token_id" value={t.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Revocar
                  </Button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
