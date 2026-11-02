#!/usr/bin/env node
/**
 * Escribe los vectores de la compuerta `plan` que salen de los recibos reales de la semana
 * (IMPROVEMENT-BENCH-CALIBRAR-PLAN-CON-RECIBOS-20261101).
 *
 * Uso: `node scripts/vectores-plan-de-recibos.mjs <raíz-SaiOpenCloud>`
 *
 * Es de solo lectura sobre el registro del proyecto: lee `<raíz>/.valmen/receipts/*.jsonl` y
 * el historial de git de `docs/tickets/2026/<ID>/ticket.md`, y escribe únicamente
 * `tests/fixtures/recibos-plan-semana-20261026.jsonl`, un vector por línea. El fixture sale de
 * este guion, no de una edición a mano.
 *
 * Toma los recibos `plan` decididos del 2026-10-26 al 2026-11-01, la última línea por id, y
 * elige: los 6 REVIEW sin hueco, el vector SECURITY, el de CANARIO-PILOTO plan-5, dos APPROVE
 * y todos los BLOCK (sin texto). A los que llevan texto les reconstruye el ticket probando las
 * versiones del historial hasta dar con la que coincide en `stateHash` (`buildGateState` +
 * `hashState`): sin esa coincidencia no hay vector, porque un texto que no es el que se evaluó
 * calibra otra cosa.
 */
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { parseTicket } from "../packages/core/dist/index.js";
import { buildGateState } from "../packages/engine/dist/index.js";
import { hashState } from "../packages/gate/dist/index.js";

const DESDE = "2026-10-26";
const HASTA = "2026-11-02";
const DESTINO = join(
  dirname(fileURLToPath(import.meta.url)),
  "..",
  "tests",
  "fixtures",
  "recibos-plan-semana-20261026.jsonl",
);

/** Los vectores con texto, en el orden en que quedan en el fixture. */
const CON_TEXTO = [
  ["review-sin-hueco", "FEATURE-INVENTARIO-CONSULTA-API-20261027", 2],
  ["review-sin-hueco", "FEATURE-INVENTARIO-CONSULTA-PANTALLA-20261015", 1],
  ["review-sin-hueco", "FEATURE-INVENTARIO-SERIAL-PANTALLA-20261027", 1],
  ["review-sin-hueco", "IMPROVEMENT-INVENTARIO-DETALLE-PANTALLA-20261027", 1],
  ["review-sin-hueco", "IMPROVEMENT-INVENTARIO-SINCRONIZACION-PANTALLA-20261027", 1],
  ["review-sin-hueco", "SYNC-AGENTE-CLASE-COMANDO-20261028", 3],
  ["security", "SECURITY-SYNC-SETTINGS-SMTP-20261026", 1],
  ["review-en-banda-baja", "INTEGRATION-INVENTARIO-CANARIO-PILOTO-20261015", 5],
  ["approve", "FEATURE-INVENTARIO-SERIAL-API-20261027", 1],
  ["approve", "BUGFIX-POS-DESCUENTO-EXISTENCIAS-20261028", 1],
];

/** Los recibos `plan` de la semana, la última línea por id: `{ archivo, linea, recibo }`. */
function recibosPlanDeLaSemana(raiz) {
  const dir = join(raiz, ".valmen", "receipts");
  const porId = new Map();
  for (const archivo of readdirSync(dir)
    .filter((nombre) => nombre.endsWith(".jsonl"))
    .sort()) {
    const lineas = readFileSync(join(dir, archivo), "utf8").split("\n");
    lineas.forEach((texto, indice) => {
      if (texto.trim() === "") return;
      let recibo;
      try {
        recibo = JSON.parse(texto);
      } catch {
        return;
      }
      if (recibo.gate !== "plan") return;
      if (recibo.decidedAt < DESDE || recibo.decidedAt >= HASTA) return;
      porId.set(recibo.id, { archivo, linea: indice + 1, recibo });
    });
  }
  return porId;
}

function git(raiz, ...argumentos) {
  return execFileSync("git", ["-C", raiz, ...argumentos], {
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

/** Las versiones del ticket en `git log --all`, de la más nueva a la más vieja. */
function versionesDelTicket(raiz, ticketId) {
  const ruta = `docs/tickets/2026/${ticketId}/ticket.md`;
  const hashes = git(raiz, "log", "--all", "--format=%H", "--", ruta)
    .split("\n")
    .filter((linea) => linea !== "");
  return hashes.map((hash) => ({ hash, texto: git(raiz, "show", `${hash}:${ruta}`) }));
}

/** Busca la versión del ticket cuyo estado coincide con el `stateHash` del recibo. */
function reconstruir(raiz, ticketId, stateHash) {
  for (const { hash, texto } of versionesDelTicket(raiz, ticketId)) {
    for (const variante of [texto, texto.replace(/\[x\]/gi, "[ ]")]) {
      let coincide = false;
      try {
        coincide = hashState(buildGateState(variante)) === stateHash;
      } catch {
        continue;
      }
      if (coincide) return { commit: hash, texto: variante };
    }
  }
  return null;
}

/** El tipo del ticket: el del encabezado de la versión más nueva, o el prefijo del id. */
function tipoDelTicket(raiz, ticketId) {
  try {
    const [nueva] = versionesDelTicket(raiz, ticketId);
    if (nueva !== undefined) return parseTicket(nueva.texto).fields.type;
  } catch {
    // Sin historial legible: el prefijo del id es el tipo en este registro.
  }
  return ticketId.split("-")[0];
}

const IMPACTO = /^(sync_impact|migration_impact|docker_impact)_/;

function impactosDe(recibo) {
  return [
    ...new Set(
      recibo.propositions
        .map((proposicion) => IMPACTO.exec(proposicion.id)?.[1])
        .filter((impacto) => impacto !== undefined),
    ),
  ];
}

/** La respuesta de una proposición, sin el motivo libre del modelo. */
function respuestaDe(respuesta) {
  if (respuesta.kind === "choice") {
    return {
      id: respuesta.id,
      kind: "choice",
      choice: respuesta.choice,
      confidence: respuesta.confidence,
    };
  }
  return { id: respuesta.id, kind: "noul", value: respuesta.value };
}

function construirVectores(raiz) {
  const recibos = recibosPlanDeLaSemana(raiz);
  const vectores = [];
  const omitidos = [];
  const vector = (grupo, { archivo, linea, recibo }, extra) => ({
    id: recibo.id,
    archivo: `.valmen/receipts/${archivo}:${linea}`,
    grupo,
    resultado: recibo.outcome,
    tipo: tipoDelTicket(raiz, recibo.subject.id),
    impactos: impactosDe(recibo),
    respuestas: recibo.modelAnswers.map(respuestaDe),
    ...extra,
  });

  for (const [grupo, ticketId, numero] of CON_TEXTO) {
    const id = `${ticketId}-plan-${numero}`;
    const hallado = [...recibos.values()].find(
      (item) =>
        item.recibo.subject.id === ticketId && item.recibo.id.endsWith(`-plan-${numero}`),
    );
    if (hallado === undefined) throw new Error(`No hay recibo ${id} en la semana.`);
    const texto = reconstruir(raiz, ticketId, hallado.recibo.stateHash);
    if (texto === null) {
      // Sin la versión que se evaluó no hay vector: un texto cercano calibraría otra cosa.
      omitidos.push(
        `${id}: ninguna versión del historial coincide con el stateHash del recibo`,
      );
      continue;
    }
    const { sections } = parseTicket(texto.texto);
    vectores.push(
      vector(grupo, hallado, {
        commit: texto.commit,
        stateHash: hallado.recibo.stateHash,
        Plan: sections["Plan"].trim(),
        "Criterios de aceptación": sections["Criterios de aceptación"]
          .replace(/\[x\]/gi, "[ ]")
          .trim(),
      }),
    );
  }

  const bloqueos = [...recibos.values()]
    .filter((item) => item.recibo.outcome === "block")
    .sort((a, b) => (a.recibo.id < b.recibo.id ? -1 : 1));
  for (const item of bloqueos) vectores.push(vector("block", item, {}));
  return { vectores, omitidos };
}

function main() {
  const [raiz] = process.argv.slice(2);
  if (raiz === undefined) {
    process.stderr.write(
      "Uso: node scripts/vectores-plan-de-recibos.mjs <raíz-SaiOpenCloud>\n",
    );
    process.exit(2);
  }
  const { vectores, omitidos } = construirVectores(raiz);
  for (const omitido of omitidos) process.stderr.write(`Omitido: ${omitido}\n`);
  writeFileSync(
    DESTINO,
    vectores.map((item) => JSON.stringify(item)).join("\n") + "\n",
    "utf8",
  );
  process.stdout.write(`${vectores.length} vectores escritos en ${DESTINO}\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
