/**
 * La etiqueta de una proposición no redondea un valor al otro lado de un umbral.
 *
 * En la corrida del 2026-11-01, `diagnostico_explica_el_sintoma` valía 0,895 y el recibo decía
 * «=0.90 en banda de revisión (0.1–0.9)»: la decisión era correcta, pero la etiqueta con dos
 * decimales mostraba el umbral mismo y parecía un error del gate (.valmen/receipts/
 * BUGFIX-ENGINE-REGLA-DEPENDENCIA-UNICA-20261101.jsonl).
 */
import { describe, expect, it } from "vitest";

import {
  decide,
  type Proposition,
  type PropositionAnswer,
} from "../packages/gate/src/index.js";

const unaProposicion: Proposition[] = [{ id: "p", kind: "noul", instructions: "x" }];
const noul = (value: number): PropositionAnswer[] => [{ id: "p", kind: "noul", value }];

describe("etiqueta junto a un umbral", () => {
  it.each([
    {
      caso: "0,895 bajo approveAt no se muestra como 0.90",
      valor: 0.895,
      etiqueta: "p=0.895",
    },
    {
      caso: "0,104 sobre blockAt no se muestra como 0.10",
      valor: 0.104,
      etiqueta: "p=0.104",
    },
  ])("$caso", ({ valor, etiqueta }) => {
    const decision = decide(unaProposicion, noul(valor));
    expect(decision.outcome).toBe("review");
    expect(decision.reason).toContain(`${etiqueta} en banda`);
  });

  it("regresión: lejos del umbral la etiqueta sigue con dos decimales", () => {
    expect(decide(unaProposicion, noul(0.76)).reason).toContain("p=0.76 en banda");
    expect(decide(unaProposicion, noul(0.9)).propositions[0]?.label).toBe("p=0.90");
  });
});
