
import type { APIRoute } from "astro";

import {
  crearPublicacionPartidos,
  ErrorCrearPublicacionPartidos,
} from "@servicios/backend/publicaciones/partidos/crearPublicacionPartidos";

import {
  ErrorObtenerHistorialPublicaciones,
  obtenerHistorialPublicacionesPaginado,
  obtenerPublicacionesPorPeriodo,
} from "@servicios/backend/publicaciones/partidos/obtenerHistorialPublicacionesPartidos";

import {
  obtenerPartidosPeriodoPublicacion,
  ErrorObtenerPartidosPeriodoPublicacion,
} from "@servicios/backend/publicaciones/partidos/fbib/obtenerPartidosPeriodoPublicacion";

import {
  obtenerUsuarioSesion,
} from "@servicios/backend/sesiones/obtenerUsuarioSesion";

import {
  comprobarPermisoUsuario,
} from "@servicios/seguridad/comprobarPermisoUsuario";

import {
  NOMBRE_COOKIE_SESION,
} from "@servicios/seguridad/cookieSesion";

import type {
  EstadoPublicacionPartidos,
  PartidoPublicacion,
  PartidoPeriodoFbibPublicacion,
  DatosOriginalesPartidoPublicacion,
} from "@tipos/PublicacionPartidosPanel";

export const prerender = false;

// ======================================================
// CONFIGURACIÓN
// ======================================================

const CABECERAS_RESPUESTA = {
  "Cache-Control": "no-store, max-age=0",
  "Content-Type": "application/json; charset=utf-8",
  "X-Content-Type-Options": "nosniff",
};

const ESTADOS_PERMITIDOS =
  new Set<EstadoPublicacionPartidos>([
    "borrador",
    "finalizada",
    "archivada",
  ]);

const PARTIDOS_POR_IMAGEN_COMPATIBILIDAD = 20;

// ======================================================
// RESPUESTAS
// ======================================================

function crearRespuesta(
  contenido: unknown,
  estado = 200,
): Response {
  return Response.json(contenido, {
    status: estado,
    headers: CABECERAS_RESPUESTA,
  });
}

function respuestaError(
  error: string,
  estado: number,
  errores: unknown[] = [],
): Response {
  return crearRespuesta(
    {
      ok: false,
      data: null,
      error,
      errores,
    },
    estado,
  );
}

// ======================================================
// UTILIDADES
// ======================================================

function esObjeto(
  valor: unknown,
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function convertirTexto(
  valor: unknown,
): string {
  return typeof valor === "string"
    ? valor.trim()
    : "";
}

function convertirTextoNullable(
  valor: unknown,
): string | null {
  return convertirTexto(valor) || null;
}

function obtenerParametroEntero(
  valor: string | null,
): number | undefined {
  /*
   * Evitamos convertir directamente null
   * mediante Number(), ya que devolvería 0.
   */

  if (
    valor === null ||
    !valor.trim()
  ) {
    return undefined;
  }

  const numero = Number(valor);

  if (
    !Number.isSafeInteger(numero) ||
    numero <= 0
  ) {
    return undefined;
  }

  return numero;
}

// ======================================================
// FECHAS
// ======================================================

function esFechaValida(
  fecha: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return false;
  }

  const resultado = new Date(
    `${fecha}T12:00:00Z`,
  );

  return (
    !Number.isNaN(resultado.getTime()) &&
    resultado.toISOString().slice(0, 10) === fecha
  );
}

function formatearFechaCorta(
  fecha: string,
): string {
  const [, mes, dia] = fecha.split("-");

  return `${dia}/${mes}`;
}

function generarNombrePublicacion(
  fechaInicio: string,
  fechaFin: string,
): string {
  return (
    `Semana ${formatearFechaCorta(fechaInicio)}` +
    ` al ${formatearFechaCorta(fechaFin)}`
  );
}

// ======================================================
// SESIÓN
// ======================================================

async function obtenerSesionApi(
  cookies: Parameters<APIRoute>[0]["cookies"],
) {
  const tokenSesion =
    cookies.get(
      NOMBRE_COOKIE_SESION,
    )?.value;

  if (!tokenSesion) {
    return {
      sesion: null,
      respuesta: respuestaError(
        "Debes iniciar sesión para gestionar las publicaciones.",
        401,
      ),
    };
  }

  try {
    const sesion =
      await obtenerUsuarioSesion(
        tokenSesion,
      );

    if (!sesion) {
      cookies.delete(
        NOMBRE_COOKIE_SESION,
        {
          path: "/",
        },
      );

      return {
        sesion: null,
        respuesta: respuestaError(
          "La sesión no es válida o ha caducado.",
          401,
        ),
      };
    }

    return {
      sesion,
      respuesta: null,
    };
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error comprobando la sesión:",
      error,
    );

    return {
      sesion: null,
      respuesta: respuestaError(
        "No se ha podido comprobar la sesión.",
        500,
      ),
    };
  }
}

// ======================================================
// PERMISOS
// ======================================================

async function obtenerAccesoApi(
  cookies: Parameters<APIRoute>[0]["cookies"],
) {
  const resultado =
    await obtenerSesionApi(cookies);

  if (!resultado.sesion) {
    return resultado;
  }

  try {
    const autorizado =
      await comprobarPermisoUsuario(
        resultado.sesion.acceso,
        "publicaciones.gestionar",
      );

    if (!autorizado) {
      return {
        sesion: null,
        respuesta: respuestaError(
          "No tienes permiso para gestionar las publicaciones.",
          403,
        ),
      };
    }

    return resultado;
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error comprobando permisos:",
      error,
    );

    return {
      sesion: null,
      respuesta: respuestaError(
        "No se han podido comprobar los permisos.",
        500,
      ),
    };
  }
}

// ======================================================
// DATOS ORIGINALES DEL PARTIDO
// ======================================================

function obtenerDatosOriginales(
  partido: PartidoPeriodoFbibPublicacion,
): DatosOriginalesPartidoPublicacion {
  return {
    fecha: partido.fecha,

    hora: partido.hora,

    nombreEquipo:
      partido.nombreEquipo,

    nombreRival:
      partido.nombreRival,

    categoria:
      partido.categoria ?? null,

    competicion:
      partido.competicion ?? null,

    nivel:
      partido.nivel ?? null,

    grupo:
      partido.grupo ?? null,

    jornada:
      partido.jornada ?? null,

    campo:
      partido.campo,

    pabellon:
      partido.pabellon ?? null,

    municipio:
      partido.municipio ?? null,

    direccion:
      partido.direccion ?? null,

    localidad:
      partido.localidad ?? null,

    codigoPostal:
      partido.codigoPostal ?? null,

    equipacion:
      partido.equipacion ?? null,

    local:
      partido.local,
  };
}

// ======================================================
// CONVERTIR PARTIDOS IMPORTADOS
// ======================================================

function convertirPartidoImportado(
  partido: PartidoPeriodoFbibPublicacion,
  indice: number,
): PartidoPublicacion {
  const origen =
    partido.origen === "cba"
      ? "cba"
      : "fbib";

  const idFbib =
    origen === "fbib"
      ? (
          partido.idPartidoFbib ??
          partido.partidoFbibId ??
          null
        )
      : null;

  const idRegistro =
    partido.idRegistro ??
    (
      origen === "cba"
        ? partido.id ?? null
        : null
    );

  const id =
    origen === "cba"
      ? `cba-${idRegistro ?? partido.id ?? crypto.randomUUID()}`
      : `fbib-${idFbib ?? partido.id ?? crypto.randomUUID()}`;

  const estado =
    partido.estadoPartido ?? "partido";

  return {
    id,

    orden: indice + 1,

    visible: true,

    origen,
    estado,

    // Identificadores

    partidoFbibId: idFbib,

    idPartidoFbib: idFbib,

    idRegistro,

    equipoId:
      partido.equipoId || null,

    equipoFbibId:
      partido.equipoFbibId || null,

    rivalFbibId:
      partido.rivalFbibId,

    // Equipos

    nombreEquipo:
      partido.nombreEquipo,

    nombreRival:
      partido.nombreRival,

    // Escudos

    imagenEquipo:
      partido.imagenEquipo ??
      "/favicon.svg",

    logoRival:
      partido.logoRival,

    escudoEquipoLocal:
      partido.escudoEquipoLocal ?? null,

    escudoEquipoVisitante:
      partido.escudoEquipoVisitante ?? null,

    // Competición

    categoria:
      partido.categoria ?? null,

    competicion:
      partido.competicion ?? null,

    nivel:
      partido.nivel ?? null,

    grupo:
      partido.grupo ?? null,

    jornada:
      partido.jornada ?? null,

    // Fecha y hora

    fecha:
      partido.fecha,

    hora:
      partido.hora,

    // Instalación

    campo:
      partido.campo,

    pabellon:
      partido.pabellon ?? null,

    municipio:
      partido.municipio ?? null,

    direccion:
      partido.direccion ?? null,

    localidad:
      partido.localidad ?? null,

    codigoPostal:
      partido.codigoPostal ?? null,

    // Equipación

    equipacion:
      partido.equipacion ?? null,

    local:
      partido.local,

    // Control de cambios

    datosOriginales:
      obtenerDatosOriginales(partido),

    camposModificados: [],

    mostrarMarcaEstado:
      estado !== "partido",

    ultimaModificacion: null,
  };
}

// ======================================================
// GET — HISTORIAL DE PUBLICACIONES
// ======================================================

export const GET: APIRoute = async ({
  cookies,
  url,
}) => {
  const acceso =
    await obtenerAccesoApi(cookies);

  if (!acceso.sesion) {
    return (
      acceso.respuesta ??
      respuestaError(
        "No se ha podido comprobar el acceso.",
        500,
      )
    );
  }

  const estadoParametro =
    url.searchParams.get("estado")?.trim() ||
    "";

  let estado: EstadoPublicacionPartidos | null =
    null;

  if (
    estadoParametro &&
    estadoParametro !== "todos"
  ) {
    if (
      !ESTADOS_PERMITIDOS.has(
        estadoParametro as EstadoPublicacionPartidos,
      )
    ) {
      return respuestaError(
        "El estado seleccionado no es válido.",
        400,
      );
    }

    estado =
      estadoParametro as EstadoPublicacionPartidos;
  }

  const limite =
    obtenerParametroEntero(
      url.searchParams.get("limite"),
    );

  const pagina =
    obtenerParametroEntero(
      url.searchParams.get("pagina"),
    );

  const fechaInicio =
    convertirTextoNullable(
      url.searchParams.get("fechaInicio"),
    );

  const fechaFin =
    convertirTextoNullable(
      url.searchParams.get("fechaFin"),
    );

  const temporadaId =
    convertirTextoNullable(
      url.searchParams.get("temporadaId"),
    );

  const busqueda =
    convertirTextoNullable(
      url.searchParams.get("busqueda"),
    );

  const incluirArchivadas =
    url.searchParams.get("incluirArchivadas")
      !== "false";

  const comprobarPeriodo =
    url.searchParams.get("comprobarPeriodo")
      === "true";

  try {
    // ==================================================
    // BUSCAR PUBLICACIONES DEL MISMO PERIODO
    // ==================================================

    if (comprobarPeriodo) {
      if (
        !fechaInicio ||
        !fechaFin ||
        !esFechaValida(fechaInicio) ||
        !esFechaValida(fechaFin) ||
        fechaFin < fechaInicio
      ) {
        return respuestaError(
          "Debes indicar un periodo válido.",
          400,
        );
      }

      const publicaciones =
        await obtenerPublicacionesPorPeriodo(
          fechaInicio,
          fechaFin,
          temporadaId,
        );

      return crearRespuesta({
        ok: true,

        data: {
          publicaciones,

          total:
            publicaciones.length,

          existe:
            publicaciones.some(
              (publicacion) =>
                publicacion.estado !== "archivada",
            ),

          fechaInicio,
          fechaFin,
        },

        error: null,
      });
    }

    // ==================================================
    // HISTORIAL GENERAL
    // ==================================================

    const resultado =
      await obtenerHistorialPublicacionesPaginado({
        estado,
        incluirArchivadas,

        limite,
        pagina,

        fechaInicio,
        fechaFin,

        temporadaId,

        busqueda,
      });

    return crearRespuesta({
      ok: true,

      data: {
        publicaciones:
          resultado.publicaciones,

        total:
          resultado.total,

        pagina:
          resultado.pagina,

        totalPaginas:
          resultado.totalPaginas,

        resultadosPorPagina:
          resultado.resultadosPorPagina,
      },

      error: null,
    });
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error obteniendo el historial:",
      error,
    );

    if (
      error instanceof
      ErrorObtenerHistorialPublicaciones
    ) {
      return respuestaError(
        error.message,
        error.status,
      );
    }

    return respuestaError(
      "No se ha podido obtener el historial de publicaciones.",
      500,
    );
  }
};

// ======================================================
// POST — CREAR PUBLICACIÓN
// ======================================================

export const POST: APIRoute = async ({
  cookies,
  request,
}) => {
  const acceso =
    await obtenerAccesoApi(cookies);

  if (!acceso.sesion) {
    return (
      acceso.respuesta ??
      respuestaError(
        "No se ha podido comprobar el acceso.",
        500,
      )
    );
  }

  const sesion = acceso.sesion;

  let contenido: unknown;

  try {
    contenido = await request.json();
  } catch {
    return respuestaError(
      "El cuerpo de la petición no contiene un JSON válido.",
      400,
    );
  }

  if (!esObjeto(contenido)) {
    return respuestaError(
      "Los datos de la publicación no son válidos.",
      400,
    );
  }

  try {
    // ==================================================
    // COMPATIBILIDAD CON EL EDITOR ANTERIOR
    // ==================================================

    /*
     * El nuevo popup enviará:
     *
     * accion: "crear-desde-periodo"
     *
     * Las solicitudes antiguas continuarán
     * funcionando durante la transición.
     */

    if (
      contenido.accion !==
      "crear-desde-periodo"
    ) {
      const publicacion =
        await crearPublicacionPartidos(
          sesion.usuario.id,
          contenido,
        );

      return crearRespuesta(
        {
          ok: true,

          data: {
            publicacion,
          },

          error: null,
          errores: [],
        },
        201,
      );
    }

    // ==================================================
    // NUEVO FLUJO DE CREACIÓN
    // ==================================================

    const fechaInicio =
      convertirTexto(
        contenido.fechaInicio,
      );

    const fechaFin =
      convertirTexto(
        contenido.fechaFin,
      );

    const idioma =
      contenido.idioma === "es"
        ? "es"
        : "ca";

    const permitirDuplicado =
      contenido.permitirDuplicado === true;

    if (
      !esFechaValida(fechaInicio) ||
      !esFechaValida(fechaFin)
    ) {
      return respuestaError(
        "Las fechas seleccionadas no son válidas.",
        400,
      );
    }

    if (fechaFin < fechaInicio) {
      return respuestaError(
        "La fecha final no puede ser anterior a la inicial.",
        400,
      );
    }

    // ==================================================
    // COMPROBAR PUBLICACIONES EXISTENTES
    // ==================================================

    const publicacionesExistentes =
      await obtenerPublicacionesPorPeriodo(
        fechaInicio,
        fechaFin,
      );

    const publicacionesActivas =
      publicacionesExistentes.filter(
        (publicacion) =>
          publicacion.estado !== "archivada",
      );

    if (
      publicacionesActivas.length > 0 &&
      !permitirDuplicado
    ) {
      return crearRespuesta(
        {
          ok: false,

          data: {
            codigo:
              "PUBLICACION_EXISTENTE",

            publicaciones:
              publicacionesActivas,

            publicacionExistente:
              publicacionesActivas[0],
          },

          error:
            "Ya existe una publicación para el periodo seleccionado.",
        },
        409,
      );
    }

    // ==================================================
    // CARGAR PARTIDOS DE FBIB Y CBA
    // ==================================================

    const partidosImportados =
      await obtenerPartidosPeriodoPublicacion(
        fechaInicio,
        fechaFin,
      );

    const partidos =
      partidosImportados.map(
        convertirPartidoImportado,
      );

    // ==================================================
    // GENERAR DATOS AUTOMÁTICAMENTE
    // ==================================================

    const nombre =
      generarNombrePublicacion(
        fechaInicio,
        fechaFin,
      );

    const titulo =
      idioma === "ca"
        ? "PARTITS DE LA SETMANA"
        : "PARTIDOS DE LA SEMANA";

    // ==================================================
    // GUARDAR NUEVO PROYECTO
    // ==================================================

    const publicacion =
      await crearPublicacionPartidos(
        sesion.usuario.id,
        {
          nombre,
          titulo,
          idioma,

          fechaInicio,
          fechaFin,

          plantilla:
            "partidos-semana",

          fondo: null,

          partidos,

          partidosPorImagen:
            PARTIDOS_POR_IMAGEN_COMPATIBILIDAD,

          estado:
            "borrador",
        },
      );

    // ==================================================
    // RESUMEN DE LA IMPORTACIÓN
    // ==================================================

    const totalFbib =
      partidos.filter(
        (partido) =>
          partido.origen === "fbib",
      ).length;

    const totalCba =
      partidos.filter(
        (partido) =>
          partido.origen === "cba",
      ).length;

    return crearRespuesta(
      {
        ok: true,

        data: {
          publicacion,

          importacion: {
            total:
              partidos.length,

            totalFbib,

            totalCba,
          },
        },

        error: null,

        errores: [],
      },
      201,
    );
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error creando publicación:",
      error,
    );

    if (
      error instanceof
      ErrorCrearPublicacionPartidos
    ) {
      return respuestaError(
        error.message,
        error.status,
        error.errores,
      );
    }

    if (
      error instanceof
        ErrorObtenerHistorialPublicaciones ||
      error instanceof
        ErrorObtenerPartidosPeriodoPublicacion
    ) {
      return respuestaError(
        error.message,
        error.status,
      );
    }

    return respuestaError(
      "No se ha podido crear la publicación.",
      500,
    );
  }
};

// ======================================================
// MÉTODOS NO PERMITIDOS
// ======================================================

export const ALL: APIRoute = async () => {
  return Response.json(
    {
      ok: false,

      data: null,

      error:
        "Método no permitido.",

      errores: [],
    },
    {
      status: 405,

      headers: {
        ...CABECERAS_RESPUESTA,

        Allow: "GET, POST",
      },
    },
  );
};
