import { describe, expect, it } from "vitest";

import { friendlyDbError } from "@/lib/errors";

describe("friendlyDbError", () => {
  it("devuelve generico si error es null", () => {
    expect(friendlyDbError(null, "el paciente")).toMatch(/inesperado/i);
  });

  it("traduce unique_violation con sub-detect de slug", () => {
    const e = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "professionals_public_slug_key"',
    };
    expect(friendlyDbError(e, "el profesional")).toMatch(/enlace público/i);
  });

  it("traduce unique_violation con sub-detect de email", () => {
    const e = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "patients_email_key"',
    };
    expect(friendlyDbError(e, "el paciente")).toMatch(/correo/i);
  });

  it("traduce unique_violation generico cuando no matchea sub-detect", () => {
    const e = {
      code: "23505",
      message: "duplicate key something else",
    };
    expect(friendlyDbError(e, "la cita")).toMatch(/Ya existe la cita/i);
  });

  it("traduce foreign_key_violation", () => {
    expect(
      friendlyDbError({ code: "23503", message: "fk" }, "el paciente"),
    ).toMatch(/Referencia inválida/i);
  });

  it("traduce not_null_violation", () => {
    expect(
      friendlyDbError({ code: "23502", message: "null" }, "el alimento"),
    ).toMatch(/campo obligatorio/i);
  });

  it("traduce check_violation", () => {
    expect(
      friendlyDbError({ code: "23514", message: "check" }, "el pack"),
    ).toMatch(/fuera del rango/i);
  });

  it("traduce string_truncation", () => {
    expect(
      friendlyDbError({ code: "22001", message: "trunc" }, "el alimento"),
    ).toMatch(/demasiado largo/i);
  });

  it("traduce invalid_syntax", () => {
    expect(
      friendlyDbError({ code: "22P02", message: "bad syntax" }, "el pack"),
    ).toMatch(/formato inválido/i);
  });

  it("fallback generico para codigos desconocidos", () => {
    expect(
      friendlyDbError({ code: "99999", message: "wtf" }, "el alimento"),
    ).toMatch(/No se pudo guardar el alimento/i);
  });
});
