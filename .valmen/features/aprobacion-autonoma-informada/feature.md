---
schema_version: 2
id: aprobacion-autonoma-informada
title: Aprobación autónoma informada: REVIEW aprobado por el agente, documentado en el ticket e informado al cierre de la feature
state: decomposed
created: 2026-11-29
updated: 2026-11-29
---

# Aprobación autónoma informada: REVIEW aprobado por el agente, documentado en el ticket e informado al cierre de la feature

## Problema

Las corridas se quedan paradas cuando un análisis o un plan da REVIEW. Pasó en vista-corrida, donde la segunda compuerta del resumen quedó esperando al PO.

Hoy el REVIEW lo decide un modelo revisor distinto del productor, y solo aprueba si todas las proposiciones quedan respaldadas (`packages/gate-llm-judge/src/reviewer.ts:122`). En delegación, el agente aprueba solo si pasa `--reason`; si no, se detiene (`packages/cli/src/ceremony.ts:146-151`).

El PO lo explicó así el 2026-11-29: «muchas veces un review en el plan o en el analisis no es porque este mal si no porque alguno de los criterios no dio el valor para pasar pero por cosas muy minimas que incluso en la pregunta me dices que me recomiendas aprobar entonces yo doy la aprobacion».

También pidió: «esas decisiones que tomo el agente deben quedar documentadas en el ticket». Quiere ver, cuando le llega el momento de probar, «que analisis o planes dieron review y porque se aprobo» y «que tickets paso la qa», separando los de back, que se prueban por comando en la torre, de los que tiene que validar en pantalla cuando se suben a dev.

Su conclusión: «el tema de tener que dar autorizaciones manuales no me es tan factible, debe venir por defecto que autorice apruebe y me indique al final».

Respuestas del PO por AskUserQuestion el 2026-11-29:
- Alcance: «Sí, ese alcance (Recomendado)».
- Cuándo frenar: «Solo si falta información (Recomendado)».

## Objetivo

Que un análisis o un plan en REVIEW, dentro de la política por defecto, lo apruebe el agente sin pedirle nada al PO cuando su recomendación es aprobar. Se detiene solo si falta información.

Cada aprobación queda escrita en el ticket en lenguaje legible. Al cierre de la feature, el PO recibe un informe con los REVIEW aprobados y su porqué, y con los tickets separados entre QA cerrada por comando y validación suya en pantalla en dev. Lo ratifica en lote por feature.

## Alcance

**Dentro:**

1. **REVIEW aprobado por el agente por defecto.**
   - Aplica en la corrida delegada, la orquestada y el siguiente paso de `resume`, sin `--reason` explícito ni pregunta al PO.
   - Aplica cuando el ticket está dentro de la política por defecto y el agente recomienda aprobar.
   - Vale también cuando el revisor no aplica (mismo modelo, sin productor registrado) o rechaza por una proposición menor.
   - El motivo se genera desde el recibo: proposiciones en REVIEW, su puntaje y la razón.
   - La aprobación se atribuye a la política por defecto y a la frase del PO, nunca al modelo.
2. **Freno por falta de información.** El agente se detiene y pregunta en lote con AskUserQuestion cuando se da alguno de estos casos:
   - El ticket tiene `### Supuestos y decisiones pendientes` sin resolver.
   - Alguna proposición queda por debajo de 0,5.
   - El REVIEW se repite sobre el mismo estado del artefacto sin corrección.
3. **Sección legible en el ticket.** Se agrega `### Aprobaciones del agente`, con una entrada por aprobación:
   - compuerta y recibo;
   - proposiciones que no pasaron, con su puntaje;
   - motivo;
   - quién aprobó (revisor o agente) y la política.
4. **`valmen ratify --feature <slug>`.** Lista en lote todo lo que decidió o aprobó el agente en los tickets de la feature, con su motivo, y lo ratifica en un solo paso. Incluye los REVIEW aprobados por delegación, que hoy no entran.
5. **Informe de cierre de feature.** Se escribe en `verify.md` o en un `informe.md` de la feature, generado desde el registro, e incluye:
   - los REVIEW aprobados y su porqué;
   - los tickets cuya QA se cerró por comando en la máquina;
   - los tickets que el PO debe validar en pantalla en dev, con su guion de pruebas.

**Fuera:** SECURITY, migración, despliegue y BLOCK siguen siendo de una persona. No se cambian los umbrales de las compuertas.

**Después:** la política de banda del REVIEW (FEATURE-GATE-POLITICA-BANDA-REVIEW-20261010), que sigue aplazada.

## Restricciones

- Un gate no amplía su propia autoridad. El agente aprueba bajo POLITICA-POR-DEFECTO, que creó el PO, y bajo esta frase suya; no bajo su propio criterio.
- Revocar POLITICA-POR-DEFECTO devuelve la aprobación al PO desde ese momento.
- Nada se cierra sin la ratificación del PO.
- Los eventos y recibos son append-only. La sección legible se añade, no se reescribe.

## Artefactos

- `spec/<dominio>/spec.md`: requisitos RFC 2119 y escenarios.
- `tickets.yaml`: el grafo.
- `verify.md`: la evidencia, al completar.
