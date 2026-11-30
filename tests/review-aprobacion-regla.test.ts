/**
 * La regla pura que decide quién aprueba un REVIEW de análisis o de plan
 * (FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129).
 *
 * Entradas planas, sin registro ni modelo: un caso por regla y por barrera, y un caso de control
 * que sí aprueba para que cada «no aprueba» diga algo.
 */
import { describe, expect, it } from "vitest";

import {
  type EntradaDeAprobacionDeReview,
  decidirAprobacionDeReview,
} from "../packages/gate/src/index.js";

/** Un REVIEW de un FEATURE normal, con todo respaldado: aprueba el agente. */
function entrada(sobre: Partial<EntradaDeAprobacionDeReview> = {}): EntradaDeAprobacionDeReview {
  return {
    proposiciones: [
      { id: "criterio_01", value: 0.97, verdict: true },
      { id: "criterio_12", value: 0.78, verdict: true },
    ],
    outcome: "review",
    stateHash: "sha256:aaa",
    anterior: null,
    tipo: "FEATURE",
    riesgo: "normal",
    impactos: [],
    declaraDespliegue: false,
    politica: "vigente",
    rechazoHumano: false,
    supuestos: [],
    revisor: "sin-revisar",
    ...sobre,
  };
}

describe("la regla de aprobación de un REVIEW", () => {
  it("R-AREV-001: aprueba con una proposicion menor en 0,5 o más", () => {
    const d = decidirAprobacionDeReview(entrada());
    expect(d.veredicto).toBe("aprueba-el-agente");
    expect(d.citas.join(" ")).toContain("criterio_12=0.78");
  });

  it("R-AREV-001: con revisor no aplica, aprueba el agente", () => {
    const d = decidirAprobacionDeReview(entrada({ revisor: "no-aplica" }));
    expect(d.veredicto).toBe("aprueba-el-agente");
  });

  it("R-AREV-001: con revisor rechazo, aprueba el agente y deja el rechazo en los motivos", () => {
    const d = decidirAprobacionDeReview(entrada({ revisor: "rechazo" }));
    expect(d.veredicto).toBe("aprueba-el-agente");
    expect(d.motivos.join(" ")).toMatch(/revisor/i);
    expect(d.motivos.join(" ")).toMatch(/rechaz/i);
  });

  it("R-AREV-001: el revisor que aprobo no cambia el veredicto", () => {
    expect(decidirAprobacionDeReview(entrada({ revisor: "aprobo" })).veredicto).toBe(
      "aprueba-el-agente",
    );
  });

  it("R-AREV-001: una proposicion sin veredicto no frena, aunque su valor sea bajo", () => {
    const d = decidirAprobacionDeReview(
      entrada({ proposiciones: [{ id: "nota", value: 0.1, verdict: false }, { id: "c1", value: 0.9, verdict: true }] }),
    );
    expect(d.veredicto).toBe("aprueba-el-agente");
  });

  it("R-AREV-002: frena con una proposicion baja y cita su puntaje", () => {
    const d = decidirAprobacionDeReview(
      entrada({ proposiciones: [{ id: "criterio_03", value: 0.31, verdict: true }] }),
    );
    expect(d.veredicto).toBe("frena");
    expect(d.citas.join(" ")).toContain("criterio_03=0.31");
  });

  it("R-AREV-002: frena con un review repetido de igual stateHash", () => {
    const d = decidirAprobacionDeReview(
      entrada({ anterior: { outcome: "review", stateHash: "sha256:aaa" } }),
    );
    expect(d.veredicto).toBe("frena");
    expect(d.motivos.join(" ")).toMatch(/repet/i);
  });

  it("R-AREV-002: un review anterior con otro stateHash no frena", () => {
    const d = decidirAprobacionDeReview(
      entrada({ anterior: { outcome: "review", stateHash: "sha256:bbb" } }),
    );
    expect(d.veredicto).toBe("aprueba-el-agente");
  });

  it("R-AREV-002: frena con un supuesto sin resolver y cita su pregunta", () => {
    const d = decidirAprobacionDeReview(
      entrada({ supuestos: [{ id: "S-1", pregunta: "¿qué columna se agrega?" }] }),
    );
    expect(d.veredicto).toBe("frena");
    expect(d.citas.join(" ")).toContain("¿qué columna se agrega?");
  });

  it("R-AREV-003: un ticket security en review sobre 0,5 es de una persona", () => {
    const d = decidirAprobacionDeReview(entrada({ tipo: "security" }));
    expect(d.veredicto).toBe("de-una-persona");
    expect(d.motivos.join(" ")).toMatch(/SECURITY/);
  });

  describe("barreras", () => {
    const casos: [string, Partial<EntradaDeAprobacionDeReview>][] = [
      ["migration_impact", { impactos: ["migration_impact"] }],
      ["despliegue declarado", { declaraDespliegue: true }],
      ["riesgo high", { riesgo: "high" }],
      ["riesgo critical", { riesgo: "critical" }],
      ["riesgo desconocido", { riesgo: "x" }],
      ["un block", { outcome: "block" }],
      ["un rechazo humano", { rechazoHumano: true }],
      ["la politica revocada", { politica: "revocada" }],
      ["la politica que no cubre", { politica: "no-cubre" }],
    ];
    for (const [nombre, sobre] of casos) {
      it(`R-AREV-003: con ${nombre} la regla es de una persona`, () => {
        expect(decidirAprobacionDeReview(entrada(sobre)).veredicto).toBe("de-una-persona");
      });
    }

    it("una barrera de una persona gana sobre un freno por falta de datos", () => {
      const d = decidirAprobacionDeReview(
        entrada({
          riesgo: "high",
          proposiciones: [{ id: "c", value: 0.04, verdict: true }],
          supuestos: [{ id: "S-1", pregunta: "¿?" }],
        }),
      );
      expect(d.veredicto).toBe("de-una-persona");
    });
  });

  it("una proposicion aislada en 0,04 por contradiccion del evaluador frena", () => {
    const d = decidirAprobacionDeReview(
      entrada({
        proposiciones: [
          { id: "causa_especifica", value: 0.98, verdict: true },
          { id: "nombra_archivos_reales", value: 0.97, verdict: true },
          { id: "diagnostico_explica_el_sintoma", value: 0.04, verdict: true },
        ],
      }),
    );
    expect(d.veredicto).toBe("frena");
    expect(d.citas.join(" ")).toContain("diagnostico_explica_el_sintoma=0.04");
  });

  it("sin review (approve o sin recibo) la regla no aprueba", () => {
    for (const outcome of ["approve", null] as const) {
      expect(decidirAprobacionDeReview(entrada({ outcome })).veredicto).not.toBe(
        "aprueba-el-agente",
      );
    }
  });
});
