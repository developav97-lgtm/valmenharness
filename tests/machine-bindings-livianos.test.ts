/**
 * `cupos-livianos` en el bloque `pruebas` del binding (feature mejoras-corrida-pruebas, S2):
 * lectura (C3), rechazo de un valor inválido (C4) y defecto sin cupo liviano (C5).
 */
import { describe, expect, it } from "vitest";

import {
  parseMachineBindings,
  renderMachineBindings,
  resolveMachineTests,
} from "../packages/adapter/src/index.js";

const base = (pruebas: string): string =>
  [
    "schema-version: 1",
    "machine-id: lab",
    "managed-execution-capacity: 1",
    "projects:",
    "  p:",
    "    root: /tmp/p",
    `    pruebas: ${pruebas}`,
    "",
  ].join("\n");

describe("cupos-livianos en el binding", () => {
  it("C3: se lee, se resuelve y se serializa", () => {
    const leido = parseMachineBindings(base("{ cupos: 1, cupos-livianos: 3 }"));
    const binding = leido.projects["p"];
    expect(binding?.pruebas?.cuposLivianos).toBe(3);
    expect(resolveMachineTests(binding).cuposLivianos).toBe(3);
    const texto = renderMachineBindings(leido);
    expect(texto).toContain("cupos-livianos: 3");
    expect(parseMachineBindings(texto).projects["p"]?.pruebas?.cuposLivianos).toBe(3);
  });

  it.each(["0", "-1", "abc", "1.5"])("C4: el valor %s se rechaza nombrando la clave", (valor) => {
    expect(() => parseMachineBindings(base(`{ cupos-livianos: ${valor} }`))).toThrow(
      /cupos-livianos/,
    );
  });

  it("C5: sin la clave no hay cupo liviano y lo demás queda igual", () => {
    const binding = parseMachineBindings(base("{ cupos: 2 }")).projects["p"];
    const resuelto = resolveMachineTests(binding);
    expect(resuelto.cuposLivianos).toBeUndefined();
    expect(resuelto.cupos).toBe(2);
    expect(resolveMachineTests(undefined).cuposLivianos).toBeUndefined();
    expect(renderMachineBindings(parseMachineBindings(base("{ cupos: 2 }")))).not.toContain(
      "cupos-livianos",
    );
  });
});
