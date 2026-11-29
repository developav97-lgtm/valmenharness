/**
 * Líneas de arranque de `valmen serve`. Función pura para poder probarla: con el token
 * tomado de `VALMEN_TOKEN` el valor no se imprime (quedaría en cualquier registro que
 * capture la salida); el generado sí, una sola vez, porque la persona lo necesita.
 */
export interface EntradaArranqueServe {
  anfitrion: string;
  puerto: number;
  raiz: string;
  token?: string;
  origenDelToken?: "entorno" | "generado";
  ipLocal: string;
}

export function lineasDeArranqueServe(e: EntradaArranqueServe): string[] {
  const abierto = e.anfitrion !== "127.0.0.1" && e.anfitrion !== "localhost";
  const lineaToken =
    e.origenDelToken === "entorno"
      ? "  token de escritura   (el de VALMEN_TOKEN; no se imprime)"
      : `  token de escritura   ${e.token ?? ""}   (generado; no se guarda)`;
  return [
    "Mission Control",
    `  http://${e.anfitrion === "0.0.0.0" ? e.ipLocal : e.anfitrion}:${e.puerto}`,
    ...(abierto ? [`  http://127.0.0.1:${e.puerto}   (esta máquina)`] : []),
    `  raíz del proyecto   ${e.raiz}`,
    "",
    ...(abierto
      ? [
          "  Escucha en la red: cualquiera que llegue puede LEER el registro. Las",
          "  escrituras (mover tickets, decidir compuertas, aprobar procesos, editar la",
          "  configuración) exigen el token de abajo. El tráfico no va cifrado: el token",
          "  viaja en claro, así que úsalo solo en una red de confianza.",
          lineaToken,
          "  Detenlo con Ctrl-C cuando termines.",
        ]
      : ["  Escucha solo en 127.0.0.1. Detenlo con Ctrl-C."]),
    "",
  ];
}
