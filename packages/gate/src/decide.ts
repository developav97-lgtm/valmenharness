/**
 * Motor de decisión de gates.
 *
 * Este archivo es el corazón del diseño de gates automáticos, y su regla
 * central es una sola:
 *
 * > **El modelo responde proposiciones. El código decide.**
 *
 * Un gate nunca le pregunta a un modelo si aprueba algo. Le pide hechos
 * verificables —"¿el plan cubre el requisito R3?"— y devuelve una probabilidad.
 * La conversión de esa probabilidad en `approve`, `block` o `review` ocurre
 * aquí, en código determinista con umbrales explícitos.
 *
 * La consecuencia práctica es que cada decisión es explicable y reproducible:
 * "se bloqueó porque `cubre_R3 = 0.08`", no "el modelo dijo que no".
 *
 * Nada de este archivo toca la red. Es lógica pura, y por eso se puede probar
 * sin claves ni conexión.
 *
 * Ver docs/03-GATES.md.
 */

/** Tipos de proposición que un evaluador puede responder. */
export type PropositionKind = "noul" | "choice" | "score";

/** Resultado posible de un gate. */
export type GateOutcome = "approve" | "block" | "review";

/** Quién tomó la decisión. */
export type GateActor = "engine" | "model" | "human";

/** Una proposición booleana: "¿es cierto esto del estado?". */
export interface NoulProposition {
  readonly id: string;
  readonly kind: "noul";
  /** La proposición, completa y autocontenida. */
  readonly instructions: string;
  /**
   * Qué se está juzgando, en las palabras del sujeto.
   *
   * La etiqueta de una proposición evaluada es su identificador con el valor
   * —`criterio_03=0.43`—, y eso dice el número pero no el asunto: para saber qué
   * criterio es el tres hay que ir a leer el ticket. Esta descripción viaja al
   * recibo para que la pantalla pueda decir **qué** se evaluó y no solo cuánto.
   *
   * Es opcional porque las proposiciones fijas de un gate ya se explican con su
   * `instructions`, que se escribe una vez y no varía por sujeto.
   */
  readonly description?: string;
  /** Descripción de los dos polos, para desambiguar. */
  readonly criteria?: { readonly yes: string; readonly no: string };
  /** Peso relativo en la decisión. Por defecto 1. */
  readonly weight?: number;
  /** Umbrales propios de una pregunta adicional, decididos en código. */
  readonly policy?: GatePolicy;
  /** Solo se evalúa si la condición se cumple sobre el sujeto. */
  readonly when?: string;
  /**
   * Los tipos de ticket a los que aplica la proposición. Ausente = todos.
   *
   * La aplicabilidad la decide el código: una proposición que no aplica al tipo del
   * ticket no se envía al evaluador y el recibo la registra como `no_aplica`
   * (R-CPRE-001). Preguntar por un síntoma a una funcionalidad nueva no mide calidad:
   * mide la ausencia de algo que nunca se pidió.
   */
  readonly appliesTo?: readonly string[];
  /**
   * `true` si el código decide la proposición y el evaluador no la ve (R-CPRE-009).
   *
   * Lo que se puede leer en el texto no se le pregunta a un modelo. Una proposición
   * decidida en código vota en la decisión y no pasa a descriptiva por tener el ticket
   * criterios.
   */
  readonly decidedInCode?: boolean;
  /**
   * `false` si la proposición **solo describe** algo y no emite veredicto.
   *
   * Por defecto `true`. La distinción es necesaria y se descubrió con una
   * llamada real: una proposición como "¿el plan menciona Kubernetes?" es una
   * observación legítima sobre el estado, y si el plan no lo menciona la
   * respuesta correcta es "no". Tratarla como criterio de aprobación haría que
   * un hecho verdadero bloqueara el gate.
   *
   * Una proposición descriptiva se evalúa, se registra en el recibo y se puede
   * combinar en código; simplemente no veta.
   */
  readonly verdict?: boolean;
}

/** Una elección entre opciones, cada una con su efecto sobre la decisión. */
export interface ChoiceProposition {
  readonly id: string;
  readonly kind: "choice";
  readonly instructions: string;
  /** Qué se está juzgando, en palabras del sujeto. Ver `NoulProposition`. */
  readonly description?: string;
  /** Nombre de la opción → descripción que la separa de las demás. */
  readonly criteria: Readonly<Record<string, string>>;
  /**
   * Efecto de cada opción elegida.
   *
   * Es un mapa explícito y no una convención por nombre: una opción sin efecto
   * declarado fuerza revisión humana en vez de asumir que aprueba.
   */
  readonly effects?: Readonly<Record<string, GateEffect>>;
  readonly when?: string;
  /**
   * Los tipos de ticket a los que aplica la proposición. Ausente = todos.
   *
   * La aplicabilidad la decide el código: una proposición que no aplica al tipo del
   * ticket no se envía al evaluador y el recibo la registra como `no_aplica`
   * (R-CPRE-001). Preguntar por un síntoma a una funcionalidad nueva no mide calidad:
   * mide la ausencia de algo que nunca se pidió.
   */
  readonly appliesTo?: readonly string[];
  /**
   * `true` si el código decide la proposición y el evaluador no la ve (R-CPRE-009).
   *
   * Lo que se puede leer en el texto no se le pregunta a un modelo. Una proposición
   * decidida en código vota en la decisión y no pasa a descriptiva por tener el ticket
   * criterios.
   */
  readonly decidedInCode?: boolean;
  /** `false` si solo describe y no emite veredicto. Ver `NoulProposition`. */
  readonly verdict?: boolean;
}

/** Una posición en una escala ordinal. */
export interface ScoreProposition {
  readonly id: string;
  readonly kind: "score";
  readonly instructions: string;
  /** Qué se está juzgando, en palabras del sujeto. Ver `NoulProposition`. */
  readonly description?: string;
  /** Niveles ordenados de menor a mayor. El índice es la posición. */
  readonly criteria: readonly string[];
  /**
   * Umbrales por nivel.
   *
   * Se declaran explícitamente porque "un score de 2" no significa nada por sí
   * solo: depende de qué mida la escala. En una escala de riesgo, 2 puede ser
   * aceptable; en una de cobertura, inaceptable.
   */
  readonly levels: Readonly<Record<number, GateEffect>>;
  readonly when?: string;
  /**
   * Los tipos de ticket a los que aplica la proposición. Ausente = todos.
   *
   * La aplicabilidad la decide el código: una proposición que no aplica al tipo del
   * ticket no se envía al evaluador y el recibo la registra como `no_aplica`
   * (R-CPRE-001). Preguntar por un síntoma a una funcionalidad nueva no mide calidad:
   * mide la ausencia de algo que nunca se pidió.
   */
  readonly appliesTo?: readonly string[];
  /**
   * `true` si el código decide la proposición y el evaluador no la ve (R-CPRE-009).
   *
   * Lo que se puede leer en el texto no se le pregunta a un modelo. Una proposición
   * decidida en código vota en la decisión y no pasa a descriptiva por tener el ticket
   * criterios.
   */
  readonly decidedInCode?: boolean;
  /** `false` si solo describe y no emite veredicto. Ver `NoulProposition`. */
  readonly verdict?: boolean;
}

/** Cualquier proposición de un gate. */
export type Proposition = NoulProposition | ChoiceProposition | ScoreProposition;

/** Un check que decide el código, sin llamar a ningún modelo. */
export interface MechanicalCheck {
  readonly id: string;
  readonly description: string;
  readonly result: "pass" | "fail" | "warn" | "skip";
  readonly detail?: string;
}

/**
 * Excepción declarativa para un único bloqueo que contradice el resto de la
 * evidencia del mismo recibo.
 *
 * No relaja el veto por defecto: solo se aplica si existe exactamente un
 * bloqueo, coincide con `blockingId`, la clasificación declarada aprueba y
 * cada identificador de `requiredApprovedIds` supera el umbral de la política.
 * El resultado es `review`, nunca `approve`, para conservar la decisión humana.
 */
export interface IsolatedBlockReviewRule {
  readonly blockingId: string;
  /**
   * Otras proposiciones cuyo bloqueo aislado se trata igual que `blockingId`.
   *
   * Existe porque una misma pregunta tiene una versión por tipo de ticket: solo una
   * aplica a cada ticket, y las dos describen el mismo hueco.
   */
  readonly alsoBlockingIds?: readonly string[];
  /** La clasificación que debe resolver con efecto `approve`. */
  readonly classificationId: string;
  /** Evidencia estructural que debe superar `approveAt`. */
  readonly requiredApprovedIds: readonly string[];
}

/**
 * Un gate declarado.
 *
 * `appliesTo` es la precondición de estado. Existe porque un gate no debe dar
 * una respuesta plausible a una pregunta que no aplica: se descubrió evaluando
 * el gate de plan sobre un ticket ya cerrado y publicado, donde el resultado
 * parecía una señal sobre el ticket y era una señal sobre el uso.
 */
export interface GateDefinition {
  readonly id: string;
  readonly title: string;
  /** Transición del pipeline que protege. */
  readonly transition: string;
  /** Humano, automático, o híbrido: automático primero y humano si duda. */
  readonly mode: "human" | "auto" | "hybrid";
  /** Estados del ticket en los que este gate tiene sentido. */
  readonly appliesTo: readonly string[];
  readonly propositions: readonly Proposition[];
  /**
   * `true` si los criterios de aceptación del sujeto se despliegan como
   * proposiciones atómicas **de este gate**.
   *
   * Es una decisión semántica de cada compuerta, no una regla general, y costó
   * tres tickets reales descubrirlo. La proposición por criterio pregunta «existe
   * en `## Plan` al menos un paso que satisface este criterio», y al expandir, las
   * proposiciones atómicas **pasan a dar el veredicto** y las fijas quedan
   * descriptivas.
   *
   * En el gate de plan eso es exactamente lo que se quiere: evalúa el plan, y el
   * plan es lo que tiene que cubrir los criterios. En el de **análisis** es un
   * sinsentido: protege `analyzed → planned`, así que el plan es justo lo que
   * todavía no existe. Los criterios puntuaban 0,03 —«ningún paso del plan lo
   * satisface», literalmente cierto y completamente inútil— y arrastraban a
   * bloqueo un diagnóstico que puntuaba 0,94 en todas sus dimensiones propias.
   *
   * Un gate que evalúa un artefacto que aún no existe no mide calidad: mide la
   * ausencia de algo que nadie pidió todavía.
   */
  readonly criteriaPropositions?: boolean;
  /**
   * Si despliega una proposición por cada impacto que el ticket declara.
   *
   * Un plan no puede ser igual de exigente para un cambio que toca la
   * sincronización que para uno que no, y la diferencia tiene que estar en lo que
   * se pregunta: los impactos vivían en el frontmatter y no llegaban al
   * evaluador, así que un plan que ignoraba la migración se aprobaba igual.
   */
  readonly impactPropositions?: boolean;
  /**
   * Si sus proposiciones son los criterios que declaran un `test:`, y las
   * responde el comando en vez de un modelo.
   *
   * Es la bandera de los gates mecánicos: un criterio que ya tiene su test escrito
   * no necesita que nadie opine sobre si pasa. El comando se comprueba además
   * contra los prefijos que el proyecto autoriza, porque el comando sale del
   * ticket y el ticket lo escribe quien el gate tiene que controlar.
   */
  readonly commandPropositions?: boolean;
  /**
   * Si revisa el diff entregado de un ticket y no el texto del ticket.
   *
   * La corre `runCodeReview`: el riesgo del diff decide cuántos revisores responden, el código
   * comprueba cada hallazgo contra las líneas cambiadas y el evaluador no se elige.
   */
  readonly diffReview?: boolean;
  /**
   * Si despliega la proposición de declaración de Playwright cuando el plan toca
   * una pantalla y el proyecto declara la capacidad.
   */
  readonly interfazProposition?: boolean;
  readonly policy: GatePolicy;
  /**
   * Regla estrecha para degradar un bloqueo internamente contradictorio a
   * revisión humana. Ausente significa que el veto absoluto se conserva.
   */
  readonly isolatedBlockReview?: IsolatedBlockReviewRule;
  readonly mechanicalChecks: readonly MechanicalCheck[];
  /**
   * Proposiciones de modelo cuya banda de revisión resuelve un chequeo de código.
   *
   * Si el chequeo `checkId` da `pass`, una puntuación **en banda** de `propositionId` no
   * produce revisión por sí sola (R-CMP-001): el código ya comprobó lo que se puede comprobar
   * y el modelo, con el dato delante, solo opina sobre otra pregunta. Solo resuelve la banda:
   * un `block` o una proposición bajo `blockAt` conserva su veto, y cualquier otra
   * proposición en banda sigue exigiendo revisión.
   */
  readonly respaldoMecanico?: readonly RespaldoMecanico[];
  /**
   * Respaldo de código para la banda de revisión de los criterios (`criterio_NN`) del gate.
   *
   * Lo que el código comprueba por cada criterio —que un paso del plan lo cita y nombra el
   * archivo de su prueba— lo calcula el motor (`respaldosDeCriterios`) y llega a `decide` como
   * un respaldo por criterio. `desde` es el valor mínimo desde el que ese respaldo resuelve la
   * banda: bajo `desde`, la puntuación sigue exigiendo revisión. `excluyeTipos` son los tipos
   * de ticket donde no se aplica nunca (SECURITY es siempre de una persona).
   *
   * Es un campo aparte de `respaldoMecanico`, que nombra un chequeo fijo del gate: este se
   * decide por criterio y por ticket (R-CMP-004).
   */
  readonly respaldoDeCriterios?: RespaldoDeCriterios;
  /**
   * Comandos que responden proposiciones de forma determinista.
   *
   * Las proposiciones que aparecen aquí se resuelven ejecutando un comando y
   * **no se le preguntan a ningún modelo**. Es la aplicación de la regla "lo
   * decidible en código se decide en código", y es lo que hace que un gate
   * mixto gaste una sola llamada con las proposiciones que sí necesitan juicio.
   */
  readonly commandChecks?: readonly CommandCheckSpec[];
}

/** Una proposición de modelo y el chequeo de código que respalda su banda de revisión. */
export interface RespaldoMecanico {
  readonly propositionId: string;
  readonly checkId: string;
  /**
   * El valor mínimo desde el que el respaldo resuelve la banda. Sin él resuelve toda la banda,
   * como siempre; con él, una puntuación bajo `desde` sigue exigiendo revisión.
   */
  readonly desde?: number;
}

/** La regla de un gate para respaldar la banda de sus criterios con lo que el código comprobó. */
interface RespaldoDeCriterios {
  /** El valor mínimo de `criterio_NN` desde el que el respaldo resuelve la banda. */
  readonly desde: number;
  /** Los tipos de ticket donde el respaldo no se aplica. */
  readonly excluyeTipos: readonly string[];
}

/**
 * El respaldo que resuelve la banda de una proposición evaluada, si lo hay: la proposición está
 * en banda, tiene un respaldo comprobado y su valor llega a `desde`. Es lo que `decide` aplica y
 * lo que el recibo cita en sus notas, así que las dos cuentas no pueden separarse.
 */
export function respaldoQueResuelve(
  respaldadas: readonly RespaldoMecanico[],
  item: Pick<EvaluatedProposition, "id" | "inBand" | "value">,
): RespaldoMecanico | undefined {
  if (!item.inBand) return undefined;
  return respaldadas.find(
    (respaldo) =>
      respaldo.propositionId === item.id &&
      item.value >= (respaldo.desde ?? Number.NEGATIVE_INFINITY),
  );
}

/**
 * Los respaldos de una compuerta que el código comprobó: los de `respaldoMecanico` cuyo chequeo
 * dio `pass`. Es pura, y la usan `runGate` y las pruebas de la decisión.
 */
export function respaldadasPorChequeos(
  definition: Pick<GateDefinition, "respaldoMecanico">,
  checks: readonly MechanicalCheck[],
): readonly RespaldoMecanico[] {
  return (definition.respaldoMecanico ?? []).filter((respaldo) =>
    checks.some((check) => check.id === respaldo.checkId && check.result === "pass"),
  );
}

/** Un comando que responde una proposición sin preguntarle a ningún modelo. */
export interface CommandCheckSpec {
  readonly propositionId: string;
  readonly command: string;
  readonly args?: readonly string[];
  readonly cwd?: string;
  readonly expectExitCode?: number;
  readonly timeoutMs?: number;
  readonly description: string;
  /**
   * Directorios donde el comando deja su evidencia, relativos a la raíz.
   *
   * El evaluador determinista los recorre después de la corrida y adjunta al
   * resultado los archivos que aparecieron en ellos. Sin este campo no cambia
   * nada: un comando que no produce evidencia no tiene nada que recolectar.
   */
  readonly artifactDirs?: readonly string[];
}

/** Efecto declarado de una respuesta. */
export interface GateEffect {
  readonly outcome: GateOutcome;
  readonly reason?: string;
}

/** Los umbrales que convierten probabilidades en decisiones. */
export interface GatePolicy {
  /** A o por encima de esto, una proposición aprueba. */
  readonly approveAt: number;
  /** A o por debajo de esto, una proposición bloquea. */
  readonly blockAt: number;
}

/**
 * Umbrales por defecto.
 *
 * Deliberadamente separados: la banda intermedia es ancha para que un caso
 * ambiguo llegue a una persona en vez de resolverse por un margen estrecho.
 * La documentación de TypeSafe recomienda exactamente esto.
 */
export const DEFAULT_POLICY: GatePolicy = { approveAt: 0.9, blockAt: 0.1 };

/** Lo que respondió el evaluador para una proposición. */
export interface PropositionAnswer {
  readonly id: string;
  readonly kind: PropositionKind;
  /** Probabilidad, para `noul`. */
  readonly value?: number;
  /** Opción elegida, para `choice`. */
  readonly choice?: string;
  /** Posición, para `score`. Puede caer entre dos niveles. */
  readonly score?: number;
  readonly confidence?: number;
  readonly probabilities?: Readonly<Record<string, number>>;
  /**
   * Por qué respondió así el evaluador, en sus palabras.
   *
   * `null` significa «el evaluador no lo dio» —un evaluador determinista, o un
   * modelo que no devolvió texto—, y es distinto de la ausencia del campo, que en un
   * recibo nuevo significaría «se perdió» (R-CDEF-005).
   */
  readonly reason?: string | null;
}

/** Una proposición evaluada, con el detalle que explica la decisión. */
export interface EvaluatedProposition {
  readonly id: string;
  readonly kind: PropositionKind;
  readonly weight: number;
  /** Umbrales efectivos con los que se decidió una proposición booleana. */
  readonly policy?: GatePolicy;
  /** El valor que se comparó contra los umbrales. */
  readonly value: number;
  /**
   * Qué se juzgó, cuando la proposición lo declara.
   *
   * Es lo que permite leer el recibo sin el ticket delante: `criterio_03` en
   * banda de revisión no dice nada, y «Buscar "999" no devuelve resultados» sí.
   */
  readonly description?: string;
  /** Cómo se llamaba ese valor, para el recibo. */
  readonly label: string;
  readonly inBand: boolean;
  readonly effect: GateEffect | null;
  readonly reason: string;
  /** `false` si la proposición solo describe y no emite veredicto. */
  readonly verdict: boolean;
}

/** La decisión de un gate, con todo lo necesario para auditarla. */
export interface GateDecision {
  readonly outcome: GateOutcome;
  readonly reason: string;
  readonly actor: GateActor;
  readonly propositions: readonly EvaluatedProposition[];
  /** Las proposiciones que impidieron aprobar, si las hay. */
  readonly blocking: readonly string[];
  /** Las que quedaron en la banda media, si las hay. */
  readonly inBand: readonly string[];
  /**
   * Las proposiciones en banda que una banda firmada dejó pasar para aprobar.
   * Ausente si no se aplicó ninguna banda o no hubo nada que tolerar.
   */
  readonly toleratedInBand?: readonly string[];
  /**
   * El motivo por el que el gate no tenía nada que evaluar («no aplica»), si lo decidió así.
   *
   * Es un `approve` del motor sin proposiciones: no marca ningún criterio y no escala a nadie.
   * Se distingue de una aprobación por vacuidad porque lleva su motivo y el informe lo dice.
   */
  readonly noAplica?: string;
}

/**
 * La política de banda de revisión que una persona firmó para una compuerta.
 *
 * Solo la construye el motor, desde una entrada firmada de `gate-thresholds`: un gate no
 * amplía su propia autoridad.
 */
export interface ReviewBand {
  /** Bajo este valor una proposición en banda exige revisión. */
  readonly floor: number;
  /** Con esta cantidad (o más) de proposiciones en banda, se exige revisión. */
  readonly maxInBand: number;
  /** Proposiciones críticas: en banda exigen revisión sin importar su valor. */
  readonly critical: readonly string[];
}

/**
 * Aplica la banda a las proposiciones en banda de una decisión.
 *
 * Devuelve las que se toleran para aprobar, o `null` si alguna razón exige revisión:
 * una bajo el piso, una crítica, una que no es booleana, o `maxInBand` o más en banda.
 * Es pura, y la usa tanto `decide` como la repetición de recibos.
 */
export function aplicarBanda(
  evaluated: readonly EvaluatedProposition[],
  band: ReviewBand,
): { readonly tolerated: readonly string[]; readonly motivo: string } | null {
  const inBand = evaluated.filter((item) => item.verdict && item.inBand);
  if (inBand.length === 0) return { tolerated: [], motivo: "" };
  if (inBand.length >= band.maxInBand) return null;
  for (const item of inBand) {
    if (item.kind !== "noul") return null;
    if (item.value < band.floor) return null;
    if (band.critical.includes(item.id)) return null;
  }
  const ids = inBand.map((item) => item.id);
  return {
    tolerated: ids,
    motivo:
      `aprobado por la banda firmada (piso ${band.floor}, máximo ${band.maxInBand} en banda): ` +
      `toleradas ${inBand.map((item) => item.label).join(", ")}`,
  };
}

/** Error de contrato: una proposición mal definida es un gate roto. */
export class GateDefinitionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GateDefinitionError";
  }
}

/** Valida los umbrales de una política. */
export function validatePolicy(policy: GatePolicy): void {
  const { approveAt, blockAt } = policy;
  for (const [nombre, valor] of [
    ["approveAt", approveAt],
    ["blockAt", blockAt],
  ] as const) {
    if (typeof valor !== "number" || !Number.isFinite(valor) || valor < 0 || valor > 1) {
      throw new GateDefinitionError(`${nombre} debe ser un número entre 0 y 1.`);
    }
  }
  if (blockAt >= approveAt) {
    // Sin separación no hay banda media, y sin banda media todo caso ambiguo se
    // resuelve por un margen arbitrario en vez de llegar a una persona.
    throw new GateDefinitionError(
      `blockAt (${blockAt}) debe ser menor que approveAt (${approveAt}): ` +
        "sin separación no hay banda de revisión.",
    );
  }
}

/** `true` si el efecto aprueba. */
function isApprove(effect: GateEffect): boolean {
  return effect.outcome === "approve";
}

/**
 * Decide el resultado de un gate a partir de las respuestas.
 *
 * El algoritmo, en orden:
 *
 * 1. **Un bloqueo tiene veto absoluto.** Cualquier proposición bloqueada —por
 *    efecto explícito de una elección, o por caer bajo el umbral de bloqueo—
 *    decide el gate, sin importar lo que digan las demás. Un solo criterio
 *    incumplido es suficiente para no aprobar.
 * 2. **Si todas las proposiciones con efecto aprueban, el gate aprueba.**
 * 3. **Cualquier otro caso va a revisión humana**, con las proposiciones
 *    responsables identificadas.
 *
 * La asimetría es deliberada: aprobar exige que todo esté claro; bloquear basta
 * con que una cosa esté clara en contra. Es la única forma de que un gate
 * automático sea seguro por defecto.
 */
export function decide(
  propositions: readonly Proposition[],
  answers: readonly PropositionAnswer[],
  policy: GatePolicy = DEFAULT_POLICY,
  isolatedBlockReview?: IsolatedBlockReviewRule,
  reviewBand?: ReviewBand,
  respaldadas: readonly RespaldoMecanico[] = [],
): GateDecision {
  validatePolicy(policy);

  const byId = new Map(answers.map((answer) => [answer.id, answer]));
  const evaluated: EvaluatedProposition[] = [];

  for (const proposition of propositions) {
    const answer = byId.get(proposition.id);
    if (answer === undefined) {
      throw new GateDefinitionError(
        `El evaluador no respondió la proposición "${proposition.id}". ` +
          "Un gate no puede decidir con información incompleta.",
      );
    }

    if (proposition.kind === "noul") {
      evaluated.push(evaluateNoul(proposition, answer, policy));
    } else if (proposition.kind === "choice") {
      evaluated.push(evaluateChoice(proposition, answer));
    } else {
      evaluated.push(evaluateScore(proposition, answer));
    }
  }

  // Las proposiciones descriptivas se evalúan y se registran, pero no deciden.
  const decides = (item: EvaluatedProposition): boolean => item.verdict;

  const blocking = evaluated.filter(
    (item) => decides(item) && item.effect?.outcome === "block" && !item.inBand,
  );
  if (blocking.length > 0) {
    if (isIsolatedBlockContradiction(blocking, evaluated, policy, isolatedBlockReview)) {
      return {
        outcome: "review",
        reason:
          `contradicción interna: ${blocking[0]?.id} bloquea mientras la clasificación ` +
          "y la evidencia estructural requerida aprobaron; se degrada a revisión humana",
        actor: "model",
        propositions: evaluated,
        blocking: blocking.map((item) => item.id),
        inBand: [],
      };
    }
    return {
      outcome: "block",
      reason: blocking.map((item) => item.reason).join("; "),
      actor: "model",
      propositions: evaluated,
      blocking: blocking.map((item) => item.id),
      inBand: [],
    };
  }

  // Una proposición en banda que un chequeo de código ya respaldó no exige revisión (R-CMP-001).
  // Se separa **después** del veto del `block`, así que no levanta ningún bloqueo.
  const respaldo = (item: EvaluatedProposition): RespaldoMecanico | undefined =>
    respaldoQueResuelve(respaldadas, item);
  const respaldadasEnBanda = evaluated.filter((item) => decides(item) && respaldo(item));
  const inBand = evaluated.filter(
    (item) => decides(item) && item.inBand && respaldo(item) === undefined,
  );
  const motivoRespaldo = respaldadasEnBanda
    .map(
      (item) =>
        `${item.label} en banda, respaldada por el chequeo de código ` +
        `${respaldo(item)?.checkId}=pass`,
    )
    .join("; ");
  let tolerated: readonly string[] = [];
  let motivoBanda = "";
  if (inBand.length > 0) {
    const tolerada =
      reviewBand === undefined
        ? null
        : aplicarBanda(
            evaluated.filter((item) => respaldo(item) === undefined),
            reviewBand,
          );
    if (tolerada === null) {
      return {
        outcome: "review",
        reason: inBand.map((item) => item.reason).join("; "),
        actor: "model",
        propositions: evaluated,
        blocking: [],
        inBand: inBand.map((item) => item.id),
      };
    }
    tolerated = tolerada.tolerated;
    motivoBanda = tolerada.motivo;
  }

  const notApproving = evaluated.filter(
    (item) =>
      decides(item) &&
      item.effect !== null &&
      !isApprove(item.effect) &&
      !tolerated.includes(item.id) &&
      respaldo(item) === undefined,
  );
  if (notApproving.length > 0) {
    return {
      outcome: "review",
      reason: notApproving.map((item) => item.reason).join("; ") + procedencia(evaluated),
      actor: "model",
      propositions: evaluated,
      blocking: [],
      inBand: [],
    };
  }

  return {
    outcome: "approve",
    reason:
      (tolerated.length > 0 ? motivoBanda : "todas las proposiciones claras") +
      (motivoRespaldo === ""
        ? ""
        : `${tolerated.length > 0 ? "; " : ": "}${motivoRespaldo}`) +
      procedencia(evaluated),
    actor: "model",
    propositions: evaluated,
    blocking: [],
    inBand: [],
    ...(tolerated.length > 0 ? { toleratedInBand: tolerated } : {}),
  };
}

/**
 * `true` solo para la excepción declarada por un gate concreto.
 *
 * Las dimensiones requeridas se comprueban por valor y por efecto: así no
 * basta con que estén fuera de banda, sino que deben aprobar de verdad según
 * la política que recibió esta decisión.
 */
function isIsolatedBlockContradiction(
  blocking: readonly EvaluatedProposition[],
  evaluated: readonly EvaluatedProposition[],
  policy: GatePolicy,
  rule: IsolatedBlockReviewRule | undefined,
): boolean {
  if (
    rule === undefined ||
    blocking.length !== 1 ||
    !(
      [rule.blockingId, ...(rule.alsoBlockingIds ?? [])] as readonly (string | undefined)[]
    ).includes(blocking[0]?.id)
  ) {
    return false;
  }

  const classification = evaluated.find((item) => item.id === rule.classificationId);
  if (classification?.effect?.outcome !== "approve") return false;

  return rule.requiredApprovedIds.every((id) => {
    const item = evaluated.find((candidate) => candidate.id === id);
    if (item === undefined) return false;
    // Una proposición descriptiva no vota: se registra y no decide. Exigirle el
    // umbral convertía un valor sin significado —`riesgos_cubren_impactos` cuando el
    // ticket no declara impactos— en el motivo para conservar un BLOCK que el resto
    // del recibo contradice (R-CDEF-003).
    if (!item.verdict) return true;
    return item.value >= policy.approveAt && item.effect?.outcome === "approve";
  });
}

/**
 * De dónde salió el veredicto, cuando no salió de todas.
 *
 * Un gate expandido con los criterios del ticket conserva sus dimensiones fijas
 * como descriptivas, y en el recibo aparecían **igual que las que deciden**: con su
 * valor y su banda. Eso afirma algo falso. Se leyó un `compatibilidad_hacia_atras`
 * a 0.59 con su «revisión» en un ticket de sincronización como si el gate hubiera
 * señalado un problema de compatibilidad, y no había señalado nada: esa proposición
 * no podía votar, y de hecho **ninguna de las ocho fijas llegó a votar en los 63
 * tickets del registro**.
 *
 * Decirlo en el motivo es lo mínimo para que el número no engañe. La distinción
 * estaba en `verdict` desde el principio; lo que faltaba era contarla.
 */
function procedencia(evaluated: readonly EvaluatedProposition[]): string {
  const votaron = evaluated.filter((item) => item.verdict).length;
  const contexto = evaluated.length - votaron;
  if (contexto === 0) return "";

  return (
    ` (decidieron ${votaron} de ${evaluated.length} proposiciones; ` +
    `${contexto} son contexto y no emiten veredicto)`
  );
}

/**
 * El valor con dos decimales, o con los que hagan falta para no redondearlo al otro lado de un
 * umbral: 0,895 bajo `approveAt` 0,9 se muestra «0.895», no «0.90».
 */
function formatoJuntoAlUmbral(value: number, policy: GatePolicy): string {
  const cruza = (texto: string): boolean => {
    const mostrado = Number(texto);
    return (
      (value < policy.approveAt && mostrado >= policy.approveAt) ||
      (value > policy.blockAt && mostrado <= policy.blockAt)
    );
  };
  for (let decimales = 2; decimales < 6; decimales += 1) {
    const texto = value.toFixed(decimales);
    if (!cruza(texto)) return texto;
  }
  return String(value);
}

/** Evalúa una proposición booleana contra los umbrales. */
function evaluateNoul(
  proposition: NoulProposition,
  answer: PropositionAnswer,
  policy: GatePolicy,
): EvaluatedProposition {
  const effectivePolicy = proposition.policy ?? policy;
  validatePolicy(effectivePolicy);
  const value = answer.value;
  if (typeof value !== "number" || value < 0 || value > 1) {
    throw new GateDefinitionError(
      `La proposición "${proposition.id}" esperaba una probabilidad entre 0 y 1 ` +
        `y recibió ${JSON.stringify(value)}.`,
    );
  }

  const weight = proposition.weight ?? 1;
  const formatted = formatoJuntoAlUmbral(value, effectivePolicy);

  if (value <= effectivePolicy.blockAt) {
    return {
      id: proposition.id,
      kind: "noul",
      ...(proposition.description === undefined
        ? {}
        : { description: proposition.description }),
      weight,
      policy: effectivePolicy,
      value,
      label: `${proposition.id}=${formatted}`,
      inBand: false,
      effect: { outcome: "block" },
      reason: `falló ${proposition.id}=${formatted}`,
      verdict: proposition.verdict !== false,
    };
  }

  if (value >= effectivePolicy.approveAt) {
    return {
      id: proposition.id,
      kind: "noul",
      ...(proposition.description === undefined
        ? {}
        : { description: proposition.description }),
      weight,
      policy: effectivePolicy,
      value,
      label: `${proposition.id}=${formatted}`,
      inBand: false,
      effect: { outcome: "approve" },
      reason: `${proposition.id}=${formatted} ✓`,
      verdict: proposition.verdict !== false,
    };
  }

  return {
    id: proposition.id,
    kind: "noul",
    ...(proposition.description === undefined
      ? {}
      : { description: proposition.description }),
    weight,
    policy: effectivePolicy,
    value,
    label: `${proposition.id}=${formatted}`,
    inBand: true,
    effect: { outcome: "review" },
    reason:
      `${proposition.id}=${formatted} en banda de revisión ` +
      `(${effectivePolicy.blockAt}–${effectivePolicy.approveAt})`,
    verdict: proposition.verdict !== false,
  };
}

/** Evalúa una elección según el efecto declarado de la opción elegida. */
function evaluateChoice(
  proposition: ChoiceProposition,
  answer: PropositionAnswer,
): EvaluatedProposition {
  const choice = answer.choice;
  if (typeof choice !== "string") {
    throw new GateDefinitionError(
      `La proposición "${proposition.id}" esperaba una opción y recibió ` +
        `${JSON.stringify(choice)}.`,
    );
  }
  if (!Object.hasOwn(proposition.criteria, choice)) {
    throw new GateDefinitionError(
      `La proposición "${proposition.id}" recibió la opción "${choice}", ` +
        `que no está entre las declaradas: ${Object.keys(proposition.criteria).join(", ")}.`,
    );
  }

  const effect = proposition.effects?.[choice];
  if (effect === undefined) {
    // Una opción sin efecto declarado no aprueba por omisión: eso convertiría
    // un olvido en el archivo del gate en una aprobación silenciosa.
    return {
      id: proposition.id,
      kind: "choice",
      weight: 1,
      value: answer.confidence ?? 0,
      label: `${proposition.id}=${choice}`,
      inBand: false,
      effect: { outcome: "review" },
      reason: `la opción "${choice}" no declara efecto; requiere revisión`,
      verdict: proposition.verdict !== false,
    };
  }

  return {
    id: proposition.id,
    kind: "choice",
    weight: 1,
    value: answer.confidence ?? 0,
    label: `${proposition.id}=${choice}`,
    inBand: false,
    effect,
    reason: effect.reason ?? `${proposition.id}=${choice}`,
    verdict: proposition.verdict !== false,
  };
}

/**
 * Evalúa una posición en una escala.
 *
 * El `score` puede caer **entre** dos niveles —el modelo devuelve un número, no
 * un índice— así que se compara contra el nivel inmediatamente inferior: una
 * posición de 2.4 se juzga con las reglas del nivel 2. Es la lectura
 * conservadora, porque el nivel 3 sería más permisivo en una escala de
 * cobertura y más grave en una de riesgo.
 */
function evaluateScore(
  proposition: ScoreProposition,
  answer: PropositionAnswer,
): EvaluatedProposition {
  const score = answer.score;
  if (typeof score !== "number" || !Number.isFinite(score)) {
    throw new GateDefinitionError(
      `La proposición "${proposition.id}" esperaba una posición y recibió ` +
        `${JSON.stringify(score)}.`,
    );
  }

  const level = Math.floor(score);
  const effect = proposition.levels[level];

  if (effect === undefined) {
    return {
      id: proposition.id,
      kind: "score",
      weight: 1,
      value: score,
      label: `${proposition.id}=${score}`,
      inBand: false,
      effect: { outcome: "review" },
      reason: `el nivel ${level} no declara efecto; requiere revisión`,
      verdict: proposition.verdict !== false,
    };
  }

  return {
    id: proposition.id,
    kind: "score",
    weight: 1,
    value: score,
    label: `${proposition.id}=${score}`,
    inBand: false,
    effect,
    reason: effect.reason ?? `${proposition.id}=${score} → nivel ${level}`,
    verdict: proposition.verdict !== false,
  };
}

/**
 * Media ponderada de las proposiciones booleanas.
 *
 * Es informativa, para el recibo y para calibrar: la decisión **no** se toma con
 * este número, porque promediar permite que una proposición claramente
 * incumplida quede compensada por otras que van bien. Un gate no debe poder
 * aprobar con un criterio en contra.
 */
export function weightedMean(decision: GateDecision): {
  mean: number;
  totalWeight: number;
} {
  const nouls = decision.propositions.filter((item) => item.kind === "noul");
  const totalWeight = nouls.reduce((sum, item) => sum + item.weight, 0);
  if (totalWeight === 0) return { mean: 0, totalWeight: 0 };
  const weighted = nouls.reduce((sum, item) => sum + item.value * item.weight, 0);
  return { mean: weighted / totalWeight, totalWeight };
}
