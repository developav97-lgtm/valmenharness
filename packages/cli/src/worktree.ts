/**
 * `valmen journey worktree <subcomando> --id <ID>`: el worktree por ticket de la corrida orquestada.
 *
 * Una tabla de subcomandos (`SUBCOMANDOS_DE_WORKTREE`) que otros tickets extienden con su propia
 * entrada. Valida el subcomando y `--id` (salida 2), delega en el motor y da salida 3 a un rechazo.
 */
import {
  type EjecutorDeGit,
  type EjecutorDeProceso,
  type RegistryPaths,
  crearWorktree,
  integrarWorktree,
  podarAgentesInactivos,
  quitarWorktree,
} from "@valmen/engine";
import { EXIT_OK, EXIT_SCHEMA, toFailure } from "@valmen/core";

import { type CommandResult } from "./commands.js";

export interface OpcionesDeWorktree {
  readonly home?: string;
  readonly git?: EjecutorDeGit;
  readonly proceso?: EjecutorDeProceso;
  /** `integrate --conservar`: integra y deja el worktree, la rama y el cupo (por defecto se retiran). */
  readonly conservar?: boolean;
  /** `integrate --aprueba-config --actor --quote`: la aprobación de una persona para config y routing. */
  readonly apruebaConfig?: { readonly actor: string; readonly quote: string };
  /** ¿Existe un proceso con este PID? Se inyecta en las pruebas de la «sesión viva». */
  readonly procesoVivo?: (pid: number) => boolean;
}

type Subcomando = (
  paths: RegistryPaths,
  ticketId: string,
  opciones: OpcionesDeWorktree,
) => string | CommandResult;

function textoDeRetiro(r: ReturnType<typeof quitarWorktree>): string {
  return [
    `Worktree quitado: ${r.carpeta} y rama ${r.rama} borrada (ya estaba integrada en ${r.ramaBase}); ${r.bytes} bytes liberados.`,
    `Cupo de la máquina: ${r.reserva === "liberada" ? "liberado" : "nada que liberar"}.`,
    ...r.avisos.map((a) => `Aviso: ${a}`),
  ].join("\n");
}

/**
 * La poda de los `agent-*` inactivos tras integrar (R-POD-005). Nunca lanza: un fallo es un aviso
 * en stderr y la integración ya hecha conserva su salida 0 (R-POD-003).
 */
function podaDeAgentes(
  paths: RegistryPaths,
  opciones: OpcionesDeWorktree,
): { readonly stdout: string; readonly stderr: string } {
  try {
    const r = podarAgentesInactivos({
      paths,
      ...(opciones.home === undefined ? {} : { home: opciones.home }),
      ...(opciones.git === undefined ? {} : { git: opciones.git }),
      ...(opciones.procesoVivo === undefined ? {} : { procesoVivo: opciones.procesoVivo }),
    });
    if (r.worktrees.length === 0) return { stdout: "", stderr: "" };
    const quitados = r.worktrees.filter((w) => w.resultado === "quitado");
    const bytes = quitados.reduce((suma, w) => suma + w.bytes, 0);
    const lineas = [
      `Worktrees de subagentes podados: ${quitados.length} (${bytes} bytes liberados).`,
      ...r.worktrees
        .filter((w) => w.resultado !== "error")
        .map((w) =>
          w.resultado === "quitado"
            ? `- ${w.ruta}: quitado (${w.bytes} bytes)`
            : `- ${w.ruta}: se conserva (${w.motivo})`,
        ),
      ...(r.recibo === null ? [] : [`Recibo de recuperación: ${r.recibo}`]),
    ];
    const errores = r.worktrees
      .filter((w) => w.resultado === "error")
      .map((w) => `Poda fallida de ${w.ruta} (la integración ya está hecha): ${w.error ?? "error desconocido"}`);
    return {
      stdout: `${lineas.join("\n")}\n`,
      stderr: errores.length === 0 ? "" : `${errores.join("\n")}\n`,
    };
  } catch (caught) {
    return {
      stdout: "",
      stderr: `Poda de worktrees de subagentes fallida (la integración ya está hecha): ${toFailure(caught).message}\n`,
    };
  }
}

const motor = (paths: RegistryPaths, ticketId: string, opciones: OpcionesDeWorktree) => ({
  paths,
  ticketId,
  ...(opciones.home === undefined ? {} : { home: opciones.home }),
  ...(opciones.git === undefined ? {} : { git: opciones.git }),
  ...(opciones.proceso === undefined ? {} : { proceso: opciones.proceso }),
  ...(opciones.procesoVivo === undefined ? {} : { procesoVivo: opciones.procesoVivo }),
  ...(opciones.apruebaConfig === undefined ? {} : { apruebaConfig: opciones.apruebaConfig }),
});

export const SUBCOMANDOS_DE_WORKTREE: Readonly<Record<string, Subcomando>> = Object.freeze({
  create: (paths, ticketId, opciones) => {
    const r = crearWorktree(motor(paths, ticketId, opciones));
    return [
      `Worktree creado: ${r.carpeta} (rama ${r.rama}, desde ${r.ramaBase} en ${r.commit.slice(0, 12)}).`,
      ...(r.liberadas > 0 ? [`Reservas muertas liberadas: ${r.liberadas}`] : []),
      `Cupo de la máquina: ${r.reserva === "reservada" ? "reservado" : "sin reservar"}.`,
      ...r.avisos.map((a) => `Aviso: ${a}`),
    ].join("\n");
  },
  integrate: (paths, ticketId, opciones) => {
    const r = integrarWorktree(motor(paths, ticketId, opciones));
    const integracion =
      r.modo === "nada-que-integrar"
        ? `Nada que integrar: ${r.rama} ya está en ${r.ramaBase}.`
        : [
            r.modo === "avance-directo"
              ? `Rama ${r.rama} integrada en ${r.ramaBase} por avance directo (${r.commit.slice(0, 12)}).`
              : `Rama ${r.rama} integrada en ${r.ramaBase} con merge --no-ff (${r.commit.slice(0, 12)}).`,
            `Registros unidos: ${r.registrosUnidos.length === 0 ? "ninguno" : r.registrosUnidos.join(", ")}.`,
            `Índice de tickets: ${r.indiceRegenerado ? "regenerado" : "sin cambios"}. ${
              r.recompilado
                ? "Recompilado."
                : "Sin recompilar: el proyecto no tiene la receta de compilación del harness (tsconfig.build.json o node_modules/@valmen en la raíz)."
            }`,
            ...(r.entrega === null
              ? []
              : [
                  `Tamaño de la entrega: ${r.entrega.total} líneas (+${r.entrega.añadidas} −${r.entrega.borradas}), tope ${r.entrega.tope}.`,
                ]),
            ...(r.configAprobada === null
              ? []
              : [
                  `Configuración aprobada por ${r.configAprobada.actor}: ${r.configAprobada.archivos.join(", ")}.`,
                ]),
            ...r.avisos.map((a) => `Aviso: ${a}`),
          ].join("\n");
    if (opciones.conservar === true) return integracion;
    let retiro = "";
    let fallo = "";
    try {
      retiro = `${textoDeRetiro(quitarWorktree(motor(paths, ticketId, opciones)))}\n`;
    } catch (caught) {
      fallo = `Retiro fallido (la integración ya está hecha): ${toFailure(caught).message}\nResuélvelo con: valmen journey worktree remove --id ${ticketId}\n`;
    }
    const poda = podaDeAgentes(paths, opciones);
    return {
      stdout: `${integracion}\n${retiro}${poda.stdout}`,
      stderr: `${fallo}${poda.stderr}`,
      exitCode: EXIT_OK,
    };
  },
  remove: (paths, ticketId, opciones) =>
    textoDeRetiro(quitarWorktree(motor(paths, ticketId, opciones))),
});

/** `rest` es lo que sigue a `worktree`: el subcomando. */
export function journeyWorktreeCommand(
  paths: RegistryPaths,
  rest: readonly string[],
  flags: Readonly<Record<string, string | true>>,
  opciones: OpcionesDeWorktree = {},
): CommandResult {
  const admitidos = Object.keys(SUBCOMANDOS_DE_WORKTREE).join(", ");
  const nombre = rest[0];
  const subcomando = nombre === undefined ? undefined : SUBCOMANDOS_DE_WORKTREE[nombre];
  if (subcomando === undefined) {
    return {
      stdout: "",
      stderr: `journey worktree admite: ${admitidos}.\n`,
      exitCode: EXIT_SCHEMA,
    };
  }
  const id = flags["id"];
  if (typeof id !== "string" || id.trim() === "") {
    return {
      stdout: "",
      stderr: `journey worktree ${nombre} requiere --id <ticket>.\n`,
      exitCode: EXIT_SCHEMA,
    };
  }
  const apruebaConfig = flags["aprueba-config"] === true;
  const actor = flags["actor"];
  const quote = flags["quote"];
  const textoDe = (v: string | true | undefined): string => (typeof v === "string" ? v.trim() : "");
  const usaAprobacion = apruebaConfig || actor !== undefined || quote !== undefined;
  if (usaAprobacion && nombre !== "integrate") {
    return {
      stdout: "",
      stderr: `--aprueba-config, --actor y --quote solo se admiten en journey worktree integrate.\n`,
      exitCode: EXIT_SCHEMA,
    };
  }
  if (usaAprobacion && (!apruebaConfig || textoDe(actor) === "" || textoDe(quote) === "")) {
    return {
      stdout: "",
      stderr: `--aprueba-config se usa con --actor <persona> y --quote "<frase>" no vacíos, y ninguna de las dos va sin ella.\n`,
      exitCode: EXIT_SCHEMA,
    };
  }
  try {
    const resultado = subcomando(paths, id, {
      ...opciones,
      conservar: flags["conservar"] === true,
      ...(usaAprobacion
        ? { apruebaConfig: { actor: textoDe(actor), quote: textoDe(quote) } }
        : {}),
    });
    return typeof resultado === "string"
      ? { stdout: `${resultado}\n`, stderr: "", exitCode: EXIT_OK }
      : resultado;
  } catch (caught) {
    const failure = toFailure(caught);
    return { stdout: "", stderr: `${failure.message}\n`, exitCode: failure.exitCode };
  }
}
