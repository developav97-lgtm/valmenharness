/**
 * `GET /api/corrida/resumen` (FEATURE-SERVER-RESUMEN-CORRIDA-20261129, R-RES-001, R-RES-002 y
 * R-RES-003): por feature en curso, su tramo, sus sesiones vivas, sus contadores de tickets, lo que
 * espera al PO y el consumo del tramo.
 *
 * Todo corre sobre un registro temporal, transcripts sintéticos y un reloj inyectado: ninguna
 * prueba lee el HOME ni el registro reales.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  appendDelegationEvent,
  createJourney,
  grantDelegation,
  registrarConsumoDeOrquestador,
} from "../packages/engine/src/index.js";
import { leerResumenDeCorrida } from "../packages/server/src/resumen-corrida.js";
import { handleApi, type ServerContext } from "../packages/server/src/server.js";
import { escribirSesionDeClaude } from "./helpers/claude.js";
import {
  crearEntornoOla,
  enJornada,
  fotoDelArbol,
  ticketEn,
  type EntornoOla,
} from "./helpers/ola.js";

const SLUG = "grande";
const JOR = "JOR-20261129";
const idDe = (n: number): string => `FEATURE-RESUMEN-N${String(n).padStart(3, "0")}-20261129`;
const T0 = Date.parse("2026-11-29T12:00:00.000Z");
const AHORA = T0 + 600_000;
const iso = (segundos: number): string => new Date(T0 + segundos * 1000).toISOString();

let entorno: EntornoOla;
beforeEach(() => {
  entorno = crearEntornoOla();
});
afterEach(() => {
  vi.useRealTimers();
  entorno.limpiar();
});

function escribirFeature(slug: string, ids: string[], porSprint: number): void {
  const base = join(entorno.root, ".valmen", "features", slug);
  mkdirSync(join(base, "spec", "x"), { recursive: true });
  const lineas = [`feature: ${slug}`, "sprints:"];
  for (let i = 0; i < ids.length; i += porSprint) {
    lineas.push(`  - id: S${i / porSprint + 1}`, "    goal: Meta", "    tickets:");
    for (const id of ids.slice(i, i + porSprint)) {
      lineas.push(`      - id: ${id}`, "        title: Ticket", "        depends_on: []");
    }
  }
  lineas.push("coverage:", "  - requirement: R-RESUMEN-X", "    covered_by:", `      - ${ids[0]}`);
  lineas.push("gaps: []", "");
  writeFileSync(join(base, "tickets.yaml"), lineas.join("\n"), "utf8");
  writeFileSync(
    join(base, "feature.md"),
    `---\nschema_version: 2\nid: ${slug}\ntitle: ${slug}\nstate: decomposed\ncreated: 2026-11-29\nupdated: 2026-11-29\n---\n\n# ${slug}\n`,
    "utf8",
  );
  writeFileSync(
    join(base, "spec", "x", "spec.md"),
    "### Requirement: R-RESUMEN-X — El sistema DEBE resumir\n\nTexto.\n",
    "utf8",
  );
}

/** Una feature de `n` tickets en los estados dados (el resto, `approved`), con jornada y delegación. */
function montar(
  n: number,
  estados: Record<number, string>,
  opciones: { jornada?: boolean; delegacion?: boolean } = {},
): string[] {
  const ids = Array.from({ length: n }, (_, i) => idDe(i + 1));
  escribirFeature(SLUG, ids, 2);
  ids.forEach((id, i) => ticketEn(entorno.root, id, estados[i + 1] ?? "approved"));
  if (opciones.jornada !== false) {
    createJourney(entorno.project(), {
      revisionId: "rev-1",
      journeyId: JOR,
      occurredAt: iso(0),
      tickets: ids.map((id, i) => enJornada(id, i + 1)),
    });
  }
  if (opciones.delegacion !== false) {
    grantDelegation({
      paths: entorno.project().paths,
      feature: SLUG,
      quote: "Ejecuta la feature grande de corrido",
      actor: "Juan",
      now: () => new Date(iso(0)),
    });
  }
  return ids;
}

function contexto(extra: Partial<ServerContext> = {}): ServerContext {
  const project = entorno.project();
  return {
    root: entorno.root,
    paths: project.paths,
    authorizedProject: project,
    credentialsFile: join(entorno.home, "credentials"),
    bindingsFile: join(entorno.home, ".valmen", "bindings.local.yaml"),
    env: {},
    home: entorno.home,
    ...extra,
  };
}

interface Resumen {
  features: {
    feature: string;
    jornada: string | null;
    delegacion: string | null;
    tramo: { actual: number; total: number };
    tickets: { pendientes: number; enCurso: number; awaitingUserTests: number; cerrados: number };
    sesiones: { agente: string; principal: boolean; ticket: string | null; modelo: string | null; herramientas: number | null }[];
    esperaAlPo: { tipo: string; ticket: string; accion: string }[];
    consumo: {
      medido: { input: number; output: number; cacheRead: number; cacheWrite: number; sesiones: number };
      restante: { tokensSubagentes: number; costeUsd: number | null };
    };
    aviso: string | null;
  }[];
}

async function pedir(extra: Partial<ServerContext> = {}) {
  vi.useFakeTimers({ toFake: ["Date"], now: AHORA });
  return handleApi("GET", "/api/corrida/resumen", {}, contexto(extra));
}

describe("R-RES-001: tramo, sesiones y contadores por feature", () => {
  it("C1: una feature de 4 tramos con el primero cerrado va en el tramo 2 de 4", () => {
    montar(8, { 1: "closed", 2: "closed" });
    const resumen = leerResumenDeCorrida(entorno.root, {
      project: entorno.project(),
      paths: entorno.project().paths,
      home: entorno.home,
      ahora: AHORA,
      topes: { tickets: 2, olas: 3, tokens: 350000 },
      concurrencia: 3,
    }) as unknown as Resumen;
    expect(resumen.features).toHaveLength(1);
    expect(resumen.features[0]?.tramo).toEqual({ actual: 2, total: 4 });
  });

  it("C2: una feature sin plan de tramos va en el tramo 1 de 1", async () => {
    montar(2, {});
    const r = await pedir();
    expect(r.status).toBe(200);
    expect((r.body as Resumen).features[0]?.tramo).toEqual({ actual: 1, total: 1 });
  });

  it("C3: las sesiones vivas traen su modelo y su conteo de herramientas", async () => {
    const [a, b] = montar(2, { 1: "in_progress", 2: "in_progress" });
    const transcript = (ticket: string, herramientas: number): string[] => [
      JSON.stringify({
        type: "user",
        timestamp: iso(300),
        cwd: "/work/x",
        message: { role: "user", content: `Implementa ${ticket}` },
      }),
      ...Array.from({ length: herramientas }, (_, i) =>
        JSON.stringify({
          type: "assistant",
          timestamp: iso(301 + i),
          message: {
            id: `m-${ticket}-${i}`,
            role: "assistant",
            model: "claude-sonnet-5-5",
            content: [{ type: "tool_use", id: `h-${ticket}-${i}`, name: "Edit", input: {} }],
            stop_reason: "tool_use",
          },
        }),
      ),
    ];
    escribirSesionDeClaude(entorno.home, {
      root: entorno.root,
      id: "orquestadora-1",
      lineas: [
        JSON.stringify({ type: "user", timestamp: iso(0), message: { role: "user", content: "orquesta" } }),
        JSON.stringify({
          type: "assistant",
          timestamp: iso(1),
          message: { id: "p-1", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: "ok" }], stop_reason: "tool_use" },
        }),
      ],
      subagentes: [transcript(a as string, 3), transcript(b as string, 1)],
      modificado: new Date(T0),
    });
    const r = await pedir();
    const sesiones = (r.body as Resumen).features[0]?.sesiones ?? [];
    const sub = sesiones.filter((s) => !s.principal);
    expect(sub.map((s) => [s.ticket, s.modelo, s.herramientas])).toEqual([
      [a, "claude-sonnet-5-5", 3],
      [b, "claude-sonnet-5-5", 1],
    ]);
    expect(sesiones.filter((s) => s.principal)).toHaveLength(1);
  });

  it("C4: los contadores separan pendientes, en curso, awaiting_user_tests y cerrados", async () => {
    montar(5, { 1: "closed", 2: "awaiting_user_tests", 3: "in_progress", 4: "approved", 5: "planned" });
    const r = await pedir();
    expect((r.body as Resumen).features[0]?.tickets).toEqual({
      pendientes: 2,
      enCurso: 1,
      awaitingUserTests: 1,
      cerrados: 1,
    });
  });

  it("C5: sin jornada ni delegación abierta responde 200 con la lista vacía", async () => {
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ features: [] });
  });
});

describe("R-RES-002: lo que espera al PO y el consumo", () => {
  it("C6: con dos tickets en awaiting_user_tests, la espera los lista con ticket y acción", async () => {
    const ids = montar(3, { 1: "awaiting_user_tests", 2: "awaiting_user_tests", 3: "in_progress" });
    const r = await pedir();
    const espera = (r.body as Resumen).features[0]?.esperaAlPo ?? [];
    const pruebas = espera.filter((e) => e.tipo === "pruebas");
    expect(pruebas.map((e) => e.ticket).sort()).toEqual([ids[0], ids[1]]);
    for (const e of pruebas) expect(e.accion).not.toBe("");
  });

  it("las paradas de la delegación también esperan al PO", async () => {
    const ids = montar(2, { 1: "in_progress" });
    const d = grantDelegation({
      paths: entorno.project().paths,
      feature: SLUG,
      quote: "Otra",
      actor: "Juan",
      now: () => new Date(iso(5)),
    });
    appendDelegationEvent(entorno.root, d.id, { kind: "stop", ticketId: ids[0] as string, detail: "El plan toca despliegue" });
    const r = await pedir();
    const espera = (r.body as Resumen).features[0]?.esperaAlPo ?? [];
    expect(espera).toContainEqual(expect.objectContaining({ tipo: "parada", ticket: ids[0] }));
  });

  it("la parada de un ticket ya cerrado no espera al PO", async () => {
    const ids = montar(2, { 1: "closed", 2: "in_progress" });
    const d = grantDelegation({
      paths: entorno.project().paths,
      feature: SLUG,
      quote: "Otra",
      actor: "Juan",
      now: () => new Date(iso(5)),
    });
    appendDelegationEvent(entorno.root, d.id, { kind: "stop", ticketId: ids[0] as string, detail: "BLOCK del plan" });
    const r = await pedir();
    const paradas = ((r.body as Resumen).features[0]?.esperaAlPo ?? []).filter((e) => e.tipo === "parada");
    expect(paradas).toEqual([]);
  });

  it("de varias paradas del mismo ticket abierto solo espera la última", async () => {
    const ids = montar(2, { 1: "in_progress" });
    const d = grantDelegation({
      paths: entorno.project().paths,
      feature: SLUG,
      quote: "Otra",
      actor: "Juan",
      now: () => new Date(iso(5)),
    });
    appendDelegationEvent(entorno.root, d.id, { kind: "stop", ticketId: ids[0] as string, detail: "Primera" });
    appendDelegationEvent(entorno.root, d.id, { kind: "stop", ticketId: ids[0] as string, detail: "Segunda" });
    const r = await pedir();
    const paradas = ((r.body as Resumen).features[0]?.esperaAlPo ?? []).filter((e) => e.tipo === "parada");
    expect(paradas).toEqual([expect.objectContaining({ ticket: ids[0], accion: "Segunda" })]);
  });

  it("una feature con la delegación abierta pero todos sus tickets cerrados no sale en curso", async () => {
    montar(2, { 1: "closed", 2: "closed" }, { jornada: false });
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ features: [] });
  });

  it("C7: trae el consumo medido del tramo y el estimado restante del plan", () => {
    montar(8, { 1: "closed", 2: "closed" });
    registrarConsumoDeOrquestador(
      { root: entorno.root, paths: entorno.project().paths },
      {
        journeyId: JOR,
        tramo: 2,
        sessionReference: "orq-1",
        input: 1000,
        output: 200,
        cacheRead: 5000,
        cacheWrite: 300,
        source: "prueba",
        occurredAt: iso(10),
      },
    );
    const resumen = leerResumenDeCorrida(entorno.root, {
      project: entorno.project(),
      paths: entorno.project().paths,
      home: entorno.home,
      ahora: AHORA,
      topes: { tickets: 2, olas: 3, tokens: 350000 },
      concurrencia: 3,
    }) as unknown as Resumen;
    const consumo = resumen.features[0]?.consumo;
    expect(consumo?.medido).toEqual({ input: 1000, output: 200, cacheRead: 5000, cacheWrite: 300, sesiones: 1 });
    expect(typeof consumo?.restante.tokensSubagentes).toBe("number");
    expect(consumo?.restante).toHaveProperty("costeUsd");
  });

  it("una feature con registro roto sale con aviso y el resto sigue", async () => {
    montar(2, {});
    // Un grafo ilegible: la delegación sigue abierta pero el tickets.yaml ya no se lee.
    writeFileSync(join(entorno.root, ".valmen", "features", SLUG, "tickets.yaml"), "::: no es yaml", "utf8");
    const r = await pedir();
    expect(r.status).toBe(200);
    const f = (r.body as Resumen).features[0];
    expect(f?.aviso).not.toBeNull();
    expect(f?.tickets).toEqual({ pendientes: 0, enCurso: 0, awaitingUserTests: 0, cerrados: 0 });
  });
});

describe("R-RES-003: solo lectura y sin token", () => {
  it("C8: pedir el resumen no modifica ningún archivo del registro", async () => {
    montar(3, { 1: "awaiting_user_tests", 2: "in_progress" });
    const antes = fotoDelArbol(entorno.root);
    const r = await pedir();
    expect(r.status).toBe(200);
    expect(fotoDelArbol(entorno.root)).toEqual(antes);
  });

  it("C9: con el servidor abierto a la red y token de escritura, el GET responde 200 sin token", async () => {
    montar(2, {});
    const r = await pedir({ writeToken: "secreto-de-prueba" });
    expect(r.status).toBe(200);
    expect((r.body as Resumen).features).toHaveLength(1);
    expect(JSON.stringify(r.body)).not.toContain("secreto-de-prueba");
  });
});
