
import type { APIRoute } from "astro";

import {
  obtenerDatosEsbFbib,
} from "@servicios/fbib/cliente/obtenerDatosEsbFbib";

import {
  obtenerUsuarioSesion,
} from "@servicios/backend/sesiones/obtenerUsuarioSesion";

import {
  comprobarPermisoUsuario,
} from "@servicios/seguridad/comprobarPermisoUsuario";

import {
  NOMBRE_COOKIE_SESION,
} from "@servicios/seguridad/cookieSesion";

export const prerender = false;

// ======================================================
// TIPOS
// ======================================================

interface ImagenBase64 {
  contenido: string;

  tipo: string;
}

// ======================================================
// CABECERAS
// ======================================================

const cabecerasJson = {
  "Cache-Control":
    "no-store, max-age=0",

  "Content-Type":
    "application/json; charset=utf-8",

  "X-Content-Type-Options":
    "nosniff",
};

const cabecerasImagen = {
  "Cache-Control":
    "private, max-age=86400",

  "X-Content-Type-Options":
    "nosniff",
};

// ======================================================
// RESPUESTA DE ERROR
// ======================================================

function respuestaError(
  error: string,

  estado: number,
): Response {
  return Response.json(
    {
      ok: false,

      data: null,

      error,
    },
    {
      status: estado,

      headers: cabecerasJson,
    },
  );
}

// ======================================================
// UTILIDADES
// ======================================================

function convertirTexto(
  valor: unknown,
): string {
  return typeof valor === "string"
    ? valor.trim()
    : "";
}

// ======================================================
// EXTRAER IMAGEN DE LA RESPUESTA FBIB
// ======================================================

function extraerValorImagen(
  valor: unknown,
): string | null {
  if (typeof valor === "string") {
    const texto = valor.trim();

    return texto || null;
  }

  if (Array.isArray(valor)) {
    for (const elemento of valor) {
      const resultado =
        extraerValorImagen(elemento);

      if (resultado) {
        return resultado;
      }
    }

    return null;
  }

  if (
    typeof valor !== "object" ||
    valor === null
  ) {
    return null;
  }

  const objeto =
    valor as Record<string, unknown>;

  const propiedades = [
    "imagen",
    "image",
    "escudo",
    "logo",
    "data",
    "content",
    "value",
  ];

  for (const propiedad of propiedades) {
    const resultado =
      extraerValorImagen(
        objeto[propiedad],
      );

    if (resultado) {
      return resultado;
    }
  }

  return null;
}

// ======================================================
// EXTRAER BASE64
// ======================================================

function extraerBase64(
  valor: string,
): ImagenBase64 | null {
  const dataUrl = valor.match(
    /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s,
  );

  if (dataUrl) {
    return {
      tipo: dataUrl[1],

      contenido:
        dataUrl[2].replace(/\s/g, ""),
    };
  }

  const base64Limpio =
    valor.replace(/\s/g, "");

  if (
    /^[A-Za-z0-9+/]+={0,2}$/.test(
      base64Limpio,
    ) &&
    base64Limpio.length >= 20
  ) {
    return {
      tipo: "image/png",

      contenido: base64Limpio,
    };
  }

  return null;
}

// ======================================================
// CONVERTIR BASE64 EN IMAGEN BINARIA
// ======================================================

function convertirBase64EnArrayBuffer(
  contenido: string,
): ArrayBuffer {
  const binario =
    atob(contenido);

  const buffer =
    new ArrayBuffer(
      binario.length,
    );

  const bytes =
    new Uint8Array(buffer);

  for (
    let indice = 0;
    indice < binario.length;
    indice++
  ) {
    bytes[indice] =
      binario.charCodeAt(indice);
  }

  return buffer;
}

// ======================================================
// NORMALIZAR URL DE LA IMAGEN
// ======================================================

function normalizarUrlFbib(
  valor: string,
): string | null {
  if (
    valor.startsWith("https://")
  ) {
    return valor;
  }

  if (
    valor.startsWith("http://")
  ) {
    return valor.replace(
      "http://",
      "https://",
    );
  }

  if (
    valor.startsWith("/")
  ) {
    return `https://www.fbib.es${valor}`;
  }

  return null;
}

// ======================================================
// OBTENER IMAGEN DESDE URL
// ======================================================

async function crearRespuestaDesdeUrl(
  urlImagen: string,
): Promise<Response> {
  const respuesta =
    await fetch(
      urlImagen,
      {
        method: "GET",

        headers: {
          Accept: "image/*",
        },

        signal:
          AbortSignal.timeout(10000),
      },
    );

  if (!respuesta.ok) {
    throw new Error(
      `La imagen ha respondido con el estado ${respuesta.status}.`,
    );
  }

  const tipo =
    respuesta.headers.get(
      "content-type",
    ) ?? "image/png";

  if (
    !tipo
      .toLowerCase()
      .startsWith("image/")
  ) {
    throw new Error(
      "La respuesta de la FBIB no es una imagen.",
    );
  }

  const contenido =
    await respuesta.arrayBuffer();

  if (
    contenido.byteLength === 0
  ) {
    throw new Error(
      "La imagen recibida está vacía.",
    );
  }

  return new Response(
    contenido,
    {
      status: 200,

      headers: {
        ...cabecerasImagen,

        "Content-Type": tipo,

        "Content-Length":
          String(contenido.byteLength),
      },
    },
  );
}

// ======================================================
// GET — OBTENER ESCUDO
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
      "Debes iniciar sesión para consultar el escudo.",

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
      "[PUBLICACIONES] Error comprobando la sesión para consultar un escudo:",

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
      "[PUBLICACIONES] Error comprobando los permisos para consultar un escudo:",

      error,
    );

    return respuestaError(
      "No se ha podido comprobar el permiso del usuario.",

      500,
    );
  }

  if (!autorizado) {
    return respuestaError(
      "No tienes permiso para consultar este escudo.",

      403,
    );
  }

  // ====================================================
  // OBTENER IDENTIFICADOR DEL EQUIPO
  // ====================================================

  /*
   * Compatibilidad con las URLs antiguas
   * y con las generadas por el nuevo
   * sistema de publicaciones.
   *
   * Ambos parámetros representan el
   * identificador FBIB del equipo.
   */

  const equipoFbibId =
    convertirTexto(
      url.searchParams.get(
        "equipoFbibId",
      ),
    ) ||
    convertirTexto(
      url.searchParams.get(
        "idEquipo",
      ),
    );

  if (
    !equipoFbibId ||

    equipoFbibId.length > 100 ||

    !/^[A-Za-z0-9_-]+$/.test(
      equipoFbibId,
    )
  ) {
    return respuestaError(
      "El identificador FBIB del equipo no es válido.",

      400,
    );
  }

  // ====================================================
  // CONSULTAR ESCUDO EN FBIB
  // ====================================================

  try {
    const resultado =
      await obtenerDatosEsbFbib(
        `/Clubs/getImageByTeamId/${encodeURIComponent(
          equipoFbibId,
        )}`,
      );

    const imagen =
      extraerValorImagen(
        resultado,
      );

    if (!imagen) {
      return respuestaError(
        "La FBIB no dispone de un escudo para este equipo.",

        404,
      );
    }

    // ==================================================
    // IMAGEN EN FORMATO BASE64
    // ==================================================

    const imagenBase64 =
      extraerBase64(imagen);

    if (imagenBase64) {
      const buffer =
        convertirBase64EnArrayBuffer(
          imagenBase64.contenido,
        );

      if (
        buffer.byteLength === 0
      ) {
        return respuestaError(
          "El escudo recibido está vacío.",

          502,
        );
      }

      return new Response(
        buffer,
        {
          status: 200,

          headers: {
            ...cabecerasImagen,

            "Content-Type":
              imagenBase64.tipo,

            "Content-Length":
              String(buffer.byteLength),
          },
        },
      );
    }

    // ==================================================
    // IMAGEN MEDIANTE URL
    // ==================================================

    const urlImagen =
      normalizarUrlFbib(
        imagen,
      );

    if (!urlImagen) {
      return respuestaError(
        "El formato del escudo recibido no es válido.",

        502,
      );
    }

    return await crearRespuestaDesdeUrl(
      urlImagen,
    );
  } catch (error) {
    console.error(
      `[PUBLICACIONES] Error obteniendo el escudo FBIB del equipo ${equipoFbibId}:`,

      error,
    );

    return respuestaError(
      "No se ha podido obtener el escudo desde la FBIB.",

      502,
    );
  }
};

// ======================================================
// MÉTODOS NO PERMITIDOS
// ======================================================

export const ALL: APIRoute =
  async () => {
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
          ...cabecerasJson,

          Allow: "GET",
        },
      },
    );
  };
