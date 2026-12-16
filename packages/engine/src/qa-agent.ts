/**
 * La compuerta `qa-agent` (R-QAAG-003, R-QAAG-004 y R-QAAG-005).
 *
 * Prueba un ticket elegible en un `git worktree` limpio, creado desde el commit entregado, con la
 * configuración y los scripts de pruebas del commit **base** —lo que el agente haya editado en su
 * árbol de trabajo no cuenta— y solo con los comandos exactos que el base autoriza. En un BUGFIX
 * exige que las pruebas nuevas fallen contra el base. Deja un recibo reproducible y elimina siempre
 * los worktrees. No cierra el ticket ni escribe en él: aprobar la compuerta no es aprobar la QA.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { parseConfig, readList, readQaAgentConfig, readString } from "@valmen/adapter";
import { parseTicket } from "@valmen/core";
import {
  type CommandCheckSpec,
  type GateReceipt,
  commandChecksFor,
  extractCriteriaSpecs,
  partirComando,
} from "@valmen/gate";

import { calcularArbolProbado } from "./arbol-probado.js";
import { type RegistryPaths, findTicket, testSetupConfig } from "./discovery.js";
import { esArchivoDePrueba } from "./path-categories.js";
import { ejecutarGitDeQaAgent, type EjecutorGitQa } from "./qa-agent-git.js";
import {
  type ComandoDeRecibo,
  type ReciboQaAgent,
  type ResultadoContraBase,
  registrarReciboQaAgent,
} from "./qa-agent-receipt.js";
import { currentReceipts, readReceipts } from "./receipts.js";
import { huellaDeReuso } from "./reuso-arbol.js";
import { pruebasDeLaMaquina, variablesDePruebas } from "./test-lane.js";
import { elegibilidadQa, scriptsDeComandos } from "./qa-eligibility.js";
import { cambiosDeRuta, rutasQueCuentan } from "./rutas-tocadas.js";

export interface EjecucionDeComando {
  readonly status: number;
  readonly stdout: string;
  readonly stderr: string;
}

/** Corre un comando sin shell, con entorno mínimo y tope de tiempo. Inyectable para pruebas. */
export type EjecutorDeComando = (
  programa: string,
  args: readonly string[],
  opciones: {
    readonly cwd: string;
    readonly timeoutMs: number;
    /** El entorno completo del comando: el mínimo más lo declarado en `qa-agent.env-passthrough`. */
    readonly env: Readonly<Record<string, string>>;
  },
) => EjecucionDeComando;

/**
 * El entorno de los comandos de prueba. Entorno mínimo: ningún secreto del proceso del agente
 * llega a las pruebas. Solo se suman las variables que el proyecto nombra en
 * `qa-agent.env-passthrough` (por ejemplo `SSH_AUTH_SOCK` para correr en otra máquina) y que el
 * proceso tenga definidas.
 */
export function entornoDeQaAgent(
  passthrough: readonly string[],
  origen: NodeJS.ProcessEnv = process.env,
  pruebas: Readonly<Record<string, string>> = {},
): Record<string, string> {
  const env: Record<string, string> = {};
  for (const nombre of passthrough) {
    const valor = origen[nombre];
    if (valor !== undefined) env[nombre] = valor;
  }
  env["PATH"] = origen["PATH"] ?? "";
  env["HOME"] = origen["HOME"] ?? "";
  env["LANG"] = "C.UTF-8";
  env["CI"] = "1";
  for (const [nombre, valor] of Object.entries(pruebas)) env[nombre] = valor;
  return env;
}

const ejecutarComandoDeVerdad: EjecutorDeComando = (programa, args, { cwd, timeoutMs, env }) => {
  const r = spawnSync(programa, [...args], {
    cwd,
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 16 * 1024 * 1024,
    env: { ...env },
  });
  return {
    status: r.status ?? (r.error === undefined ? 1 : 124),
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
  };
};

export interface QaAgentRequest {
  readonly paths: RegistryPaths;
  readonly ticketId: string;
  readonly base: string;
  readonly delivered: string;
  readonly ahora?: Date;
  readonly ejecutarGit?: EjecutorGitQa;
  readonly ejecutar?: EjecutorDeComando;
  /** El entorno del que se toman las variables declaradas; por defecto, el del proceso. */
  readonly entorno?: NodeJS.ProcessEnv;
  /** El home de la máquina donde está el binding; por defecto, el del usuario. */
  readonly home?: string;
}

export interface ResultadoQaAgent {
  readonly verdict: "approve" | "block";
  readonly reasons: readonly string[];
  readonly recibo: ReciboQaAgent | null;
  readonly reciboPath: string | null;
}

const COLA = 2000;

function sha(texto: string): string {
  return createHash("sha256").update(texto).digest("hex");
}

/** `qa-agent.env-passthrough` del config.yaml de la raíz; sin archivo o sin clave, ninguna. */
function envPassthroughDeLaRaiz(root: string): readonly string[] {
  let texto: string;
  try {
    texto = readFileSync(join(root, ".valmen", "config.yaml"), "utf8");
  } catch {
    return [];
  }
  return readQaAgentConfig(parseConfig(texto)).envPassthrough;
}

/**
 * El `qa-mechanical` aprobado más reciente del **mismo ticket** sobre ese árbol (R-QRU-001).
 *
 * Solo lee los recibos del ticket: el de otro ticket nunca se reutiliza (D-002). Si el recibo
 * guarda `reuseKey`, los comandos de los criterios y la preparación también deben coincidir
 * (D-001); un recibo sin ella se acepta por el árbol, como los de antes de ese campo.
 */
export function buscarReciboParaReuso(
  paths: RegistryPaths,
  ticketId: string,
  arbol: string,
  comandos: readonly CommandCheckSpec[],
  preparacion: readonly string[],
): GateReceipt | undefined {
  let mejor: GateReceipt | undefined;
  for (const recibo of currentReceipts(readReceipts(paths, ticketId))) {
    if (
      recibo.gate !== "qa-mechanical" ||
      recibo.outcome !== "approve" ||
      recibo.humanDecision !== null ||
      recibo.noAplica !== undefined ||
      recibo.testedTree?.hash !== arbol ||
      (recibo.subject !== undefined && recibo.subject !== null && recibo.subject.id !== ticketId)
    )
      continue;
    if (recibo.reuseKey !== undefined && recibo.reuseKey !== huellaDeReuso(arbol, comandos, preparacion))
      continue;
    if (mejor === undefined || recibo.decidedAt > mejor.decidedAt) mejor = recibo;
  }
  return mejor;
}

/** Corre la compuerta. Siempre elimina los worktrees que creó. */
export function correrQaAgent(request: QaAgentRequest): ResultadoQaAgent {
  const { paths, ticketId } = request;
  const ahora = request.ahora ?? new Date();
  const git = (args: readonly string[]) =>
    ejecutarGitDeQaAgent(args, paths.root, request.ejecutarGit);
  const ejecutar = request.ejecutar ?? ejecutarComandoDeVerdad;
  const razones: string[] = [];

  const resolver = (ref: string): string => {
    const r = git(["rev-parse", ref]);
    if (r.status !== 0) throw new Error(`No se pudo resolver ${ref}: ${r.stderr.trim()}`);
    return r.stdout.trim();
  };
  const base = resolver(request.base);
  const delivered = resolver(request.delivered);
  const treeHash = resolver(`${delivered}^{tree}`);

  const ubicado = findTicket(paths, ticketId);
  if (ubicado === undefined) throw new Error(`No existe el ticket ${ticketId}.`);
  const ticket = parseTicket(ubicado.text);

  const cambiosDelDiff = cambiosDeRuta(git, `${base}..${delivered}`);
  const archivosDelDiff = rutasQueCuentan(cambiosDelDiff);

  let reutilizados: ReciboQaAgent["criteriosReutilizados"];
  let reusoOmitido: string | undefined;
  const cerrar = (
    verdict: "approve" | "block",
    comandos: readonly ComandoDeRecibo[],
    contraBase: ResultadoContraBase,
    autorizacion: ReciboQaAgent["authorization"],
  ): ResultadoQaAgent => {
    const recibo: ReciboQaAgent = {
      kind: "qa-agent-receipt",
      ticketId,
      base,
      delivered,
      treeHash,
      verdict,
      reasons: razones,
      commands: comandos,
      resultadoContraBase: contraBase,
      authorization: autorizacion,
      ...(reutilizados === undefined ? {} : { criteriosReutilizados: reutilizados }),
      ...(reusoOmitido === undefined ? {} : { reusoOmitido }),
      at: ahora.toISOString(),
    };
    return {
      verdict,
      reasons: razones,
      recibo,
      reciboPath: registrarReciboQaAgent(paths.root, recibo),
    };
  };

  // La elegibilidad va primero: un ticket que no lo es no corre nada.
  const elegibilidad = elegibilidadQa({ paths, ticketId, ahora, archivosDelDiff });
  if (!elegibilidad.elegible) {
    for (const r of elegibilidad.reglas.filter((x) => !x.cumple))
      razones.push(`no elegible (${r.regla}): ${r.detalle}`);
    return cerrar("block", [], "no-aplica", elegibilidad.autorizacion);
  }

  // La configuración que manda es la del commit base.
  const mostrar = (commit: string, ruta: string): string | null => {
    const r = git(["show", `${commit}:${ruta}`]);
    return r.status === 0 ? r.stdout : null;
  };
  const textoConfig = mostrar(base, ".valmen/config.yaml");
  if (textoConfig === null) {
    razones.push(
      "el commit base no tiene .valmen/config.yaml: no hay comandos autorizados",
    );
    return cerrar("block", [], "no-aplica", elegibilidad.autorizacion);
  }
  const config = parseConfig(textoConfig);
  const permitidos = readList(config, "test-commands", []);
  const segundos = Number(readString(config, "test-timeout", "30"));
  const timeoutMs = (Number.isFinite(segundos) && segundos > 0 ? segundos : 30) * 1000;
  const regresion = readQaAgentConfig(config).regressionCommands;
  // Las variables que pasan salen de la configuración de la raíz, no del base: nombran cosas de la
  // máquina (el agente SSH, la dirección de la torre), no autorizan comandos, y un ticket cuyo base
  // es anterior a la clave también tiene que poder correr donde corren las pruebas.
  const env = entornoDeQaAgent(
    envPassthroughDeLaRaiz(paths.root),
    request.entorno,
    variablesDePruebas(pruebasDeLaMaquina(paths.root, request.home ?? homedir())),
  );

  const criterios = extractCriteriaSpecs(ticket.sections["Criterios de aceptación"] ?? "");
  const { checks, refused } = commandChecksFor(criterios, permitidos, timeoutMs, null);
  for (const r of refused) razones.push(`comando no autorizado por el proyecto: ${r}`);
  for (const comando of regresion) {
    const partes = partirComando(comando);
    const autorizado =
      partes.length > 0 &&
      permitidos.some((p) => {
        const esperado = partirComando(p);
        return (
          esperado.length > 0 &&
          esperado.length <= partes.length &&
          esperado.every((x, i) => x === partes[i])
        );
      });
    if (!autorizado)
      razones.push(`la regresión «${comando}» no está autorizada en test-commands`);
  }
  if (checks.length === 0)
    razones.push("ningún criterio declara un comando de prueba autorizado");
  const esBugfix = ticket.fields.type === "BUGFIX";
  if (esBugfix && regresion.length === 0)
    razones.push(
      "un BUGFIX exige la suite de regresión declarada en qa-agent.regression-commands",
    );
  if (razones.length > 0)
    return cerrar("block", [], "no-aplica", elegibilidad.autorizacion);

  const comandos: ComandoDeRecibo[] = [];
  const correr = (
    fase: ComandoDeRecibo["fase"],
    cwd: string,
    programa: string,
    args: readonly string[],
  ): number => {
    const inicio = Date.now();
    const r = ejecutar(programa, args, { cwd, timeoutMs, env });
    const salida = `${r.stdout}${r.stderr}`;
    comandos.push({
      fase,
      invocacion: [programa, ...args].join(" "),
      exitCode: r.status,
      durationMs: Date.now() - inicio,
      tail: salida.slice(-COLA),
      outputSha256: sha(salida),
    });
    return r.status;
  };

  const tmp = mkdtempSync(join(tmpdir(), "valmen-qa-agent-"));
  const creados: string[] = [];
  let contraBase: ResultadoContraBase = "no-aplica";
  try {
    const crearWorktree = (nombre: string, commit: string): string => {
      const carpeta = join(tmp, nombre);
      const r = git(["worktree", "add", "--detach", carpeta, commit]);
      if (r.status !== 0)
        throw new Error(`No se pudo crear el worktree ${nombre}: ${r.stderr.trim()}`);
      creados.push(carpeta);
      return carpeta;
    };
    // Las pruebas corren con la configuración y los scripts del commit base.
    const imponerBase = (carpeta: string): void => {
      const rutas = [".valmen/config.yaml", ...scriptsDeComandos(permitidos)];
      for (const ruta of rutas) {
        const contenido = mostrar(base, ruta);
        const destino = join(carpeta, ruta);
        if (contenido === null) {
          rmSync(destino, { force: true });
          continue;
        }
        mkdirSync(dirname(destino), { recursive: true });
        writeFileSync(destino, contenido, "utf8");
      }
    };

    const entregado = crearWorktree("entregado", delivered);
    // Con el mismo árbol que un `qa-mechanical` aprobado del ticket, los criterios no se repiten;
    // la regresión y la prueba del BUGFIX contra la base corren siempre. Si el árbol no se puede
    // calcular, se corre todo y la razón queda en el recibo (D-003).
    let origen: GateReceipt | undefined;
    let arbolReutilizado = "";
    try {
      const hayCandidatos = currentReceipts(readReceipts(paths, ticketId)).some(
        (r) => r.gate === "qa-mechanical" && r.outcome === "approve",
      );
      const arbol = hayCandidatos
        ? calcularArbolProbado({ root: entregado, ticketsDir: paths.ticketsDir })
        : null;
      if (arbol !== null) {
        arbolReutilizado = arbol.registro.hash;
        origen = buscarReciboParaReuso(
          paths,
          ticketId,
          arbolReutilizado,
          checks,
          testSetupConfig(paths.root)?.commands ?? [],
        );
      }
    } catch (caught) {
      reusoOmitido = caught instanceof Error ? caught.message : String(caught);
    }
    if (origen !== undefined)
      reutilizados = {
        receiptId: origen.id,
        ticketId,
        treeHash: arbolReutilizado,
        ...(origen.reuseKey === undefined ? {} : { reuseKey: origen.reuseKey }),
      };
    imponerBase(entregado);
    for (const check of origen === undefined ? checks : []) {
      const codigo = correr("entregado", entregado, check.command, check.args ?? []);
      if (codigo !== (check.expectExitCode ?? 0))
        razones.push(
          `${check.description}: el comando salió con ${codigo} contra el entregado`,
        );
    }
    for (const comando of regresion) {
      const [programa, ...args] = partirComando(comando) as [string, ...string[]];
      const codigo = correr("regresion", entregado, programa, args);
      if (codigo !== 0) razones.push(`la regresión «${comando}» salió con ${codigo}`);
    }

    if (esBugfix) {
      const nuevas = cambiosDelDiff
        .filter((c) => c.estado === "A" || c.estado === "C")
        .map((c) => c.ruta)
        .filter((f) => esArchivoDePrueba(f));
      const referidos = checks.filter((c) =>
        (c.args ?? []).some((a) => nuevas.includes(a)),
      );
      if (nuevas.length === 0 || referidos.length === 0) {
        razones.push(
          "un BUGFIX necesita una prueba nueva que un criterio ejecute: el diff no trae ninguna",
        );
        contraBase = "no-reproduce-el-defecto";
      } else {
        const enBase = crearWorktree("base", base);
        imponerBase(enBase);
        for (const f of nuevas) {
          const destino = join(enBase, f);
          mkdirSync(dirname(destino), { recursive: true });
          copyFileSync(join(entregado, f), destino);
        }
        const codigos = referidos.map((c) =>
          correr("base", enBase, c.command, c.args ?? []),
        );
        if (codigos.some((c) => c !== 0)) {
          contraBase = "fallo-como-se-esperaba";
        } else {
          contraBase = "no-reproduce-el-defecto";
          razones.push(
            "la prueba nueva pasa también contra el código base: no reproduce el defecto",
          );
        }
      }
    }
  } catch (caught) {
    razones.push(
      `la compuerta no pudo completarse: ${caught instanceof Error ? caught.message : String(caught)}`,
    );
  } finally {
    for (const carpeta of creados) git(["worktree", "remove", "--force", carpeta]);
    rmSync(tmp, { recursive: true, force: true });
  }
  return cerrar(
    razones.length === 0 ? "approve" : "block",
    comandos,
    contraBase,
    elegibilidad.autorizacion,
  );
}
