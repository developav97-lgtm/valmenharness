/**
 * Los comandos que ponen a punto un proyecto: `provider`, `routing` y `doctor`.
 *
 * Existen porque la configuración vivía **solo en la pantalla**, y eso deja fuera
 * el caso que más importa: que el proyecto lo configure un agente. Un equipo que
 * trabaja dentro de Claude Code le pide a Claude «instalá y configurá el harness»,
 * y Claude no puede abrir un navegador ni pulsar un botón. Con estos tres, la
 * puesta en marcha entera se hace con la misma superficie que ya usa todo lo demás
 * —el CLI—, y la pantalla queda como lo que es: una comodidad, no un requisito.
 *
 * Los tres llaman a lo que ya existe. `provider` usa el catálogo y la escritura de
 * credenciales del servidor, `routing` el mismo analizador y el mismo generador
 * que la pantalla, y `doctor` **no escribe nada**: lee, diagnostica y dice el
 * comando exacto que arregla cada cosa. Un diagnóstico que arregla solo lo que
 * encuentra es un programa que decide por su cuenta.
 */
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";

import { EXIT_SCHEMA, TICKET_TYPES, toFailure } from "@valmen/core";
import {
  EJECUTORES_CON_PERFIL,
  PRESETS,
  ROLES,
  fasesDeSesion,
  listarPerfiles,
  readSeleccionDePerfil,
  type ClienteDeSesion,
  codexAdapterCapabilities,
  type Effort,
  hermesAdapterCapabilities,
  openCodeAdapterCapabilities,
  parseConfig,
  presetById,
  readExecutionCapabilities,
  readProjectRouting,
  rutasDelProyecto,
  type AdapterCapabilities,
  CODEGRAPH_SERVER_ID,
  CLAUDE_CLEAN_LIMIT,
  CLAUDE_SETTINGS_PATH,
  DENY_CLIENT_NOTICE,
  projectFiles,
} from "@valmen/adapter";
import { renderFases, suiteCompletaDelProyecto, type RegistryPaths } from "@valmen/engine";
import {
  elegirPerfil,
  listProviderModels,
  listProviders,
  probeProvider,
  readRouting,
  routingFromForm,
  testProviderModel,
  updateCredentials,
  writeRouting,
} from "@valmen/server";

import type { CommandResult } from "./commands.js";
import { type CodegraphState, probeCodegraph } from "./codegraph.js";

/** Un resultado con salida, en la forma que espera el CLI. */
function ok(stdout: string): CommandResult {
  return { stdout, stderr: "", exitCode: 0 };
}

/** Lo que devuelve un comando cuando además quiere salir con código distinto. */
function fallo(mensaje: string, exitCode: number = EXIT_SCHEMA): CommandResult {
  return { stdout: "", stderr: mensaje, exitCode };
}

/** Una bandera de texto, si está. */
function bandera(
  flags: Readonly<Record<string, string | true>>,
  nombre: string,
): string | undefined {
  const valor = flags[nombre];
  return typeof valor === "string" && valor.trim() !== "" ? valor.trim() : undefined;
}

/** Alinea una columna, para que la salida se lea como una tabla. */
function columna(texto: string, ancho: number): string {
  return texto.length >= ancho ? `${texto} ` : texto + " ".repeat(ancho - texto.length);
}

/**
 * `provider`: los proveedores, su estado y su prueba.
 *
 * El valor de una clave **nunca** se imprime: se dice si está configurada y
 * cuánto mide, que es lo que permite notar una truncada sin exponerla.
 */
export async function providerCommand(
  paths: RegistryPaths,
  flags: Readonly<Record<string, string | true>>,
  subcomando: string | undefined,
  /** El proveedor, cuando el subcomando lo lleva como argumento posicional. */
  proveedorPedido: string | undefined,
  opciones: { readonly home?: string; readonly env?: NodeJS.ProcessEnv } = {},
): Promise<CommandResult> {
  const accion = subcomando ?? "list";
  const proveedor = proveedorPedido ?? bandera(flags, "id");
  const home = opciones.home ?? homedir();

  if (accion === "list") {
    const proveedores = listProviders(undefined, opciones.env ?? process.env);
    const lineas = ["Proveedores", ""];
    lineas.push(
      `  ${columna("id", 16)}${columna("cómo se autentica", 22)}${columna("estado", 32)}modelos`,
    );
    for (const p of proveedores) {
      const autenticacion =
        p.auth === "subscription"
          ? "suscripción del CLI"
          : p.auth === "none"
            ? "sin credencial"
            : "clave de API";
      const estado = p.configured ? `configurado (${p.source})` : "falta";
      const modelos = p.listable
        ? "catálogo en línea"
        : p.knownModels?.length
          ? `${p.knownModels.length} conocidos`
          : "—";
      lineas.push(
        `  ${columna(p.id, 16)}${columna(autenticacion, 22)}${columna(estado, 32)}${modelos}`,
      );
    }
    lineas.push(
      "",
      "  Configurar una clave:   valmen provider set <id> --key <clave>",
      "  Comprobar que sirve:    valmen provider test <id> [--model <m>]",
      "  Ver sus modelos:        valmen provider models <id>",
      "",
      `  Archivo de credenciales: ${join(home, ".valmen", ".credentials.yaml")}`,
      "  Los proveedores de suscripción no se pegan a mano: se leen del CLI que ya",
      "  los autenticó, y el comando lo dice si no encuentra la sesión.",
    );
    return ok(`${lineas.join("\n")}\n`);
  }

  if (accion === "set") {
    const clave = bandera(flags, "key");
    if (proveedor === undefined) {
      return fallo(
        "provider set requiere el proveedor: valmen provider set <id> --key <clave>.",
      );
    }
    if (clave === undefined) {
      return fallo(
        "provider set requiere --key. Una clave que no se pasa no se puede probar, y " +
          "el harness no guarda credenciales que no haya comprobado.",
      );
    }

    // Se prueba **antes** de escribir, igual que en la pantalla: una clave mal
    // pegada tiene que fallar acá y no en la mitad de un gate.
    const prueba = await probeProvider(proveedor, {
      ...(opciones.env === undefined ? {} : { env: opciones.env }),
      apiKey: clave,
    });
    if (!prueba.ok) {
      return fallo(
        `La prueba contra ${proveedor} falló (HTTP ${prueba.status ?? "sin respuesta"}): ` +
          `${prueba.detail}\nNo se escribió nada.`,
        2,
      );
    }

    const escrito = updateCredentials([{ provider: proveedor, apiKey: clave }]);
    return ok(
      `Credencial de ${proveedor} guardada y probada (${prueba.latencyMs} ms).\n` +
        `Archivo: ${escrito.path} (permisos 600)\n`,
    );
  }

  if (accion === "test") {
    if (proveedor === undefined) {
      return fallo("provider test requiere el proveedor: valmen provider test <id>.");
    }
    const modelo = bandera(flags, "model");
    const prueba =
      modelo === undefined
        ? await probeProvider(proveedor, {
            ...(opciones.env === undefined ? {} : { env: opciones.env }),
          })
        : await testProviderModel(proveedor, modelo, {
            ...(opciones.env === undefined ? {} : { env: opciones.env }),
          });
    const que = modelo === undefined ? "la credencial sirve" : `"${modelo}" responde`;
    // Un proveedor que se habla por el CLI no tiene un estado HTTP que mostrar: se dice
    // por dónde se habló en vez de imprimir «HTTP null».
    const via = prueba.status === null ? "CLI oficial" : `HTTP ${prueba.status}`;
    return prueba.ok
      ? ok(`${proveedor}: ${que} (${via}, ${prueba.latencyMs} ms).\n`)
      : fallo(`${proveedor}: ${prueba.detail}`);
  }

  if (accion === "models") {
    if (proveedor === undefined) {
      return fallo("provider models requiere el proveedor: valmen provider models <id>.");
    }
    const lista = await listProviderModels(proveedor, {
      ...(opciones.env === undefined ? {} : { env: opciones.env }),
    });
    if (lista === null) {
      return ok(
        `${proveedor} no publica su catálogo y no hay modelos declarados.\n` +
          "Escribí el identificador a mano en el routing, o declaralo en " +
          "`.valmen/config.yaml`.\n",
      );
    }
    if (!lista.ok) {
      return fallo(`${proveedor}: ${lista.error}`);
    }
    const lineas = [`Modelos de ${proveedor} (${lista.source})`, ""];
    for (const modelo of lista.models) {
      lineas.push(`  ${modelo.id}`);
    }
    return ok(`${lineas.join("\n")}\n`);
  }

  return fallo(`Acción desconocida: "${accion}". Use list, set, test o models.`);
}

/**
 * `routing`: qué modelo ejecuta cada rol.
 *
 * El archivo lo escribe el mismo generador que la pantalla —comentado, en
 * español, con los roles que el harness **ejecuta**— para que las dos puertas no
 * puedan divergir.
 */
export function routingCommand(
  paths: RegistryPaths,
  flags: Readonly<Record<string, string | true>>,
  subcomando: string | undefined,
  /** El rol, cuando el subcomando lo lleva como argumento posicional. */
  rolPedido: string | undefined,
): CommandResult {
  const accion = subcomando ?? "show";

  if (accion === "show") {
    const estado = readRouting(paths.root);
    if (!estado.ok) {
      return fallo(
        `El routing del proyecto no parsea: ${estado.error}\n` +
          "Un archivo que el harness no puede leer deja los gates sin modelo. " +
          "Arreglalo a mano, o volvé al preset con `valmen routing set --preset <id>`.",
      );
    }
    // La sección `playwright:` da el modelo del rol `ui-specs`; se pasa para que
    // la tabla muestre el mismo valor con su origen `proyecto` que resuelve el
    // motor, y no un rol sin asignar que oculta la declaración del proyecto.
    const rutas = rutasDelProyecto(paths.root);
    const probabilistico = rutas.some(
      (r) => r.role === "gate-evaluator" && r.probabilistic,
    );
    const lineas = [
      `Routing (preset: ${estado.preset})`,
      "",
      `  ${columna("rol", 16)}${columna("proveedor", 16)}${columna("modelo", 32)}origen`,
    ];
    for (const ruta of rutas) {
      lineas.push(
        `  ${columna(ruta.role, 16)}${columna(ruta.provider === "" ? "—" : ruta.provider, 16)}` +
          `${columna(ruta.model === "" ? "—" : ruta.model, 32)}${
            ruta.perfil === undefined
              ? ruta.source
              : `perfil ${ruta.perfil.id} (${ruta.perfil.alcance})`
          }`,
      );
    }
    if (!probabilistico) {
      lineas.push(
        "",
        "  El rol `gate-evaluator` no apunta al evaluador probabilístico, así que los",
        "  gates que necesitan juicio se resuelven con un modelo de chat: funciona, y",
        "  el veredicto deja de ser reproducible entre corridas.",
      );
    }
    lineas.push(
      "",
      "  Cambiar el preset:       valmen routing set --preset <id>",
      "  Cambiar un rol:          valmen routing set <rol> --provider <p> --model <m> [--effort <e>]",
      "  Volver al preset:        valmen routing clear <rol>",
      "",
      `  Presets: ${PRESETS.map((p) => p.id).join(", ")}`,
      `  Roles:   ${ROLES.map((r) => r.id).join(", ")}`,
    );
    return ok(`${lineas.join("\n")}\n`);
  }

  if (accion === "set") {
    const declarado = readProjectRouting(paths.root);
    const presetPedido = bandera(flags, "preset");
    const comoRol = rolPedido;

    // Dos formas, y la posición decide: `set --preset x` cambia el preset entero;
    // `set <rol> --provider …` cambia un rol. Mezclarlas es un error del llamador.
    if (presetPedido !== undefined && comoRol !== undefined) {
      return fallo("Elegí una cosa: `set --preset <id>` o `set <rol> --provider …`.");
    }

    // Solo los overrides declarados: escribir los cuatro roles haría creer que el
    // proyecto decidió sobre los cuatro, y ataría el archivo a este preset.
    const roles: Record<string, { provider?: string; model?: string; effort?: Effort }> =
      {};
    for (const [clave, valor] of Object.entries(declarado.roles)) {
      roles[clave] = { ...valor };
    }

    let preset = declarado.preset;
    if (presetPedido !== undefined) {
      try {
        presetById(presetPedido);
      } catch (caught) {
        return fallo(toFailure(caught).message);
      }
      preset = presetPedido;
    }

    if (comoRol !== undefined) {
      if (!ROLES.some((spec) => spec.id === comoRol)) {
        return fallo(
          `Rol desconocido: "${comoRol}". Los que el harness ejecuta son: ` +
            `${ROLES.map((r) => r.id).join(", ")}.`,
        );
      }
      const proveedor = bandera(flags, "provider");
      const modelo = bandera(flags, "model");
      const esfuerzo = bandera(flags, "effort");
      // El modelo es lo que hace falta: un rol con proveedor y sin modelo no
      // ejecuta nada, y el motor lo reportaría como «sin asignar».
      if (modelo === undefined) {
        return fallo(
          `Falta --model para el rol ${comoRol}. El modelo es lo que decide qué corre.`,
        );
      }
      if (esfuerzo !== undefined && !["auto", "low", "medium", "high"].includes(esfuerzo)) {
        return fallo(`--effort debe ser auto, low, medium o high (recibí "${esfuerzo}").`);
      }
      roles[comoRol] = {
        ...(proveedor === undefined ? {} : { provider: proveedor }),
        model: modelo,
        ...(esfuerzo === undefined ? {} : { effort: esfuerzo as Effort }),
      };
    }

    const texto = routingFromForm({
      preset,
      roles,
      ...(declarado.porTipo === undefined ? {} : { porTipo: declarado.porTipo }),
    });
    const guardado = writeRouting(paths.root, texto);
    if (!guardado.written) {
      return fallo(`No se pudo escribir el routing: ${guardado.error}`);
    }
    return ok(
      `Routing guardado en .valmen/routing.yaml (preset: ${preset}).\n` +
        "Los gates y las features lo toman en la próxima corrida; no hace falta " +
        "reiniciar nada.\n",
    );
  }

  if (accion === "clear") {
    const rol = rolPedido;
    if (rol === undefined) {
      return fallo("routing clear requiere el rol: valmen routing clear <rol>.");
    }
    const declarado = readProjectRouting(paths.root);
    const roles: Record<string, { provider?: string; model?: string; effort?: Effort }> =
      {};
    for (const [clave, valor] of Object.entries(declarado.roles)) {
      if (clave === rol) continue;
      roles[clave] = { ...valor };
    }
    if (roles[rol] === undefined && declarado.roles[rol] === undefined) {
      return ok(
        `El rol ${rol} ya venía del preset ${declarado.preset}: no había nada que quitar.\n`,
      );
    }
    const texto = routingFromForm({
      preset: declarado.preset,
      roles,
      ...(declarado.porTipo === undefined ? {} : { porTipo: declarado.porTipo }),
    });
    const guardado = writeRouting(paths.root, texto);
    if (!guardado.written) {
      return fallo(`No se pudo escribir el routing: ${guardado.error}`);
    }
    return ok(
      `El rol ${rol} vuelve al preset ${declarado.preset}: un rol sin override no se escribe.\n`,
    );
  }

  return fallo(`Acción desconocida: "${accion}". Use show, set o clear.`);
}

/**
 * `perfiles`: qué perfiles de modelos hay, cuál rige y qué modelo corre cada fase.
 *
 * Listar y mostrar solo leen. Elegir y quitar escriben únicamente la clave
 * `seleccion` de `.valmen/profiles.yaml`, con el mismo escritor que Mission Control
 * (`elegirPerfil`): no crean perfiles ni tocan el routing. El MCP solo llama a
 * `list` y `show`; elegir es de una persona.
 */
export function perfilesCommand(
  paths: RegistryPaths,
  flags: Readonly<Record<string, string | true>>,
  subcomando: string | undefined,
  id: string | undefined,
): CommandResult {
  const accion = subcomando ?? "list";
  const cliente = bandera(flags, "cliente");
  if (
    cliente !== undefined &&
    !(EJECUTORES_CON_PERFIL as readonly string[]).includes(cliente)
  ) {
    return fallo(
      `"${cliente}" no es un ejecutor con perfil. Los vigentes son: ${EJECUTORES_CON_PERFIL.join(", ")}.`,
    );
  }
  // `--tipo` resuelve las fases con la excepción `por-tipo:` de ese tipo de ticket.
  const tipoPedido = bandera(flags, "tipo")?.toUpperCase();
  if (
    tipoPedido !== undefined &&
    !(TICKET_TYPES as readonly string[]).includes(tipoPedido)
  ) {
    return fallo(
      `"${bandera(flags, "tipo")}" no es un tipo de ticket. Los vigentes son: ${TICKET_TYPES.join(", ")}.`,
    );
  }

  try {
    if (accion === "list") {
      const perfiles = listarPerfiles(paths.root);
      const seleccion = readSeleccionDePerfil(paths.root);
      const lineas = ["Perfiles de modelos:", ""];
      for (const perfil of perfiles) {
        const marcas: string[] = [];
        if (seleccion.proyecto === perfil.id) marcas.push("elegido para el proyecto");
        for (const [ejecutor, elegido] of Object.entries(seleccion.ejecutores)) {
          if (elegido === perfil.id) marcas.push(`elegido para ${ejecutor}`);
        }
        lineas.push(
          `  ${columna(perfil.id, 28)}${columna(perfil.origen, 12)}${marcas.join(", ")}`,
        );
        if (perfil.description !== "") lineas.push(`    ${perfil.description}`);
      }
      for (const elegido of [seleccion.proyecto, ...Object.values(seleccion.ejecutores)]) {
        if (elegido !== null && !perfiles.some((p) => p.id === elegido)) {
          lineas.push("", `  Aviso: el perfil elegido "${elegido}" no existe.`);
        }
      }
      lineas.push(
        "",
        ...renderFases(
          fasesDeSesion(paths.root, {
            ...(cliente === undefined ? {} : { cliente: cliente as ClienteDeSesion }),
            ...(tipoPedido === undefined ? {} : { tipo: tipoPedido }),
          }),
        ),
        "",
        "  Ver uno:      valmen perfiles show <id>",
        "  Elegir:       valmen perfiles elegir <id> [--cliente <ejecutor>]   (lo hace una persona)",
        "  Quitar:       valmen perfiles quitar [--cliente <ejecutor>]",
      );
      return ok(`${lineas.join("\n")}\n`);
    }

    if (accion === "show") {
      if (id === undefined)
        return fallo("perfiles show requiere el id: valmen perfiles show <id>.");
      const perfil = listarPerfiles(paths.root).find((candidato) => candidato.id === id);
      if (perfil === undefined) return fallo(`El perfil "${id}" no existe.`);
      const lineas = [
        `Perfil ${perfil.id} (${perfil.origen})`,
        ...(perfil.description === "" ? [] : [perfil.description]),
        "",
        `  ${columna("rol", 16)}${columna("proveedor", 16)}${columna("modelo", 32)}esfuerzo`,
      ];
      for (const rol of Object.keys(perfil.roles).sort()) {
        const ruta = perfil.roles[rol];
        if (ruta === undefined) continue;
        lineas.push(
          `  ${columna(rol, 16)}${columna(ruta.provider, 16)}${columna(ruta.model, 32)}${ruta.effort}`,
        );
      }
      return ok(`${lineas.join("\n")}\n`);
    }

    if (accion === "elegir" || accion === "quitar") {
      if (accion === "elegir" && id === undefined) {
        return fallo("perfiles elegir requiere el id: valmen perfiles elegir <id>.");
      }
      const perfil = accion === "elegir" ? (id as string) : null;
      const resultado = elegirPerfil(paths.root, {
        perfil,
        ...(cliente === undefined ? {} : { ejecutor: cliente }),
      });
      if (!resultado.ok) return fallo(resultado.errores.join("\n"));
      const alcance = cliente === undefined ? "el proyecto" : `el ejecutor ${cliente}`;
      return ok(
        (perfil === null
          ? `Se quitó la elección de perfil de ${alcance}.\n`
          : `Perfil ${perfil} elegido para ${alcance}.\n`) +
          "Cambia los modelos de las compuertas y de las fases en la próxima corrida; " +
          "se guarda en .valmen/profiles.yaml.\n",
      );
    }
  } catch (caught) {
    return fallo(toFailure(caught).message);
  }

  return fallo(`Acción desconocida: "${accion}". Use list, show, elegir o quitar.`);
}

/** Una línea del diagnóstico: qué se miró, cómo salió y qué hacer. */
interface Hallazgo {
  readonly que: string;
  readonly estado: "ok" | "falta" | "aviso";
  readonly detalle: string;
  /** El comando exacto que lo arregla, cuando hay uno. */
  readonly arreglo?: string;
}

/** Perfil estático: describe el lector, no una instalación ni una autorización. */
function adapterCapabilities(source: string): AdapterCapabilities | null {
  if (source === "hermes") return hermesAdapterCapabilities();
  if (source === "opencode") return openCodeAdapterCapabilities();
  if (source === "codex") return codexAdapterCapabilities();
  return null;
}

/**
 * `doctor`: qué le falta a esta máquina y a este proyecto.
 *
 * **No escribe nada.** Un diagnóstico que además arregla decide por su cuenta, y
 * lo que hace falta acá es lo contrario: que un agente —o una persona— lea qué
 * falta y ejecute el comando. Es lo primero que conviene correr al llegar a un
 * proyecto, y lo primero que corre un agente al que le pidieron configurarlo.
 */
export async function doctorCommand(
  paths: RegistryPaths,
  opciones: {
    readonly env?: NodeJS.ProcessEnv;
    /** El sondeo de CodeGraph; inyectable para no depender del binario de la máquina. */
    readonly codegraph?: () => CodegraphState;
  } = {},
): Promise<CommandResult> {
  const env = opciones.env ?? process.env;
  const basicos: Hallazgo[] = [];
  const opcionales: Hallazgo[] = [];

  // 1. Node.
  const mayor = Number.parseInt(process.versions.node.split(".")[0] ?? "0", 10);
  basicos.push({
    que: "Node",
    estado: mayor >= 22 ? "ok" : "falta",
    detalle: `v${process.versions.node}`,
    ...(mayor >= 22
      ? {}
      : { arreglo: "Instalá Node 22 o superior (nvm, brew, el instalador oficial)." }),
  });

  // 2. El proyecto declaró sus reglas.
  const config = join(paths.root, ".valmen", "config.yaml");
  const adoptado = existsSync(config);
  basicos.push({
    que: "Proyecto adoptado",
    estado: adoptado ? "ok" : "falta",
    detalle: adoptado ? config : "no hay .valmen/config.yaml",
    ...(adoptado
      ? {}
      : { arreglo: "valmen adopt    # perfila el proyecto y escribe .valmen/" }),
  });

  // 3. El registro.
  const registro = join(paths.root, paths.ticketsDir);
  const hayRegistro = existsSync(registro);
  basicos.push({
    que: "Registro",
    estado: hayRegistro ? "ok" : "aviso",
    detalle: hayRegistro
      ? registro
      : `no existe ${paths.ticketsDir}/ (un proyecto nuevo no tiene tickets)`,
    ...(hayRegistro
      ? {}
      : { arreglo: "valmen create --id <ID> --title … --type … --module … --request …" }),
  });

  // 4. Las reglas proyectadas a los agentes que las leen.
  const agents = join(paths.root, "AGENTS.md");
  basicos.push({
    que: "AGENTS.md",
    estado: existsSync(agents) ? "ok" : "falta",
    detalle: existsSync(agents) ? agents : "no está generado",
    ...(existsSync(agents) ? {} : { arreglo: "valmen sync" }),
  });

  // 5. El servidor MCP, agente por agente. Se mira el archivo de cada uno porque
  //    «estar instalado» no es lo mismo que «declarado para este proyecto».
  for (const [agente, relativa] of [
    ["Claude Code", ".mcp.json"],
    ["opencode", "opencode.json"],
  ] as const) {
    const ruta = join(paths.root, relativa);
    let declarado = false;
    try {
      declarado = readFileSync(ruta, "utf8").includes("valmen");
    } catch {
      declarado = false;
    }
    opcionales.push({
      que: `MCP en ${agente}`,
      estado: declarado ? "ok" : "aviso",
      detalle: declarado ? relativa : `${relativa} no está seleccionado para esta ruta`,
      ...(declarado ? {} : { arreglo: "valmen mcp --install    # y --global para codex" }),
    });
  }

  // 6. El routing: que cada rol resuelva a un proveedor con camino.
  const proveedores = listProviders(undefined, env);
  const estadoRouting = readRouting(paths.root);
  const declaradoRouting = readProjectRouting(paths.root);
  const rutas = estadoRouting.roles;
  // Un rol opcional (`reviewer-alterno`) sin modelo no es una falta: solo se usa si está declarado.
  const sinModelo = rutas.filter(
    (r) => r.model === "" && ROLES.find((spec) => spec.id === r.role)?.optional !== true,
  );
  const proveedoresConocidos = new Set(proveedores.map((p) => p.id));
  const conProveedorRaro = rutas.filter(
    (r) => r.provider !== "" && !proveedoresConocidos.has(r.provider),
  );
  basicos.push({
    que: "Routing",
    estado: sinModelo.length > 0 || conProveedorRaro.length > 0 ? "falta" : "ok",
    detalle:
      sinModelo.length > 0
        ? `sin modelo: ${sinModelo.map((r) => r.role).join(", ")}`
        : conProveedorRaro.length > 0
          ? `proveedor desconocido: ${conProveedorRaro.map((r) => `${r.role}=${r.provider}`).join(", ")}`
          : `preset ${declaradoRouting.preset}`,
    ...(sinModelo.length > 0 || conProveedorRaro.length > 0
      ? { arreglo: "valmen routing set --preset <id>   ·   valmen routing show" }
      : {}),
  });

  // 7. Las credenciales, proveedor por proveedor, y solo las que el routing usa:
  //    avisar de que falta la sesión de un proveedor que ningún rol nombra es
  //    ruido, y el ruido hace que no se lea el aviso que importa.
  //
  // Un proveedor local sin credencial —ollama— está disponible por definición: no
  // cuenta como «configurado» en un diagnóstico, porque nadie configuró nada.
  const conCredencial = proveedores.filter((p) => p.auth !== "none");
  const configurados = conCredencial.filter((p) => p.configured);
  const usados = new Set(rutas.map((r) => r.provider).filter((p) => p !== ""));
  basicos.push({
    que: "Credenciales",
    estado: configurados.length > 0 || usados.size === 0 ? "ok" : "falta",
    detalle:
      configurados.length > 0
        ? configurados.map((p) => p.id).join(", ")
        : usados.size === 0
          ? "ningún rol tiene proveedor todavía"
          : "ningún proveedor tiene credencial",
    ...(configurados.length > 0 || usados.size === 0
      ? {}
      : { arreglo: "valmen provider set <id> --key <clave>   ·   valmen provider list" }),
  });

  for (const proveedor of conCredencial) {
    if (proveedor.configured || !usados.has(proveedor.id)) continue;
    basicos.push({
      que:
        proveedor.auth === "subscription"
          ? `Suscripción ${proveedor.id}`
          : `Credencial ${proveedor.id}`,
      estado: "aviso",
      detalle:
        proveedor.cli !== undefined
          ? "el routing la usa y el CLI de Claude no tiene sesión (o no está en el PATH)"
          : proveedor.auth === "subscription"
            ? `el routing la usa y no hay sesión: en macOS suele estar en el llavero, y en Linux en ${proveedor.tokenSource ?? "el archivo de su CLI"}`
            : "el routing la usa y no tiene clave",
      arreglo:
        proveedor.cli !== undefined
          ? "claude auth login   (el harness no lee ni guarda el token: lo tiene el CLI)"
          : proveedor.auth === "subscription"
            ? "Autenticate en su CLI: el harness lee el token, no lo pide."
            : `valmen provider set ${proveedor.id} --key <clave>`,
    });
  }

  // Y si el evaluador del gate no tiene credencial, es un aviso **aparte**: es el
  // fallo que aparece recién cuando alguien evalúa, y en ese momento cuesta una
  // corrida entera. El arreglo es el mismo que el de la credencial, así que la
  // lista de pasos lo deduplica sola.
  const evaluador = rutas.find((r) => r.role === "gate-evaluator");
  const proveedorEvaluador =
    evaluador === undefined
      ? undefined
      : proveedores.find((p) => p.id === evaluador.provider);
  if (
    evaluador !== undefined &&
    evaluador.provider !== "" &&
    proveedorEvaluador !== undefined &&
    !proveedorEvaluador.configured
  ) {
    basicos.push({
      que: "Evaluador de gates",
      estado: "aviso",
      detalle: `el rol gate-evaluator usa ${evaluador.provider}, sin credencial: los gates de juicio van a fallar`,
      arreglo:
        proveedorEvaluador.cli !== undefined
          ? "claude auth login   (el harness no lee ni guarda el token: lo tiene el CLI)"
          : proveedorEvaluador.auth === "subscription"
            ? `Autenticate en su CLI: el harness lee el token, no lo pide.`
            : `valmen provider set ${proveedorEvaluador.id} --key <clave>`,
    });
  }

  // 7b. La suite completa del proyecto (opcional: solo informa).
  if (adoptado) {
    try {
      const suite = suiteCompletaDelProyecto(paths.root);
      opcionales.push(
        suite.noAutorizados.length > 0
          ? {
              que: "Suite completa",
              estado: "aviso",
              detalle: `${suite.comandos.join(" · ")}; no autorizados en test-commands: ${suite.noAutorizados.join(" · ")}`,
              arreglo: "agrega su prefijo a test-commands en .valmen/config.yaml",
            }
          : suite.origen === "config"
            ? { que: "Suite completa", estado: "ok", detalle: suite.comandos.join(" · ") }
            : {
                que: "Suite completa",
                estado: "ok",
                detalle: `${suite.comandos.join(" · ")} (por defecto del harness); declara full-suite-commands en .valmen/config.yaml`,
              },
      );
    } catch (caught) {
      opcionales.push({
        que: "Suite completa",
        estado: "aviso",
        detalle: toFailure(caught).message,
      });
    }
  }

  // 8. La selección explícita conserva el consentimiento separado de la
  // compatibilidad del lector y de la presencia de archivos en la máquina.
  let hermesSelected = false;
  if (adoptado) {
    try {
      const execution = readExecutionCapabilities(
        parseConfig(readFileSync(config, "utf8")),
      );
      const selected = (source: string, kind: "Observación" | "Despacho"): void => {
        const label =
          kind === "Observación" ? "Observación seleccionada" : "Despacho seleccionado";
        const profile = adapterCapabilities(source);
        const capability =
          kind === "Observación" ? ("read-activity" as const) : ("dispatch" as const);
        if (profile === null) {
          opcionales.push({
            que: `${label}: ${source}`,
            estado: "aviso",
            detalle: "compatibilidad no declarada; no se asume soporte.",
          });
          return;
        }
        const declared = profile.capabilities.find(
          (entry) => entry.capability === capability,
        );
        if (declared === undefined || !declared.available) {
          opcionales.push({
            que: `${label}: ${source}`,
            estado: "aviso",
            detalle: declared?.limitation ?? "capacidad no declarada por el adaptador.",
          });
          return;
        }
        opcionales.push({
          que: `${label}: ${source}`,
          estado: "aviso",
          detalle: `${declared.limitation ?? "sin limitación declarada"} Estado local no sondeado.`,
        });
      };

      if (execution.observationSources.length === 0) {
        opcionales.push({
          que: "Observación no seleccionada",
          estado: "aviso",
          detalle: "el flujo CLI no leerá fuentes externas.",
        });
      } else {
        for (const source of execution.observationSources) {
          if (source === "hermes") hermesSelected = true;
          selected(source, "Observación");
        }
      }
      if (execution.dispatchExecutors.length === 0) {
        opcionales.push({
          que: "Despacho no seleccionado",
          estado: "aviso",
          detalle: "el flujo CLI no iniciará ejecutores.",
        });
      } else {
        for (const executor of execution.dispatchExecutors) {
          if (executor === "hermes") hermesSelected = true;
          selected(executor, "Despacho");
        }
      }
    } catch (caught) {
      const failure = toFailure(caught);
      opcionales.push({
        que: "Capacidades opcionales",
        estado: "aviso",
        detalle: `no se pudo leer la selección: ${failure.message}`,
      });
    }
  }

  // 9. Hermes, que es opcional y solo se exige para una ruta que lo seleccionó.
  const hermesConfig = join(
    env["HERMES_HOME"] ?? join(homedir(), ".hermes"),
    "config.yaml",
  );
  const hayHermes = existsSync(hermesConfig);
  opcionales.push({
    que: hermesSelected ? "Hermes seleccionado" : "Hermes no seleccionado",
    estado: "aviso",
    detalle: hayHermes
      ? `${hermesConfig} está disponible, pero no prueba conexión ni despacho.`
      : hermesSelected
        ? "está seleccionado, pero no está instalado o no tiene configuración."
        : "no está instalado o no tiene configuración; el flujo CLI no lo requiere.",
    ...(hayHermes
      ? {}
      : { arreglo: "valmen hermes connect    # cuando quieras decidir desde el celular" }),
  });

  // 10. CodeGraph, opcional: solo informa. Se sondea con `codegraph status`, que
  //     no escribe, y nada de esto entra en `basicos` ni cambia el código de salida.
  const grafo = (opciones.codegraph ?? (() => probeCodegraph(paths.root, env)))();
  const lineaGrafo = ((): Hallazgo => {
    switch (grafo.estado) {
      case "al-dia":
        return { que: "CodeGraph", estado: "ok", detalle: "instalado, indexado y al día" };
      case "no-instalado":
        return {
          que: "CodeGraph",
          estado: "aviso",
          detalle: "no instalado; el flujo CLI no lo requiere",
        };
      case "sin-indice":
        return {
          que: "CodeGraph",
          estado: "aviso",
          detalle: "instalado, falta indexar este proyecto",
          arreglo: "codegraph init",
        };
      case "desactualizado":
        return {
          que: "CodeGraph",
          estado: "aviso",
          detalle: `índice con cambios pendientes: ${grafo.added} añadidos, ${grafo.modified} modificados, ${grafo.removed} eliminados`,
          arreglo: "codegraph sync",
        };
      case "ilegible":
        return {
          que: "CodeGraph",
          estado: "aviso",
          detalle: `estado ilegible: ${grafo.motivo}`,
        };
    }
  })();
  opcionales.push(lineaGrafo);

  if (grafo.estado !== "no-instalado") {
    for (const [agente, relativa, clave] of [
      ["Claude Code", ".mcp.json", "mcpServers"],
      ["opencode", "opencode.json", "mcp"],
    ] as const) {
      let declarado = false;
      try {
        const documento: unknown = JSON.parse(
          readFileSync(join(paths.root, relativa), "utf8"),
        );
        const seccion =
          typeof documento === "object" && documento !== null
            ? (documento as Record<string, unknown>)[clave]
            : undefined;
        declarado =
          typeof seccion === "object" &&
          seccion !== null &&
          Object.hasOwn(seccion, CODEGRAPH_SERVER_ID);
      } catch {
        declarado = false;
      }
      opcionales.push({
        que: `MCP codegraph en ${agente}`,
        estado: declarado ? "ok" : "aviso",
        detalle: declarado ? relativa : `${relativa} no declara el servidor codegraph`,
        ...(declarado ? {} : { arreglo: "valmen mcp --install" }),
      });
    }
  }

  // 11. Las denegaciones que Codex u OpenCode no aplican: solo informa, sin escribir (la proyección
  //     se calcula en memoria) y sin cambiar el código de salida. Sin `.valmen/config.yaml` no hay
  //     proyección que calcular, y eso ya lo dice «Proyecto adoptado».
  if (adoptado) {
    try {
      const proyeccion = projectFiles(paths.root, basename(paths.root));
      if (proyeccion.files.some((archivo) => archivo.path === CLAUDE_SETTINGS_PATH)) {
        opcionales.push({
          que: "Límite de las denegaciones de Claude Code",
          estado: "aviso",
          detalle: CLAUDE_CLEAN_LIMIT,
        });
      }
      for (const cliente of ["codex", "opencode"] as const) {
        const reglas = proyeccion.denyNotApplied.filter(
          (regla) => regla.cliente === cliente,
        );
        if (reglas.length === 0) continue;
        opcionales.push({
          que: `Denegaciones en ${cliente}`,
          estado: "aviso",
          detalle: `${reglas.length} regla(s) del harness sin aplicar: ${reglas.map((regla) => regla.regla).join(", ")}. ${DENY_CLIENT_NOTICE[cliente]}`,
        });
      }
    } catch (caught) {
      opcionales.push({
        que: "Denegaciones en Codex y OpenCode",
        estado: "aviso",
        detalle: `no se pudo calcular la proyección: ${toFailure(caught).message}`,
        arreglo: "valmen sync --check",
      });
    }
  }

  const icono = (estado: Hallazgo["estado"]): string =>
    estado === "ok" ? "✓" : estado === "aviso" ? "·" : "✗";
  const pendientes = [...basicos, ...opcionales].filter((h) => h.estado !== "ok");
  const faltantes = basicos.filter((h) => h.estado === "falta");
  // El orden de los pasos no es el de la pantalla: `adopt` escribe lo que `sync`
  // proyecta y lo que el MCP necesita, así que va primero, y el registro —que en
  // un proyecto nuevo todavía no existe— va último, cuando ya hay con qué crearlo.
  const prioridad = (que: string): number => {
    if (que === "Proyecto adoptado") return 0;
    if (que === "AGENTS.md") return 1;
    if (que.startsWith("MCP")) return 2;
    if (que === "Credenciales" || que.startsWith("Suscripción")) return 3;
    if (que === "Routing" || que === "Evaluador de gates") return 4;
    if (que === "Registro") return 6;
    return 5;
  };
  const pasos = [...pendientes]
    .filter((h) => h.arreglo !== undefined)
    .sort((a, b) => prioridad(a.que) - prioridad(b.que));

  const lineas = [
    `Diagnóstico de ${paths.root}`,
    "",
    "Flujo básico CLI",
    ...basicos.map((h) => `  ${icono(h.estado)} ${columna(h.que, 22)}${h.detalle}`),
    "",
    "Capacidades opcionales",
    ...opcionales.map((h) => `  ${icono(h.estado)} ${columna(h.que, 22)}${h.detalle}`),
  ];

  if (pendientes.length === 0) {
    lineas.push(
      "",
      "  Todo en orden. El próximo paso es el trabajo: `valmen create` o `valmen feature new`.",
    );
  } else if (pasos.length > 0) {
    lineas.push("", "  Qué hacer, en orden:");
    const vistos = new Set<string>();
    let n = 1;
    for (const h of pasos) {
      const arreglo = h.arreglo as string;
      // Dos hallazgos pueden pedir el mismo comando —los dos agentes sin MCP— y
      // repetirlo hace que la lista parezca más larga de lo que es.
      if (vistos.has(arreglo)) continue;
      vistos.add(arreglo);
      lineas.push(`   ${n}. ${arreglo}`);
      n += 1;
    }
  }

  // El código de salida distingue «falta algo» de «hay avisos»: un guion de
  // instalación puede parar cuando falta y seguir cuando solo hay opcionales.
  if (faltantes.length > 0) {
    return { stdout: `${lineas.join("\n")}\n`, stderr: "", exitCode: 2 };
  }
  return ok(`${lineas.join("\n")}\n`);
}

/** El error del motor, con su código, en la forma del CLI. */
export function falloDelMotor(caught: unknown): CommandResult {
  const failure = toFailure(caught);
  return { stdout: "", stderr: failure.message, exitCode: failure.exitCode };
}
