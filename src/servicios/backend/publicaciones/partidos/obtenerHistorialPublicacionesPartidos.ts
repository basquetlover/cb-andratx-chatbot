
import {
  supabaseServidor,
} from "@servicios/supabase/servidor";

import {
  convertirResumenPublicacionPartidos,
  type FilaPublicacionPartidos,
} from "./convertirFilaPublicacionPartidos";

import type {
  EstadoPublicacionPartidos,
  ResumenPublicacionPartidos,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

export interface OpcionesHistorial {
  estado?: EstadoPublicacionPartidos | null;

  incluirArchivadas?: boolean;

  limite?: number;

  pagina?: number;

  fechaInicio?: string | null;

  fechaFin?: string | null;

  temporadaId?: string | null;

  busqueda?: string | null;
}

export interface ResultadoHistorialPublicaciones {
  publicaciones: ResumenPublicacionPartidos[];

  total: number;

  pagina: number;

  totalPaginas: number;

  resultadosPorPagina: number;
}

// ======================================================
// ERRORES
// ======================================================

export class ErrorObtenerHistorialPublicaciones
  extends Error {
  status: number;

  constructor(
    mensaje: string,
    status = 500,
  ) {
    super(mensaje);

    this.name =
      "ErrorObtenerHistorialPublicaciones";

    this.status = status;
  }
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const LIMITE_PREDETERMINADO = 100;

const LIMITE_MAXIMO = 200;

const ESTADOS_PERMITIDOS =
  new Set<EstadoPublicacionPartidos>([
    "borrador",
    "finalizada",
    "archivada",
  ]);

const CAMPOS_PUBLICACION = `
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
`;

// ======================================================
// NORMALIZACIÓN
// ======================================================

function normalizarLimite(
  limite: number | undefined,
): number {
  /*
   * Si no se especifica un límite, o llega
   * un valor igual a cero, utilizamos el
   * límite predeterminado.
   *
   * Esto evita el problema anterior causado
   * por Number(null), que devolvía 0 y
   * terminaba limitando la consulta a 1.
   */

  if (
    typeof limite !== "number" ||
    !Number.isSafeInteger(limite) ||
    limite <= 0
  ) {
    return LIMITE_PREDETERMINADO;
  }

  return Math.min(
    limite,
    LIMITE_MAXIMO,
  );
}

function normalizarPagina(
  pagina: number | undefined,
): number {
  if (
    typeof pagina !== "number" ||
    !Number.isSafeInteger(pagina) ||
    pagina < 1
  ) {
    return 1;
  }

  return pagina;
}

function normalizarTexto(
  valor: string | null | undefined,
): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function esFechaValida(
  valor: string,
): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const fecha = new Date(
    `${valor}T12:00:00Z`,
  );

  return (
    !Number.isNaN(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) === valor
  );
}

function formatearFechaCorta(
  fecha: string,
): string {
  if (!esFechaValida(fecha)) {
    return fecha;
  }

  const [, mes, dia] = fecha.split("-");

  return `${dia}/${mes}`;
}

// ======================================================
// VALIDAR OPCIONES DE CONSULTA
// ======================================================

function validarOpciones(
  opciones: OpcionesHistorial,
): void {
  const {
    estado,
    fechaInicio,
    fechaFin,
  } = opciones;

  if (
    estado &&
    !ESTADOS_PERMITIDOS.has(estado)
  ) {
    throw new ErrorObtenerHistorialPublicaciones(
      "El estado seleccionado no es válido.",
      400,
    );
  }

  if (
    fechaInicio &&
    !esFechaValida(fechaInicio)
  ) {
    throw new ErrorObtenerHistorialPublicaciones(
      "La fecha inicial no es válida.",
      400,
    );
  }

  if (
    fechaFin &&
    !esFechaValida(fechaFin)
  ) {
    throw new ErrorObtenerHistorialPublicaciones(
      "La fecha final no es válida.",
      400,
    );
  }

  if (
    fechaInicio &&
    fechaFin &&
    fechaFin < fechaInicio
  ) {
    throw new ErrorObtenerHistorialPublicaciones(
      "La fecha final no puede ser anterior a la inicial.",
      400,
    );
  }
}

// ======================================================
// CONSULTA BASE
// ======================================================

function crearConsultaHistorial(
  opciones: OpcionesHistorial,
) {
  let consulta = supabaseServidor
    .from("publicaciones_partidos")
    .select(
      CAMPOS_PUBLICACION,
      {
        count: "exact",
      },
    );

  // Filtrar por estado.

  if (opciones.estado) {
    consulta = consulta.eq(
      "estado",
      opciones.estado,
    );
  } else if (
    opciones.incluirArchivadas === false
  ) {
    consulta = consulta.neq(
      "estado",
      "archivada",
    );
  }

  // Filtrar por temporada cuando se indique.

  if (opciones.temporadaId) {
    consulta = consulta.eq(
      "temporada_id",
      opciones.temporadaId,
    );
  }

  /*
   * La búsqueda por fechas es exacta.
   * Permite detectar si ya existe una
   * publicación para el mismo periodo.
   */

  if (opciones.fechaInicio) {
    consulta = consulta.eq(
      "fecha_inicio",
      opciones.fechaInicio,
    );
  }

  if (opciones.fechaFin) {
    consulta = consulta.eq(
      "fecha_fin",
      opciones.fechaFin,
    );
  }

  // Primero las semanas más recientes.

  return consulta
    .order("fecha_inicio", {
      ascending: false,
    })
    .order("fecha_fin", {
      ascending: false,
    })
    .order("updated_at", {
      ascending: false,
    })
    .order("id", {
      ascending: true,
    });
}

// ======================================================
// CONSULTAR UN BLOQUE DE PUBLICACIONES
// ======================================================

async function consultarBloque(
  opciones: OpcionesHistorial,
  desde: number,
  hasta: number,
): Promise<{
  filas: FilaPublicacionPartidos[];
  total: number;
}> {
  const {
    data,
    error,
    count,
  } = await crearConsultaHistorial(
    opciones,
  ).range(
    desde,
    hasta,
  );

  if (error) {
    console.error(
      "[PUBLICACIONES] Error consultando el historial:",
      error,
    );

    throw new ErrorObtenerHistorialPublicaciones(
      "No se ha podido obtener el historial de publicaciones.",
      500,
    );
  }

  const filas = (
    data ?? []
  ) as FilaPublicacionPartidos[];

  return {
    filas,
    total: count ?? filas.length,
  };
}

// ======================================================
// RECUPERAR TODAS LAS PUBLICACIONES
// ======================================================

async function consultarTodas(
  opciones: OpcionesHistorial,
): Promise<FilaPublicacionPartidos[]> {
  const resultados: FilaPublicacionPartidos[] = [];

  const idsEncontrados = new Set<string>();

  let desde = 0;

  while (true) {
    const {
      filas,
      total,
    } = await consultarBloque(
      opciones,
      desde,
      desde + LIMITE_MAXIMO - 1,
    );

    for (const fila of filas) {
      if (idsEncontrados.has(fila.id)) {
        continue;
      }

      idsEncontrados.add(fila.id);

      resultados.push(fila);
    }

    desde += filas.length;

    if (
      filas.length === 0 ||
      desde >= total
    ) {
      break;
    }
  }

  return resultados;
}

// ======================================================
// BUSCADOR DE PUBLICACIONES
// ======================================================

function coincideBusqueda(
  publicacion: ResumenPublicacionPartidos,
  busqueda: string,
): boolean {
  const texto = normalizarTexto(
    [
      publicacion.nombre,
      publicacion.titulo,

      publicacion.fechaInicio,
      publicacion.fechaFin,

      formatearFechaCorta(
        publicacion.fechaInicio,
      ),

      formatearFechaCorta(
        publicacion.fechaFin,
      ),

      publicacion.estado,

      publicacion.idioma === "ca"
        ? "catalan català"
        : "castellano español",
    ].join(" "),
  );

  const palabras = normalizarTexto(
    busqueda,
  )
    .split(/\s+/)
    .filter(Boolean);

  return palabras.every(
    (palabra) =>
      texto.includes(palabra),
  );
}

// ======================================================
// HISTORIAL PAGINADO
// ======================================================

export async function obtenerHistorialPublicacionesPaginado(
  opciones: OpcionesHistorial = {},
): Promise<ResultadoHistorialPublicaciones> {
  validarOpciones(opciones);

  const paginaSolicitada =
    normalizarPagina(
      opciones.pagina,
    );

  const resultadosPorPagina =
    normalizarLimite(
      opciones.limite,
    );

  const busqueda =
    normalizarTexto(
      opciones.busqueda,
    );

  // ====================================================
  // CONSULTA CON BUSCADOR
  // ====================================================

  if (busqueda) {
    const filas =
      await consultarTodas(
        opciones,
      );

    const publicaciones = filas
      .map(
        convertirResumenPublicacionPartidos,
      )
      .filter(
        (publicacion) =>
          coincideBusqueda(
            publicacion,
            busqueda,
          ),
      );

    const total =
      publicaciones.length;

    const totalPaginas =
      Math.ceil(
        total / resultadosPorPagina,
      );

    const pagina = Math.min(
      paginaSolicitada,
      Math.max(1, totalPaginas),
    );

    const desde =
      (pagina - 1) *
      resultadosPorPagina;

    const hasta =
      desde + resultadosPorPagina;

    return {
      publicaciones:
        publicaciones.slice(
          desde,
          hasta,
        ),

      total,

      pagina,

      totalPaginas,

      resultadosPorPagina,
    };
  }

  // ====================================================
  // CONSULTA PAGINADA DIRECTAMENTE EN SUPABASE
  // ====================================================

  const desde =
    (paginaSolicitada - 1) *
    resultadosPorPagina;

  const hasta =
    desde +
    resultadosPorPagina -
    1;

  if (
    !Number.isSafeInteger(desde) ||
    !Number.isSafeInteger(hasta)
  ) {
    throw new ErrorObtenerHistorialPublicaciones(
      "La página solicitada no es válida.",
      400,
    );
  }

  let resultado =
    await consultarBloque(
      opciones,
      desde,
      hasta,
    );

  const totalPaginas =
    Math.ceil(
      resultado.total /
      resultadosPorPagina,
    );

  const pagina = Math.min(
    paginaSolicitada,
    Math.max(1, totalPaginas),
  );

  /*
   * Si se solicita una página inexistente,
   * recuperamos la última disponible.
   */

  if (
    pagina !== paginaSolicitada &&
    resultado.total > 0
  ) {
    const nuevoDesde =
      (pagina - 1) *
      resultadosPorPagina;

    resultado =
      await consultarBloque(
        opciones,

        nuevoDesde,

        nuevoDesde +
          resultadosPorPagina -
          1,
      );
  }

  return {
    publicaciones:
      resultado.filas.map(
        convertirResumenPublicacionPartidos,
      ),

    total:
      resultado.total,

    pagina,

    totalPaginas:
      Math.ceil(
        resultado.total /
        resultadosPorPagina,
      ),

    resultadosPorPagina,
  };
}

// ======================================================
// HISTORIAL COMPATIBLE CON LA API ANTERIOR
// ======================================================

export async function obtenerHistorialPublicacionesPartidos(
  opciones: OpcionesHistorial = {},
): Promise<ResumenPublicacionPartidos[]> {
  const resultado =
    await obtenerHistorialPublicacionesPaginado(
      {
        ...opciones,

        incluirArchivadas:
          opciones.incluirArchivadas ?? false,
      },
    );

  return resultado.publicaciones;
}

// ======================================================
// BUSCAR PUBLICACIONES DE UN PERIODO
// ======================================================

export async function obtenerPublicacionesPorPeriodo(
  fechaInicio: string,
  fechaFin: string,
  temporadaId: string | null = null,
): Promise<ResumenPublicacionPartidos[]> {
  const opciones: OpcionesHistorial = {
    fechaInicio,
    fechaFin,

    temporadaId,

    incluirArchivadas: true,
  };

  validarOpciones(opciones);

  const filas =
    await consultarTodas(
      opciones,
    );

  return filas.map(
    convertirResumenPublicacionPartidos,
  );
}

// ======================================================
// COMPROBAR SI YA EXISTE UNA PUBLICACIÓN
// ======================================================

export async function obtenerPublicacionExistentePorPeriodo(
  fechaInicio: string,
  fechaFin: string,
  temporadaId: string | null = null,
): Promise<ResumenPublicacionPartidos | null> {
  const publicaciones =
    await obtenerPublicacionesPorPeriodo(
      fechaInicio,
      fechaFin,
      temporadaId,
    );

  const publicacionesActivas =
    publicaciones.filter(
      (publicacion) =>
        publicacion.estado !== "archivada",
    );

  return (
    publicacionesActivas[0] ??
    null
  );
}
