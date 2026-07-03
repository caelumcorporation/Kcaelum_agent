import { sendNutriMessage } from "@/app/(dashboard)/dashboard/patients/[id]/chat-actions";

export type ChatMsg = {
  id: string;
  sender: "patient" | "professional";
  body: string;
  createdAt: string;
};

function fmt(iso: string): string {
  return new Date(iso).toLocaleString("es-PE", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// Panel de chat del nutri (responde al paciente). El paciente escribe desde el
// portal (/api/portal/[token]/message); aquí el nutri lee el hilo y responde.
export function ChatPanel({
  patientId,
  patientName,
  messages,
}: {
  patientId: string;
  patientName: string;
  messages: ChatMsg[];
}) {
  const send = sendNutriMessage.bind(null, patientId);
  // Gate (B6): sin mensajes del paciente, el portal aún no está activo. No tiene
  // sentido que el nutri escriba (el mensaje quedaría sin destinatario), así que
  // el input se deshabilita hasta que el paciente escriba por primera vez.
  const portalActive = messages.length > 0;

  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <h2 className="kc-eyebrow mb-4">Chat con {patientName.split(" ")[0]}</h2>

      <div className="flex max-h-[420px] flex-col gap-2.5 overflow-y-auto">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-sm text-ink-muted">
            Este paciente aún no ha activado su portal. Cuando escriba por primera
            vez desde su portal (o por WhatsApp), vas a poder responderle desde
            aquí.
          </p>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm ${
                m.sender === "professional"
                  ? "self-end bg-accent text-white"
                  : "self-start border border-border bg-surface-soft text-ink"
              }`}
            >
              <p>{m.body}</p>
              <p
                className={`mt-1 font-mono text-[9px] ${
                  m.sender === "professional" ? "text-white/60" : "text-ink-faint"
                }`}
              >
                {fmt(m.createdAt)}
              </p>
            </div>
          ))
        )}
      </div>

      <form action={send} className="mt-4 flex items-center gap-2 border-t border-border pt-4">
        <input
          name="body"
          required
          maxLength={4000}
          disabled={!portalActive}
          placeholder={
            portalActive
              ? "Escribe una respuesta…"
              : "Disponible cuando el paciente active su portal"
          }
          className="flex-1 rounded-full border border-border bg-surface-soft px-4 py-2.5 text-sm text-ink outline-none focus:border-accent disabled:cursor-not-allowed disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={!portalActive}
          className="rounded-full bg-accent px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Enviar
        </button>
      </form>
    </div>
  );
}
