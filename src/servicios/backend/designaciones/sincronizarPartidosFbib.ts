
import { supabaseServidor } from "@servicios/supabase/servidor";

import {
  obtenerDatosEsbFbib,
} from "@servicios/fbib/cliente/obtenerDatosEsbFbib";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const CODIGO_POSTAL_ANDRATX = "07150";
const TAMANIO_BLOQUE = 100;

// ======================================================
// TIPOS
// ======================================================

type Registro = Record<string, unknown>;

interface EquipoDesignable {
  id: string;
  idEquipoFbib: string;
}

interface PartidoFbib {
  idMatch: string | null;

  idLocalTeam: string | null;
  idVisitorTeam: string | null;

  nameLocalTeam: string | null;
  nameVisitorTeam: string | null;

  matchDay: string | null;

  postalCodeField: string | null;

  nameCategorySigned: string | null;
  nameCompetition: string | null;
  nameGroup: string | null;
  numMatchDay: string | null;
}

interface PartidoNuevo {
  origen: "fbib";

  numero_partido: string;
  id_partido_fbib: string;

  temporada_id: string;
  equipo_id: string;

  fecha: string;
  hora: string | null;

  equipo_local: string;
  equipo_visitante: string;

  categoria: string | null;
  grupo: string | null;
  jornada: string | null;
  competicion: string | null;

  instalacion_id: null;

  estado: "sin_designar";
  excluido: false;

  created_at: string;
  updated_at: string;
}

export interface OpcionesSincronizacionFbib {
  temporadaId: string;
  inicio: string;
  fin: string;
}

export interface ResultadoSincronizacionFbib {
  consultados: number;

  encontradosAndratx: number;

  importados: number;
  existentes: number;

  fueraAndratx: number;
  sinCodigoPostal: number;
  sinIdentificador: number;
  erroresConsulta: number;

  // Se conserva por compatibilidad con
  // los consumidores de este servicio.
  //
  // La sincronización ya no excluye
  // automáticamente ningún partido.

  excluidosExistentes: number;

  avisos: string[];
}

// ======================================================
// UTILIDADES
// ======================================================

function obtenerRegistro(
  valor: unknown,
): Registro | null {
  if (
    typeof valor !== "object" ||
    valor === null ||
    Array.isArray(valor)
  ) {
    return null;
  }

  return valor as Registro;
}

function convertirTexto(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  const limpio = String(valor).trim();

  return limpio.length > 0
    ? limpio
    : null;
}

function obtenerColeccion(
  valor: unknown,
): unknown[] {
  if (Array.isArray(valor)) {
    return valor;
  }

  const datos = obtenerRegistro(valor);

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

    const objeto =
      obtenerRegistro(contenido);

    if (objeto) {
      return obtenerColeccion(objeto);
    }
  }

  if ("idMatch" in datos) {
    return [datos];
  }

  const valores =
    Object.values(datos);

  if (
    valores.length > 0 &&
    valores.every(
      (elemento) =>
        obtenerRegistro(elemento) !== null,
    )
  ) {
    return valores;
  }

  return [];
}

function convertirPartidoFbib(
  valor: unknown,
): PartidoFbib | null {
  const partido =
    obtenerRegistro(valor);

  if (!partido) {
    return null;
  }

  return {
    idMatch:
      convertirTexto(
        partido.idMatch,
      ),

    idLocalTeam:
      convertirTexto(
        partido.idLocalTeam,
      ),

    idVisitorTeam:
      convertirTexto(
        partido.idVisitorTeam,
      ),

    nameLocalTeam:
      convertirTexto(
        partido.nameLocalTeam,
      ),

    nameVisitorTeam:
      convertirTexto(
        partido.nameVisitorTeam,
      ),

    matchDay:
      convertirTexto(
        partido.matchDay,
      ),

    postalCodeField:
      convertirTexto(
        partido.postalCodeField,
      ),

    nameCategorySigned:
      convertirTexto(
        partido.nameCategorySigned,
      ),

    nameCompetition:
      convertirTexto(
        partido.nameCompetition,
      ),

    nameGroup:
      convertirTexto(
        partido.nameGroup,
      ),

    numMatchDay:
      convertirTexto(
        partido.numMatchDay,
      ),
  };
}

// ======================================================
// FECHAS
// ======================================================

function obtenerFechaHora(
  valor: string | null,
): {
  fecha: string | null;
  hora: string | null;
} {
  const coincidencia = valor?.match(
    /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/,
  );

  const fecha =
    coincidencia?.[1] ?? null;

  return {
    fecha:
      fecha && fechaValida(fecha)
        ? fecha
        : null,

    hora:
      coincidencia?.[2] ?? null,
  };
}

function fechaValida(
  valor: string,
): boolean {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    return false;
  }

  const fecha = new Date(
    `${valor}T12:00:00Z`,
  );

  return (
    !Number.isNaN(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) ===
      valor
  );
}

function obtenerMeses(
  inicio: string,
  fin: string,
): number[] {
  const meses =
    new Set<number>();

  const fecha = new Date(
    `${inicio.slice(0, 7)}-01T12:00:00Z`,
  );

  const limite = new Date(
    `${fin.slice(0, 7)}-01T12:00:00Z`,
  );

  while (fecha <= limite) {
    meses.add(
      fecha.getUTCMonth() + 1,
    );

    fecha.setUTCMonth(
      fecha.getUTCMonth() + 1,
    );
  }

  return Array.from(meses);
}

// ======================================================
// UBICACIÓN
// ======================================================

function normalizarCodigoPostal(
  valor: string | null,
): string | null {
  if (!valor) {
    return null;
  }

  const codigo = valor
    .replace(/\s+/g, "")
    .trim();

  return /^\d{5}$/.test(codigo)
    ? codigo
    : null;
}

// ======================================================
// RESULTADO
// ======================================================

function crearResultado(): ResultadoSincronizacionFbib {
  return {
    consultados: 0,

    encontradosAndratx: 0,

    importados: 0,
    existentes: 0,

    fueraAndratx: 0,
    sinCodigoPostal: 0,
    sinIdentificador: 0,
    erroresConsulta: 0,

    // Nunca se excluyen partidos existentes
    // durante esta sincronización.

    excluidosExistentes: 0,

    avisos: [],
  };
}

// ======================================================
// EQUIPOS DESIGNABLES
// ======================================================

async function obtenerEquiposDesignables(
  temporadaId: string,
): Promise<EquipoDesignable[]> {
  const { data, error } =
    await supabaseServidor
      .from("equipos")
      .select("id, id_equipo_fbib")
      .eq("temporada_id", temporadaId)
      .eq("designable", true)
      .eq("activo", true);

  if (error) {
    throw new Error(
      `Error consultando equipos designables: ${error.message}`,
    );
  }

  return (data ?? []).flatMap(
    (equipo) => {
      const idFbib =
        convertirTexto(
          equipo.id_equipo_fbib,
        );

      if (!idFbib) {
        return [];
      }

      return [
        {
          id:
            String(equipo.id),

          idEquipoFbib:
            idFbib,
        },
      ];
    },
  );
}

// ======================================================
// CONSULTA DIRECTA FBIB
// ======================================================

async function obtenerPartidosFbib(
  idEquipoFbib: string,
  mes: number,
): Promise<PartidoFbib[]> {
  const respuesta =
    await obtenerDatosEsbFbib(
      `/Match/getByTeamAndMonth/${encodeURIComponent(
        idEquipoFbib,
      )}/${mes}`,
    );

  return obtenerColeccion(respuesta)
    .map(convertirPartidoFbib)
    .filter(
      (partido): partido is PartidoFbib =>
        partido !== null,
    );
}

// ======================================================
// COMPROBAR PARTIDOS EXISTENTES
// ======================================================

async function obtenerPartidosExistentes(
  temporadaId: string,
  idsFbib: string[],
): Promise<Set<string>> {
  const encontrados =
    new Set<string>();

  const ids = Array.from(
    new Set(idsFbib),
  );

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
        .select("id_partido_fbib")
        .eq("origen", "fbib")
        .eq("temporada_id", temporadaId)
        .in("id_partido_fbib", bloque);

    if (error) {
      throw new Error(
        `Error comprobando partidos existentes: ${error.message}`,
      );
    }

    // Se tienen en cuenta todos los
    // registros existentes.
    //
    // También aquellos que se hubieran
    // excluido anteriormente.
    //
    // Esto evita crear duplicados.

    for (const fila of data ?? []) {
      const id =
        convertirTexto(
          fila.id_partido_fbib,
        );

      if (id) {
        encontrados.add(id);
      }
    }
  }

  return encontrados;
}

// ======================================================
// PREPARAR NUEVO PARTIDO
// ======================================================

function prepararPartidoNuevo(
  partido: PartidoFbib,
  equipo: EquipoDesignable,
  temporadaId: string,
  idFbib: string,
  fecha: string,
  hora: string | null,
): PartidoNuevo {
  const ahora =
    new Date().toISOString();

  return {
    origen: "fbib",

    numero_partido:
      idFbib,

    id_partido_fbib:
      idFbib,

    temporada_id:
      temporadaId,

    equipo_id:
      equipo.id,

    fecha,
    hora,

    equipo_local:
      partido.nameLocalTeam ??
      "Equipo local",

    equipo_visitante:
      partido.nameVisitorTeam ??
      "Equipo visitante",

    categoria:
      partido.nameCategorySigned,

    grupo:
      partido.nameGroup,

    jornada:
      partido.numMatchDay,

    competicion:
      partido.nameCompetition,

    // Por defecto utilizamos la
    // ubicación original de FBIB.
    //
    // No se selecciona automáticamente
    // ninguna instalación de Supabase.

    instalacion_id: null,

    estado: "sin_designar",

    excluido: false,

    created_at: ahora,
    updated_at: ahora,
  };
}

// ======================================================
// INSERTAR NUEVOS PARTIDOS
// ======================================================

async function insertarPartidosNuevos(
  partidos: PartidoNuevo[],
): Promise<number> {
  let totalImportados = 0;

  for (
    let indice = 0;
    indice < partidos.length;
    indice += TAMANIO_BLOQUE
  ) {
    const bloque = partidos.slice(
      indice,
      indice + TAMANIO_BLOQUE,
    );

    if (bloque.length === 0) {
      continue;
    }

    const { error } =
      await supabaseServidor
        .from("designaciones_partidos")
        .insert(bloque);

    if (error) {
      throw new Error(
        `Error guardando partidos FBIB: ${error.message}`,
      );
    }

    totalImportados +=
      bloque.length;
  }

  return totalImportados;
}

// ======================================================
// SINCRONIZACIÓN PRINCIPAL
// ======================================================

export async function sincronizarPartidosFbib(
  opciones: OpcionesSincronizacionFbib,
): Promise<ResultadoSincronizacionFbib> {
  const resultado =
    crearResultado();

  const temporadaId =
    convertirTexto(
      opciones.temporadaId,
    );

  if (!temporadaId) {
    throw new Error(
      "La temporada es obligatoria.",
    );
  }

  if (
    !fechaValida(opciones.inicio) ||
    !fechaValida(opciones.fin) ||
    opciones.inicio > opciones.fin
  ) {
    throw new Error(
      "El intervalo de fechas no es válido.",
    );
  }

  // --------------------------------------------------
  // 1. EQUIPOS DESIGNABLES
  // --------------------------------------------------

  const equipos =
    await obtenerEquiposDesignables(
      temporadaId,
    );

  if (equipos.length === 0) {
    resultado.avisos.push(
      "No hay equipos activos configurados como designables con identificador FBIB.",
    );

    return resultado;
  }

  // --------------------------------------------------
  // 2. CONSULTAR PARTIDOS FBIB
  // --------------------------------------------------

  const meses =
    obtenerMeses(
      opciones.inicio,
      opciones.fin,
    );

  const consultas =
    equipos.flatMap(
      (equipo) =>
        meses.map(
          async (mes) => ({
            equipo,

            partidos:
              await obtenerPartidosFbib(
                equipo.idEquipoFbib,
                mes,
              ),
          }),
        ),
    );

  const respuestas =
    await Promise.allSettled(
      consultas,
    );

  // Partidos candidatos a la importación
  // automática en Supabase.
  //
  // Únicamente se importan automáticamente
  // los partidos disputados en Andratx.
  //
  // Los partidos visitantes se consultan
  // directamente desde FBIB en el listado
  // y pueden guardarse manualmente.

  const candidatos = new Map<
    string,
    PartidoNuevo
  >();

  const idsRevisados =
    new Set<string>();

  // --------------------------------------------------
  // 3. VALIDAR CADA PARTIDO
  // --------------------------------------------------

  for (const respuesta of respuestas) {
    if (
      respuesta.status === "rejected"
    ) {
      resultado.erroresConsulta++;

      console.error(
        "[DESIGNACIONES] Error consultando FBIB:",
        respuesta.reason,
      );

      continue;
    }

    const {
      equipo,
      partidos,
    } = respuesta.value;

    for (const partido of partidos) {
      const {
        fecha,
        hora,
      } = obtenerFechaHora(
        partido.matchDay,
      );

      if (
        !fecha ||
        fecha < opciones.inicio ||
        fecha > opciones.fin
      ) {
        continue;
      }

      // Debe participar al menos un
      // equipo configurado como designable.
      //
      // No exigimos que figure como local.

      const participa =
        partido.idLocalTeam ===
          equipo.idEquipoFbib ||
        partido.idVisitorTeam ===
          equipo.idEquipoFbib;

      if (!participa) {
        continue;
      }

      const idFbib =
        partido.idMatch;

      if (!idFbib) {
        resultado.sinIdentificador++;

        continue;
      }

      if (
        idsRevisados.has(idFbib)
      ) {
        continue;
      }

      idsRevisados.add(idFbib);

      resultado.consultados++;

      // ----------------------------------------------
      // CLASIFICACIÓN POR UBICACIÓN
      // ----------------------------------------------

      const codigoPostal =
        normalizarCodigoPostal(
          partido.postalCodeField,
        );

      // Los partidos sin código postal
      // válido no se importan automáticamente.
      //
      // No se excluyen los registros
      // existentes y siguen disponibles
      // en el listado general de partidos.

      if (!codigoPostal) {
        resultado.sinCodigoPostal++;

        continue;
      }

      // Los partidos fuera de Andratx
      // no necesitan importarse de forma
      // automática para aparecer en el panel.
      //
      // Pueden consultarse y guardarse
      // manualmente desde su ficha.
      //
      // Si ya están guardados, conservamos
      // todos sus datos y designaciones.

      if (
        codigoPostal !==
        CODIGO_POSTAL_ANDRATX
      ) {
        resultado.fueraAndratx++;

        continue;
      }

      // ----------------------------------------------
      // PARTIDO EN ANDRATX
      // ----------------------------------------------

      resultado.encontradosAndratx++;

      candidatos.set(
        idFbib,

        prepararPartidoNuevo(
          partido,
          equipo,
          temporadaId,
          idFbib,
          fecha,
          hora,
        ),
      );
    }
  }

  // --------------------------------------------------
  // 4. CONSERVAR PARTIDOS YA GUARDADOS
  // --------------------------------------------------

  // IMPORTANTE:
  //
  // La sincronización ya no excluye partidos
  // por disputarse fuera de Andratx.
  //
  // Tampoco excluye partidos que carezcan
  // de código postal.
  //
  // La ubicación federativa puede ser errónea
  // o haber sido corregida manualmente.
  //
  // No se realizan operaciones UPDATE
  // ni DELETE sobre partidos existentes.

  resultado.excluidosExistentes = 0;

  // --------------------------------------------------
  // 5. COMPROBAR DUPLICADOS
  // --------------------------------------------------

  const idsCandidatos =
    Array.from(
      candidatos.keys(),
    );

  if (idsCandidatos.length > 0) {
    const existentes =
      await obtenerPartidosExistentes(
        temporadaId,
        idsCandidatos,
      );

    resultado.existentes =
      existentes.size;

    // Únicamente preparamos los partidos
    // que todavía no existen en Supabase.
    //
    // Los datos de partidos ya guardados
    // no se sobrescriben con datos FBIB.

    const nuevos = Array.from(
      candidatos.entries(),
    )
      .filter(
        ([id]) =>
          !existentes.has(id),
      )
      .map(
        ([, partido]) =>
          partido,
      );

    // ------------------------------------------------
    // 6. INSERTAR LOS NUEVOS
    // ------------------------------------------------

    resultado.importados =
      await insertarPartidosNuevos(
        nuevos,
      );
  }

  // --------------------------------------------------
  // 7. AVISOS
  // --------------------------------------------------

  if (
    resultado.erroresConsulta > 0
  ) {
    resultado.avisos.push(
      `${resultado.erroresConsulta} consultas FBIB han fallado.`,
    );
  }

  if (
    resultado.sinCodigoPostal > 0
  ) {
    resultado.avisos.push(
      `${resultado.sinCodigoPostal} partidos no tienen código postal válido. ` +
      "Se podrán consultar desde el listado de partidos con ubicación sin confirmar.",
    );
  }

  if (
    resultado.sinIdentificador > 0
  ) {
    resultado.avisos.push(
      `${resultado.sinIdentificador} partidos no tienen identificador FBIB válido.`,
    );
  }

  // Los partidos visitantes no generan
  // ningún aviso de exclusión.
  //
  // Su aparición en el listado es un
  // comportamiento normal del sistema.

  return resultado;
}
