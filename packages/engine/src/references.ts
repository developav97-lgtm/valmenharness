/**
 * Referencias inmutables a un artefacto probado.
 *
 * Una evidencia o un ciclo de QA no se refieren a "lo que hay ahora": se
 * refieren a un commit concreto o al contenido exacto de unos archivos. Es la
 * diferencia entre poder afirmar "esto se probó" y poder demostrarlo.
 *
 * Dos formas, y las dos se validan por forma:
 *
 * - `commit:<sha40>` — un commit. Se comprueba la forma, no que exista: quien
 *   escribe la referencia ya lo sabe, y consultar git en cada validación haría
 *   que validar un registro dependiera del repositorio que lo contiene.
 * - `worktree:sha256:<sha256>` — un hash del **contenido** de los archivos
 *   funcionales que el ticket declara. Es lo que permite referirse a un estado
 *   de trabajo que todavía no es un commit.
 *
 * El hash se calcula sobre pares (longitud, bytes) en orden ordenado, con la
 * longitud en 8 bytes big-endian delante de cada parte. Ese encuadre existe para
 * que dos archivos no puedan producir el mismo flujo de bytes que otros dos
 * distintos: sin él, `ab` + `c` y `a` + `bc` darían el mismo hash.
 *
 * Un archivo declarado que un ajuste posterior **borró** también es un estado del
 * árbol, y entra al hash con su ruta y un marcador de ausencia en lugar del largo
 * del contenido (ver `encuadrarArchivo`).
 *
 * Transcrito de `ticket.py` L355-432. Verificado contra la referencia.
 */
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, sep } from "node:path";

import {
  BUILD_REFERENCE_RE,
  type ParsedTicket,
  ensureSecurePath,
  fail,
  validateReference,
} from "@valmen/core";
import { EXIT_REFERENCE } from "@valmen/core";

import { ramaBaseDelProyecto } from "./rama-base.js";

/**
 * Pregunta a git si conoce una ruta del proyecto.
 *
 * La única pregunta que se le hace a git en este módulo es «¿está versionado?»,
 * así que no se captura su salida: interesa el código, no el texto. Se descarta
 * en lugar de guardarla para que un repositorio grande no llene la memoria con
 * listados que nadie va a leer.
 */
function isTracked(root: string, relativePath: string): boolean {
  const resultado = spawnSync("git", ["ls-files", "--error-unmatch", "--", relativePath], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  return resultado.status === 0;
}

/**
 * Pregunta a git si la ruta existió en algún commit de la historia de `HEAD`.
 *
 * Es lo que separa un archivo **borrado** —lo conoce el historial, y su ausencia
 * es un estado reproducible del árbol— de una ruta mal escrita, que git nunca
 * vio. `--literal-pathspecs` evita que una ruta con `*` o `?` se lea como patrón.
 */
function isKnownToHistory(root: string, relativePath: string): boolean {
  const resultado = spawnSync(
    "git",
    ["--literal-pathspecs", "rev-list", "-1", "HEAD", "--", relativePath],
    { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
  return resultado.status === 0 && resultado.stdout.trim() !== "";
}

/**
 * El largo que marca un archivo ausente: `2^64 - 1`, que ningún contenido real
 * puede tener. Va donde iría el largo del contenido y no lo sigue ningún byte, así
 * que el flujo sigue siendo inequívoco: ausente no se confunde con vacío (largo 0)
 * ni con ningún contenido.
 */
const LARGO_AUSENTE = 0xffff_ffff_ffff_ffffn;

/**
 * Agrega un archivo al hash con el encuadre del contrato: largo de la ruta, ruta,
 * largo del contenido y contenido; o, si `contenido` es `null`, largo de la ruta,
 * ruta y el marcador de ausencia.
 *
 * Es el único lugar que escribe el encuadre: lo usan el hash del disco y el del
 * commit (`qa-start --build-reference commit:`), y si se separaran, la igualdad
 * entre los dos dejaría de probar nada.
 */
export function encuadrarArchivo(
  hash: { update(datos: Buffer): unknown },
  relativa: string,
  contenido: Buffer | null,
): void {
  const ruta = Buffer.from(relativa, "utf8");
  const largoRuta = Buffer.alloc(8);
  largoRuta.writeBigUInt64BE(BigInt(ruta.length));
  const largoContenido = Buffer.alloc(8);
  largoContenido.writeBigUInt64BE(
    contenido === null ? LARGO_AUSENTE : BigInt(contenido.length),
  );

  hash.update(largoRuta);
  hash.update(ruta);
  hash.update(largoContenido);
  if (contenido !== null) hash.update(contenido);
}

/**
 * Los archivos funcionales que un ticket declara como afectados.
 *
 * Solo estos entran en el hash: incluir el propio `ticket.md` haría que el hash
 * dependiera del ticket que lo contiene, y el hash existe para describir el
 * trabajo, no el registro. Incluir el historial de tickets tendría el mismo
 * problema un nivel más arriba.
 */
/**
 * Valida una ruta funcional declarada y devuelve su forma canónica.
 *
 * Está extraída porque la regla tiene dos puertas: el hash la comprueba al
 * calcularse y el alta de un punto la comprueba al declararse. Dos copias de la
 * misma regla se separan, y la que se separa es siempre la que deja pasar algo.
 */
export function validateFunctionalFile(
  crudo: unknown,
  ticketPath: string,
  root: string,
): string {
  if (typeof crudo !== "string") {
    fail("affected_files solo admite rutas relativas.", EXIT_REFERENCE);
  }
  const partes = crudo.split("/");
  if (
    isAbsolute(crudo) ||
    crudo === "" ||
    partes.includes("..") ||
    partes.includes(".") ||
    partes.includes(".git") ||
    crudo.includes("\\")
  ) {
    fail("affected_files contiene una ruta no canónica.", EXIT_REFERENCE);
  }
  if (join(root, ...partes) === ticketPath) {
    fail(
      "affected_files no puede incluir ticket.md; el hash solo cubre archivos funcionales.",
      EXIT_REFERENCE,
    );
  }
  if (partes[0] === "docs" && partes[1] === "tickets") {
    fail("affected_files no puede incluir el historial de tickets.", EXIT_REFERENCE);
  }
  return partes.join("/");
}

/**
 * La validación del alta de un punto o una evidencia: la de `validateFunctionalFile`
 * y, si la ruta es una carpeta, que tenga archivos versionados. La carpeta se
 * guarda tal cual y el hash la expande; rechazarla aquí y no allá dejaría un
 * ticket que se declara bien y no se puede hashear.
 */
export function validarRutaDeclarada(
  crudo: unknown,
  ticketPath: string,
  root: string,
): string {
  const relativa = validateFunctionalFile(crudo, ticketPath, root);
  for (const archivo of archivosDeCarpetaDeclarada(root, relativa) ?? []) {
    validateFunctionalFile(archivo, ticketPath, root);
  }
  return relativa;
}

export function declaredFunctionalFiles(
  document: ParsedTicket,
  ticketPath: string,
  root: string,
): string[] {
  const declarados = new Set<string>();

  for (const punto of document.blocks.Puntos ?? []) {
    const archivos = punto.affected_files;
    if (!Array.isArray(archivos)) {
      fail("affected_files solo admite rutas relativas.", EXIT_REFERENCE);
    }
    for (const crudo of archivos) {
      declarados.add(validateFunctionalFile(crudo, ticketPath, root));
    }
  }
  // La evidencia de un cierre sin puntos también declara los archivos de la entrega (R-CIE-003).
  for (const evidencia of document.blocks.Evidencia ?? []) {
    const archivos = evidencia.affected_files;
    if (archivos === undefined) continue;
    if (!Array.isArray(archivos)) {
      fail("affected_files solo admite rutas relativas.", EXIT_REFERENCE);
    }
    for (const crudo of archivos) {
      declarados.add(validateFunctionalFile(crudo, ticketPath, root));
    }
  }

  return [...declarados].sort();
}

/**
 * Un ticket sin puntos no tiene por qué inventar un hallazgo solo para QA.
 * En ese caso el árbol de trabajo declara por sí mismo qué archivos funcionales
 * se validaron: lo modificado respecto de `HEAD` o, con el árbol limpio, lo que
 * la rama del ticket cambió desde la rama base del proyecto. El historial —el
 * registro real, sea `tickets/` o `docs/tickets/`— y el estado del harness
 * (`.valmen/`) nunca entran al hash.
 */
function modifiedFunctionalFiles(root: string, ticketPath: string): string[] {
  // `ticketPath` es `<registro>/AAAA/<ID>/ticket.md`: de ahí sale el registro.
  const registro = relative(root, dirname(dirname(dirname(ticketPath))))
    .split(sep)
    .join("/");
  const prefijos = ["tickets/", ".valmen/"];
  if (registro !== "" && !registro.startsWith("..")) prefijos.push(`${registro}/`);
  const cambiados = (desde: string): string[] => {
    const result = spawnSync("git", ["diff", "--name-only", "--diff-filter=ACMR", desde], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
    if (result.status !== 0) return [];
    return result.stdout
      .split("\n")
      .map((path) => path.trim())
      .filter(
        (path) => path !== "" && !prefijos.some((prefijo) => path.startsWith(prefijo)),
      )
      .map((path) => validateFunctionalFile(path, ticketPath, root))
      .sort();
  };
  const enElArbol = cambiados("HEAD");
  return enElArbol.length > 0
    ? enElArbol
    : cambiados(`${ramaBaseDelProyecto(root)}...HEAD`);
}

/**
 * El hash del contenido de los archivos declarados.
 *
 * Devuelve `worktree:sha256:<64 hex>`. Falla con código 5 —referencia— si algún
 * archivo declarado no es un archivo regular, no está versionado, o no existe y
 * git tampoco lo conoce en el historial: un hash sobre archivos que git no conoce
 * describiría un estado que nadie puede reproducir.
 *
 * Un archivo declarado que no está en el disco pero sí en el historial de `HEAD`
 * es un archivo **borrado**, y el borrado es parte del árbol que se probó: entra
 * con el marcador de ausencia. Sin eso, el ajuste que borra a propósito un archivo
 * de una evidencia anterior dejaba el ticket sin forma de nombrar su propio árbol
 * (IMPROVEMENT-SUPERADMIN-UNIDADES-INVENTARIO-CASILLA-20261110, SaiOpenCloud).
 */
export function calculateWorktreeReference(
  document: ParsedTicket,
  ticketPath: string,
  root: string,
): string {
  const declarados = declaredFunctionalFiles(document, ticketPath, root);
  const archivos =
    declarados.length > 0 ? declarados : modifiedFunctionalFiles(root, ticketPath);
  if (archivos.length === 0) {
    fail(
      "No hay archivos funcionales modificados para calcular el hash. " +
        "Declara los archivos en `affected_files` de un punto, o calcula la referencia desde la rama del ticket con sus commits sobre la rama base.",
      EXIT_REFERENCE,
    );
  }

  const hash = createHash("sha256");
  for (const relativa of expandirRutasDeclaradas(archivos, ticketPath, root)) {
    const absoluta = join(root, ...relativa.split("/"));
    // `allowMissing`: un archivo borrado no es un escape ni un enlace, y los
    // componentes que sí existen se siguen revisando contra enlaces simbólicos.
    ensureSecurePath(root, absoluta, { allowMissing: true });

    if (!existeEnElDisco(absoluta)) {
      if (!isKnownToHistory(root, relativa)) {
        fail(
          `Un archivo funcional declarado no existe y git no lo conoce en el historial: ${relativa}.`,
          EXIT_REFERENCE,
        );
      }
      encuadrarArchivo(hash, relativa, null);
      continue;
    }

    let contenido: Buffer;
    try {
      contenido = readFileSync(absoluta);
    } catch {
      fail("Un archivo funcional declarado no existe o no es regular.", EXIT_REFERENCE);
    }

    // `ls-files --error-unmatch` pregunta exactamente una cosa: si git conoce
    // esta ruta. Un archivo sin versionar no forma parte de ningún estado
    // reproducible.
    if (!isTracked(root, relativa)) {
      fail("Un archivo funcional declarado no está versionado.", EXIT_REFERENCE);
    }

    encuadrarArchivo(hash, relativa, contenido);
  }

  return `worktree:sha256:${hash.digest("hex")}`;
}

/**
 * Los archivos versionados bajo una carpeta declarada, o `null` si la ruta no es
 * una carpeta en el disco.
 *
 * `lstat` no sigue enlaces: un enlace simbólico a una carpeta no cuenta como
 * carpeta y sigue el camino de un archivo, donde `ensureSecurePath` lo rechaza.
 * Una carpeta sin archivos versionados falla aquí, al declararla o al hashear:
 * expandida a nada, no describiría ningún estado del árbol.
 */
function archivosDeCarpetaDeclarada(
  root: string,
  relativa: string,
): string[] | null {
  let esCarpeta = false;
  try {
    esCarpeta = lstatSync(join(root, ...relativa.split("/"))).isDirectory();
  } catch {
    return null;
  }
  if (!esCarpeta) return null;

  const resultado = spawnSync(
    "git",
    ["--literal-pathspecs", "ls-files", "-z", "--", relativa],
    {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const archivos =
    resultado.status === 0
      ? resultado.stdout.split("\0").filter((ruta) => ruta !== "")
      : [];
  if (archivos.length === 0) {
    fail(
      `Una carpeta declarada en affected_files no tiene archivos versionados: ${relativa}.`,
      EXIT_REFERENCE,
    );
  }
  return archivos;
}

/**
 * Reemplaza cada carpeta declarada por sus archivos versionados y devuelve la
 * lista ordenada y sin repetidos.
 *
 * Un ticket que solo declara archivos sale con la misma lista que entró —ya viene
 * ordenada y sin repetidos de `declaredFunctionalFiles`—, así que su hash no
 * cambia. Una carpeta da el mismo hash que declarar sus archivos uno por uno: cada
 * archivo expandido pasa por la misma validación que uno declarado suelto.
 */
export function expandirRutasDeclaradas(
  archivos: readonly string[],
  ticketPath: string,
  root: string,
): string[] {
  const expandidos = new Set<string>();
  for (const relativa of archivos) {
    ensureSecurePath(root, join(root, ...relativa.split("/")), { allowMissing: true });
    const deLaCarpeta = archivosDeCarpetaDeclarada(root, relativa);
    if (deLaCarpeta === null) {
      expandidos.add(relativa);
      continue;
    }
    for (const archivo of deLaCarpeta) {
      expandidos.add(validateFunctionalFile(archivo, ticketPath, root));
    }
  }
  return [...expandidos].sort();
}

/**
 * Si hay algo en la ruta. `ensureSecurePath` ya rechazó los enlaces simbólicos,
 * así que `lstat` alcanza; un componente intermedio ausente también es ausencia.
 */
function existeEnElDisco(absoluta: string): boolean {
  try {
    lstatSync(absoluta);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resuelve el valor de una bandera de referencia.
 *
 * La cadena literal `worktree` es la única que se expande. Cualquier otra cosa
 * se valida por forma y se devuelve tal cual, incluido `null`: la ausencia de
 * referencia es un valor legítimo, no un error.
 */
export function resolveReference(
  value: string | null | undefined,
  document: ParsedTicket,
  ticketPath: string,
  root: string,
  label: string,
): string | null {
  if (value === null || value === undefined) return null;
  if (value === "worktree") {
    return calculateWorktreeReference(document, ticketPath, root);
  }
  validateReference(value, label);
  if (!BUILD_REFERENCE_RE.test(value)) {
    // `validateReference` ya habría fallado; esto deja el tipo estrecho sin un
    // `as` que mentiría si la expresión regular cambiara.
    fail(
      `${label} debe ser commit:<sha40> o worktree:sha256:<sha256> en minúsculas.`,
      EXIT_REFERENCE,
    );
  }
  return value;
}

/** La ruta de un ticket relativa a la raíz, con separadores POSIX. */
export function relativeTicketPath(root: string, ticketPath: string): string {
  return relative(root, ticketPath).split(sep).join("/");
}
