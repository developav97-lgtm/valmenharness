/**
 * La plantilla de configuración de pruebas para SaiopenERP (R-ERP-001): carga con los lectores
 * reales y sus ejemplos de binding usan las claves del bloque `pruebas`.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  listBlueprints,
  parseConfig,
  parseMachineBindings,
  readFullSuiteCommands,
  readList,
  readQaAgentConfig,
  resolveMachineTests,
} from "../packages/adapter/src/index.js";

const leer = (ruta: string): string =>
  readFileSync(join(process.cwd(), "templates", "pruebas-erp", ruta), "utf8");

describe("plantilla de pruebas del ERP", () => {
  const config = parseConfig(leer("config.fragment.yaml"));

  it("C6: carga con el lector y cada prefijo de full-suite-commands está en test-commands", () => {
    const completa = readFullSuiteCommands(config);
    const permitidos = readList(config, "test-commands", []);
    expect(completa).not.toBeNull();
    for (const comando of completa ?? []) {
      expect(permitidos.some((prefijo) => comando.startsWith(prefijo))).toBe(true);
    }
    expect(readQaAgentConfig(config).mode).toBe("shadow");
  });

  it("C6: declara test-lane con prefijos pesados que el gate puede correr", () => {
    const carril = readList(config, "test-lane", []);
    expect(carril.length).toBeGreaterThan(0);
    expect(carril).toContain("docker compose run --rm");
  });

  it("C9: declara test-lane-light con las pruebas puntuales, autorizadas y fuera de la fila pesada", () => {
    const livianos = readList(config, "test-lane-light", []);
    const permitidos = readList(config, "test-commands", []);
    const pesados = readList(config, "test-lane", []);
    expect(livianos).toEqual(["python BackEnd/manage.py test"]);
    for (const comando of livianos) {
      expect(permitidos.some((prefijo) => comando.startsWith(prefijo))).toBe(true);
      expect(pesados.some((prefijo) => comando.startsWith(prefijo))).toBe(false);
    }
  });

  it("C7: env-passthrough no contiene nombres con forma de secreto", () => {
    const nombres = readQaAgentConfig(config).envPassthrough;
    expect(nombres.length).toBeGreaterThan(0);
    for (const nombre of nombres) {
      expect(nombre).not.toMatch(/(^|_)(SECRET|TOKEN|PASSWORD|PASS|KEY|CREDENTIALS?|PRIVATE)(_|$)/i);
    }
  });

  it.each([
    { archivo: "binding-torre.yaml", destino: "torre", cupos: 1, paralelo: 4 },
    { archivo: "binding-local.yaml", destino: "local", cupos: 1, paralelo: 2 },
  ])("C8: $archivo usa destino, cupos y paralelo del bloque pruebas", (caso) => {
    const bindings = parseMachineBindings(leer(caso.archivo));
    const efectivo = resolveMachineTests(Object.values(bindings.projects)[0]);
    expect(efectivo).toEqual({
      destino: caso.destino,
      cupos: caso.cupos,
      paralelo: caso.paralelo,
    });
  });

  it("las carpetas de plantillas sin blueprint.yaml no entran al listado de blueprints", () => {
    const ids = listBlueprints(join(process.cwd(), "templates")).map((b) => b.name);
    expect(ids).not.toContain("pruebas-erp");
    expect(ids).not.toContain("pruebas-torre");
  });
});
