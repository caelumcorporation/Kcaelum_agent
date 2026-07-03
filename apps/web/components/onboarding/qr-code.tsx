"use client";

import { QRCodeSVG } from "qrcode.react";

// QR generado en cliente (qrcode.react), sin depender de servicios externos.
export function QrCode({ value, size = 160 }: { value: string; size?: number }) {
  return (
    <div className="rounded-lg border border-border bg-white p-3">
      <QRCodeSVG value={value} size={size} level="M" />
    </div>
  );
}
