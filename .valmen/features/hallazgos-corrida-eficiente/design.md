# Diseño — hallazgos de la corrida eficiente

## D1 — Cómo se amplía la política sin anular lo que ya aprobó (R-POL-002)

- **A) Cambiar la constante y su hash.** Es lo más simple, pero cada aprobación vigente que cita el
  hash del 2026-10-13 pasa a «no existe en el registro con ese hash». Eso incluye los tickets en
  curso de JOR-20261028 en SaiOpenCloud.
- **B) Versiones de la política.** `POLITICA_POR_DEFECTO` pasa a ser la versión vigente, con la frase
  del PO del 2026-11-01. Las versiones anteriores quedan en una lista que `autorizacionQueRespalda`
  resuelve por id y hash para verificar lo ya aprobado, pero `approval-eligibility` solo ofrece la
  vigente para aprobar algo nuevo. La revocación por id revoca todas.
- **C) Una autorización creada en el registro.** Sería una persona creándola con
  `approval-authorize`. Deja la constante con DOCS fuera y obliga a cada proyecto a repetirlo.

**Elegida: B.** Es la única que cumple R-POL-002 sin tocar el registro, y deja la historia de la
política legible en el código.

## D2 — Qué fecha cambia (R-FEC-001, R-FEC-002)

Cambian las fechas de día (`AAAA-MM-DD`, `AAAAMMDD`). Los instantes (`at`, `createdAt`) no cambian:
son puntos en el tiempo, y en UTC se comparan sin ambigüedad. Hay una función `fechaLocal(root, ahora)`
junto a `zonaDelProyecto`, con `Intl.DateTimeFormat("en-CA", { timeZone })`, y los sitios que hoy hacen
`toISOString().slice(0, 10)` la llaman. Un sitio que no tiene `root` (core, adapter) recibe la zona
como parámetro: `@valmen/core` no lee el disco.

## D3 — Dónde vive la enmienda (R-ENM-001, R-ENM-002)

- **A) Volver a `planned` desde `in_progress`.** Es una transición nueva en la máquina de estados, y
  perdería la evidencia de lo ya implementado en el ciclo.
- **B) Una enmienda anexada al final de `## Plan`.** El hash del plan cambia y la aprobación queda
  `plan-cambiado`, que ya existe (`plan-approval.ts:131`). La compuerta `plan` corre sobre el plan
  completo y se registra una aprobación nueva con el hash enmendado. La entrega ya exige un plan
  vigente o pasa a exigirlo.

**Elegida: B.** Reusa el hash y el estado `plan-cambiado` y no toca la máquina de estados. Además
convierte la edición a mano de D-005 en un paso con compuerta.
