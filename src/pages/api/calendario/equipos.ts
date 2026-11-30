
import type { APIRoute } from "astro";

import {
  supabaseServidor,
} from "@servicios/supabase/servidor";

export const prerender = false;

// ======================================================
// TIPOS
// ======================================================

interface FilaTemporada {
  id: string;
  nombre: string | null;
}

interface FilaEquipo {
  id: string;
  nombre: string | null;
  nombre_corto: string | null;
  categoria: string | null;
  slug: string | null;
}

interface EquipoCalendario {
  id: string;
  nombre: string;
  nombreCorto: string | null;
  categoria: string | null;
  slug: string | null;
}

interface DatosEquiposCalendario {
  temporadaId: string | null;
  temporadaNombre: string | null;
  equipos: EquipoCalendario[];
}

interface RespuestaEquiposCalendario {
  ok: boolean;
  data: DatosEquiposCalendario | null;
  error: string | null;
}

// ======================================================
// CABECERAS
// ======================================================

const cabecerasJson: HeadersInit = {
  "Content-Type":
    "application/json; charset=utf-8",

  "Cache-Control":
    "public, max-age=300",

  "Vercel-CDN-Cache-Control":
    "public, s-maxage=900, stale-while-revalidate=300",

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",
};

const cabecerasError: HeadersInit = {
  "Content-Type":
    "application/json; charset=utf-8",

  "Cache-Control":
    "no-store",

  "X-Content-Type-Options":
    "nosniff",

  "X-Robots-Tag":
    "noindex, nofollow",
};

// ======================================================
// RESPUESTAS
// ======================================================

function responderCorrectamente(
  data: DatosEquiposCalendario,
): Response {
  const respuesta: RespuestaEquiposCalendario = {
    ok: true,
    data,
    error: null,
  };

  return Response.json(
    respuesta,
    {
      status: 200,
      headers: cabecerasJson,
    },
  );
}

function responderError(
  mensaje: string,
  estado = 500,
): Response {
  const respuesta: RespuestaEquiposCalendario = {
    ok: false,
    data: null,
    error: mensaje,
  };

  return Response.json(
    respuesta,
    {
      status: estado,
      headers: cabecerasError,
    },
  );
}

// ======================================================
// UTILIDADES
// ======================================================

function normalizarTexto(
  valor: string | null | undefined,
): string | null {
  if (
    typeof valor !== "string"
  ) {
    return null;
  }

  return valor.trim() || null;
}

function convertirEquipo(
  equipo: FilaEquipo,
): EquipoCalendario {
  const nombre =
    normalizarTexto(equipo.nombre);

  const nombreCorto =
    normalizarTexto(equipo.nombre_corto);

  return {
    id: equipo.id,

    nombre:
      nombre ??
      nombreCorto ??
      "Equipo",

    nombreCorto,

    categoria:
      normalizarTexto(equipo.categoria),

    slug:
      normalizarTexto(equipo.slug),
  };
}

// ======================================================
// ENDPOINT PRINCIPAL
// ======================================================

export const GET: APIRoute = async () => {
  try {
    // --------------------------------------------------
    // 1. OBTENER TEMPORADA ACTIVA
    // --------------------------------------------------

    const {
      data: temporadaEncontrada,
      error: errorTemporada,
    } = await supabaseServidor
      .from("temporadas")
      .select(`
        id,
        nombre
      `)
      .eq("activa", true)
      .limit(1)
      .maybeSingle();

    if (errorTemporada) {
      throw new Error(
        `Error obteniendo la temporada activa: ${errorTemporada.message}`,
      );
    }

    // Si no existe temporada activa,
    // devolvemos una lista vacía.

    if (!temporadaEncontrada?.id) {
      return responderCorrectamente({
        temporadaId: null,
        temporadaNombre: null,
        equipos: [],
      });
    }

    const temporada =
      temporadaEncontrada as FilaTemporada;

    // --------------------------------------------------
    // 2. OBTENER EQUIPOS ACTIVOS
    // --------------------------------------------------

    const {
      data: equiposEncontrados,
      error: errorEquipos,
    } = await supabaseServidor
      .from("equipos")
      .select(`
        id,
        nombre,
        nombre_corto,
        categoria,
        slug
      `)
      .eq(
        "temporada_id",
        temporada.id,
      )
      .eq(
        "activo",
        true,
      )
      .order(
        "nombre",
        {
          ascending: true,
        },
      );

    if (errorEquipos) {
      throw new Error(
        `Error obteniendo los equipos: ${errorEquipos.message}`,
      );
    }

    // --------------------------------------------------
    // 3. CONVERTIR LOS EQUIPOS
    // --------------------------------------------------

    const equipos =
      (
        (equiposEncontrados ?? []) as FilaEquipo[]
      )
        .filter(
          (equipo) =>
            Boolean(equipo.id),
        )
        .map(
          convertirEquipo,
        )
        .sort(
          (a, b) =>
            a.nombre.localeCompare(
              b.nombre,
              "es",
              {
                numeric: true,
                sensitivity: "base",
              },
            ),
        );

    // --------------------------------------------------
    // 4. DEVOLVER RESPUESTA
    // --------------------------------------------------

    return responderCorrectamente({
      temporadaId: temporada.id,

      temporadaNombre:
        normalizarTexto(
          temporada.nombre,
        ),

      equipos,
    });

  } catch (error) {
    console.error(
      "[CALENDARIO EQUIPOS] Error obteniendo los equipos:",
      error,
    );

    return responderError(
      "No se han podido obtener los equipos disponibles.",
      503,
    );
  }
};
