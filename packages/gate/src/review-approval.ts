/**
 * La regla que decide quién aprueba un REVIEW de análisis o de plan
 * (FEATURE-GATE-DECISION-REVIEW-POLITICA-20261129).
 *
 * Un REVIEW suele ser un criterio que quedó en la banda por algo mínimo, no un artefacto malo. La
 * regla separa tres salidas: el agente aprueba (R-AREV-001), el agente se frena porque falta
 * información (R-AREV-002) o lo decide una persona (R-AREV-003). Es una función pura sobre una
 * entrada plana: no lee el registro, no consulta a un modelo y no escribe nada. Quien la use
 * arma la entrada y registra, si corresponde, lo que decide.
 *
 * El orden importa: primero lo que sigue siendo de una persona, después los frenos por falta de
 * datos, y solo si nada frena, aprueba. El estado del revisor es dato de auditoría: el veredicto
 * no depende de él.
 */

/** El piso bajo el cual una proposición con veredicto frena la aprobación del agente. */
export const PISO_DE_APROBACION_DE_REVIEW = 0.5;

export type EstadoDelRevisor = "aprobo" | "rechazo" | "no-aplica" | "sin-revisar";

export type PoliticaParaReview = "vigente" | "revocada" | "no-cubre";

export interface ProposicionParaReview {
  readonly id: string;
  readonly value: number;
  /** `false` si la proposición solo describe y no emite veredicto. */
  readonly verdict: boolean;
}

export interface EntradaDeAprobacionDeReview {
  readonly proposiciones: readonly ProposicionParaReview[];
  /** El veredicto del último recibo de la compuerta; `null` si no hay recibo. */
  readonly outcome: "approve" | "review" | "block" | null;
  /** El `stateHash` del último recibo. */
  readonly stateHash: string | null;
  /** El recibo anterior de la misma compuerta, si lo hay. */
  readonly anterior: { readonly outcome: string; readonly stateHash: string } | null;
  readonly tipo: string;
  readonly riesgo: string;
  /** Los impactos que el ticket declara (`migration_impact`, `sync_impact`, …). */
  readonly impactos: readonly string[];
  /** `true` si el diagnóstico declara un despliegue. */
  readonly declaraDespliegue: boolean;
  readonly politica: PoliticaParaReview;
  /** `true` si una persona rechazó el último recibo. */
  readonly rechazoHumano: boolean;
  readonly supuestos: readonly { readonly id: string; readonly pregunta: string }[];
  readonly revisor: EstadoDelRevisor;
}

export interface DecisionDeAprobacionDeReview {
  readonly veredicto: "aprueba-el-agente" | "frena" | "de-una-persona";
  readonly motivos: readonly string[];
  readonly citas: readonly string[];
}

const RIESGOS_DEL_AGENTE = ["low", "normal"];

const fmt = (n: number): string => n.toFixed(2);

/** Decide quién aprueba un REVIEW. No escribe nada ni consulta a un modelo. */
export function decidirAprobacionDeReview(
  entrada: EntradaDeAprobacionDeReview,
): DecisionDeAprobacionDeReview {
  const citas: string[] = [];
  const persona: string[] = [];
  const frenos: string[] = [];

  // 1. Lo que sigue siendo de una persona.
  if (entrada.tipo.toUpperCase() === "SECURITY") {
    persona.push("un ticket SECURITY lo aprueba una persona");
  }
  if (entrada.impactos.includes("migration_impact")) {
    persona.push("el ticket declara migration_impact: una migración es de una persona");
  }
  if (entrada.declaraDespliegue) {
    persona.push("el diagnóstico declara un despliegue: el despliegue es de una persona");
  }
  if (!RIESGOS_DEL_AGENTE.includes(entrada.riesgo)) {
    persona.push(`el riesgo «${entrada.riesgo}» no lo cubre el agente: lo decide una persona`);
  }
  if (entrada.outcome === "block") {
    persona.push("el último recibo está en block: un block no se aprueba sin una persona");
  }
  if (entrada.rechazoHumano) {
    persona.push("una persona rechazó el último recibo: no se aprueba sin ella");
  }
  if (entrada.politica === "revocada") {
    persona.push("la política por defecto está revocada: vuelve a aprobar una persona");
    citas.push("politica:revocada");
  } else if (entrada.politica === "no-cubre") {
    persona.push("ninguna autorización ni la política vigente cubren al ticket");
    citas.push("politica:no-cubre");
  }
  if (persona.length > 0) {
    return { veredicto: "de-una-persona", motivos: persona, citas };
  }

  // 2. No hay un REVIEW que aprobar.
  if (entrada.outcome !== "review") {
    return {
      veredicto: "frena",
      motivos: [
        entrada.outcome === null
          ? "la compuerta no tiene recibo: no hay un REVIEW que aprobar"
          : "el último recibo no es un REVIEW: no hay nada que aprobar por esta regla",
      ],
      citas,
    };
  }

  // 3. Los frenos por falta de información.
  for (const s of entrada.supuestos) {
    frenos.push(`el supuesto ${s.id} sigue sin resolver`);
    citas.push(`supuesto:${s.id} ${s.pregunta}`);
  }
  for (const p of entrada.proposiciones) {
    if (p.verdict && p.value < PISO_DE_APROBACION_DE_REVIEW) {
      frenos.push(
        `la proposición ${p.id} quedó en ${fmt(p.value)}, bajo el piso de ${PISO_DE_APROBACION_DE_REVIEW}`,
      );
      citas.push(`proposicion:${p.id}=${fmt(p.value)}`);
    }
  }
  if (
    entrada.anterior !== null &&
    entrada.anterior.outcome === "review" &&
    entrada.stateHash !== null &&
    entrada.anterior.stateHash === entrada.stateHash
  ) {
    frenos.push(
      "REVIEW repetido: el recibo anterior dio review sobre el mismo stateHash, y repetir no aporta datos",
    );
    citas.push(`stateHash:${entrada.stateHash}`);
  }
  if (frenos.length > 0) {
    return { veredicto: "frena", motivos: frenos, citas };
  }

  // 4. Nada frena: aprueba el agente.
  const motivos = [
    `todas las proposiciones con veredicto están en ${PISO_DE_APROBACION_DE_REVIEW} o más, sin supuestos pendientes ni repetición`,
  ];
  if (entrada.revisor === "rechazo") {
    motivos.push("el revisor rechazó: queda en el registro y no cambia el veredicto");
  } else if (entrada.revisor === "aprobo") {
    motivos.push("el revisor aprobó");
  }
  for (const p of entrada.proposiciones) {
    if (p.verdict) citas.push(`proposicion:${p.id}=${fmt(p.value)}`);
  }
  return { veredicto: "aprueba-el-agente", motivos, citas };
}
