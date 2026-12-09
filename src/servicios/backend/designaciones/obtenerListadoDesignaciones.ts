
import { supabaseServidor } from "@servicios/supabase/servidor";

import {
  obtenerDatosEsbFbib,
} from "@servicios/fbib/cliente/obtenerDatosEsbFbib";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const CODIGO_POSTAL_ANDRATX = "07150";
const ZONA_HORARIA = "Europe/Madrid";
const TAMANIO_BLOQUE = 100;

// ======================================================
// TIPOS PÚBLICOS
// ======================================================

export type EstadoDesignacion =
  | "sin_designar"
  | "pendiente"
  | "realizado";

export type OrigenPartidoDesignacion =
  | "fbib"
  | "cba";

export interface EquipoDesignable {
  id: string;
  nombre: string;
  idEquipoFbib: string | null;
}

export interface PartidoListadoDesignacion {
  id: string;

  origen: OrigenPartidoDesignacion;
  numeroPartido: string | null;

  fecha: string;
  hora: string | null;

  equipoLocal: string;
  equipoVisitante: string;

  categoria: string | null;
  grupo: string | null;
  jornada: string | null;
  competicion: string | null;

  instalacionId: string | null;
  nombreInstalacion: string | null;

  nombreCampoFbib: string | null;
  codigoPostalFbib: string | null;

  esEnCasa: boolean | null;

  estado: EstadoDesignacion;
  totalDesignados: number;
  totalRealizados: number;

  guardado: boolean;
  idPartidoFbib: string | null;
}

export interface DiaListadoDesignacion {
  fecha: string;
  partidos: PartidoListadoDesignacion[];
}

export interface ResumenListadoDesignaciones {
  total: number;
  fbib: number;
  cba: number;
  sinDesignar: number;
  pendientes: number;
  realizados: number;
}

export interface ResultadoListadoDesignaciones {
  temporada: {
    id: string;
    nombre: string;
  } | null;

  semana: {
    inicio: string;
    fin: string;
    anterior: string;
    siguiente: string;
    actual: string;
    esSemanaActual: boolean;
  };

  equiposDesignables: EquipoDesignable[];

  dias: DiaListadoDesignacion[];

  resumen: ResumenListadoDesignaciones;

  avisos: string[];
}

export interface OpcionesListadoDesignaciones {
  semana?: string | null;
}

// ======================================================
// TIPOS INTERNOS
// ======================================================

type RegistroFbib = Record<string, unknown>;

interface FilaTemporada {
  id: string;
  nombre: string | null;
}

interface FilaEquipo {
  id: string;
  nombre: string | null;
  id_equipo_fbib: string | null;
}

interface FilaPartido {
  id: string;

  origen: string | null;
  numero_partido: string | null;
  id_partido_fbib: string | null;

  equipo_id: string | null;

  fecha: string | null;
  hora: string | null;

  equipo_local: string | null;
  equipo_visitante: string | null;

  categoria: string | null;
  grupo: string | null;
  jornada: string | null;
  competicion: string | null;

  instalacion_id: string | null;
  excluido: boolean | null;
}

interface FilaAsignacion {
  partido_id: string | null;
  funcion_realizada: string | null;
}

interface FilaInstalacion {
  id: string;
  nombre: string | null;
  nombre_corto: string | null;
  direccion: string | null;
  localidad: string | null;
}

interface PartidoFbibTemporal {
  idFbib: string;

  fecha: string;
  hora: string | null;

  equipoLocal: string;
  equipoVisitante: string;

  categoria: string | null;
  grupo: string | null;
  jornada: string | null;
  competicion: string | null;

  nombreCampo: string | null;
  codigoPostal: string | null;
}

const COLUMNAS_PARTIDO = `
  id,
  origen,
  numero_partido,
  id_partido_fbib,
  equipo_id,
  fecha,
  hora,
  equipo_local,
  equipo_visitante,
  categoria,
  grupo,
  jornada,
  competicion,
  instalacion_id,
  excluido
`;

// ======================================================
// UTILIDADES
// ======================================================

function texto(valor: unknown): string | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  return String(valor).trim() || null;
}

function registro(
  valor: unknown,
): RegistroFbib | null {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor)
  ) {
    return null;
  }

  return valor as RegistroFbib;
}

function coleccion(valor: unknown): unknown[] {
  if (Array.isArray(valor)) {
    return valor;
  }

  const datos = registro(valor);

  if (!datos) {
    return [];
  }

  for (const clave of [
    "matches",
    "data",
    "results",
  ]) {
    const contenido = datos[clave];

    if (Array.isArray(contenido)) {
      return contenido;
    }

    const objeto = registro(contenido);

    if (objeto) {
      return Object.values(objeto);
    }
  }

  return [];
}

function normalizar(valor: unknown): string {
  return (texto(valor) ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizarCodigoPostal(
  valor: unknown,
): string | null {
  const limpio = texto(valor)?.replace(/\s+/g, "");

  if (!limpio || !/^\d{5}$/.test(limpio)) {
    return null;
  }

  return limpio;
}

function perteneceAAndratx(
  codigoPostal: string | null,
): boolean | null {
  if (!codigoPostal) {
    return null;
  }

  return codigoPostal === CODIGO_POSTAL_ANDRATX;
}

function instalacionEnAndratx(
  instalacion: FilaInstalacion,
): boolean | null {
  const codigoPostal =
    texto(instalacion.direccion)
      ?.match(/\b\d{5}\b/)?.[0] ?? null;

  if (codigoPostal) {
    return perteneceAAndratx(codigoPostal);
  }

  const localidad = normalizar(
    instalacion.localidad,
  );

  if (localidad) {
    return localidad.includes("andratx");
  }

  const nombre = normalizar(
    `${instalacion.nombre ?? ""} ${
      instalacion.nombre_corto ?? ""
    }`,
  );

  if (
    nombre.includes("andratx") ||
    nombre.includes("vinyet")
  ) {
    return true;
  }

  return null;
}

// ======================================================
// FECHAS
// ======================================================

function fechaUTC(valor: string): Date {
  return new Date(`${valor}T12:00:00Z`);
}

function formatoISO(fecha: Date): string {
  const anio = fecha.getUTCFullYear();

  const mes = String(
    fecha.getUTCMonth() + 1,
  ).padStart(2, "0");

  const dia = String(
    fecha.getUTCDate(),
  ).padStart(2, "0");

  return `${anio}-${mes}-${dia}`;
}

function fechaValida(valor: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    return false;
  }

  const fecha = fechaUTC(valor);

  return (
    !Number.isNaN(fecha.getTime()) &&
    formatoISO(fecha) === valor
  );
}

function hoyEnEspana(): string {
  const partes = new Intl.DateTimeFormat(
    "en-GB",
    {
      timeZone: ZONA_HORARIA,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    },
  ).formatToParts(new Date());

  function obtener(tipo: string): string {
    return (
      partes.find(
        (parte) => parte.type === tipo,
      )?.value ?? ""
    );
  }

  return [
    obtener("year"),
    obtener("month"),
    obtener("day"),
  ].join("-");
}

function sumarDias(
  valor: string,
  dias: number,
): string {
  const fecha = fechaUTC(valor);

  fecha.setUTCDate(
    fecha.getUTCDate() + dias,
  );

  return formatoISO(fecha);
}

function obtenerLunes(valor: string): string {
  const dia = fechaUTC(valor).getUTCDay();

  return sumarDias(
    valor,
    dia === 0 ? -6 : 1 - dia,
  );
}

function obtenerSemana(
  solicitada?: string | null,
): ResultadoListadoDesignaciones["semana"] {
  const hoy = hoyEnEspana();

  const referencia =
    solicitada && fechaValida(solicitada)
      ? solicitada
      : hoy;

  const inicio = obtenerLunes(referencia);
  const actual = obtenerLunes(hoy);

  return {
    inicio,
    fin: sumarDias(inicio, 6),
    anterior: sumarDias(inicio, -7),
    siguiente: sumarDias(inicio, 7),
    actual,
    esSemanaActual: inicio === actual,
  };
}

function obtenerMeses(
  inicio: string,
  fin: string,
): number[] {
  const meses = new Set<number>();

  const fecha = new Date(
    `${inicio.slice(0, 7)}-01T12:00:00Z`,
  );

  const limite = new Date(
    `${fin.slice(0, 7)}-01T12:00:00Z`,
  );

  while (fecha <= limite) {
    meses.add(fecha.getUTCMonth() + 1);

    fecha.setUTCMonth(
      fecha.getUTCMonth() + 1,
    );
  }

  return Array.from(meses);
}

function obtenerFechaHoraFbib(
  valor: unknown,
): {
  fecha: string | null;
  hora: string | null;
} {
  const original = texto(valor);

  const coincidencia = original?.match(
    /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/,
  );

  const fecha = coincidencia?.[1] ?? null;

  return {
    fecha:
      fecha && fechaValida(fecha)
        ? fecha
        : null,

    hora: coincidencia?.[2] ?? null,
  };
}

// ======================================================
// TEMPORADA Y EQUIPOS
// ======================================================

async function obtenerTemporadaActiva(): Promise<{
  id: string;
  nombre: string;
} | null> {
  const { data, error } = await supabaseServidor
    .from("temporadas")
    .select("id, nombre")
    .eq("activa", true)
    .limit(1)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Error consultando la temporada activa: ${error.message}`,
    );
  }

  if (!data?.id) {
    return null;
  }

  const temporada = data as FilaTemporada;

  return {
    id: temporada.id,

    nombre:
      texto(temporada.nombre) ??
      "Temporada activa",
  };
}

async function obtenerEquiposDesignables(
  temporadaId: string,
): Promise<EquipoDesignable[]> {
  const { data, error } = await supabaseServidor
    .from("equipos")
    .select("id, nombre, id_equipo_fbib")
    .eq("temporada_id", temporadaId)
    .eq("activo", true)
    .eq("designable", true)
    .order("nombre", {
      ascending: true,
    });

  if (error) {
    throw new Error(
      `Error consultando equipos designables: ${error.message}`,
    );
  }

  return ((data ?? []) as FilaEquipo[]).map(
    (equipo) => ({
      id: equipo.id,

      nombre:
        texto(equipo.nombre) ??
        "Equipo sin nombre",

      idEquipoFbib:
        texto(equipo.id_equipo_fbib),
    }),
  );
}

// ======================================================
// CONVERSIÓN DE PARTIDOS FBIB
// ======================================================

function convertirPartidoFbib(
  valor: unknown,
): PartidoFbibTemporal | null {
  const fila = registro(valor);

  if (!fila) {
    return null;
  }

  const idFbib = texto(fila.idMatch);

  const { fecha, hora } =
    obtenerFechaHoraFbib(fila.matchDay);

  if (!idFbib || !fecha) {
    return null;
  }

  return {
    idFbib,
    fecha,
    hora,

    equipoLocal:
      texto(fila.nameLocalTeam) ??
      "Equipo local",

    equipoVisitante:
      texto(fila.nameVisitorTeam) ??
      "Equipo visitante",

    categoria:
      texto(fila.nameCategorySigned),

    grupo:
      texto(fila.nameGroup),

    jornada:
      texto(fila.numMatchDay),

    competicion:
      texto(fila.nameCompetition),

    nombreCampo:
      texto(fila.nameField),

    codigoPostal:
      normalizarCodigoPostal(
        fila.postalCodeField,
      ),
  };
}

// ======================================================
// CONSULTA FBIB
// ======================================================

async function consultarPartidosFbib(
  equipos: EquipoDesignable[],
  inicio: string,
  fin: string,
): Promise<{
  partidos: PartidoFbibTemporal[];
  avisos: string[];
}> {
  const avisos: string[] = [];

  const idsEquipos = new Set(
    equipos
      .map((equipo) => equipo.idEquipoFbib)
      .filter(
        (id): id is string => Boolean(id),
      ),
  );

  if (idsEquipos.size === 0) {
    return {
      partidos: [],
      avisos,
    };
  }

  const meses = obtenerMeses(inicio, fin);

  const consultas = Array.from(idsEquipos)
    .flatMap((idEquipo) =>
      meses.map(async (mes) => {
        const respuesta =
          await obtenerDatosEsbFbib(
            `/Match/getByTeamAndMonth/${encodeURIComponent(
              idEquipo,
            )}/${mes}`,
          );

        return coleccion(respuesta);
      }),
    );

  const respuestas = await Promise.allSettled(
    consultas,
  );

  const partidos = new Map<
    string,
    PartidoFbibTemporal
  >();

  let consultasFallidas = 0;

  for (const respuesta of respuestas) {
    if (respuesta.status === "rejected") {
      consultasFallidas++;

      console.error(
        "[DESIGNACIONES] Consulta FBIB fallida:",
        respuesta.reason,
      );

      continue;
    }

    for (const valor of respuesta.value) {
      const fila = registro(valor);

      if (!fila) {
        continue;
      }

      const idLocal = texto(
        fila.idLocalTeam,
      );

      const idVisitante = texto(
        fila.idVisitorTeam,
      );

      // Admitimos todos los partidos de equipos
      // designables, independientemente de la sede.

      const participaEquipoDesignable =
        (idLocal !== null &&
          idsEquipos.has(idLocal)) ||
        (idVisitante !== null &&
          idsEquipos.has(idVisitante));

      if (!participaEquipoDesignable) {
        continue;
      }

      const partido =
        convertirPartidoFbib(fila);

      if (
        !partido ||
        partido.fecha < inicio ||
        partido.fecha > fin
      ) {
        continue;
      }

      if (partidos.has(partido.idFbib)) {
        continue;
      }

      // El código postal únicamente se utiliza
      // para identificar si se juega en casa.
      // No condiciona la aparición del partido.

      partidos.set(
        partido.idFbib,
        partido,
      );
    }
  }

  if (consultasFallidas > 0) {
    avisos.push(
      `No se han podido completar ${consultasFallidas} consultas FBIB.`,
    );
  }

  return {
    partidos: Array.from(partidos.values()),
    avisos,
  };
}

// ======================================================
// PARTIDOS GUARDADOS POR FECHA
// ======================================================

async function obtenerPartidosGuardados(
  temporadaId: string,
  inicio: string,
  fin: string,
): Promise<FilaPartido[]> {
  const { data, error } = await supabaseServidor
    .from("designaciones_partidos")
    .select(COLUMNAS_PARTIDO)
    .eq("temporada_id", temporadaId)
    .gte("fecha", inicio)
    .lte("fecha", fin)
    .order("fecha", {
      ascending: true,
    })
    .order("hora", {
      ascending: true,
    });

  if (error) {
    throw new Error(
      `Error consultando los partidos guardados: ${error.message}`,
    );
  }

  return ((data ?? []) as FilaPartido[])
    .filter(
      (partido) =>
        partido.fecha !== null &&
        partido.excluido !== true &&
        (
          partido.origen === "fbib" ||
          partido.origen === "cba"
        ),
    );
}

// ======================================================
// CORRECCIONES POR IDENTIFICADOR FBIB
// ======================================================

async function obtenerGuardadosPorIdsFbib(
  temporadaId: string,
  idsFbib: string[],
): Promise<FilaPartido[]> {
  const ids = Array.from(new Set(idsFbib));

  const resultado: FilaPartido[] = [];

  for (
    let indice = 0;
    indice < ids.length;
    indice += TAMANIO_BLOQUE
  ) {
    const bloque = ids.slice(
      indice,
      indice + TAMANIO_BLOQUE,
    );

    const { data, error } =
      await supabaseServidor
        .from("designaciones_partidos")
        .select(COLUMNAS_PARTIDO)
        .eq("temporada_id", temporadaId)
        .eq("origen", "fbib")
        .in("id_partido_fbib", bloque);

    if (error) {
      throw new Error(
        `Error consultando las correcciones FBIB: ${error.message}`,
      );
    }

    resultado.push(
      ...((data ?? []) as FilaPartido[]),
    );
  }

  return resultado;
}

// ======================================================
// RECUPERAR DATOS FBIB DE PARTIDOS MODIFICADOS
// ======================================================

async function completarDatosFbib(
  partidosGuardados: FilaPartido[],
  equipos: EquipoDesignable[],
  partidosFbib: Map<
    string,
    PartidoFbibTemporal
  >,
): Promise<string[]> {
  const avisos: string[] = [];

  const equiposPorId = new Map(
    equipos.map((equipo) => [
      equipo.id,
      equipo,
    ]),
  );

  const idsPorEquipo = new Map<
    string,
    Set<string>
  >();

  for (const partido of partidosGuardados) {
    if (
      partido.origen !== "fbib" ||
      !partido.id_partido_fbib ||
      partidosFbib.has(partido.id_partido_fbib)
    ) {
      continue;
    }

    const equipo = partido.equipo_id
      ? equiposPorId.get(partido.equipo_id)
      : null;

    if (!equipo?.idEquipoFbib) {
      continue;
    }

    const ids =
      idsPorEquipo.get(equipo.idEquipoFbib) ??
      new Set<string>();

    ids.add(partido.id_partido_fbib);

    idsPorEquipo.set(
      equipo.idEquipoFbib,
      ids,
    );
  }

  const consultas = Array.from(
    idsPorEquipo.entries(),
  ).map(async ([idEquipo, ids]) => {
    const respuesta =
      await obtenerDatosEsbFbib(
        `/Match/getByTeamAllSeason/${encodeURIComponent(
          idEquipo,
        )}`,
      );

    for (const valor of coleccion(respuesta)) {
      const fila = registro(valor);

      if (!fila) {
        continue;
      }

      const idLocal = texto(
        fila.idLocalTeam,
      );

      const idVisitante = texto(
        fila.idVisitorTeam,
      );

      if (
        idLocal !== idEquipo &&
        idVisitante !== idEquipo
      ) {
        continue;
      }

      const partido =
        convertirPartidoFbib(fila);

      if (
        partido &&
        ids.has(partido.idFbib)
      ) {
        partidosFbib.set(
          partido.idFbib,
          partido,
        );
      }
    }
  });

  const respuestas =
    await Promise.allSettled(consultas);

  let consultasFallidas = 0;

  for (const respuesta of respuestas) {
    if (respuesta.status === "rejected") {
      consultasFallidas++;

      console.error(
        "[DESIGNACIONES] Error recuperando datos originales FBIB:",
        respuesta.reason,
      );
    }
  }

  if (consultasFallidas > 0) {
    avisos.push(
      "No se ha podido recuperar toda la información original de algunos partidos FBIB guardados.",
    );
  }

  return avisos;
}

// ======================================================
// INSTALACIONES
// ======================================================

async function obtenerInstalaciones(
  partidos: FilaPartido[],
): Promise<Map<string, FilaInstalacion>> {
  const ids = Array.from(
    new Set(
      partidos
        .map((partido) =>
          texto(partido.instalacion_id),
        )
        .filter(
          (id): id is string => id !== null,
        ),
    ),
  );

  const instalaciones = new Map<
    string,
    FilaInstalacion
  >();

  for (
    let indice = 0;
    indice < ids.length;
    indice += TAMANIO_BLOQUE
  ) {
    const bloque = ids.slice(
      indice,
      indice + TAMANIO_BLOQUE,
    );

    const { data, error } =
      await supabaseServidor
        .from("instalaciones")
        .select(`
          id,
          nombre,
          nombre_corto,
          direccion,
          localidad
        `)
        .in("id", bloque);

    if (error) {
      throw new Error(
        `Error consultando instalaciones: ${error.message}`,
      );
    }

    for (
      const instalacion of
      (data ?? []) as FilaInstalacion[]
    ) {
      instalaciones.set(
        instalacion.id,
        instalacion,
      );
    }
  }

  return instalaciones;
}

// ======================================================
// ASIGNACIONES
// ======================================================

async function obtenerAsignaciones(
  idsPartidos: string[],
): Promise<Map<string, FilaAsignacion[]>> {
  const resultado = new Map<
    string,
    FilaAsignacion[]
  >();

  for (
    let indice = 0;
    indice < idsPartidos.length;
    indice += TAMANIO_BLOQUE
  ) {
    const bloque = idsPartidos.slice(
      indice,
      indice + TAMANIO_BLOQUE,
    );

    const { data, error } = await supabaseServidor
      .from("designaciones_asignaciones")
      .select(
        "partido_id, funcion_realizada",
      )
      .in("partido_id", bloque);

    if (error) {
      throw new Error(
        `Error consultando las funciones realizadas: ${error.message}`,
      );
    }

    for (
      const asignacion of
      (data ?? []) as FilaAsignacion[]
    ) {
      if (!asignacion.partido_id) {
        continue;
      }

      const lista =
        resultado.get(
          asignacion.partido_id,
        ) ?? [];

      lista.push(asignacion);

      resultado.set(
        asignacion.partido_id,
        lista,
      );
    }
  }

  return resultado;
}

function calcularEstado(
  asignaciones: FilaAsignacion[],
): EstadoDesignacion {
  if (asignaciones.length === 0) {
    return "sin_designar";
  }

  return asignaciones.every(
    (asignacion) =>
      texto(
        asignacion.funcion_realizada,
      ) !== null,
  )
    ? "realizado"
    : "pendiente";
}

// ======================================================
// CONVERSIÓN DE PARTIDOS GUARDADOS
// ======================================================

function convertirGuardados(
  filas: FilaPartido[],

  asignacionesPorPartido: Map<
    string,
    FilaAsignacion[]
  >,

  instalaciones: Map<
    string,
    FilaInstalacion
  >,

  partidosFbib: Map<
    string,
    PartidoFbibTemporal
  >,
): PartidoListadoDesignacion[] {
  return filas.map((fila) => {
    const asignaciones =
      asignacionesPorPartido.get(fila.id) ??
      [];

    const totalRealizados =
      asignaciones.filter(
        (asignacion) =>
          texto(
            asignacion.funcion_realizada,
          ) !== null,
      ).length;

    const idPartidoFbib =
      texto(fila.id_partido_fbib);

    const partidoFbib =
      fila.origen === "fbib" &&
      idPartidoFbib
        ? partidosFbib.get(idPartidoFbib) ??
          null
        : null;

    const instalacion =
      fila.instalacion_id
        ? instalaciones.get(
            fila.instalacion_id,
          ) ?? null
        : null;

    // Si hay una instalación seleccionada
    // manualmente, tiene prioridad.
    //
    // En caso contrario, usamos siempre
    // la instalación original de FBIB.

    const nombreInstalacion = instalacion
      ? (
          texto(instalacion.nombre_corto) ??
          texto(instalacion.nombre)
        )
      : partidoFbib?.nombreCampo ?? null;

    const esEnCasa = instalacion
      ? instalacionEnAndratx(instalacion)
      : perteneceAAndratx(
          partidoFbib?.codigoPostal ?? null,
        );

    return {
      id: fila.id,

      origen:
        fila.origen === "fbib"
          ? "fbib"
          : "cba",

      numeroPartido:
        texto(fila.numero_partido),

      fecha: fila.fecha!,

      hora:
        texto(fila.hora)?.slice(0, 5) ??
        null,

      equipoLocal:
        texto(fila.equipo_local) ??
        partidoFbib?.equipoLocal ??
        "Equipo local",

      equipoVisitante:
        texto(fila.equipo_visitante) ??
        partidoFbib?.equipoVisitante ??
        "Equipo visitante",

      categoria:
        texto(fila.categoria) ??
        partidoFbib?.categoria ??
        null,

      grupo:
        texto(fila.grupo) ??
        partidoFbib?.grupo ??
        null,

      jornada:
        texto(fila.jornada) ??
        partidoFbib?.jornada ??
        null,

      competicion:
        texto(fila.competicion) ??
        partidoFbib?.competicion ??
        null,

      instalacionId:
        fila.instalacion_id,

      nombreInstalacion,

      nombreCampoFbib:
        partidoFbib?.nombreCampo ?? null,

      codigoPostalFbib:
        partidoFbib?.codigoPostal ?? null,

      esEnCasa,

      estado:
        calcularEstado(asignaciones),

      totalDesignados:
        asignaciones.length,

      totalRealizados,

      guardado: true,

      idPartidoFbib,
    };
  });
}

// ======================================================
// PARTIDOS FBIB SIN GUARDAR
// ======================================================

function convertirTemporales(
  partidos: PartidoFbibTemporal[],
): PartidoListadoDesignacion[] {
  return partidos.map((partido) => ({
    id: `fbib:${partido.idFbib}`,

    origen: "fbib",

    numeroPartido:
      partido.idFbib,

    fecha:
      partido.fecha,

    hora:
      partido.hora,

    equipoLocal:
      partido.equipoLocal,

    equipoVisitante:
      partido.equipoVisitante,

    categoria:
      partido.categoria,

    grupo:
      partido.grupo,

    jornada:
      partido.jornada,

    competicion:
      partido.competicion,

    instalacionId: null,

    nombreInstalacion:
      partido.nombreCampo,

    nombreCampoFbib:
      partido.nombreCampo,

    codigoPostalFbib:
      partido.codigoPostal,

    esEnCasa:
      perteneceAAndratx(
        partido.codigoPostal,
      ),

    estado: "sin_designar",

    totalDesignados: 0,
    totalRealizados: 0,

    guardado: false,

    idPartidoFbib:
      partido.idFbib,
  }));
}

// ======================================================
// DÍAS CON PARTIDOS
// ======================================================

function agruparPorDia(
  partidos: PartidoListadoDesignacion[],
): DiaListadoDesignacion[] {
  const mapa = new Map<
    string,
    PartidoListadoDesignacion[]
  >();

  for (const partido of partidos) {
    const lista =
      mapa.get(partido.fecha) ?? [];

    lista.push(partido);

    mapa.set(
      partido.fecha,
      lista,
    );
  }

  return Array.from(mapa.entries())
    .sort(([a], [b]) =>
      a.localeCompare(b),
    )
    .map(([fecha, partidosDelDia]) => ({
      fecha,

      partidos: partidosDelDia.sort(
        (a, b) =>
          (a.hora ?? "").localeCompare(
            b.hora ?? "",
          ),
      ),
    }));
}

// ======================================================
// RESUMEN
// ======================================================

function calcularResumen(
  partidos: PartidoListadoDesignacion[],
): ResumenListadoDesignaciones {
  const resumen: ResumenListadoDesignaciones = {
    total: 0,
    fbib: 0,
    cba: 0,
    sinDesignar: 0,
    pendientes: 0,
    realizados: 0,
  };

  for (const partido of partidos) {
    resumen.total++;

    if (partido.origen === "fbib") {
      resumen.fbib++;
    } else {
      resumen.cba++;
    }

    if (partido.estado === "sin_designar") {
      resumen.sinDesignar++;
    } else if (partido.estado === "pendiente") {
      resumen.pendientes++;
    } else {
      resumen.realizados++;
    }
  }

  return resumen;
}

// ======================================================
// SERVICIO PRINCIPAL
// ======================================================

export async function obtenerListadoDesignaciones(
  opciones: OpcionesListadoDesignaciones = {},
): Promise<ResultadoListadoDesignaciones> {
  const semana = obtenerSemana(
    opciones.semana,
  );

  const avisos: string[] = [];

  // --------------------------------------------------
  // 1. TEMPORADA ACTIVA
  // --------------------------------------------------

  const temporada =
    await obtenerTemporadaActiva();

  if (!temporada) {
    return {
      temporada: null,
      semana,
      equiposDesignables: [],
      dias: [],

      resumen: {
        total: 0,
        fbib: 0,
        cba: 0,
        sinDesignar: 0,
        pendientes: 0,
        realizados: 0,
      },

      avisos: [
        "No hay una temporada activa configurada.",
      ],
    };
  }

  // --------------------------------------------------
  // 2. EQUIPOS DESIGNABLES
  // --------------------------------------------------

  const equiposDesignables =
    await obtenerEquiposDesignables(
      temporada.id,
    );

  // --------------------------------------------------
  // 3. CONSULTAR PARTIDOS
  // --------------------------------------------------

  // El listado sigue siendo de solo lectura.
  // Los partidos se guardan únicamente cuando
  // el usuario guarda los cambios del editor.

  const [
    guardadosPorFecha,
    resultadoFbib,
  ] = await Promise.all([
    obtenerPartidosGuardados(
      temporada.id,
      semana.inicio,
      semana.fin,
    ),

    consultarPartidosFbib(
      equiposDesignables,
      semana.inicio,
      semana.fin,
    ),
  ]);

  avisos.push(
    ...resultadoFbib.avisos,
  );

  // --------------------------------------------------
  // 4. BUSCAR CORRECCIONES POR ID FBIB
  // --------------------------------------------------

  // Un partido puede haberse trasladado a otra
  // semana. Buscamos también por su identificador
  // para evitar mostrarlo en la fecha antigua.

  const guardadosPorId =
    await obtenerGuardadosPorIdsFbib(
      temporada.id,

      resultadoFbib.partidos.map(
        (partido) => partido.idFbib,
      ),
    );

  const guardadosMap = new Map<
    string,
    FilaPartido
  >();

  for (
    const partido of [
      ...guardadosPorFecha,
      ...guardadosPorId,
    ]
  ) {
    guardadosMap.set(
      partido.id,
      partido,
    );
  }

  const todosGuardados =
    Array.from(guardadosMap.values());

  const guardados = todosGuardados.filter(
    (partido) =>
      partido.excluido !== true &&
      partido.fecha !== null &&
      partido.fecha >= semana.inicio &&
      partido.fecha <= semana.fin &&
      (
        partido.origen === "fbib" ||
        partido.origen === "cba"
      ),
  );

  // --------------------------------------------------
  // 5. INFORMACIÓN ORIGINAL FBIB
  // --------------------------------------------------

  const partidosFbib = new Map<
    string,
    PartidoFbibTemporal
  >(
    resultadoFbib.partidos.map(
      (partido) => [
        partido.idFbib,
        partido,
      ],
    ),
  );

  // Recuperamos la información federativa de los
  // partidos cuya fecha original está fuera del
  // período seleccionado.

  const avisosDatosFbib =
    await completarDatosFbib(
      guardados,
      equiposDesignables,
      partidosFbib,
    );

  avisos.push(
    ...avisosDatosFbib,
  );

  // --------------------------------------------------
  // 6. ASIGNACIONES E INSTALACIONES
  // --------------------------------------------------

  const [
    asignaciones,
    instalaciones,
  ] = await Promise.all([
    obtenerAsignaciones(
      guardados.map(
        (partido) => partido.id,
      ),
    ),

    obtenerInstalaciones(
      guardados,
    ),
  ]);

  // --------------------------------------------------
  // 7. CONVERTIR PARTIDOS GUARDADOS
  // --------------------------------------------------

  const partidosGuardados =
    convertirGuardados(
      guardados,
      asignaciones,
      instalaciones,
      partidosFbib,
    );

  // --------------------------------------------------
  // 8. EVITAR DUPLICADOS
  // --------------------------------------------------

  const idsFbibGuardados = new Set(
    todosGuardados
      .filter(
        (partido) =>
          partido.origen === "fbib" &&
          partido.excluido !== true,
      )
      .map(
        (partido) =>
          texto(partido.id_partido_fbib),
      )
      .filter(
        (id): id is string =>
          id !== null,
      ),
  );

  const partidosFbibSinGuardar =
    convertirTemporales(
      resultadoFbib.partidos.filter(
        (partido) =>
          !idsFbibGuardados.has(
            partido.idFbib,
          ),
      ),
    );

  // --------------------------------------------------
  // 9. UNIFICAR PARTIDOS
  // --------------------------------------------------

  const partidos = [
    ...partidosGuardados,
    ...partidosFbibSinGuardar,
  ];

  const dias = agruparPorDia(
    partidos,
  );

  // --------------------------------------------------
  // 10. RESPUESTA
  // --------------------------------------------------

  return {
    temporada,
    semana,
    equiposDesignables,
    dias,

    resumen: calcularResumen(
      partidos,
    ),

    avisos,
  };
}
