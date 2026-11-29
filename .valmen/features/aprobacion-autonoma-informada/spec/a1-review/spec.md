# Spec: REVIEW aprobado por el agente por defecto

### Requirement: R-AREV-001 — El agente DEBE aprobar un análisis o plan en REVIEW dentro de la política por defecto cuando recomienda aprobar

Hoy el revisor solo aprueba si todas las proposiciones quedan respaldadas, y la delegación se detiene sin `--reason`. Con este requisito, en la corrida delegada, la orquestada y el siguiente paso de `resume`, un REVIEW de un ticket cubierto por POLITICA-POR-DEFECTO se aprueba sin preguntar al PO.

El motivo sale del recibo: proposiciones en REVIEW, su puntaje y la razón del agente. La aprobación se atribuye a POLITICA-POR-DEFECTO y a la frase del PO del 2026-11-29, nunca al modelo.

#### Scenario: REVIEW por una proposición menor
- **GIVEN** un plan de un ticket FEATURE de riesgo normal cuyo recibo da REVIEW, con una proposición en 0,72 y las demás aprobadas
- **WHEN** la corrida pide el siguiente paso
- **THEN** el plan queda aprobado sin AskUserQuestion, con un evento de aprobación que cita el recibo, la proposición, su puntaje y POLITICA-POR-DEFECTO

#### Scenario: El revisor no aplica
- **GIVEN** un REVIEW en una sesión interactiva sin productor registrado, o donde el revisor es el mismo modelo que produjo el plan
- **WHEN** la corrida pide el siguiente paso
- **THEN** el agente aprueba con el motivo del recibo, en vez de quedar esperando al PO

#### Scenario: El revisor rechaza por algo menor
- **GIVEN** un REVIEW que el revisor rechazó, con todas las proposiciones en 0,5 o más
- **WHEN** el agente recomienda aprobar
- **THEN** aprueba, y el evento conserva el rechazo del revisor y el motivo del agente

### Requirement: R-AREV-002 — El agente NO DEBE aprobar un REVIEW cuando falta información

El agente se detiene y lleva el caso al PO en lote con AskUserQuestion en cualquiera de estos casos:
- el ticket tiene `### Supuestos y decisiones pendientes` con elementos sin resolver;
- alguna proposición del recibo queda por debajo de 0,5;
- el REVIEW se repite sobre el mismo hash de estado del artefacto sin corrección.

#### Scenario: Supuesto pendiente
- **GIVEN** un análisis en REVIEW cuyo ticket tiene un supuesto sin resolver
- **WHEN** la corrida pide el siguiente paso
- **THEN** el paso es un alto para el PO, que nombra el supuesto y su pregunta

#### Scenario: Proposición muy baja
- **GIVEN** un plan en REVIEW con una proposición en 0,31
- **WHEN** la corrida pide el siguiente paso
- **THEN** no se aprueba, y el alto cita la proposición y su puntaje

#### Scenario: REVIEW repetido sin corrección
- **GIVEN** dos recibos REVIEW consecutivos del mismo gate con el mismo hash de estado
- **WHEN** la corrida pide el siguiente paso
- **THEN** no se aprueba y el caso va al PO

### Requirement: R-AREV-003 — La aprobación por el agente NO DEBE cubrir lo que es de una persona

SECURITY, `migration_impact`, despliegue, riesgo alto o crítico, un BLOCK y un rechazo humano siguen fuera.

Revocar POLITICA-POR-DEFECTO apaga la aprobación por el agente desde ese momento.

#### Scenario: Ticket SECURITY en REVIEW
- **GIVEN** un plan SECURITY en REVIEW con todas las proposiciones sobre 0,5
- **WHEN** la corrida pide el siguiente paso
- **THEN** el paso es un alto para el PO

#### Scenario: Política revocada
- **GIVEN** POLITICA-POR-DEFECTO revocada
- **WHEN** un plan FEATURE da REVIEW
- **THEN** no se aprueba solo, y el alto lo deja al PO
