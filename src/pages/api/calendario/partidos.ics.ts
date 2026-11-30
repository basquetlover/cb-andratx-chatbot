
import type { APIRoute } from "astro";

import {
  obtenerPartidosCombinados,
  ErrorConsultaFbibIncompleta,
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

const SEGUNDOS_CACHE_NAVEGADOR = 300;

const SEGUNDOS_CACHE_VERCEL = 900;

const SEGUNDOS_REVALIDACION = 300;

const SEGUNDOS_REINTENTO = 300;

// ======================================================
// CABECERAS
// ======================================================

const cabecerasCalendario: HeadersInit = {
  "Content-Type":
    "text/calendar; charset=utf-8",

  "Content-Disposition":
    'inline; filename="cbandratx-partidos.ics"',

  "Cache-Control":
    `public, max-age=${SEGUNDOS_CACHE_NAVEGADOR}`,

  "Vercel-CDN-Cache-Control":
    `public, s-maxage=${SEGUNDOS_CACHE_VERCEL}, stale-while-revalidate=${SEGUNDOS_REVALIDACION}`,

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",

  "Access-Control-Allow-Origin":
    "*",
};

const cabecerasError: HeadersInit = {
  "Content-Type":
    "text/plain; charset=utf-8",

  "Cache-Control":
    "no-store",

  "Vercel-CDN-Cache-Control":
    "no-store",

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",

  "Access-Control-Allow-Origin":
    "*",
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

  return {
    anio: Number(
      partes.find(
        (parte) => parte.type === "year",
      )?.value,
    ),

    mes: Number(
      partes.find(
        (parte) => parte.type === "month",
      )?.value,
    ),
  };
}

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

  const anioFin =
    anioInicio + 1;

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
    inicio:
      `${anioInicio}-${mesInicio}-01`,

    fin:
      fechaFin
        .toISOString()
        .slice(0, 10),
  };
}

// ======================================================
// IDENTIFICAR CLIENTE DE CALENDARIO
// ======================================================

function identificarCliente(
  request: Request,
): string {
  const userAgent =
    (
      request.headers.get(
        "user-agent",
      ) ?? ""
    ).toLowerCase();

  if (
    userAgent.includes("google-calendar") ||
    userAgent.includes("google calendar") ||
    userAgent.includes("googlebot")
  ) {
    return "Google";
  }

  if (
    userAgent.includes("ical") ||
    userAgent.includes("calendaragent") ||
    userAgent.includes("apple-calendar")
  ) {
    return "Apple Calendar";
  }

  if (
    userAgent.includes("outlook") ||
    userAgent.includes("microsoft")
  ) {
    return "Microsoft / Outlook";
  }

  if (
    userAgent.includes("curl") ||
    userAgent.includes("wget") ||
    userAgent.includes("powershell")
  ) {
    return "Cliente de pruebas";
  }

  if (
    userAgent.includes("mozilla") ||
    userAgent.includes("chrome") ||
    userAgent.includes("safari")
  ) {
    return "Navegador";
  }

  return "Cliente desconocido";
}

// ======================================================
// RESPUESTAS DE ERROR
// ======================================================

function responderError(
  mensaje: string,
  estado: number,
): Response {
  const headers =
    new Headers(cabecerasError);

  if (estado === 503) {
    headers.set(
      "Retry-After",
      String(SEGUNDOS_REINTENTO),
    );
  }

  return new Response(
    mensaje,
    {
      status: estado,
      headers,
    },
  );
}

// ======================================================
// ENDPOINT PRINCIPAL
// ======================================================

export const GET: APIRoute = async ({
  url,
  request,
}) => {
  const tiempoInicio = Date.now();

  const cliente =
    identificarCliente(request);

  const userAgent =
    (
      request.headers.get(
        "user-agent",
      ) ?? "No disponible"
    ).slice(0, 500);

  console.info(
    "[CALENDARIO ICS] Nueva petición",
    {
      metodo: request.method,

      cliente,

      userAgent,

      parametros: {
        tipo:
          url.searchParams.get("tipo") ??
          "todos",
      },
    },
  );

  try {
    // --------------------------------------------------
    // 1. VALIDAR FILTROS
    // --------------------------------------------------

    const filtros =
      obtenerFiltrosCalendarioIcs(
        url.searchParams,
      );

    // --------------------------------------------------
    // 2. RANGO DE LA TEMPORADA
    // --------------------------------------------------

    const rango =
      obtenerRangoTemporada();

    console.info(
      "[CALENDARIO ICS] Configuración de la consulta",
      {
        cliente,

        inicio: rango.inicio,

        fin: rango.fin,

        tipo: filtros.tipo,

        equiposSeleccionados:
          filtros.equiposIds.length,

        modoConsulta: "temporada",

        incluirEscudos: false,
      },
    );

    // --------------------------------------------------
    // 3. OBTENER PARTIDOS
    // --------------------------------------------------

    /*
     * Utilizamos el endpoint de temporada de la FBIB.
     *
     * El servicio limita las consultas simultáneas,
     * realiza reintentos y no devuelve resultados
     * parciales si alguna consulta falla.
     *
     * Las correcciones de Supabase se mantienen.
     */

    const resultado =
      await obtenerPartidosCombinados({
        inicio: rango.inicio,

        fin: rango.fin,

        modoConsulta: "temporada",

        incluirEscudos: false,
      });

    // --------------------------------------------------
    // 4. COMPROBAR TEMPORADA ACTIVA
    // --------------------------------------------------

    if (!resultado.temporadaId) {
      console.warn(
        "[CALENDARIO ICS] No existe temporada activa",
      );

      return responderError(
        "No hay ninguna temporada activa disponible.",
        503,
      );
    }

    // --------------------------------------------------
    // 5. COMPROBAR EQUIPOS ACTIVOS
    // --------------------------------------------------

    if (resultado.equipos.length === 0) {
      console.warn(
        "[CALENDARIO ICS] No existen equipos activos",
        {
          temporadaId:
            resultado.temporadaId,
        },
      );

      return responderError(
        "No hay equipos activos disponibles.",
        503,
      );
    }

    // --------------------------------------------------
    // 6. APLICAR FILTROS
    // --------------------------------------------------

    const calendario =
      filtrarPartidosCalendarioIcs(
        resultado.partidos,
        resultado.equipos,
        filtros,
      );

    // --------------------------------------------------
    // 7. VALIDAR EQUIPOS SELECCIONADOS
    // --------------------------------------------------

    if (
      filtros.tipo === "equipos" &&
      calendario.equiposSeleccionados.length !==
        filtros.equiposIds.length
    ) {
      console.warn(
        "[CALENDARIO ICS] Equipos no disponibles",
        {
          temporadaId:
            resultado.temporadaId,

          equiposSolicitados:
            filtros.equiposIds.length,

          equiposEncontrados:
            calendario.equiposSeleccionados.length,
        },
      );

      return responderError(
        "Uno o varios de los equipos seleccionados " +
          "no están disponibles en la temporada activa. " +
          "Consulta las opciones de suscripción en " +
          "https://cbandratx.es/calendario/suscripciones",
        409,
      );
    }

    // --------------------------------------------------
    // 8. GENERAR CALENDARIO ICS
    // --------------------------------------------------

    const contenido =
      generarCalendarioIcs({
        partidos:
          calendario.partidos,

        nombre:
          calendario.nombre,

        descripcion:
          calendario.descripcion,
      });

    // --------------------------------------------------
    // 9. COMPROBAR CONTENIDO GENERADO
    // --------------------------------------------------

    if (
      !contenido.startsWith(
        "BEGIN:VCALENDAR",
      ) ||
      !contenido
        .trimEnd()
        .endsWith(
          "END:VCALENDAR",
        )
    ) {
      throw new Error(
        "El contenido generado no es un calendario ICS válido.",
      );
    }

    const eventosGenerados =
      (
        contenido.match(
          /^BEGIN:VEVENT\r?$/gm,
        ) ?? []
      ).length;

    const eventosCerrados =
      (
        contenido.match(
          /^END:VEVENT\r?$/gm,
        ) ?? []
      ).length;

    if (
      eventosGenerados !==
      eventosCerrados
    ) {
      throw new Error(
        "El calendario ICS contiene eventos incompletos.",
      );
    }

    if (
      calendario.partidos.length > 0 &&
      eventosGenerados === 0
    ) {
      throw new Error(
        "No se han podido generar los eventos del calendario.",
      );
    }

    // --------------------------------------------------
    // 10. REGISTRO DE DIAGNÓSTICO
    // --------------------------------------------------

    const tamanioBytes =
      new TextEncoder()
        .encode(contenido)
        .byteLength;

    const partidosFbib =
      calendario.partidos.filter(
        (partido) =>
          partido.origen === "fbib",
      ).length;

    const partidosCba =
      calendario.partidos.filter(
        (partido) =>
          partido.origen === "cba",
      ).length;

    console.info(
      "[CALENDARIO ICS] Calendario generado correctamente",
      {
        cliente,

        estadoHttp: 200,

        temporadaId:
          resultado.temporadaId,

        nombre:
          calendario.nombre,

        tipo:
          filtros.tipo,

        equiposActivos:
          resultado.equipos.length,

        partidosTotalesClub:
          resultado.partidos.length,

        partidosSeleccionados:
          calendario.partidos.length,

        partidosFbib,

        partidosCba,

        eventosGenerados,

        tamanioBytes,

        duracionMs:
          Date.now() - tiempoInicio,
      },
    );

    // --------------------------------------------------
    // 11. DEVOLVER CALENDARIO
    // --------------------------------------------------

    const headers =
      new Headers(cabecerasCalendario);

    headers.set(
      "X-Calendar-Events",
      String(eventosGenerados),
    );

    return new Response(
      contenido,
      {
        status: 200,
        headers,
      },
    );

  } catch (error) {
    // --------------------------------------------------
    // FILTROS INCORRECTOS
    // --------------------------------------------------

    if (
      error instanceof ErrorFiltroCalendarioIcs
    ) {
      console.warn(
        "[CALENDARIO ICS] Filtros incorrectos",
        {
          cliente,

          mensaje:
            error.message,

          estadoHttp: 400,
        },
      );

      return responderError(
        error.message,
        400,
      );
    }

    // --------------------------------------------------
    // CONSULTA FBIB INCOMPLETA
    // --------------------------------------------------

    if (
      error instanceof ErrorConsultaFbibIncompleta
    ) {
      console.error(
        "[CALENDARIO ICS] Publicación cancelada por consulta FBIB incompleta",
        {
          cliente,

          mensaje:
            error.message,

          estadoHttp: 503,

          duracionMs:
            Date.now() - tiempoInicio,
        },
      );

      return responderError(
        "El calendario no está disponible temporalmente. " +
          "No se han podido recuperar todos los partidos oficiales. " +
          "Inténtalo de nuevo más tarde.",
        503,
      );
    }

    // --------------------------------------------------
    // ERRORES GENERALES
    // --------------------------------------------------

    console.error(
      "[CALENDARIO ICS] Error generando el calendario",
      {
        cliente,

        error,

        estadoHttp: 503,

        duracionMs:
          Date.now() - tiempoInicio,
      },
    );

    return responderError(
      "El calendario no está disponible temporalmente. " +
        "Inténtalo de nuevo más tarde.",
      503,
    );
  }
};

// ======================================================
// PETICIONES HEAD
// ======================================================

export const HEAD: APIRoute = async (
  contexto,
) => {
  const respuesta =
    await GET(contexto);

  return new Response(
    null,
    {
      status: respuesta.status,

      headers:
        respuesta.headers,
    },
  );
};
