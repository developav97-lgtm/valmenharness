import { describe, expect, it } from "vitest";
import { lineasDeArranqueServe } from "../packages/cli/src/serve-salida.js";

const base = { puerto: 4010, raiz: "/proyecto", ipLocal: "100.87.144.45" };

describe("salida de arranque de valmen serve", () => {
  it("con el token de VALMEN_TOKEN no imprime el valor", () => {
    const lineas = lineasDeArranqueServe({
      ...base,
      anfitrion: "100.87.144.45",
      token: "tok-de-entorno", // valmen:allow-secret — valor falso de prueba
      origenDelToken: "entorno",
    });
    expect(lineas.some((l) => l.includes("tok-de-entorno"))).toBe(false);
    expect(lineas.some((l) => l.includes("(el de VALMEN_TOKEN; no se imprime)"))).toBe(true);
  });

  it("con el token generado lo imprime una sola vez", () => {
    const lineas = lineasDeArranqueServe({
      ...base,
      anfitrion: "100.87.144.45",
      token: "tok-generado-abc", // valmen:allow-secret — valor falso de prueba
      origenDelToken: "generado",
    });
    const con = lineas.filter((l) => l.includes("tok-generado-abc"));
    expect(con).toHaveLength(1);
    expect(con[0]).toContain("(generado; no se guarda)");
  });

  it("en 127.0.0.1 no hay línea de token", () => {
    const lineas = lineasDeArranqueServe({ ...base, anfitrion: "127.0.0.1" });
    expect(lineas.some((l) => l.includes("token de escritura"))).toBe(false);
    expect(lineas.some((l) => l.includes("Escucha solo en 127.0.0.1"))).toBe(true);
  });
});
