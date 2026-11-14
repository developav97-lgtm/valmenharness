import { readdirSync, readFileSync } from "node:fs";
import { classifyEnvironmentFailure } from "/Users/juanandrade/Desktop/ValmenHarness/packages/gate-command/dist/command.js";
const dir = "/Users/juanandrade/Desktop/ValMenTech/10-Proyectos/SaiOpenCloud/.valmen/receipts";
const cuenta = { total: 0, reconocidos: 0, noReconocidos: 0 }; const motivos = {}; const sin = {};
const familias = [/failed to set up container networking/i, /could not translate host name/i, /pull access denied|No such image|manifest unknown/i];
const porFamilia = familias.map(() => ({ total: 0, ok: 0 }));
for (const f of readdirSync(dir).filter((n) => n.endsWith(".jsonl"))) {
  for (const linea of readFileSync(`${dir}/${f}`, "utf8").split("\n")) {
    if (!linea.trim()) continue;
    let r; try { r = JSON.parse(linea); } catch { continue; }
    for (const c of r.commandResults ?? []) {
      const salida = `${c.stdout ?? ""}\n${c.stderr ?? ""}`;
      const i = familias.findIndex((p) => p.test(salida)); if (i < 0) continue;
      cuenta.total++; porFamilia[i].total++;
      const m = classifyEnvironmentFailure({ line: c.line ?? c.command ?? "", exitCode: c.exitCode ?? 1, expectedExitCode: c.expectedExitCode ?? 0, output: salida });
      if (m && !/no trae el resumen/.test(m)) { cuenta.reconocidos++; porFamilia[i].ok++; motivos[m.split(";")[0]] = (motivos[m.split(";")[0]] ?? 0) + 1; }
      else { cuenta.noReconocidos++; sin[(m ?? "null").slice(0, 90)] = (sin[(m ?? "null").slice(0, 90)] ?? 0) + 1; }
    }
  }
}
console.log(JSON.stringify({ cuenta, porFamilia, motivos, sin }, null, 1));
