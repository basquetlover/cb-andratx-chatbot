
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
} from "./gestionarContenidoPublicacion";

import type {
  ErrorCampoPublicacion,
  IdiomaPublicacionPartidos,
  PublicacionPartidosPanel,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface FilaTemporada {
  id: string;
}

// ======================================================
// ERRORES
// ======================================================

export class ErrorCrearPublicacionPartidos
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
      "ErrorCrearPublicacionPartidos";

    this.status = status;
    this.errores = errores;
  }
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

function obtenerIdioma(
  valor: Record<string, unknown>,
): IdiomaPublicacionPartidos {
  return valor.idioma === "ca"
    ? "ca"
    : "es";
}

// ======================================================
// PREPARAR DATOS DE CREACIÓN
// ======================================================

function prepararDatosCreacion(
  valor: unknown,
): Record<string, unknown> {
  if (!esObjeto(valor)) {
    return {};
  }

  const idioma =
    obtenerIdioma(valor);

  return {
    ...valor,

    titulo:
      typeof valor.titulo === "string" &&
      valor.titulo.trim()
        ? valor.titulo
        : idioma === "ca"
          ? "PARTITS DE LA SETMANA"
          : "PARTIDOS DE LA SEMANA",

    plantilla:
      valor.plantilla ??
      "partidos-semana",

    fondo:
      valor.fondo ?? null,

    partidos:
      valor.partidos ?? [],

    /*
     * Campo conservado por compatibilidad
     * con las publicaciones anteriores.
     *
     * Actualmente solo se genera
     * una única imagen.
     */

    partidosPorImagen:
      valor.partidosPorImagen ?? 20,

    estado:
      valor.estado ?? "borrador",

    /*
     * Si no se recibe configuración
     * promocional, no la añadimos aquí.
     *
     * El conversor aplicará el modo
     * automático predeterminado.
     */
  };
}

// ======================================================
// OBTENER TEMPORADA ACTIVA
// ======================================================

async function obtenerTemporadaActivaId():
  Promise<string | null> {
  const {
    data,
    error,
  } = await supabaseServidor
    .from("temporadas")
    .select("id")
    .eq("activa", true)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new ErrorCrearPublicacionPartidos(
      `No se ha podido obtener la temporada activa: ${error.message}`,

      500,
    );
  }

  const temporada =
    data as FilaTemporada | null;

  return temporada?.id ?? null;
}

// ======================================================
// CREAR PUBLICACIÓN
// ======================================================

export async function crearPublicacionPartidos(
  usuarioId: string,

  datosEntrada: unknown,
): Promise<PublicacionPartidosPanel> {
  // ====================================================
  // VALIDAR USUARIO
  // ====================================================

  const usuarioIdLimpio =
    usuarioId.trim();

  if (!usuarioIdLimpio) {
    throw new ErrorCrearPublicacionPartidos(
      "No se ha podido identificar al usuario.",

      401,
    );
  }

  // ====================================================
  // PREPARAR DATOS
  // ====================================================

  const datosPreparados =
    prepararDatosCreacion(
      datosEntrada,
    );

  // ====================================================
  // VALIDAR PUBLICACIÓN
  // ====================================================

  const validacion =
    validarPublicacionPartidos(
      datosPreparados,
    );

  if (
    !validacion.valido ||
    !validacion.datos
  ) {
    throw new ErrorCrearPublicacionPartidos(
      "La configuración de la publicación contiene errores.",

      400,

      validacion.errores,
    );
  }

  const datos =
    validacion.datos;

  // ====================================================
  // OBTENER TEMPORADA
  // ====================================================

  const temporadaId =
    await obtenerTemporadaActivaId();

  // ====================================================
  // PREPARAR CONTENIDO JSON
  // ====================================================

  /*
   * Si se ha enviado una configuración
   * promocional, utilizamos el nuevo
   * formato versionado.
   *
   * En caso contrario, conservamos
   * el listado de partidos tradicional.
   */

  const contenidoPublicacion =
    datos.promocion !== undefined
      ? prepararContenidoPublicacion(
          datos.partidos,

          datos.promocion,
        )
      : datos.partidos;

  // ====================================================
  // INSERTAR PUBLICACIÓN EN SUPABASE
  // ====================================================

  const {
    data: publicacionCreada,

    error,
  } = await supabaseServidor
    .from("publicaciones_partidos")
    .insert({
      temporada_id:
        temporadaId,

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
       * Puede contener:
       *
       * - Un array de partidos.
       *
       * - Un objeto versionado con
       *   partidos y promoción.
       */

      partidos:
        contenidoPublicacion,

      partidos_por_imagen:
        datos.partidosPorImagen,

      estado:
        datos.estado,

      creado_por:
        usuarioIdLimpio,

      actualizado_por:
        usuarioIdLimpio,
    })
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
    .single();

  // ====================================================
  // COMPROBAR ERRORES
  // ====================================================

  if (error) {
    console.error(
      "[PUBLICACIONES] Error creando la publicación de partidos:",

      error,
    );

    throw new ErrorCrearPublicacionPartidos(
      "No se ha podido crear la publicación.",

      500,
    );
  }

  if (!publicacionCreada) {
    throw new ErrorCrearPublicacionPartidos(
      "La publicación se ha creado, pero no se han podido recuperar sus datos.",

      500,
    );
  }

  // ====================================================
  // RECUPERAR PUBLICACIÓN CREADA
  // ====================================================

  /*
   * El conversor reconoce los dos
   * formatos de almacenamiento.
   *
   * El editor siempre recibirá los
   * partidos como un array y la
   * promoción como una propiedad
   * independiente.
   */

  return convertirFilaPublicacionPartidos(
    publicacionCreada as FilaPublicacionPartidos,
  );
}
