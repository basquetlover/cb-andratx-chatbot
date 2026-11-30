
import { supabaseServidor } from "@servicios/supabase/servidor";

import {
  convertirFilaPublicacionPartidos,
  type FilaPublicacionPartidos,
} from "./convertirFilaPublicacionPartidos";

import {
  validarPublicacionPartidos,
} from "./validarPublicacionPartidos";

import {
  prepararContenidoPublicacion,
  recuperarContenidoPublicacion,
} from "./gestionarContenidoPublicacion";

import type {
  ActualizarPublicacionPartidos,
  ConfiguracionPromocionPublicacion,
  ErrorCampoPublicacion,
  PublicacionPartidosPanel,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface FilaContenidoActual {
  id: string;

  partidos: unknown;

  updated_at: string;
}

// ======================================================
// ERRORES
// ======================================================

export class ErrorActualizarPublicacionPartidos
  extends Error {
  status: number;

  errores: ErrorCampoPublicacion[];

  constructor(
    mensaje: string,

    status: number,

    errores: ErrorCampoPublicacion[] = [],
  ) {
    super(mensaje);

    this.name =
      "ErrorActualizarPublicacionPartidos";

    this.status =
      status;

    this.errores =
      errores;
  }
}

// ======================================================
// VALIDAR IDENTIFICADOR
// ======================================================

function esUuidValido(
  valor: string,
): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    valor,
  );
}

// ======================================================
// RECUPERAR CONTENIDO ACTUAL
// ======================================================

async function obtenerContenidoActual(
  publicacionId: string,
): Promise<FilaContenidoActual> {
  const {
    data,
    error,
  } = await supabaseServidor
    .from("publicaciones_partidos")
    .select(`
      id,
      partidos,
      updated_at
    `)
    .eq(
      "id",
      publicacionId,
    )
    .maybeSingle();

  if (error) {
    console.error(
      `[PUBLICACIONES] Error recuperando el contenido de ${publicacionId}:`,

      error,
    );

    throw new ErrorActualizarPublicacionPartidos(
      "No se ha podido recuperar el contenido actual de la publicación.",

      500,
    );
  }

  if (!data) {
    throw new ErrorActualizarPublicacionPartidos(
      "La publicación solicitada no existe.",

      404,
    );
  }

  return data as FilaContenidoActual;
}

// ======================================================
// PREPARAR CONTENIDO ACTUALIZADO
// ======================================================

function prepararContenidoActualizado(
  contenidoActual: unknown,

  datos: ActualizarPublicacionPartidos,
) {
  /*
   * Recuperamos el formato y la promoción
   * que tiene actualmente la publicación.
   */

  const contenido =
    recuperarContenidoPublicacion(
      contenidoActual ?? [],
    );

  // ====================================================
  // PUBLICACIÓN SIN CAMBIOS PROMOCIONALES
  // ====================================================

  if (
    datos.promocion === undefined
  ) {
    /*
     * Si la publicación todavía utiliza
     * el formato antiguo y no se ha enviado
     * ninguna promoción, mantenemos el array.
     */

    if (
      contenido.version === 1
    ) {
      return datos.partidos;
    }

    /*
     * Si ya utiliza el formato nuevo,
     * conservamos su promoción anterior.
     *
     * Así podemos modificar partidos
     * sin perder la publicidad seleccionada.
     */

    return prepararContenidoPublicacion(
      datos.partidos,

      contenido.promocion,
    );
  }

  // ====================================================
  // NUEVA CONFIGURACIÓN PROMOCIONAL
  // ====================================================

  const promocion: ConfiguracionPromocionPublicacion =
    datos.promocion;

  /*
   * Una configuración automática sin
   * selección es equivalente al estado
   * predeterminado de una publicación antigua.
   *
   * En ese caso no necesitamos cambiar
   * todavía su formato de almacenamiento.
   */

  const promocionPredeterminada =
    promocion.modo === "auto" &&
    promocion.seleccionada === null &&
    promocion.fechaSeleccion === null;

  if (
    contenido.version === 1 &&
    promocionPredeterminada
  ) {
    return datos.partidos;
  }

  // ====================================================
  // GUARDAR CONTENIDO VERSIONADO
  // ====================================================

  /*
   * Utilizamos el formato versionado
   * cuando existe una configuración
   * promocional que debemos conservar.
   *
   * También lo utilizamos si el proyecto
   * ya estaba almacenado en este formato.
   */

  return prepararContenidoPublicacion(
    datos.partidos,

    promocion,
  );
}

// ======================================================
// ACTUALIZAR PUBLICACIÓN
// ======================================================

export async function actualizarPublicacionPartidos(
  publicacionId: string,

  usuarioId: string,

  datosEntrada: unknown,
): Promise<PublicacionPartidosPanel> {
  // ====================================================
  // VALIDAR IDENTIFICADORES
  // ====================================================

  const publicacionIdLimpio =
    publicacionId.trim();

  const usuarioIdLimpio =
    usuarioId.trim();

  if (
    !publicacionIdLimpio ||
    !esUuidValido(
      publicacionIdLimpio,
    )
  ) {
    throw new ErrorActualizarPublicacionPartidos(
      "El identificador de la publicación no es válido.",

      400,
    );
  }

  if (!usuarioIdLimpio) {
    throw new ErrorActualizarPublicacionPartidos(
      "No se ha podido identificar al usuario.",

      401,
    );
  }

  // ====================================================
  // VALIDAR DATOS RECIBIDOS
  // ====================================================

  const validacion =
    validarPublicacionPartidos(
      datosEntrada,
    );

  if (
    !validacion.valido ||
    !validacion.datos
  ) {
    throw new ErrorActualizarPublicacionPartidos(
      "La configuración de la publicación contiene errores.",

      400,

      validacion.errores,
    );
  }

  const datos =
    validacion.datos;

  // ====================================================
  // RECUPERAR PUBLICACIÓN EXISTENTE
  // ====================================================

  const publicacionActual =
    await obtenerContenidoActual(
      publicacionIdLimpio,
    );

  // ====================================================
  // PREPARAR CONTENIDO JSON
  // ====================================================

  let contenidoActualizado:
    ReturnType<
      typeof prepararContenidoActualizado
    >;

  try {
    contenidoActualizado =
      prepararContenidoActualizado(
        publicacionActual.partidos,

        datos,
      );
  } catch (error) {
    console.error(
      `[PUBLICACIONES] Error preparando el contenido actualizado de ${publicacionIdLimpio}:`,

      error,
    );

    throw new ErrorActualizarPublicacionPartidos(
      "No se ha podido preparar el contenido de la publicación sin comprometer los datos almacenados.",

      500,
    );
  }

  // ====================================================
  // FECHA DE ACTUALIZACIÓN
  // ====================================================

  const fechaActualizacion =
    new Date().toISOString();

  // ====================================================
  // GUARDAR CAMBIOS EN SUPABASE
  // ====================================================

  const {
    data: publicacionActualizada,

    error,
  } = await supabaseServidor
    .from("publicaciones_partidos")
    .update({
      nombre:
        datos.nombre,

      titulo:
        datos.titulo,

      idioma:
        datos.idioma,

      fecha_inicio:
        datos.fechaInicio,

      fecha_fin:
        datos.fechaFin,

      plantilla:
        datos.plantilla,

      fondo:
        datos.fondo,

      /*
       * Campo JSON existente.
       *
       * Contiene los partidos y,
       * cuando corresponda, la
       * configuración promocional.
       */

      partidos:
        contenidoActualizado,

      partidos_por_imagen:
        datos.partidosPorImagen,

      estado:
        datos.estado,

      actualizado_por:
        usuarioIdLimpio,

      updated_at:
        fechaActualizacion,
    })
    .eq(
      "id",
      publicacionIdLimpio,
    )

    /*
     * Evitamos sobrescribir cambios
     * realizados mientras preparábamos
     * la actualización.
     */

    .eq(
      "updated_at",
      publicacionActual.updated_at,
    )
    .select(`
      id,
      temporada_id,
      nombre,
      titulo,
      idioma,
      fecha_inicio,
      fecha_fin,
      plantilla,
      fondo,
      partidos,
      partidos_por_imagen,
      estado,
      creado_por,
      actualizado_por,
      created_at,
      updated_at
    `)
    .maybeSingle();

  // ====================================================
  // COMPROBAR ERRORES DE SUPABASE
  // ====================================================

  if (error) {
    console.error(
      `[PUBLICACIONES] Error actualizando la publicación ${publicacionIdLimpio}:`,

      error,
    );

    throw new ErrorActualizarPublicacionPartidos(
      "No se ha podido actualizar la publicación.",

      500,
    );
  }

  // ====================================================
  // COMPROBAR CONFLICTOS DE ACTUALIZACIÓN
  // ====================================================

  if (!publicacionActualizada) {
    const {
      data: publicacionExistente,

      error: errorComprobacion,
    } = await supabaseServidor
      .from("publicaciones_partidos")
      .select("id")
      .eq(
        "id",
        publicacionIdLimpio,
      )
      .maybeSingle();

    if (errorComprobacion) {
      console.error(
        "[PUBLICACIONES] Error comprobando el conflicto de actualización:",

        errorComprobacion,
      );

      throw new ErrorActualizarPublicacionPartidos(
        "No se ha podido comprobar el estado actual de la publicación.",

        500,
      );
    }

    if (!publicacionExistente) {
      throw new ErrorActualizarPublicacionPartidos(
        "La publicación solicitada ya no existe.",

        404,
      );
    }

    throw new ErrorActualizarPublicacionPartidos(
      "La publicación se ha modificado durante el guardado. Conserva tus cambios y revisa la versión actual antes de volver a guardar.",

      409,
    );
  }

  // ====================================================
  // RECUPERAR PUBLICACIÓN ACTUALIZADA
  // ====================================================

  /*
   * Independientemente del formato
   * utilizado en Supabase, el editor
   * recibe siempre los partidos y la
   * promoción como propiedades separadas.
   */

  return convertirFilaPublicacionPartidos(
    publicacionActualizada as FilaPublicacionPartidos,
  );
}
