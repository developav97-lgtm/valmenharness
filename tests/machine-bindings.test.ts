import { describe, expect, it } from "vitest";

import {
  machineBindingsPath,
  parseConfig,
  parseMachineBindings,
  prepareMachineProjectBinding,
  renderMachineBindings,
  resolveMachineTests,
  readExecutionCapabilities,
  readSharedProjectPolicy,
} from "../packages/adapter/src/index.js";

describe("bindings por máquina", () => {
  it("mantiene project-id en la política compartible y bloquea bindings dentro de config.yaml", () => {
    expect(readSharedProjectPolicy(parseConfig("project-id: valmen-harness\n"))).toEqual({
      projectId: "valmen-harness",
    });

    expect(() =>
      parseConfig(
        [
          "project-id: valmen-harness",
          "machine-bindings:",
          "  root: /Users/juanandrade/Desktop/ValmenHarness",
          "",
        ].join("\n"),
      ),
    ).toThrow("bindings.local.yaml");
  });

  it("mantiene observación y despacho apagados hasta que el proyecto los declare", () => {
    expect(readExecutionCapabilities(parseConfig("project-id: valmen-harness\n"))).toEqual({
      observationSources: [],
      dispatchExecutors: [],
    });

    expect(
      readExecutionCapabilities(
        parseConfig(
          [
            "project-id: valmen-harness",
            "execution:",
            "  observation-sources:",
            "    - hermes",
            "    - opencode",
            "  dispatch-executors:",
            "    - hermes",
            "",
          ].join("\n"),
        ),
      ),
    ).toEqual({
      observationSources: ["hermes", "opencode"],
      dispatchExecutors: ["hermes"],
    });
  });

  it.each([
    ["observation-sources", "Hermes", "etiquetas"],
    ["dispatch-executors", "../hermes", "etiquetas"],
  ])("rechaza una capacidad no portable (%s: %s)", (key, value, message) => {
    expect(() =>
      readExecutionCapabilities(
        parseConfig(["execution:", `  ${key}:`, `    - ${value}`, ""].join("\n")),
      ),
    ).toThrow(message);
  });

  it("rechaza una capacidad repetida", () => {
    expect(() =>
      readExecutionCapabilities(
        parseConfig(
          ["execution:", "  observation-sources:", "    - hermes", "    - hermes", ""].join(
            "\n",
          ),
        ),
      ),
    ).toThrow("no puede repetir");
  });

  it("permite que dos máquinas declaren raíces y perfiles distintos para el mismo proyecto", () => {
    const mac = parseMachineBindings(
      [
        "schema-version: 1",
        "machine-id: juan-macbook",
        "projects:",
        "  valmen-harness:",
        "    root: /Users/juanandrade/Desktop/ValmenHarness",
        "    hermes-profile: harness",
        "",
      ].join("\n"),
    );
    const rp = parseMachineBindings(
      [
        "schema-version: 1",
        "machine-id: rp-ci",
        "projects:",
        "  valmen-harness:",
        "    root: /srv/rp/ValmenHarness",
        "    hermes-profile: rp",
        "",
      ].join("\n"),
    );

    expect(mac.machineId).toBe("juan-macbook");
    expect(rp.machineId).toBe("rp-ci");
    expect(mac.projects["valmen-harness"]).toEqual({
      root: "/Users/juanandrade/Desktop/ValmenHarness",
      hermesProfile: "harness",
    });
    expect(rp.projects["valmen-harness"]?.root).toBe("/srv/rp/ValmenHarness");
    expect(machineBindingsPath("/Users/juanandrade")).toBe(
      "/Users/juanandrade/.valmen/bindings.local.yaml",
    );
  });

  it.each([
    ["root: proyecto", "root"],
    [
      "api-key: no-debe-ir-aqui # valmen:allow-secret ejemplo de campo prohibido",
      "api-key",
    ],
    ["token: no-debe-ir-aqui # valmen:allow-secret ejemplo de campo prohibido", "token"],
  ])("rechaza %s en un binding local", (field, expected) => {
    expect(() =>
      parseMachineBindings(
        [
          "schema-version: 1",
          "machine-id: juan-macbook",
          "projects:",
          "  valmen-harness:",
          `    ${field}`,
          "",
        ].join("\n"),
      ),
    ).toThrow(expected);
  });

  it("declara la capacidad administrada solo en el binding local", () => {
    const base = [
      "schema-version: 1",
      "machine-id: qa-machine",
      "projects:",
      "  valmen-harness:",
      "    root: /tmp/harness",
      "",
    ];
    expect(parseMachineBindings(base.join("\n")).managedExecutionCapacity).toBe(1);
    expect(
      parseMachineBindings(
        [
          "schema-version: 1",
          "machine-id: qa-machine",
          "managed-execution-capacity: 3",
          "projects:",
          "  valmen-harness:",
          "    root: /tmp/harness",
          "",
        ].join("\n"),
      ).managedExecutionCapacity,
    ).toBe(3);
    expect(() =>
      parseMachineBindings(
        base
          .map((line) =>
            line === "projects:" ? "managed-execution-capacity: 0\nprojects:" : line,
          )
          .join("\n"),
      ),
    ).toThrow("entero positivo");
    expect(() => parseConfig("managed-execution-capacity: 2\n")).toThrow(
      "bindings.local.yaml",
    );
  });

  describe("bloque pruebas del binding", () => {
    const withTests = (...lines: string[]): string =>
      [
        "schema-version: 1",
        "machine-id: qa-machine",
        "projects:",
        "  valmen-harness:",
        "    root: /tmp/harness",
        ...lines,
        "",
      ].join("\n");
    const pruebasOf = (text: string) => parseMachineBindings(text).projects["valmen-harness"]?.pruebas;

    it("expone destino, cupos y paralelo declarados, en línea o indentados (R-EQP-001)", () => {
      expect(pruebasOf(withTests("    pruebas: { destino: torre, cupos: 2, paralelo: 6 }"))).toEqual({
        destino: "torre",
        cupos: 2,
        paralelo: 6,
      });
      expect(
        pruebasOf(withTests("    pruebas:", "      destino: torre", "      paralelo: 6")),
      ).toEqual({ destino: "torre", paralelo: 6 });
    });

    it("conserva el bloque al renderizar y al preparar un alta (R-EQP-001)", () => {
      const bindings = parseMachineBindings(
        withTests("    pruebas: { destino: torre, cupos: 2, paralelo: 6 }"),
      );
      expect(pruebasOf(renderMachineBindings(bindings))).toEqual({
        destino: "torre",
        cupos: 2,
        paralelo: 6,
      });
      const prepared = prepareMachineProjectBinding(
        withTests("    pruebas: { destino: torre, paralelo: 6 }"),
        { projectId: "otro-proyecto", root: "/tmp/otro" },
      );
      expect(prepared.status).toBe("created");
      if (prepared.status === "created") {
        expect(pruebasOf(prepared.text)).toEqual({ destino: "torre", paralelo: 6 });
      }
    });

    it("sin bloque, o sin binding, resuelve local con un cupo y paralelo sin fijar (R-EQP-002)", () => {
      expect(resolveMachineTests(parseMachineBindings(withTests()).projects["valmen-harness"])).toEqual({
        destino: "local",
        cupos: 1,
        paralelo: undefined,
      });
      expect(resolveMachineTests(undefined)).toEqual({
        destino: "local",
        cupos: 1,
        paralelo: undefined,
      });
      expect(
        resolveMachineTests(
          parseMachineBindings(withTests("    pruebas: { destino: torre, paralelo: 6 }")).projects[
            "valmen-harness"
          ],
        ),
      ).toEqual({ destino: "torre", cupos: 1, paralelo: 6 });
    });

    it("un binding sin pruebas parsea como antes (regresión)", () => {
      expect(parseMachineBindings(withTests()).projects["valmen-harness"]).toEqual({
        root: "/tmp/harness",
      });
    });

    it.each([
      ["pruebas: { destino: nube }", 'pruebas.destino'],
      ["pruebas: { cupos: 0 }", "pruebas.cupos"],
      ["pruebas: { paralelo: 2.5 }", "pruebas.paralelo"],
      ["pruebas: { paralelo: abc }", "pruebas.paralelo"],
      ["pruebas: { velocidad: 3 }", "velocidad"],
    ])("rechaza un valor inválido (%s) nombrando %s (R-EQP-003)", (line, expected) => {
      expect(() => parseMachineBindings(withTests(`    ${line}`))).toThrow(expected);
    });
  });
});
