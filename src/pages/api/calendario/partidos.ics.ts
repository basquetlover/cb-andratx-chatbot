
import type { APIRoute } from "astro";

import {
  obtenerPartidosCombinados,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

import {
  generarCalendarioIcs,
} from "@servicios/backend/calendario/generarCalendarioIcs";

import {
  obtenerFiltrosCalendarioIcs,
  filtrarPartidosCalendarioIcs,
  ErrorFiltroCalendarioIcs,
} from "@servicios/backend/calendario/filtrarPartidosCalendarioIcs";

export const prerender = false;

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ZONA_HORARIA = "Europe/Madrid";

const MES_INICIO_TEMPORADA = 8;

// ======================================================
// CABECERAS
// ======================================================

const cabecerasCalendario: HeadersInit = {
  "Content-Type": "text/calendar; charset=utf-8",

  "Content-Disposition":
    'inline; filename="cbandratx-partidos.ics"',

  "Cache-Control":
    "public, max-age=300",

  "Vercel-CDN-Cache-Control":
    "public, s-maxage=900, stale-while-revalidate=300",

  "X-Content-Type-Options": "nosniff",

  "X-Robots-Tag": "noindex, nofollow",

  "Access-Control-Allow-Origin": "*",
};

const cabecerasError: HeadersInit = {
  "Content-Type": "text/plain; charset=utf-8",

  "Cache-Control": "no-store",

  "X-Content-Type-Options": "nosniff",

  "X-Robots-Tag": "noindex, nofollow",

  "Access-Control-Allow-Origin": "*",
};

// ======================================================
// UTILIDADES DE FECHA
// ======================================================

function obtenerFechaActualMadrid(): {
  anio: number;
  mes: number;
} {
  const partes = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: ZONA_HORARIA,
      year: "numeric",
      month: "2-digit",
    },
  ).formatToParts(new Date());

  const anio = Number(
    partes.find(
      (parte) => parte.type === "year",
    )?.value,
  );

  const mes = Number(
    partes.find(
      (parte) => parte.type === "month",
    )?.value,
  );

  return {
    anio,
    mes,
  };
}

/**
 * Obtiene el rango completo de la temporada.
 *
 * Ejemplo:
 *
 * Temporada 2026/27
 * Inicio: 2026-08-01
 * Fin:    2027-07-31
 */
function obtenerRangoTemporada(): {
  inicio: string;
  fin: string;
} {
  const {
    anio,
    mes,
  } = obtenerFechaActualMadrid();

  const anioInicio =
    mes >= MES_INICIO_TEMPORADA
      ? anio
      : anio - 1;

  const anioFin = anioInicio + 1;

  const mesInicio = String(
    MES_INICIO_TEMPORADA,
  ).padStart(2, "0");

  const fechaFin = new Date(
    Date.UTC(
      anioFin,
      MES_INICIO_TEMPORADA - 1,
      0,
    ),
  );

  return {
    inicio: `${anioInicio}-${mesInicio}-01`,

    fin: fechaFin
      .toISOString()
      .slice(0, 10),
  };
}

// ======================================================
// RESPUESTA DE ERROR
// ======================================================

function responderError(
  mensaje: string,
  estado: number,
): Response {
  return new Response(
    mensaje,
    {
      status: estado,
      headers: cabecerasError,
    },
  );
}

// ======================================================
// ENDPOINT PRINCIPAL
// ======================================================

export const GET: APIRoute = async ({
  url,
}) => {
  try {
    // --------------------------------------------------
    // 1. VALIDAR FILTROS DE SUSCRIPCIÓN
    // --------------------------------------------------

    const filtros =
      obtenerFiltrosCalendarioIcs(
        url.searchParams,
      );

    // --------------------------------------------------
    // 2. RANGO DE LA TEMPORADA
    // --------------------------------------------------

    const rango = obtenerRangoTemporada();

    // --------------------------------------------------
    // 3. OBTENER PARTIDOS PÚBLICOS
    // --------------------------------------------------

    const resultado =
      await obtenerPartidosCombinados({
        inicio: rango.inicio,
        fin: rango.fin,
      });

    if (!resultado.temporadaId) {
      return responderError(
        "No hay ninguna temporada activa disponible.",
        503,
      );
    }

    // --------------------------------------------------
    // 4. APLICAR FILTROS
    // --------------------------------------------------

    const calendario =
      filtrarPartidosCalendarioIcs(
        resultado.partidos,
        resultado.equipos,
        filtros,
      );

    // --------------------------------------------------
    // 5. COMPROBAR EQUIPOS SELECCIONADOS
    // --------------------------------------------------

    if (
      filtros.tipo === "equipos" &&
      calendario.equiposSeleccionados.length !==
        filtros.equiposIds.length
    ) {
      return responderError(
        "Uno o varios de los equipos seleccionados " +
          "no están disponibles en la temporada activa. " +
          "Consulta las opciones de suscripción en " +
          "https://cbandratx.es/calendario/suscripciones",
        409,
      );
    }

    // --------------------------------------------------
    // 6. GENERAR CALENDARIO ICS
    // --------------------------------------------------

    const contenido = generarCalendarioIcs({
      partidos: calendario.partidos,

      nombre: calendario.nombre,

      descripcion: calendario.descripcion,
    });

    // --------------------------------------------------
    // 7. DEVOLVER CALENDARIO
    // --------------------------------------------------

    return new Response(
      contenido,
      {
        status: 200,
        headers: cabecerasCalendario,
      },
    );

  } catch (error) {
    // --------------------------------------------------
    // ERRORES DE VALIDACIÓN
    // --------------------------------------------------

    if (
      error instanceof ErrorFiltroCalendarioIcs
    ) {
      return responderError(
        error.message,
        400,
      );
    }

    // --------------------------------------------------
    // ERRORES DEL SERVIDOR
    // --------------------------------------------------

    console.error(
      "[CALENDARIO ICS] Error generando el calendario:",
      error,
    );

    return responderError(
      "El calendario no está disponible temporalmente. " +
        "Inténtalo de nuevo más tarde.",
      503,
    );
  }
};

// ======================================================
// CONSULTA DE CABECERAS
// ======================================================

export const HEAD: APIRoute = async (
  contexto,
) => {
  const respuesta = await GET(contexto);

  return new Response(
    null,
    {
      status: respuesta.status,
      headers: respuesta.headers,
    },
  );
};
