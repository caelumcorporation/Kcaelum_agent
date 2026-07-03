# Legal pendiente

Las páginas `/terminos` y `/privacidad` contienen **texto base provisional**
(`apps/web/app/(public)/terminos/page.tsx` y `.../privacidad/page.tsx`). NO son
documentos legales definitivos.

## Por hacer antes de producción

- [ ] Revisión por un abogado con foco en SaaS de salud.
- [ ] Adaptar la política de privacidad a la **Ley N.° 29733** (Perú) y, si
      aplica, a normativa de otros países de LATAM donde se opere.
- [ ] Definir el rol de KCAELUM como **encargado del tratamiento** y del nutri
      como **responsable**; redactar el acuerdo de tratamiento de datos (DPA).
- [ ] Términos de suscripción reales (precio, facturación, cancelación,
      reembolsos) una vez definido el pricing.
- [ ] Política de retención y borrado (alinear con `docs/backups.md` y el
      borrado permanente de pacientes a los 30 días de archivado).
- [ ] Consentimiento informado del paciente (ver etapa 30 / migración 0042).
- [ ] Datos de contacto reales del responsable de datos.

## Dónde se referencian

- Landing / footer.
- Checkbox obligatorio en el signup (`app/(auth)/signup/`): el formulario no
  envía sin aceptar términos + privacidad (validado en cliente y servidor).
- Disclaimer médico-legal de los planes: ver etapa 17 (PDF + HTML) y
  `professionals.legal_disclaimer`.
