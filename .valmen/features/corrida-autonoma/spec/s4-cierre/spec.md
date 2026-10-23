# s4 — Cierre honesto

Dominio de la transición a `closed` (`packages/engine/src/transition.ts:582-605`) y del cierre
delegado (`packages/cli/src/ceremony.ts`). Propuesta 4.

### Requirement: R-CIE-001 — El motor NO DEBE cerrar un ticket con un punto en verified

Un punto en `verified` se pasa a `closed` antes del cierre del ticket; la transición a `closed` lo
rechaza con un mensaje que nombra el punto.

#### Scenario: Punto verificado sin cerrar
- **GIVEN** un ticket con QA aprobada y POINT-001 en `verified`
- **WHEN** se pide la transición a `closed`
- **THEN** el motor la rechaza nombrando POINT-001

### Requirement: R-CIE-002 — El motor NO DEBE cerrar un ticket con un criterio diferido sin ticket de seguimiento

Un criterio declarado «no aplica» o diferido a otra entrega cita el id del ticket que lo retoma; sin
él, el cierre se rechaza.

#### Scenario: Criterio diferido a la próxima release
- **GIVEN** un ticket con C10 declarado «queda para la próxima release» sin id de ticket
- **WHEN** se pide `closed`
- **THEN** el motor lo rechaza y pide el ticket de seguimiento

### Requirement: R-CIE-003 — El cierre delegado NO DEBE crear un punto sintético

`ceremony.ts` deja de crear «Verificación delegada de <ID>» y recorrer sus estados en segundos; el
ciclo de QA se apoya en la evidencia y no en un punto que nadie abrió.

#### Scenario: Cierre por comando sin hallazgos
- **GIVEN** un ticket sin puntos con todos sus criterios verificados por comando
- **WHEN** se cierra por la vía delegada
- **THEN** el ticket queda cerrado sin ningún punto en su bloque `Puntos`
