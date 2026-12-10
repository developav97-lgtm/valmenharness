/**
 * El filtro y el tope de frecuencia de los avisos del vigilante.
 *
 * Cada mutación del harness toma `.valmen.lock` y escribe con un temporal
 * `.<archivo>.<pid>.tmp` antes de renombrar: son ruido del propio motor, no un
 * cambio del registro. Sin filtrarlos, el vigilante avisaba de sus propias
 * escrituras y la pantalla releía el registro en bucle.
 */

/** Verdadero solo para `.valmen.lock` y los temporales `.<nombre>.<pid>.tmp`. */
export function esRuidoDelRegistro(nombre: string): boolean {
  const base = nombre.split(/[\\/]/).pop() ?? nombre;
  if (base === ".valmen.lock") return true;
  return /^\..+\.\d+\.tmp$/.test(base);
}

export interface AgrupadorDeAvisos {
  /** Registra una ruta cambiada. */
  readonly agregar: (ruta: string) => void;
  /** Suelta el temporizador y descarta lo pendiente. */
  readonly cerrar: () => void;
}

/**
 * Avisa de inmediato el primer cambio, junta los siguientes y emite a lo sumo un
 * aviso por intervalo con todas las rutas juntas; el último cambio no se pierde.
 */
export function crearAgrupadorDeAvisos(
  emitir: (rutas: string[]) => void,
  opciones: { intervaloMs: number } = { intervaloMs: 1000 },
): AgrupadorDeAvisos {
  const pendientes = new Set<string>();
  let temporizador: NodeJS.Timeout | null = null;

  const cerrarIntervalo = (): void => {
    temporizador = null;
    if (pendientes.size === 0) return;
    const rutas = [...pendientes];
    pendientes.clear();
    emitir(rutas);
    temporizador = setTimeout(cerrarIntervalo, opciones.intervaloMs);
  };

  return {
    agregar(ruta) {
      if (temporizador === null) {
        temporizador = setTimeout(cerrarIntervalo, opciones.intervaloMs);
        emitir([ruta]);
        return;
      }
      pendientes.add(ruta);
    },
    cerrar() {
      if (temporizador !== null) clearTimeout(temporizador);
      temporizador = null;
      pendientes.clear();
    },
  };
}
