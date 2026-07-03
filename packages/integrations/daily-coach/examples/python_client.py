"""
Cliente Python de referencia para el Daily Coach.

Sirve de copia-pega / inspiración para el repo del Daily Coach (Python 3 +
FastAPI). Muestra cómo consumir los dos endpoints que expone la Plataforma
Nutri:

  GET  /api/patients/by-phone/{phone_e164}
  POST /api/events

Auth: header `X-Service-Token` con el valor de DAILY_COACH_SERVICE_TOKEN
(idéntico al que la Plataforma usa para hablarle al DC).

Dependencias: httpx (recomendado por compatibilidad async/sync) o requests.
Aquí usamos httpx para soportar ambos modos.

Uso:
    export PLATAFORMA_BASE_URL=https://nutri.example.com
    export DAILY_COACH_SERVICE_TOKEN=...
    python python_client.py
"""

from __future__ import annotations

import os
import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Literal, Optional

import httpx


# =========================================================================
# Configuración
# =========================================================================

@dataclass(frozen=True)
class PlataformaConfig:
    base_url: str
    service_token: str

    @classmethod
    def from_env(cls) -> "PlataformaConfig":
        base_url = os.environ.get("PLATAFORMA_BASE_URL", "").rstrip("/")
        service_token = os.environ.get("DAILY_COACH_SERVICE_TOKEN", "")
        if not base_url or not service_token:
            raise RuntimeError(
                "Faltan PLATAFORMA_BASE_URL o DAILY_COACH_SERVICE_TOKEN"
            )
        return cls(base_url=base_url, service_token=service_token)


# =========================================================================
# Cliente
# =========================================================================

class PlataformaClient:
    """
    Cliente HTTP del Daily Coach contra la Plataforma Nutri.

    Sincrónico por simplicidad. Para FastAPI conviene usar AsyncClient
    (httpx.AsyncClient) y `async def` en los métodos.
    """

    def __init__(self, config: PlataformaConfig, timeout_seconds: float = 10.0):
        self._config = config
        self._http = httpx.Client(
            base_url=config.base_url,
            timeout=timeout_seconds,
            headers={
                "X-Service-Token": config.service_token,
                "Content-Type": "application/json",
                "User-Agent": "daily-coach/0.1",
            },
        )

    # -------- GET /api/patients/by-phone/{phone} --------

    def get_patient_by_phone(self, phone_e164: str) -> Optional[dict]:
        """
        Devuelve la ficha del paciente, o None si no existe (404).
        Lanza httpx.HTTPStatusError en otros errores (401, 403, 500).
        """
        # El "+" del E.164 es válido en la URL, pero por las dudas lo
        # encodeamos con quote() para evitar interpretaciones raras de proxies.
        from urllib.parse import quote
        path = f"/api/patients/by-phone/{quote(phone_e164, safe='')}"
        response = self._http.get(path)
        if response.status_code == 404:
            return None
        response.raise_for_status()
        return response.json()

    # -------- POST /api/events --------

    def post_event(self, event: dict) -> dict:
        """
        Envía un evento. Devuelve { "ok": true, "persisted": { ... } }.
        Lanza httpx.HTTPStatusError en cualquier 4xx/5xx.
        """
        response = self._http.post("/api/events", json=event)
        response.raise_for_status()
        return response.json()

    # -------- helpers de construcción de eventos --------

    @staticmethod
    def _base_event(
        type_: str,
        patient_id: str,
        occurred_at: Optional[datetime] = None,
    ) -> dict:
        return {
            "event_id": str(uuid.uuid4()),
            "type": type_,
            "patient_id": patient_id,
            "occurred_at": (occurred_at or datetime.now(timezone.utc)).isoformat(),
        }

    def emit_conversation_message(
        self,
        patient_id: str,
        role: Literal["user", "assistant"],
        content: str,
        message_id_twilio: Optional[str] = None,
    ) -> dict:
        ev = self._base_event("conversation_message", patient_id)
        ev["data"] = {"role": role, "content": content}
        if message_id_twilio:
            ev["data"]["message_id_twilio"] = message_id_twilio
        return self.post_event(ev)

    def emit_meal_logged(
        self,
        patient_id: str,
        meal_type: str,
        description: str,
        photo_url: Optional[str] = None,
        followed_plan: Optional[bool] = None,
    ) -> dict:
        ev = self._base_event("meal_logged", patient_id)
        data: dict[str, Any] = {"meal_type": meal_type, "description": description}
        if photo_url is not None:
            data["photo_url"] = photo_url
        if followed_plan is not None:
            data["followed_plan"] = followed_plan
        ev["data"] = data
        return self.post_event(ev)

    def emit_weight_logged(
        self,
        patient_id: str,
        weight_kg: float,
        notes: Optional[str] = None,
    ) -> dict:
        ev = self._base_event("weight_logged", patient_id)
        ev["data"] = {"weight_kg": weight_kg}
        if notes is not None:
            ev["data"]["notes"] = notes
        return self.post_event(ev)

    def emit_alert_clinical(
        self,
        patient_id: str,
        severity: Literal["low", "medium", "high"],
        symptom: str,
        message: str,
    ) -> dict:
        ev = self._base_event("alert_clinical", patient_id)
        ev["data"] = {"severity": severity, "symptom": symptom, "message": message}
        return self.post_event(ev)

    def emit_alert_tca(
        self,
        patient_id: str,
        indicators: list[str],
        message: str,
    ) -> dict:
        ev = self._base_event("alert_tca", patient_id)
        ev["data"] = {"severity": "high", "indicators": indicators, "message": message}
        return self.post_event(ev)

    def emit_alert_suplemento_prohibido(
        self,
        patient_id: str,
        supplement_name: str,
        message: str,
    ) -> dict:
        ev = self._base_event("alert_suplemento_prohibido", patient_id)
        ev["data"] = {"supplement_name": supplement_name, "message": message}
        return self.post_event(ev)

    def emit_alert_plan_change_request(
        self,
        patient_id: str,
        request_summary: str,
        message: str,
    ) -> dict:
        ev = self._base_event("alert_plan_change_request", patient_id)
        ev["data"] = {"request_summary": request_summary, "message": message}
        return self.post_event(ev)

    def close(self) -> None:
        self._http.close()


# =========================================================================
# Demo
# =========================================================================

def _demo() -> None:
    """
    Mini-script de prueba. Necesita un paciente real en la Plataforma con
    el whatsapp_number indicado, y la migración 0007 aplicada.
    """
    config = PlataformaConfig.from_env()
    client = PlataformaClient(config)

    test_phone = "+51999999999"  # cambiar por uno real
    print(f"→ GET ficha de {test_phone}")
    card = client.get_patient_by_phone(test_phone)
    if card is None:
        print("   404 — paciente no registrado")
        return

    patient_id = card["patient"]["id"]
    print(f"   ok — paciente {card['patient']['full_name']} (id={patient_id})")
    if card["plan"]:
        print(f"   plan vigente: {card['plan']['title']} "
              f"({card['plan']['total_calories']} kcal)")
    if card["supplements"]["prohibited"]:
        print(f"   suplementos prohibidos: {card['supplements']['prohibited']}")

    print("→ POST conversation_message")
    result = client.emit_conversation_message(
        patient_id=patient_id,
        role="user",
        content="Hola, tengo una duda con el almuerzo de hoy.",
    )
    print(f"   ok — persisted: {result['persisted']}")

    print("→ POST weight_logged")
    result = client.emit_weight_logged(patient_id=patient_id, weight_kg=78.5)
    print(f"   ok — persisted: {result['persisted']}")

    client.close()


if __name__ == "__main__":
    _demo()
