/**
 * Memoria de solo lectura del parseo y la validación de un `ticket.md`.
 *
 * Las vistas de Mission Control (`/api/inicio`, `/api/features`, el portafolio)
 * recorren el registro entero en cada petición, y con 531 tickets el parseo
 * —`parseTicket`, `parseStrictJson`, `hasDuplicateKeys`— era casi todo su tiempo.
 * El documento es función pura del texto, así que se guarda por ruta y se reutiliza
 * mientras el texto sea **el mismo**: se compara el texto entero, no la fecha de
 * modificación, y por eso una escritura en el mismo milisegundo no deja nada viejo.
 *
 * La validación además pregunta si existen otros tickets (`related_ticket`). Esas
 * respuestas se anotan con el documento y se vuelven a preguntar al reutilizarlo:
 * si un ticket nombrado dejó de existir, se valida de nuevo.
 *
 * Solo la usan las lecturas (`listTickets`, `documentsForReport`). Las mutaciones
 * leen con `allDocuments`/`readAndValidate` y siguen recibiendo un documento propio,
 * porque pueden modificarlo. Lo guardado se congela: un consumidor que intentara
 * mutarlo falla en vez de cambiárselo en silencio a los demás.
 */

interface Recuerdo<T> {
  readonly texto: string;
  readonly consultas: ReadonlyMap<string, boolean>;
  readonly resultado:
    | { readonly ok: true; readonly valor: T }
    | { readonly ok: false; readonly error: unknown };
}

/** Un almacén por uso: el de las filas y el de los documentos no se mezclan. */
export class MemoDeLectura<T> {
  readonly #porRuta = new Map<string, Recuerdo<T>>();

  /**
   * El valor de `calcular` para este texto, o el guardado si el texto y las
   * respuestas de existencia no cambiaron. Un error se guarda y se relanza igual.
   */
  obtener(
    ruta: string,
    texto: string,
    existe: ((id: string) => boolean) | undefined,
    calcular: (existe: ((id: string) => boolean) | undefined) => T,
  ): T {
    const guardado = this.#porRuta.get(ruta);
    if (guardado !== undefined && guardado.texto === texto && vigentes(guardado, existe)) {
      if (guardado.resultado.ok) return guardado.resultado.valor;
      throw guardado.resultado.error;
    }

    const consultas = new Map<string, boolean>();
    const anotar =
      existe === undefined
        ? undefined
        : (id: string): boolean => {
            const respuesta = existe(id);
            consultas.set(id, respuesta);
            return respuesta;
          };
    let resultado: Recuerdo<T>["resultado"];
    try {
      resultado = { ok: true, valor: congelar(calcular(anotar)) };
    } catch (error) {
      resultado = { ok: false, error };
    }
    this.#porRuta.set(ruta, { texto, consultas, resultado });
    if (resultado.ok) return resultado.valor;
    throw resultado.error;
  }
}

function vigentes<T>(
  guardado: Recuerdo<T>,
  existe: ((id: string) => boolean) | undefined,
): boolean {
  if (guardado.consultas.size === 0) return true;
  if (existe === undefined) return false;
  for (const [id, respuesta] of guardado.consultas) {
    if (existe(id) !== respuesta) return false;
  }
  return true;
}

/** Congela en profundidad objetos y arreglos simples. */
function congelar<T>(valor: T): T {
  if (valor === null || typeof valor !== "object" || Object.isFrozen(valor)) return valor;
  for (const hijo of Object.values(valor as Record<string, unknown>)) congelar(hijo);
  return Object.freeze(valor);
}
