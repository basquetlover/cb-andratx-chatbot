
import {
  obtenerPartidosCombinados,
  type PartidoCombinado,
  type EquipoPartidosCombinados,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

import type {
  PartidoPeriodoFbibPublicacion,
} from "@tipos/PublicacionPartidosPanel";

const ESCUDO_CLUB = "/favicon.svg";

export class ErrorObtenerPartidosPeriodoPublicacion
  extends Error {
  status: number;

  constructor(
    mensaje: string,
    status = 500,
  ) {
    super(mensaje);

    this.name =
      "ErrorObtenerPartidosPeriodoPublicacion";

    this.status = status;
  }
}

// Información adicional utilizada por el nuevo generador.

export interface PartidoPeriodoPublicacion
  extends PartidoPeriodoFbibPublicacion {
  id: string;

  origen: "fbib" | "cba";

  idRegistro: string | null;

  idPartidoFbib: string | null;

  categoria: string | null;
  competicion: string | null;
  grupo: string | null;
  jornada: string | null;

  direccion: string | null;
  localidad: string | null;
  codigoPostal: string | null;

  equipacion: string | null;

  estadoPartido:
    | "partido"
    | "aplazado";

  escudoEquipoLocal: string | null;
  escudoEquipoVisitante: string | null;
}

// Normalización de textos.

function normalizarTexto(
  valor: string | null | undefined,
): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

// Comprobar que las fechas existen y tienen formato ISO.

function esFechaValida(
  fecha: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const valor = new Date(
    `${fecha}T12:00:00Z`,
  );

  return (
    !Number.isNaN(valor.getTime()) &&
    valor.toISOString().slice(0, 10) === fecha
  );
}

// Obtener el equipo del club asociado al partido.

function obtenerEquipoClub(
  partido: PartidoCombinado,
  equipos: EquipoPartidosCombinados[],
): EquipoPartidosCombinados | null {
  const idsClub = new Set([
    ...partido.equiposIdsClub,
    partido.equipoIdClub,
  ]);

  const equipo = equipos.find(
    (elemento) => idsClub.has(elemento.id),
  );

  if (equipo) {
    return equipo;
  }

  return (
    equipos.find(
      (elemento) =>
        elemento.idEquipoFbib !== null &&
        (
          elemento.idEquipoFbib === partido.local.id ||
          elemento.idEquipoFbib === partido.visitante.id
        ),
    ) ?? null
  );
}

// Identificar la posición real del equipo CBA.

function obtenerPosicionClub(
  partido: PartidoCombinado,
  equipo: EquipoPartidosCombinados | null,
): "local" | "visitante" | null {
  if (equipo?.idEquipoFbib) {
    if (
      partido.local.id === equipo.idEquipoFbib
    ) {
      return "local";
    }

    if (
      partido.visitante.id === equipo.idEquipoFbib
    ) {
      return "visitante";
    }
  }

  if (equipo) {
    const nombres = [
      normalizarTexto(equipo.nombre),
      normalizarTexto(equipo.nombreCorto),
    ].filter(Boolean);

    const nombreLocal =
      normalizarTexto(partido.local.nombre);

    const nombreVisitante =
      normalizarTexto(partido.visitante.nombre);

    if (nombres.includes(nombreLocal)) {
      return "local";
    }

    if (nombres.includes(nombreVisitante)) {
      return "visitante";
    }
  }

  const localCba = normalizarTexto(
    partido.local.nombre,
  ).includes("andratx");

  const visitanteCba = normalizarTexto(
    partido.visitante.nombre,
  ).includes("andratx");

  if (localCba && !visitanteCba) {
    return "local";
  }

  if (visitanteCba && !localCba) {
    return "visitante";
  }

  return partido.posicionEquipo;
}

// Utilizar la ruta interna de escudos de FBIB.

function obtenerEscudoRival(
  idEquipo: string | null,
  escudo: string | null,
): string | null {
  if (!idEquipo) {
    return escudo;
  }

  return (
    "/api/panel/publicaciones/partidos/escudo-fbib?" +
    new URLSearchParams({
      idEquipo,
    }).toString()
  );
}

// Adaptar los partidos combinados al formato de publicaciones.

function convertirPartido(
  partido: PartidoCombinado,
  equipos: EquipoPartidosCombinados[],
): PartidoPeriodoPublicacion | null {
  if (!partido.fecha) {
    return null;
  }

  const equipoClub = obtenerEquipoClub(
    partido,
    equipos,
  );

  const posicionClub = obtenerPosicionClub(
    partido,
    equipoClub,
  );

  if (!posicionClub) {
    return null;
  }

  const equipoCba =
    posicionClub === "local"
      ? partido.local
      : partido.visitante;

  const equipoRival =
    posicionClub === "local"
      ? partido.visitante
      : partido.local;

  // Casa y fuera según la instalación del partido.

  const juegaEnCasa =
    partido.esEnCasa ??
    (posicionClub === "local");

  const nombreEquipo =
    equipoClub?.nombre?.trim() ||
    equipoCba.nombre?.trim() ||
    "CB ANDRATX";

  const nombreRival =
    equipoRival.nombre?.trim() || "";

  const escudoRival = obtenerEscudoRival(
    equipoRival.id,
    equipoRival.escudo,
  );

  const instalacion =
    partido.campo?.trim() ||
    partido.ubicacion?.trim() ||
    "";

  const direccion =
    partido.direccion?.trim() || null;

  const localidad =
    partido.localidad?.trim() || null;

  const codigoPostal =
    partido.codigoPostal?.trim() || null;

  const identificador =
    partido.idPartidoFbib ||
    partido.idRegistro ||
    partido.id;

  return {
    id: identificador,

    origen: partido.origen,

    idRegistro: partido.idRegistro,

    idPartidoFbib: partido.idPartidoFbib,

    // Compatibilidad temporal con el editor anterior.

    partidoFbibId:
      partido.idPartidoFbib || identificador,

    equipoId:
      equipoClub?.id ||
      partido.equipoIdClub ||
      "",

    equipoFbibId:
      equipoClub?.idEquipoFbib ||
      equipoCba.id ||
      "",

    imagenEquipo: ESCUDO_CLUB,

    nombreEquipo,

    fecha: partido.fecha,

    hora: partido.hora,

    rivalFbibId: equipoRival.id,

    nombreRival,

    logoRival: escudoRival,

    categoria: partido.categoria,

    competicion: partido.competicion,

    grupo: partido.grupo,

    jornada:
      partido.jornadaTexto ||
      (
        partido.jornada !== null
          ? String(partido.jornada)
          : null
      ),

    campo: instalacion,

    pabellon: instalacion || null,

    municipio: localidad,

    direccion,

    localidad,

    codigoPostal,

    local: juegaEnCasa,

    equipacion: null,

    estadoPartido:
      partido.estadoPortada === "aplazado"
        ? "aplazado"
        : "partido",

    escudoEquipoLocal:
      juegaEnCasa
        ? ESCUDO_CLUB
        : escudoRival,

    escudoEquipoVisitante:
      juegaEnCasa
        ? escudoRival
        : ESCUDO_CLUB,
  };
}

// Orden cronológico de la publicación.

function ordenarPartidos(
  partidos: PartidoPeriodoPublicacion[],
): PartidoPeriodoPublicacion[] {
  return [...partidos].sort(
    (primero, segundo) => {
      const fechaPrimero =
        `${primero.fecha}T${primero.hora ?? "23:59"}`;

      const fechaSegundo =
        `${segundo.fecha}T${segundo.hora ?? "23:59"}`;

      return (
        fechaPrimero.localeCompare(fechaSegundo) ||
        primero.nombreEquipo.localeCompare(
          segundo.nombreEquipo,
          "es",
        )
      );
    },
  );
}

// Cargar todos los partidos reales del periodo seleccionado.

export async function obtenerPartidosPeriodoPublicacion(
  fechaInicio: string,
  fechaFin: string,
): Promise<PartidoPeriodoPublicacion[]> {
  const inicio = fechaInicio.trim();
  const fin = fechaFin.trim();

  if (
    !esFechaValida(inicio) ||
    !esFechaValida(fin)
  ) {
    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "Las fechas seleccionadas no son válidas.",
      400,
    );
  }

  if (fin < inicio) {
    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "La fecha final no puede ser anterior a la inicial.",
      400,
    );
  }

  try {
    const resultado =
      await obtenerPartidosCombinados({
        inicio,
        fin,
      });

    const partidosPorId = new Map<
      string,
      PartidoPeriodoPublicacion
    >();

    for (const partido of resultado.partidos) {
      if (
        !partido.fecha ||
        partido.fecha < inicio ||
        partido.fecha > fin
      ) {
        continue;
      }

      const convertido = convertirPartido(
        partido,
        resultado.equipos,
      );

      if (!convertido) {
        continue;
      }

      const clave =
        convertido.idPartidoFbib
          ? `fbib-${convertido.idPartidoFbib}`
          : `cba-${convertido.id}`;

      partidosPorId.set(
        clave,
        convertido,
      );
    }

    return ordenarPartidos(
      [...partidosPorId.values()],
    );
  } catch (error) {
    if (
      error instanceof
        ErrorObtenerPartidosPeriodoPublicacion
    ) {
      throw error;
    }

    console.error(
      "[PUBLICACIONES] Error cargando partidos combinados:",
      error,
    );

    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "No se han podido cargar los partidos del periodo seleccionado.",
      500,
    );
  }
}
