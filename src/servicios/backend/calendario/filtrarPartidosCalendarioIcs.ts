
import type {
  PartidoCombinado,
  EquipoPartidosCombinados,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const NOMBRE_CLUB = "C.B. Andratx";

const MAXIMO_EQUIPOS = 100;

const REGEX_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ======================================================
// TIPOS
// ======================================================

export type TipoFiltroCalendarioIcs =
  | "todos"
  | "local"
  | "visitante"
  | "equipos";

export interface FiltrosCalendarioIcs {
  tipo: TipoFiltroCalendarioIcs;
  equiposIds: string[];
}

export interface ResultadoFiltroCalendarioIcs {
  partidos: PartidoCombinado[];
  nombre: string;
  descripcion: string;
  equiposSeleccionados: EquipoPartidosCombinados[];
}

// ======================================================
// ERRORES
// ======================================================

export class ErrorFiltroCalendarioIcs extends Error {
  constructor(mensaje: string) {
    super(mensaje);

    this.name = "ErrorFiltroCalendarioIcs";
  }
}

// ======================================================
// VALIDACIONES
// ======================================================

function esTipoFiltroValido(
  valor: string,
): valor is TipoFiltroCalendarioIcs {
  return (
    valor === "todos" ||
    valor === "local" ||
    valor === "visitante" ||
    valor === "equipos"
  );
}

function normalizarIdsEquipos(
  valores: string[],
): string[] {
  const ids = valores
    .flatMap((valor) => valor.split(","))
    .map((valor) => valor.trim().toLowerCase())
    .filter(Boolean);

  const idsUnicos = [...new Set(ids)];

  if (idsUnicos.length > MAXIMO_EQUIPOS) {
    throw new ErrorFiltroCalendarioIcs(
      `No se pueden seleccionar más de ${MAXIMO_EQUIPOS} equipos.`,
    );
  }

  for (const id of idsUnicos) {
    if (!REGEX_UUID.test(id)) {
      throw new ErrorFiltroCalendarioIcs(
        "Uno de los identificadores de equipo no es válido.",
      );
    }
  }

  return idsUnicos.sort();
}

// ======================================================
// LEER FILTROS DESDE LA URL
// ======================================================

export function obtenerFiltrosCalendarioIcs(
  parametros: URLSearchParams,
): FiltrosCalendarioIcs {
  const tipoRecibido =
    parametros.get("tipo")?.trim().toLowerCase() ||
    "todos";

  if (!esTipoFiltroValido(tipoRecibido)) {
    throw new ErrorFiltroCalendarioIcs(
      "El tipo de calendario solicitado no es válido.",
    );
  }

  const equiposIds = normalizarIdsEquipos(
    parametros.getAll("equipos"),
  );

  if (
    tipoRecibido === "equipos" &&
    equiposIds.length === 0
  ) {
    throw new ErrorFiltroCalendarioIcs(
      "Debes seleccionar al menos un equipo.",
    );
  }

  if (
    tipoRecibido !== "equipos" &&
    equiposIds.length > 0
  ) {
    throw new ErrorFiltroCalendarioIcs(
      "La selección de equipos requiere el filtro de equipos.",
    );
  }

  return {
    tipo: tipoRecibido,
    equiposIds,
  };
}

// ======================================================
// OBTENER EQUIPOS SELECCIONADOS
// ======================================================

function obtenerEquiposSeleccionados(
  equipos: EquipoPartidosCombinados[],
  filtros: FiltrosCalendarioIcs,
): EquipoPartidosCombinados[] {
  if (filtros.tipo !== "equipos") {
    return [];
  }

  const ids = new Set(filtros.equiposIds);

  return equipos
    .filter((equipo) =>
      ids.has(equipo.id.toLowerCase()),
    )
    .sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es"),
    );
}

// ======================================================
// FILTRAR PARTIDOS
// ======================================================

function aplicarFiltros(
  partidos: PartidoCombinado[],
  filtros: FiltrosCalendarioIcs,
): PartidoCombinado[] {
  switch (filtros.tipo) {
    case "todos":
      return [...partidos];

    case "local":
      return partidos.filter(
        (partido) => partido.esEnCasa === true,
      );

    case "visitante":
      return partidos.filter(
        (partido) => partido.esEnCasa === false,
      );

    case "equipos": {
      const ids = new Set(filtros.equiposIds);

      return partidos.filter((partido) =>
        partido.equiposIdsClub.some(
          (id) => ids.has(id.toLowerCase()),
        ),
      );
    }
  }
}

// ======================================================
// NOMBRE DEL CALENDARIO
// ======================================================

function obtenerNombreCalendario(
  filtros: FiltrosCalendarioIcs,
  equipos: EquipoPartidosCombinados[],
): string {
  switch (filtros.tipo) {
    case "todos":
      return `${NOMBRE_CLUB} · Partidos`;

    case "local":
      return `${NOMBRE_CLUB} · Partidos en casa`;

    case "visitante":
      return `${NOMBRE_CLUB} · Partidos fuera`;

    case "equipos":
      if (equipos.length === 1) {
        const equipo = equipos[0];

        return `${NOMBRE_CLUB} · ${
          equipo.nombreCorto ?? equipo.nombre
        }`;
      }

      if (equipos.length > 1) {
        return `${NOMBRE_CLUB} · Mis equipos`;
      }

      return `${NOMBRE_CLUB} · Equipos seleccionados`;
  }
}

// ======================================================
// DESCRIPCIÓN DEL CALENDARIO
// ======================================================

function obtenerDescripcionCalendario(
  filtros: FiltrosCalendarioIcs,
  equipos: EquipoPartidosCombinados[],
): string {
  const informacionComun = [
    "",
    "Calendario oficial del C.B. Andratx.",
    "Actualización automática desde cbandratx.es.",
    "",
    "Información y cancelación de la suscripción:",
    "https://cbandratx.es/calendario/suscripciones",
  ];

  const descripcion: string[] = [];

  switch (filtros.tipo) {
    case "todos":
      descripcion.push(
        "Todos los partidos del club.",
      );

      break;

    case "local":
      descripcion.push(
        "Partidos del club disputados en casa.",
      );

      break;

    case "visitante":
      descripcion.push(
        "Partidos del club disputados fuera de casa.",
      );

      break;

    case "equipos":
      descripcion.push(
        "Partidos de los equipos seleccionados.",
      );

      if (equipos.length > 0) {
        descripcion.push(
          "",
          "Equipos incluidos:",
          ...equipos.map(
            (equipo) => `- ${equipo.nombre}`,
          ),
        );
      }

      if (
        equipos.length < filtros.equiposIds.length
      ) {
        descripcion.push(
          "",
          "Alguno de los equipos seleccionados " +
            "no está disponible en la temporada activa.",
        );
      }

      break;
  }

  return [
    ...descripcion,
    ...informacionComun,
  ].join("\n");
}

// ======================================================
// FUNCIÓN PRINCIPAL
// ======================================================

export function filtrarPartidosCalendarioIcs(
  partidos: PartidoCombinado[],
  equipos: EquipoPartidosCombinados[],
  filtros: FiltrosCalendarioIcs,
): ResultadoFiltroCalendarioIcs {
  const equiposSeleccionados =
    obtenerEquiposSeleccionados(
      equipos,
      filtros,
    );

  const partidosFiltrados =
    aplicarFiltros(
      partidos,
      filtros,
    );

  return {
    partidos: partidosFiltrados,

    nombre: obtenerNombreCalendario(
      filtros,
      equiposSeleccionados,
    ),

    descripcion: obtenerDescripcionCalendario(
      filtros,
      equiposSeleccionados,
    ),

    equiposSeleccionados,
  };
}
