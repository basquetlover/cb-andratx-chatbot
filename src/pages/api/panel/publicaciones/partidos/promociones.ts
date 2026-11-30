
import type { APIRoute } from "astro";

import {
  obtenerPromocionesPublicacion,
  obtenerPromocionPorId,
  filtrarPromocionesPorTipo,
  seleccionarPromocionAutomatica,
  seleccionarPromocionPorTipo,
} from "@servicios/backend/publicaciones/partidos/obtenerPromocionesPublicacion";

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
  IdiomaPublicacionPartidos,
  TipoPromocionPublicacion,
  PromocionPublicacion,
} from "@tipos/PublicacionPartidosPanel";

export const prerender = false;

// ======================================================
// TIPOS
// ======================================================

type AccionPromociones =
  | "listar"
  | "aleatoria"
  | "seleccionar"
  | "filtrar";

const ACCIONES_VALIDAS: readonly AccionPromociones[] = [
  "listar",
  "aleatoria",
  "seleccionar",
  "filtrar",
];

const TIPOS_VALIDOS: readonly TipoPromocionPublicacion[] = [
  "evento",
  "entrevista",
  "redes",
  "web",
];

// ======================================================
// CABECERAS
// ======================================================

const cabecerasRespuesta = {
  "Cache-Control": "private, no-store, max-age=0",

  "Content-Type": "application/json; charset=utf-8",

  "X-Content-Type-Options": "nosniff",

  Vary: "Cookie",
};

// ======================================================
// RESPUESTAS
// ======================================================

function crearRespuesta(
  contenido: unknown,
  estado = 200,
): Response {
  return Response.json(
    contenido,
    {
      status: estado,

      headers:
        cabecerasRespuesta,
    },
  );
}

function respuestaError(
  error: string,
  estado: number,
): Response {
  return crearRespuesta(
    {
      ok: false,

      data: null,

      error,
    },

    estado,
  );
}

// ======================================================
// VALIDACIONES
// ======================================================

function esAccionValida(
  valor: string,
): valor is AccionPromociones {
  return (
    ACCIONES_VALIDAS as readonly string[]
  ).includes(valor);
}

function esTipoValido(
  valor: string,
): valor is TipoPromocionPublicacion {
  return (
    TIPOS_VALIDOS as readonly string[]
  ).includes(valor);
}

function esIdentificadorValido(
  valor: string,
): boolean {
  return (
    valor.length > 0 &&

    valor.length <= 150 &&

    /^[A-Za-z0-9_-]+$/.test(valor)
  );
}

// ======================================================
// GET — CONSULTAR CONTENIDOS PROMOCIONALES
// ======================================================

export const GET: APIRoute = async ({
  cookies,
  url,
}) => {
  // ====================================================
  // COMPROBAR SESIÓN
  // ====================================================

  const tokenSesion =
    cookies.get(
      NOMBRE_COOKIE_SESION,
    )?.value;

  if (!tokenSesion) {
    return respuestaError(
      "Debes iniciar sesión para consultar los contenidos promocionales.",

      401,
    );
  }

  let sesion;

  try {
    sesion =
      await obtenerUsuarioSesion(
        tokenSesion,
      );
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error comprobando la sesión para consultar promociones:",

      error,
    );

    return respuestaError(
      "No se ha podido comprobar la sesión.",

      500,
    );
  }

  if (!sesion) {
    cookies.delete(
      NOMBRE_COOKIE_SESION,

      {
        path: "/",
      },
    );

    return respuestaError(
      "La sesión no es válida o ha caducado.",

      401,
    );
  }

  // ====================================================
  // COMPROBAR PERMISOS
  // ====================================================

  let autorizado = false;

  try {
    autorizado =
      await comprobarPermisoUsuario(
        sesion.acceso,

        "publicaciones.gestionar",
      );
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error comprobando los permisos para consultar promociones:",

      error,
    );

    return respuestaError(
      "No se ha podido comprobar el permiso del usuario.",

      500,
    );
  }

  if (!autorizado) {
    return respuestaError(
      "No tienes permiso para consultar los contenidos promocionales.",

      403,
    );
  }

  // ====================================================
  // OBTENER PARÁMETROS
  // ====================================================

  const accionParametro =
    url.searchParams
      .get("accion")
      ?.trim() || "listar";

  const idiomaParametro =
    url.searchParams
      .get("idioma")
      ?.trim() || "ca";

  const tipoParametro =
    url.searchParams
      .get("tipo")
      ?.trim() || "";

  const idParametro =
    url.searchParams
      .get("id")
      ?.trim() || "";

  const excluirId =
    url.searchParams
      .get("excluirId")
      ?.trim() || null;

  // ====================================================
  // VALIDAR ACCIÓN
  // ====================================================

  if (
    !esAccionValida(
      accionParametro,
    )
  ) {
    return respuestaError(
      "La acción indicada no es válida.",

      400,
    );
  }

  const accion: AccionPromociones =
    accionParametro;

  // ====================================================
  // VALIDAR IDIOMA
  // ====================================================

  if (
    idiomaParametro !== "ca" &&
    idiomaParametro !== "es"
  ) {
    return respuestaError(
      "El idioma indicado no es válido.",

      400,
    );
  }

  const idioma: IdiomaPublicacionPartidos =
    idiomaParametro;

  // ====================================================
  // VALIDAR TIPO DE PROMOCIÓN
  // ====================================================

  let tipo: TipoPromocionPublicacion | null =
    null;

  if (tipoParametro) {
    if (
      !esTipoValido(
        tipoParametro,
      )
    ) {
      return respuestaError(
        "El tipo de promoción indicado no es válido.",

        400,
      );
    }

    tipo =
      tipoParametro;
  }

  if (
    accion === "filtrar" &&
    !tipo
  ) {
    return respuestaError(
      "Debes indicar el tipo de promoción que quieres consultar.",

      400,
    );
  }

  // ====================================================
  // VALIDAR IDENTIFICADORES
  // ====================================================

  if (
    idParametro &&
    !esIdentificadorValido(
      idParametro,
    )
  ) {
    return respuestaError(
      "El identificador de la promoción no es válido.",

      400,
    );
  }

  if (
    accion === "seleccionar" &&
    !idParametro
  ) {
    return respuestaError(
      "Debes indicar el identificador de la promoción.",

      400,
    );
  }

  if (
    excluirId &&
    !esIdentificadorValido(
      excluirId,
    )
  ) {
    return respuestaError(
      "El identificador de la promoción anterior no es válido.",

      400,
    );
  }

  // ====================================================
  // CONSULTAR CONTENIDOS DISPONIBLES
  // ====================================================

  try {
    const promociones =
      await obtenerPromocionesPublicacion({
        idioma,
      });

    // ==================================================
    // ACCIÓN: LISTAR
    // ==================================================

    /*
     * Devuelve todos los contenidos
     * promocionales disponibles,
     * agrupados por tipo.
     */

    if (accion === "listar") {
      return crearRespuesta({
        ok: true,

        data: promociones,

        error: null,
      });
    }

    // ==================================================
    // ACCIÓN: FILTRAR
    // ==================================================

    /*
     * Devuelve únicamente los contenidos
     * pertenecientes al tipo solicitado.
     */

    if (accion === "filtrar") {
      if (!tipo) {
        return respuestaError(
          "Debes indicar un tipo de promoción.",

          400,
        );
      }

      const resultados =
        filtrarPromocionesPorTipo(
          promociones,

          tipo,
        );

      return crearRespuesta({
        ok: true,

        data: {
          tipo,

          promociones:
            resultados,

          total:
            resultados.length,

          fechaConsulta:
            promociones.fechaConsulta,

          avisos:
            promociones.avisos ?? [],
        },

        error: null,
      });
    }

    // ==================================================
    // ACCIÓN: SELECCIONAR PROMOCIÓN CONCRETA
    // ==================================================

    /*
     * Permite seleccionar directamente
     * un evento, entrevista o promoción
     * mediante su identificador.
     */

    if (accion === "seleccionar") {
      const promocion =
        obtenerPromocionPorId(
          promociones,

          idParametro,
        );

      if (!promocion) {
        return respuestaError(
          "La promoción seleccionada no está disponible.",

          404,
        );
      }

      if (
        tipo &&
        promocion.tipo !== tipo
      ) {
        return respuestaError(
          "La promoción seleccionada no pertenece al tipo indicado.",

          400,
        );
      }

      return crearRespuesta({
        ok: true,

        data: {
          promocion,

          modo: "manual",

          fechaSeleccion:
            new Date().toISOString(),

          avisos:
            promociones.avisos ?? [],
        },

        error: null,
      });
    }

    // ==================================================
    // ACCIÓN: SELECCIÓN ALEATORIA
    // ==================================================

    /*
     * Si se indica un tipo, se selecciona
     * aleatoriamente dentro de ese grupo.
     *
     * Si no se indica ningún tipo,
     * se aplica la prioridad automática:
     *
     * 1. Eventos.
     * 2. Entrevistas, redes o web.
     */

    let promocion: PromocionPublicacion | null =
      null;

    if (tipo) {
      promocion =
        seleccionarPromocionPorTipo(
          promociones,

          tipo,

          excluirId,
        );
    } else {
      promocion =
        seleccionarPromocionAutomatica(
          promociones,

          excluirId,
        );
    }

    return crearRespuesta({
      ok: true,

      data: {
        promocion,

        modo:
          tipo
            ? "manual"
            : "auto",

        tipoSolicitado:
          tipo,

        fechaSeleccion:
          promocion
            ? new Date().toISOString()
            : null,

        avisos:
          promociones.avisos ?? [],
      },

      error: null,
    });
  } catch (error) {
    console.error(
      "[PUBLICACIONES] Error en GET /api/panel/publicaciones/partidos/promociones:",

      error,
    );

    return respuestaError(
      "No se han podido obtener los contenidos promocionales.",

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
    },

    {
      status: 405,

      headers: {
        ...cabecerasRespuesta,

        Allow: "GET",
      },
    },
  );
};
