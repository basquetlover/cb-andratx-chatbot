
import { supabaseServidor } from "@servicios/supabase/servidor";
import { obtenerDatosEsbFbib } from "@servicios/fbib/cliente/obtenerDatosEsbFbib";
import { obtenerEscudosEquiposFbib } from "@servicios/fbib/equipos/obtenerEscudosEquiposFbib";

import type {
  PartidoEquipoFbib,
} from "@tipos/FbibEquipoPublico";

/**
 * Fuente única de partidos públicos.
 *
 * FBIB aporta los partidos oficiales.
 * Supabase aporta las correcciones y partidos propios.
 *
 * El modo temporada está pensado para suscripciones ICS.
 * El modo mensual conserva el funcionamiento de la web.
 */

const CODIGO_POSTAL_CASA = "07150";

const TAMANIO_PAGINA = 500;
const TAMANIO_BLOQUE_IDS = 80;

const ESCUDO_CBA = "/favicon.svg";
const ID_CLUB_FBIB = "129";

// Configuración de las consultas por temporada.

const CONCURRENCIA_FBIB = 4;
const REINTENTOS_FBIB = 2;
const ESPERA_REINTENTO_FBIB = 500;

// ======================================================
// TIPOS PÚBLICOS
// ======================================================

type Registro = Record<string, unknown>;

export type OrigenPartidoCombinado =
  | "fbib"
  | "cba";

export type EstadoPartidoPortadaCombinado =
  | "programado"
  | "en-juego"
  | "finalizado"
  | "aplazado";

export type ModoConsultaPartidos =
  | "mensual"
  | "temporada";

export interface EquipoPartidosCombinados {
  id: string;
  nombre: string;
  nombreCorto: string | null;
  idEquipoFbib: string | null;
}

export interface PartidoCombinado
  extends PartidoEquipoFbib {
  origen: OrigenPartidoCombinado;

  idRegistro: string | null;
  numeroPartido: string | null;
  jornadaTexto: string | null;

  // Casa o fuera según la instalación.
  esEnCasa: boolean | null;

  equiposIdsClub: string[];
  equipoIdClub: string | null;

  instalacionId: string | null;

  ubicacion: string | null;
  direccion: string | null;
  localidad: string | null;
  codigoPostal: string | null;

  estadoPortada:
    EstadoPartidoPortadaCombinado;
}

export interface OpcionesPartidosCombinados {
  inicio: string;
  fin: string;

  equipoId?: string | null;

  /**
   * mensual: comportamiento habitual.
   * temporada: consulta completa de cada equipo.
   */
  modoConsulta?: ModoConsultaPartidos;

  /**
   * Permite omitir las consultas adicionales
   * de escudos cuando no son necesarios.
   */
  incluirEscudos?: boolean;
}

export interface ResultadoPartidosCombinados {
  temporadaId: string | null;

  equipos: EquipoPartidosCombinados[];

  partidos: PartidoCombinado[];
}

// ======================================================
// TIPOS INTERNOS
// ======================================================

interface FilaEquipo {
  id: string;

  nombre: string | null;
  nombre_corto: string | null;

  id_equipo_fbib: string | null;
}

interface FilaGuardada {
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

  updated_at: string | null;
}

interface FilaInstalacion {
  id: string;

  nombre: string | null;
  nombre_corto: string | null;

  direccion: string | null;
  localidad: string | null;
}

interface FbibEncontrado {
  datos: Registro;

  equiposIdsClub: Set<string>;
}

interface RespuestaEquipoFbib {
  equipo: EquipoPartidosCombinados;
  filas: unknown[];
}

type CacheEscudos = Map<
  string,
  Promise<{
    local: string | null;
    visitante: string | null;
  }>
>;

// ======================================================
// ERRORES
// ======================================================

export class ErrorConsultaFbibIncompleta
  extends Error {
  constructor(mensaje: string) {
    super(mensaje);

    this.name =
      "ErrorConsultaFbibIncompleta";
  }
}

// ======================================================
// UTILIDADES
// ======================================================

function registro(
  valor: unknown,
): Registro | null {
  return valor !== null &&
    typeof valor === "object" &&
    !Array.isArray(valor)
    ? (valor as Registro)
    : null;
}

function texto(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  return String(valor).trim() || null;
}

function numero(
  valor: unknown,
): number | null {
  if (
    valor === null ||
    valor === undefined ||
    valor === ""
  ) {
    return null;
  }

  const resultado = Number(valor);

  return Number.isFinite(resultado)
    ? resultado
    : null;
}

function coleccion(
  valor: unknown,
): unknown[] {
  if (Array.isArray(valor)) {
    return valor;
  }

  const objeto = registro(valor);

  if (!objeto) {
    return [];
  }

  for (const clave of [
    "matches",
    "data",
    "results",
  ]) {
    const contenido = objeto[clave];

    if (Array.isArray(contenido)) {
      return contenido;
    }

    const anidado = registro(
      contenido,
    );

    if (anidado) {
      return Object.values(anidado);
    }
  }

  return [];
}

/**
 * En el modo temporada no debemos interpretar
 * una respuesta desconocida como una lista vacía.
 */
function coleccionEstricta(
  valor: unknown,
): unknown[] {
  if (Array.isArray(valor)) {
    return valor;
  }

  const objeto = registro(valor);

  if (objeto) {
    for (const clave of [
      "matches",
      "data",
      "results",
    ]) {
      const contenido =
        objeto[clave];

      if (Array.isArray(contenido)) {
        return contenido;
      }

      const anidado =
        registro(contenido);

      if (anidado) {
        const valores =
          Object.values(anidado);

        if (
          valores.every((elemento) => {
            const datos = registro(elemento);

            return Boolean(
              datos &&
              obtenerIdPartidoFbib(datos),
            );
          })
        ) {
          return valores;
        }
      }
    }
  }

  throw new Error(
    "La FBIB ha devuelto una colección de partidos no válida.",
  );
}

function obtenerIdPartidoFbib(
  datos: Registro,
): string | null {
  return (
    texto(datos.idMatch) ??
    texto(datos.idMatchCall) ??
    texto(datos.universallyid)
  );
}

function esperar(
  milisegundos: number,
): Promise<void> {
  return new Promise((resolver) => {
    setTimeout(
      resolver,
      milisegundos,
    );
  });
}

// ======================================================
// CONTROL DE CONCURRENCIA
// ======================================================

async function ejecutarConLimite<T, R>(
  elementos: T[],
  limite: number,
  ejecutar: (
    elemento: T,
    indice: number,
  ) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const resultados:
    PromiseSettledResult<R>[] =
      new Array(elementos.length);

  let siguienteIndice = 0;

  async function trabajador() {
    while (
      siguienteIndice < elementos.length
    ) {
      const indice =
        siguienteIndice++;

      try {
        const valor = await ejecutar(
          elementos[indice]!,
          indice,
        );

        resultados[indice] = {
          status: "fulfilled",
          value: valor,
        };

      } catch (error) {
        resultados[indice] = {
          status: "rejected",
          reason: error,
        };
      }
    }
  }

  const cantidad = Math.min(
    Math.max(1, limite),
    elementos.length,
  );

  await Promise.all(
    Array.from(
      { length: cantidad },
      () => trabajador(),
    ),
  );

  return resultados;
}

// ======================================================
// REINTENTOS FBIB
// ======================================================

async function consultarFbibConReintentos(
  ruta: string,
): Promise<unknown[]> {
  let ultimoError: unknown = null;

  for (
    let intento = 0;
    intento <= REINTENTOS_FBIB;
    intento++
  ) {
    try {
      const respuesta =
        await obtenerDatosEsbFbib(
          ruta,
        );

      const filas =
        coleccionEstricta(respuesta);

      for (const valor of filas) {
        const datos = registro(valor);

        if (
          !datos ||
          !obtenerIdPartidoFbib(datos)
        ) {
          throw new Error(
            "La FBIB ha devuelto un partido sin identificador válido.",
          );
        }
      }

      return filas;

    } catch (error) {
      ultimoError = error;

      if (intento < REINTENTOS_FBIB) {
        const espera =
          ESPERA_REINTENTO_FBIB *
            Math.pow(2, intento) +
          Math.floor(Math.random() * 250);

        console.warn(
          `[PARTIDOS COMBINADOS] Reintentando consulta FBIB (${intento + 1}/${REINTENTOS_FBIB}): ${ruta}`,
        );

        await esperar(espera);
      }
    }
  }

  throw ultimoError instanceof Error
    ? ultimoError
    : new Error(
        "No se ha podido completar la consulta a la FBIB.",
      );
}

// ======================================================
// FECHAS Y HORAS
// ======================================================

function fechaHora(
  valor: unknown,
): {
  fecha: string | null;
  hora: string | null;
} {
  const coincidencia = texto(
    valor,
  )?.match(
    /^(\d{4}-\d{2}-\d{2})(?:[T\s](\d{2}:\d{2}))?/,
  );

  return {
    fecha: coincidencia?.[1] ?? null,
    hora: coincidencia?.[2] ?? null,
  };
}

function horaDb(
  valor: unknown,
): string | null {
  return (
    texto(valor)?.match(
      /^(\d{2}:\d{2})/,
    )?.[1] ?? null
  );
}

function fechaHoraCompleta(
  fecha: string | null,
  hora: string | null,
): string | null {
  if (!fecha) {
    return null;
  }

  return hora
    ? `${fecha}T${hora}:00`
    : fecha;
}

function validarFecha(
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

function mesesEnRango(
  inicio: string,
  fin: string,
): number[] {
  const encontrados = new Set<number>();

  const actual = new Date(
    `${inicio.slice(0, 7)}-01T12:00:00Z`,
  );

  const ultimo = new Date(
    `${fin.slice(0, 7)}-01T12:00:00Z`,
  );

  while (actual <= ultimo) {
    encontrados.add(
      actual.getUTCMonth() + 1,
    );

    actual.setUTCMonth(
      actual.getUTCMonth() + 1,
    );
  }

  return [...encontrados];
}

// ======================================================
// TEXTO E IMÁGENES
// ======================================================

function normalizar(
  valor: unknown,
): string {
  return (texto(valor) ?? "")
    .normalize("NFD")
    .replace(
      /[\u0300-\u036f]/g,
      "",
    )
    .toLowerCase()
    .replace(
      /\s+/g,
      " ",
    )
    .trim();
}

function normalizarImagen(
  valor: unknown,
): string | null {
  const imagen = texto(valor);

  if (!imagen) {
    return null;
  }

  if (
    imagen.startsWith("https://") ||
    imagen.startsWith("data:image/")
  ) {
    return imagen;
  }

  if (imagen.startsWith("http://")) {
    return `https://${imagen.slice(7)}`;
  }

  if (imagen.startsWith("/")) {
    return `https://www.fbib.es${imagen}`;
  }

  if (
    /^[A-Za-z0-9+/]+=*$/.test(
      imagen,
    )
  ) {
    return `data:image/png;base64,${imagen}`;
  }

  return null;
}

// ======================================================
// ESTADO FBIB
// ======================================================

function estadoPortada(
  datos: Registro,
): EstadoPartidoPortadaCombinado {
  const enJuego =
    datos.isLive === true ||
    datos.isLive === 1 ||
    normalizar(datos.isLive) === "true";

  if (enJuego) {
    return "en-juego";
  }

  const informacion = [
    "state",
    "publicMessage",
    "description",
    "observations",
    "typeResult",
  ]
    .map((clave) =>
      normalizar(datos[clave]),
    )
    .join(" ");

  if (
    /aplaz|ajorn|suspend|suspes/.test(
      informacion,
    )
  ) {
    return "aplazado";
  }

  const visible = ![
    false,
    0,
    "false",
    "0",
    "no",
  ].includes(
    datos.resultsVisibles as never,
  );

  const tieneResultado =
    (
      numero(datos.localScore) ??
      numero(datos.localPoints) ??
      numero(datos.resultLocal)
    ) !== null &&
    (
      numero(datos.visitorScore) ??
      numero(datos.visitorPoints) ??
      numero(datos.resultVisitor)
    ) !== null;

  return visible && tieneResultado
    ? "finalizado"
    : "programado";
}

// ======================================================
// INSTALACIONES Y CASA/FUERA
// ======================================================

function obtenerPostalFbib(
  datos: Registro,
): string | null {
  return (
    texto(
      datos.postalCodeField,
    )?.replace(
      /\s+/g,
      "",
    ) ?? null
  );
}

function casaDesdeInstalacion(
  instalacion: FilaInstalacion,
): boolean | null {
  const direccion =
    texto(instalacion.direccion) ?? "";

  const codigo =
    direccion.match(
      /\b\d{5}\b/,
    )?.[0];

  if (codigo) {
    return codigo ===
      CODIGO_POSTAL_CASA;
  }

  const localidad = normalizar(
    instalacion.localidad,
  );

  if (localidad) {
    return (
      localidad === "andratx" ||
      localidad === "07150 andratx"
    );
  }

  const nombre = normalizar(
    `${instalacion.nombre ?? ""} ${
      instalacion.nombre_corto ?? ""
    }`,
  );

  if (
    /\b(es vinyet|palau municipal d.esports d.andratx)\b/.test(
      nombre,
    )
  ) {
    return true;
  }

  return null;
}

function ubicacionFbib(
  datos: Registro,
): string | null {
  const campo = texto(
    datos.nameField,
  );

  const localidad = texto(
    datos.nameTown,
  );

  if (
    campo &&
    localidad &&
    !normalizar(campo).includes(
      normalizar(localidad),
    )
  ) {
    return `${campo} · ${localidad}`;
  }

  return campo ?? localidad;
}

// ======================================================
// IDENTIFICACIÓN DE EQUIPOS CBA
// ======================================================

function idsClubParticipantes(
  datos: Registro,
  equipos: EquipoPartidosCombinados[],
): string[] {
  const ids = new Set([
    texto(datos.idLocalTeam),
    texto(datos.idVisitorTeam),
  ]);

  return equipos
    .filter(
      (equipo) =>
        equipo.idEquipoFbib &&
        ids.has(
          equipo.idEquipoFbib,
        ),
    )
    .map(
      (equipo) => equipo.id,
    );
}

function posicionEquipo(
  idLocal: string | null,
  idVisitante: string | null,
  localNombre: string,
  visitanteNombre: string,
  equipo: EquipoPartidosCombinados | null,
): PartidoEquipoFbib["posicionEquipo"] {
  if (!equipo) {
    return null;
  }

  if (
    equipo.idEquipoFbib &&
    idLocal === equipo.idEquipoFbib
  ) {
    return "local";
  }

  if (
    equipo.idEquipoFbib &&
    idVisitante ===
      equipo.idEquipoFbib
  ) {
    return "visitante";
  }

  const nombre = normalizar(
    equipo.nombre,
  );

  if (
    nombre &&
    normalizar(localNombre) === nombre
  ) {
    return "local";
  }

  if (
    nombre &&
    normalizar(visitanteNombre) ===
      nombre
  ) {
    return "visitante";
  }

  return null;
}

function elegirEquipo(
  ids: string[],
  equiposPorId: Map<
    string,
    EquipoPartidosCombinados
  >,
  equipoSolicitadoId: string | null,
): EquipoPartidosCombinados | null {
  const id =
    equipoSolicitadoId &&
    ids.includes(equipoSolicitadoId)
      ? equipoSolicitadoId
      : ids[0];

  return id
    ? equiposPorId.get(id) ?? null
    : null;
}

// ======================================================
// TEMPORADA Y EQUIPOS
// ======================================================

async function cargarTemporadaYEquipos(
  equipoId: string | null,
): Promise<{
  temporadaId: string | null;
  equipos: EquipoPartidosCombinados[];
}> {
  const temporada =
    await supabaseServidor
      .from("temporadas")
      .select("id")
      .eq("activa", true)
      .limit(1)
      .maybeSingle();

  if (temporada.error) {
    throw new Error(
      `Error consultando la temporada activa: ${temporada.error.message}`,
    );
  }

  const temporadaId = texto(
    temporada.data?.id,
  );

  if (!temporadaId) {
    return {
      temporadaId: null,
      equipos: [],
    };
  }

  let consulta =
    supabaseServidor
      .from("equipos")
      .select(`
        id,
        nombre,
        nombre_corto,
        id_equipo_fbib
      `)
      .eq(
        "temporada_id",
        temporadaId,
      )
      .eq("activo", true);

  if (equipoId) {
    consulta = consulta.eq(
      "id",
      equipoId,
    );
  }

  const resultado = await consulta;

  if (resultado.error) {
    throw new Error(
      `Error consultando los equipos: ${resultado.error.message}`,
    );
  }

  const equipos = (
    (resultado.data ?? []) as FilaEquipo[]
  ).map((fila) => ({
    id: fila.id,

    nombre:
      texto(fila.nombre) ??
      texto(fila.nombre_corto) ??
      "Equipo",

    nombreCorto: texto(
      fila.nombre_corto,
    ),

    idEquipoFbib: texto(
      fila.id_equipo_fbib,
    ),
  }));

  return {
    temporadaId,
    equipos,
  };
}

// ======================================================
// PARTIDOS GUARDADOS POR FECHA
// ======================================================

async function leerGuardadosPorFecha(
  temporadaId: string,
  inicio: string,
  fin: string,
): Promise<FilaGuardada[]> {
  const filas: FilaGuardada[] = [];

  for (
    let desde = 0;
    ;
    desde += TAMANIO_PAGINA
  ) {
    const respuesta =
      await supabaseServidor
        .from("designaciones_partidos")
        .select(`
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
          excluido,
          updated_at
        `)
        .eq(
          "temporada_id",
          temporadaId,
        )
        .gte("fecha", inicio)
        .lte("fecha", fin)
        .order(
          "fecha",
          { ascending: true },
        )
        .order(
          "id",
          { ascending: true },
        )
        .range(
          desde,
          desde + TAMANIO_PAGINA - 1,
        );

    if (respuesta.error) {
      throw new Error(
        `Error consultando partidos guardados: ${respuesta.error.message}`,
      );
    }

    const pagina = (
      respuesta.data ?? []
    ) as FilaGuardada[];

    filas.push(...pagina);

    if (
      pagina.length < TAMANIO_PAGINA
    ) {
      break;
    }
  }

  return filas;
}

// ======================================================
// CORRECCIONES POR ID FBIB
// ======================================================

async function leerGuardadosPorIdsFbib(
  temporadaId: string,
  ids: string[],
): Promise<FilaGuardada[]> {
  const filas: FilaGuardada[] = [];

  for (
    let indice = 0;
    indice < ids.length;
    indice += TAMANIO_BLOQUE_IDS
  ) {
    const bloque = ids.slice(
      indice,
      indice + TAMANIO_BLOQUE_IDS,
    );

    const respuesta =
      await supabaseServidor
        .from("designaciones_partidos")
        .select(`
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
          excluido,
          updated_at
        `)
        .eq(
          "temporada_id",
          temporadaId,
        )
        .eq("origen", "fbib")
        .in(
          "id_partido_fbib",
          bloque,
        );

    if (respuesta.error) {
      throw new Error(
        `Error consultando correcciones FBIB: ${respuesta.error.message}`,
      );
    }

    filas.push(
      ...(
        (respuesta.data ?? []) as
          FilaGuardada[]
      ),
    );
  }

  return filas;
}

// ======================================================
// INCORPORAR PARTIDOS FBIB AL MAPA
// ======================================================

function incorporarPartidosFbib(
  partidos: Map<string, FbibEncontrado>,
  respuesta: RespuestaEquipoFbib,
  permitirSinFecha = false,
): void {
  for (const valor of respuesta.filas) {
    const datos = registro(valor);

    if (!datos) {
      continue;
    }

    const id =
      obtenerIdPartidoFbib(datos);

    const fecha =
      fechaHora(datos.matchDay).fecha;

    if (
      !id ||
      (!fecha && !permitirSinFecha)
    ) {
      continue;
    }

    const participante =
      respuesta.equipo.id;

    const anterior =
      partidos.get(id);

    if (anterior) {
      anterior.equiposIdsClub.add(
        participante,
      );

    } else {
      partidos.set(id, {
        datos,

        equiposIdsClub:
          new Set([participante]),
      });
    }
  }
}

// ======================================================
// CONSULTA FBIB MENSUAL
// ======================================================

async function consultarFbibMensual(
  equipos: EquipoPartidosCombinados[],
  inicio: string,
  fin: string,
): Promise<
  Map<string, FbibEncontrado>
> {
  const meses = mesesEnRango(
    inicio,
    fin,
  );

  const equiposFbib =
    equipos.filter(
      (equipo) =>
        equipo.idEquipoFbib,
    );

  const tareas =
    equiposFbib.flatMap(
      (equipo) =>
        meses.map(
          async (mes) => ({
            equipo,

            filas: coleccion(
              await obtenerDatosEsbFbib(
                `/Match/getByTeamAndMonth/${
                  encodeURIComponent(
                    equipo.idEquipoFbib!,
                  )
                }/${mes}`,
              ),
            ),
          }),
        ),
    );

  const respuestas =
    await Promise.allSettled(
      tareas,
    );

  const partidos = new Map<
    string,
    FbibEncontrado
  >();

  for (
    const respuesta of respuestas
  ) {
    if (
      respuesta.status === "rejected"
    ) {
      console.error(
        "[PARTIDOS COMBINADOS] Consulta FBIB fallida:",
        respuesta.reason,
      );

      continue;
    }

    incorporarPartidosFbib(
      partidos,
      respuesta.value,
    );
  }

  return partidos;
}

// ======================================================
// CONSULTA FBIB POR TEMPORADA
// ======================================================

async function consultarFbibTemporada(
  equipos: EquipoPartidosCombinados[],
): Promise<
  Map<string, FbibEncontrado>
> {
  const tiempoInicio = Date.now();

  // Agrupamos los equipos por identificador FBIB
  // para evitar peticiones duplicadas.

  const equiposPorFbib = new Map<
    string,
    EquipoPartidosCombinados[]
  >();

  for (const equipo of equipos) {
    if (!equipo.idEquipoFbib) {
      continue;
    }

    const grupo =
      equiposPorFbib.get(
        equipo.idEquipoFbib,
      ) ?? [];

    grupo.push(equipo);

    equiposPorFbib.set(
      equipo.idEquipoFbib,
      grupo,
    );
  }

  const consultas =
    [...equiposPorFbib.entries()];

  console.info(
    "[PARTIDOS COMBINADOS] Iniciando consulta por temporada",
    {
      equipos: equipos.length,
      consultasFbib: consultas.length,
      concurrencia: CONCURRENCIA_FBIB,
    },
  );

  const respuestas =
    await ejecutarConLimite(
      consultas,
      CONCURRENCIA_FBIB,

      async ([idFbib, equiposGrupo]) => {
        const ruta =
          `/Match/getByTeamAllSeason/${
            encodeURIComponent(idFbib)
          }`;

        const filas =
          await consultarFbibConReintentos(
            ruta,
          );

        return {
          equipos: equiposGrupo,
          filas,
        };
      },
    );

  const partidos = new Map<
    string,
    FbibEncontrado
  >();

  const equiposFallidos: string[] = [];

  for (
    let indice = 0;
    indice < respuestas.length;
    indice++
  ) {
    const respuesta =
      respuestas[indice]!;

    if (
      respuesta.status === "rejected"
    ) {
      const consulta =
        consultas[indice]!;

      const nombres =
        consulta[1].map(
          (equipo) => equipo.nombre,
        );

      equiposFallidos.push(
        ...nombres,
      );

      console.error(
        "[PARTIDOS COMBINADOS] Consulta de temporada fallida:",
        {
          idEquipoFbib: consulta[0],
          equipos: nombres,
          error: respuesta.reason,
        },
      );

      continue;
    }

    for (
      const equipo of respuesta.value.equipos
    ) {
      incorporarPartidosFbib(
        partidos,
        {
          equipo,
          filas: respuesta.value.filas,
        },

        // Una corrección de Supabase puede aportar
        // fecha a un partido todavía sin programar.
        true,
      );
    }
  }

  // No devolvemos una temporada parcial cuando
  // alguna consulta ha agotado sus reintentos.

  if (equiposFallidos.length > 0) {
    console.error(
      "[PARTIDOS COMBINADOS] Consulta de temporada incompleta",
      {
        equiposFallidos,
        partidosRecuperados: partidos.size,
        duracionMs:
          Date.now() - tiempoInicio,
      },
    );

    throw new ErrorConsultaFbibIncompleta(
      `No se han podido recuperar todos los equipos de la temporada. Equipos afectados: ${equiposFallidos.length}.`,
    );
  }

  console.info(
    "[PARTIDOS COMBINADOS] Consulta de temporada completada",
    {
      consultasFbib: consultas.length,
      partidosRecuperados: partidos.size,
      equiposFallidos: 0,
      duracionMs:
        Date.now() - tiempoInicio,
    },
  );

  return partidos;
}

// ======================================================
// SELECCIONAR MODO DE CONSULTA
// ======================================================

async function consultarFbib(
  equipos: EquipoPartidosCombinados[],
  inicio: string,
  fin: string,
  modo: ModoConsultaPartidos,
): Promise<
  Map<string, FbibEncontrado>
> {
  if (modo === "temporada") {
    return consultarFbibTemporada(
      equipos,
    );
  }

  return consultarFbibMensual(
    equipos,
    inicio,
    fin,
  );
}

// ======================================================
// PARTIDOS MOVIDOS DESDE OTROS MESES
// ======================================================

async function completarFbibDeOtroMes(
  encontrados: Map<
    string,
    FbibEncontrado
  >,
  guardados: FilaGuardada[],
  equiposPorId: Map<
    string,
    EquipoPartidosCombinados
  >,
): Promise<void> {
  const ausentes =
    guardados.filter(
      (fila) =>
        fila.origen === "fbib" &&
        fila.excluido !== true &&
        !!texto(
          fila.id_partido_fbib,
        ) &&
        !encontrados.has(
          texto(
            fila.id_partido_fbib,
          )!,
        ),
    );

  const porEquipo = new Map<
    string,
    Set<string>
  >();

  for (
    const fila of ausentes
  ) {
    const equipo =
      fila.equipo_id
        ? equiposPorId.get(
            fila.equipo_id,
          )
        : null;

    if (
      !equipo?.idEquipoFbib
    ) {
      continue;
    }

    const ids =
      porEquipo.get(
        equipo.id,
      ) ?? new Set<string>();

    ids.add(
      texto(
        fila.id_partido_fbib,
      )!,
    );

    porEquipo.set(
      equipo.id,
      ids,
    );
  }

  await Promise.all(
    [...porEquipo].map(
      async ([
        equipoId,
        ids,
      ]) => {
        const equipo =
          equiposPorId.get(
            equipoId,
          )!;

        try {
          const respuesta =
            await obtenerDatosEsbFbib(
              `/Match/getByTeamAllSeason/${
                encodeURIComponent(
                  equipo.idEquipoFbib!,
                )
              }`,
            );

          for (
            const valor of coleccion(
              respuesta,
            )
          ) {
            const datos =
              registro(valor);

            const id =
              datos
                ? obtenerIdPartidoFbib(
                    datos,
                  )
                : null;

            if (
              !datos ||
              !id ||
              !ids.has(id)
            ) {
              continue;
            }

            const anterior =
              encontrados.get(id);

            if (anterior) {
              anterior.equiposIdsClub.add(
                equipoId,
              );

            } else {
              encontrados.set(
                id,
                {
                  datos,

                  equiposIdsClub:
                    new Set([
                      equipoId,
                    ]),
                },
              );
            }
          }

        } catch (error) {
          console.error(
            `[PARTIDOS COMBINADOS] No se pudo recuperar la temporada FBIB de ${equipoId}:`,
            error,
          );
        }
      },
    ),
  );
}

// ======================================================
// INSTALACIONES DE PARTIDOS GUARDADOS
// ======================================================

async function cargarInstalaciones(
  filas: FilaGuardada[],
): Promise<
  Map<string, FilaInstalacion>
> {
  const ids = [
    ...new Set(
      filas
        .map(
          (fila) =>
            texto(
              fila.instalacion_id,
            ),
        )
        .filter(
          (
            id,
          ): id is string =>
            !!id,
        ),
    ),
  ];

  const instalaciones = new Map<
    string,
    FilaInstalacion
  >();

  for (
    let indice = 0;
    indice < ids.length;
    indice += TAMANIO_BLOQUE_IDS
  ) {
    const respuesta =
      await supabaseServidor
        .from("instalaciones")
        .select(`
          id,
          nombre,
          nombre_corto,
          direccion,
          localidad
        `)
        .in(
          "id",
          ids.slice(
            indice,
            indice + TAMANIO_BLOQUE_IDS,
          ),
        );

    if (respuesta.error) {
      throw new Error(
        `Error consultando instalaciones: ${respuesta.error.message}`,
      );
    }

    for (
      const fila of (
        respuesta.data ?? []
      ) as FilaInstalacion[]
    ) {
      instalaciones.set(
        fila.id,
        fila,
      );
    }
  }

  return instalaciones;
}

// ======================================================
// PRIORIDAD ENTRE REGISTROS GUARDADOS
// ======================================================

function filaMasReciente(
  a: FilaGuardada | undefined,
  b: FilaGuardada,
): FilaGuardada {
  if (!a) {
    return b;
  }

  return (
    (
      texto(b.updated_at) ?? ""
    ) >= (
      texto(a.updated_at) ?? ""
    )
  )
    ? b
    : a;
}

// ======================================================
// CONVERSIÓN UNIFICADA
// ======================================================

async function convertirPartido(
  origen: OrigenPartidoCombinado,
  fbib: FbibEncontrado | null,
  guardado: FilaGuardada | null,

  equipos: EquipoPartidosCombinados[],

  equiposPorId: Map<
    string,
    EquipoPartidosCombinados
  >,

  instalaciones: Map<
    string,
    FilaInstalacion
  >,

  equipoSolicitadoId: string | null,

  escudosCache: CacheEscudos,

  incluirEscudos: boolean,
): Promise<
  PartidoCombinado | null
> {
  const raw =
    fbib?.datos ?? null;

  const idFbib =
    texto(
      guardado?.id_partido_fbib,
    ) ??
    (
      raw
        ? obtenerIdPartidoFbib(raw)
        : null
    );

  // --------------------------------------------------
  // FECHA Y HORA EFECTIVAS
  // --------------------------------------------------

  const fechaFbib =
    fechaHora(
      raw?.matchDay,
    );

  const fecha =
    guardado
      ? texto(
          guardado.fecha,
        )
      : fechaFbib.fecha;

  if (
    !fecha ||
    !validarFecha(fecha)
  ) {
    return null;
  }

  const hora =
    guardado
      ? horaDb(
          guardado.hora,
        )
      : fechaFbib.hora;

  // --------------------------------------------------
  // EQUIPOS
  // --------------------------------------------------

  const idLocal =
    texto(
      raw?.idLocalTeam,
    );

  const idVisitante =
    texto(
      raw?.idVisitorTeam,
    );

  const localNombre =
    texto(
      guardado?.equipo_local,
    ) ??
    texto(
      raw?.nameLocalTeam,
    ) ??
    "Equipo local";

  const visitanteNombre =
    texto(
      guardado?.equipo_visitante,
    ) ??
    texto(
      raw?.nameVisitorTeam,
    ) ??
    "Equipo visitante";

  const ids = new Set(
    fbib?.equiposIdsClub ?? [],
  );

  if (raw) {
    for (
      const id of idsClubParticipantes(
        raw,
        equipos,
      )
    ) {
      ids.add(id);
    }
  }

  if (
    guardado?.equipo_id &&
    equiposPorId.has(
      guardado.equipo_id,
    )
  ) {
    ids.add(
      guardado.equipo_id,
    );
  }

  const equiposIdsClub =
    [...ids];

  if (
    equipoSolicitadoId &&
    !ids.has(
      equipoSolicitadoId,
    )
  ) {
    return null;
  }

  if (
    equiposIdsClub.length === 0
  ) {
    return null;
  }

  const equipo = elegirEquipo(
    equiposIdsClub,
    equiposPorId,
    equipoSolicitadoId,
  );

  // --------------------------------------------------
  // INSTALACIÓN Y CASA/FUERA
  // --------------------------------------------------

  const instalacionId =
    texto(
      guardado?.instalacion_id,
    );

  const instalacion =
    instalacionId
      ? instalaciones.get(
          instalacionId,
        ) ?? null
      : null;

  // La instalación corregida en Supabase prevalece.

  const codigoPostal =
    instalacion
      ? (
          texto(
            instalacion.direccion,
          )?.match(
            /\b\d{5}\b/,
          )?.[0] ?? null
        )
      : raw
        ? obtenerPostalFbib(
            raw,
          )
        : null;

  const esEnCasa =
    instalacion
      ? casaDesdeInstalacion(
          instalacion,
        )
      : raw
        ? (
            codigoPostal
              ? codigoPostal ===
                CODIGO_POSTAL_CASA
              : null
          )
        : null;

  const ubicacion =
    instalacion
      ? (
          texto(
            instalacion.nombre_corto,
          ) ??
          texto(
            instalacion.nombre,
          )
        )
      : raw
        ? ubicacionFbib(raw)
        : null;

  // --------------------------------------------------
  // RESULTADO Y ESTADO
  // --------------------------------------------------

  const puntosLocal =
    numero(
      raw?.localScore,
    ) ??
    numero(
      raw?.localPoints,
    ) ??
    numero(
      raw?.resultLocal,
    );

  const puntosVisitante =
    numero(
      raw?.visitorScore,
    ) ??
    numero(
      raw?.visitorPoints,
    ) ??
    numero(
      raw?.resultVisitor,
    );

  const estadoVisual =
    raw
      ? estadoPortada(raw)
      : "programado";

  const resultado =
    estadoVisual === "finalizado" &&
    puntosLocal !== null &&
    puntosVisitante !== null
      ? {
          local: puntosLocal,
          visitante: puntosVisitante,
        }
      : null;

  // --------------------------------------------------
  // ESCUDOS
  // --------------------------------------------------

  let escudoLocal: string | null = null;

  let escudoVisitante: string | null = null;

  // El calendario ICS no necesita escudos.
  // Evitamos tanto su procesamiento como
  // cualquier petición adicional a la FBIB.

  if (incluirEscudos) {
    escudoLocal =
      normalizarImagen(
        raw?.localClubLogo,
      );

    escudoVisitante =
      normalizarImagen(
        raw?.visitorClubLogo,
      );

    if (
      raw &&
      idLocal &&
      idVisitante &&
      (
        !escudoLocal ||
        !escudoVisitante
      )
    ) {
      const clave =
        `${idLocal}:${idVisitante}`;

      let promesa =
        escudosCache.get(
          clave,
        );

      if (!promesa) {
        promesa =
          obtenerEscudosEquiposFbib(
            idLocal,
            idVisitante,
          );

        escudosCache.set(
          clave,
          promesa,
        );
      }

      const extra =
        await promesa;

      escudoLocal ??=
        extra.local;

      escudoVisitante ??=
        extra.visitante;
    }

    const esClubLocal =
      (
        idLocal &&
        equipos.some(
          (e) =>
            e.idEquipoFbib ===
            idLocal,
        )
      ) ||
      texto(
        raw?.idLocalClub,
      ) === ID_CLUB_FBIB ||
      !!(
        equipo &&
        normalizar(
          localNombre,
        ) === normalizar(
          equipo.nombre,
        )
      );

    const esClubVisitante =
      (
        idVisitante &&
        equipos.some(
          (e) =>
            e.idEquipoFbib ===
            idVisitante,
        )
      ) ||
      texto(
        raw?.idVisitorClub,
      ) === ID_CLUB_FBIB ||
      !!(
        equipo &&
        normalizar(
          visitanteNombre,
        ) === normalizar(
          equipo.nombre,
        )
      );

    if (esClubLocal) {
      escudoLocal ??=
        ESCUDO_CBA;
    }

    if (esClubVisitante) {
      escudoVisitante ??=
        ESCUDO_CBA;
    }
  }

  // --------------------------------------------------
  // IDENTIFICADORES
  // --------------------------------------------------

  const jornadaTexto =
    texto(
      guardado?.jornada,
    ) ??
    texto(
      raw?.numMatchDay,
    );

  const id =
    idFbib
      ? `fbib-${idFbib}`
      : guardado
        ? `cba-${guardado.id}`
        : null;

  if (!id) {
    return null;
  }

  // --------------------------------------------------
  // RESULTADO UNIFICADO
  // --------------------------------------------------

  return {
    id,

    idPartidoFbib: idFbib,

    fecha,
    hora,

    fechaHora:
      fechaHoraCompleta(
        fecha,
        hora,
      ),

    local: {
      id: idLocal,
      nombre: localNombre,
      escudo: escudoLocal,
    },

    visitante: {
      id: idVisitante,
      nombre: visitanteNombre,
      escudo: escudoVisitante,
    },

    resultado,

    estado:
      resultado
        ? "finalizado"
        : "pendiente",

    posicionEquipo:
      posicionEquipo(
        idLocal,
        idVisitante,
        localNombre,
        visitanteNombre,
        equipo,
      ),

    campo: ubicacion,

    categoria:
      texto(
        guardado?.categoria,
      ) ??
      texto(
        raw?.nameCategorySigned,
      ),

    competicion:
      texto(
        guardado?.competicion,
      ) ??
      texto(
        raw?.nameCompetition,
      ),

    grupo:
      texto(
        guardado?.grupo,
      ) ??
      texto(
        raw?.nameGroup,
      ),

    jornada:
      jornadaTexto !== null &&
      /^\d+$/.test(
        jornadaTexto,
      )
        ? Number(
            jornadaTexto,
          )
        : null,

    enlaceFbib:
      idFbib
        ? `https://www.fbib.es/partido/${
            encodeURIComponent(
              idFbib,
            )
          }`
        : null,

    origen,

    idRegistro:
      guardado?.id ?? null,

    numeroPartido:
      texto(
        guardado?.numero_partido,
      ) ??
      idFbib,

    jornadaTexto,

    esEnCasa,

    equiposIdsClub,

    equipoIdClub:
      equipo?.id ?? null,

    instalacionId,

    ubicacion,

    direccion:
      instalacion
        ? texto(
            instalacion.direccion,
          )
        : texto(
            raw?.adressField,
          ),

    localidad:
      instalacion
        ? texto(
            instalacion.localidad,
          )
        : texto(
            raw?.nameTown,
          ),

    codigoPostal,

    estadoPortada:
      estadoVisual,
  };
}

// ======================================================
// FUNCIÓN PRINCIPAL
// ======================================================

export async function obtenerPartidosCombinados(
  opciones: OpcionesPartidosCombinados,
): Promise<ResultadoPartidosCombinados> {
  const tiempoInicio = Date.now();

  const inicio =
    opciones.inicio.trim();

  const fin =
    opciones.fin.trim();

  const equipoSolicitadoId =
    opciones.equipoId?.trim() ||
    null;

  const modoConsulta =
    opciones.modoConsulta ??
    "mensual";

  const incluirEscudos =
    opciones.incluirEscudos ??
    (modoConsulta === "mensual");

  // --------------------------------------------------
  // 1. VALIDACIONES
  // --------------------------------------------------

  if (
    !validarFecha(inicio) ||
    !validarFecha(fin) ||
    inicio > fin
  ) {
    throw new Error(
      "El rango de fechas de partidos no es válido.",
    );
  }

  if (
    equipoSolicitadoId &&
    !/^[0-9a-f]{8}-[0-9a-f-]{27,}$/i.test(
      equipoSolicitadoId,
    )
  ) {
    throw new Error(
      "El identificador del equipo no es válido.",
    );
  }

  if (
    modoConsulta !== "mensual" &&
    modoConsulta !== "temporada"
  ) {
    throw new Error(
      "El modo de consulta de partidos no es válido.",
    );
  }

  // --------------------------------------------------
  // 2. TEMPORADA Y EQUIPOS
  // --------------------------------------------------

  const {
    temporadaId,
    equipos,
  } =
    await cargarTemporadaYEquipos(
      equipoSolicitadoId,
    );

  if (
    !temporadaId ||
    equipos.length === 0
  ) {
    return {
      temporadaId,
      equipos,
      partidos: [],
    };
  }

  const equiposPorId =
    new Map(
      equipos.map(
        (equipo) => [
          equipo.id,
          equipo,
        ],
      ),
    );

  // --------------------------------------------------
  // 3. FBIB + GUARDADOS DEL PERÍODO
  // --------------------------------------------------

  const [
    fbibEncontrados,
    guardadosPorFecha,
  ] = await Promise.all([
    consultarFbib(
      equipos,
      inicio,
      fin,
      modoConsulta,
    ),

    leerGuardadosPorFecha(
      temporadaId,
      inicio,
      fin,
    ),
  ]);

  // --------------------------------------------------
  // 4. CORRECCIONES POR ID FBIB
  // --------------------------------------------------

  // Buscamos las correcciones aunque hayan movido
  // el partido fuera del rango original.

  const guardadosPorId =
    await leerGuardadosPorIdsFbib(
      temporadaId,
      [
        ...fbibEncontrados.keys(),
      ],
    );

  const guardadosMap =
    new Map<
      string,
      FilaGuardada
    >();

  for (
    const fila of [
      ...guardadosPorFecha,
      ...guardadosPorId,
    ]
  ) {
    guardadosMap.set(
      fila.id,

      filaMasReciente(
        guardadosMap.get(
          fila.id,
        ),
        fila,
      ),
    );
  }

  const guardados =
    [
      ...guardadosMap.values(),
    ];

  // --------------------------------------------------
  // 5. FBIB DE PARTIDOS MOVIDOS DE MES
  // --------------------------------------------------

  // Solo es necesario en el modo mensual.
  // En el modo temporada ya hemos consultado
  // todos los partidos de cada equipo.

  if (modoConsulta === "mensual") {
    await completarFbibDeOtroMes(
      fbibEncontrados,
      guardadosPorFecha,
      equiposPorId,
    );
  }

  // --------------------------------------------------
  // 6. MAPA DE CORRECCIONES
  // --------------------------------------------------

  const correcciones =
    new Map<
      string,
      FilaGuardada
    >();

  for (
    const fila of guardados
  ) {
    const id = texto(
      fila.id_partido_fbib,
    );

    if (
      fila.origen === "fbib" &&
      id &&
      fila.excluido !== true
    ) {
      correcciones.set(
        id,

        filaMasReciente(
          correcciones.get(
            id,
          ),
          fila,
        ),
      );
    }
  }

  // --------------------------------------------------
  // 7. INSTALACIONES
  // --------------------------------------------------

  const instalaciones =
    await cargarInstalaciones(
      guardados.filter(
        (fila) =>
          fila.excluido !== true,
      ),
    );

  const cacheEscudos: CacheEscudos =
    new Map();

  // --------------------------------------------------
  // 8. TODOS LOS PARTIDOS FBIB
  // --------------------------------------------------

  const tareas:
    Promise<
      PartidoCombinado | null
    >[] = [];

  for (
    const [
      idFbib,
      partidoFbib,
    ] of fbibEncontrados
  ) {
    tareas.push(
      convertirPartido(
        "fbib",

        partidoFbib,

        correcciones.get(
          idFbib,
        ) ?? null,

        equipos,
        equiposPorId,
        instalaciones,
        equipoSolicitadoId,
        cacheEscudos,
        incluirEscudos,
      ),
    );
  }

  // --------------------------------------------------
  // 9. PARTIDOS CBA Y FBIB GUARDADOS SIN RAW
  // --------------------------------------------------

  for (
    const fila of guardados
  ) {
    if (
      fila.excluido === true ||
      (
        fila.origen !== "fbib" &&
        fila.origen !== "cba"
      )
    ) {
      continue;
    }

    // Evitar duplicados de partidos FBIB.

    if (
      fila.origen === "fbib" &&
      texto(
        fila.id_partido_fbib,
      ) &&
      fbibEncontrados.has(
        texto(
          fila.id_partido_fbib,
        )!,
      )
    ) {
      continue;
    }

    tareas.push(
      convertirPartido(
        fila.origen,

        null,
        fila,

        equipos,
        equiposPorId,
        instalaciones,
        equipoSolicitadoId,
        cacheEscudos,
        incluirEscudos,
      ),
    );
  }

  // --------------------------------------------------
  // 10. FECHA EFECTIVA Y DUPLICADOS
  // --------------------------------------------------

  const resultados =
    await Promise.all(
      tareas,
    );

  const sinDuplicar =
    new Map<
      string,
      PartidoCombinado
    >();

  for (
    const partido of resultados
  ) {
    if (
      partido &&
      partido.fecha &&
      partido.fecha >= inicio &&
      partido.fecha <= fin
    ) {
      sinDuplicar.set(
        partido.id,
        partido,
      );
    }
  }

  // --------------------------------------------------
  // 11. ORDENAR
  // --------------------------------------------------

  const partidos = [
    ...sinDuplicar.values(),
  ].sort(
    (a, b) =>
      (
        a.fechaHora ?? ""
      ).localeCompare(
        b.fechaHora ?? "",
      ) ||
      a.local.nombre.localeCompare(
        b.local.nombre,
        "es",
      ),
  );

  // --------------------------------------------------
  // 12. REGISTRO DE DIAGNÓSTICO
  // --------------------------------------------------

  if (modoConsulta === "temporada") {
    console.info(
      "[PARTIDOS COMBINADOS] Temporada procesada correctamente",
      {
        temporadaId,
        inicio,
        fin,

        equipos: equipos.length,

        partidosFbibRecuperados:
          fbibEncontrados.size,

        registrosGuardados:
          guardados.length,

        correcciones:
          correcciones.size,

        partidosFinales:
          partidos.length,

        partidosCba:
          partidos.filter(
            (partido) =>
              partido.origen === "cba",
          ).length,

        incluirEscudos,

        duracionMs:
          Date.now() - tiempoInicio,
      },
    );
  }

  // --------------------------------------------------
  // 13. RESPUESTA
  // --------------------------------------------------

  return {
    temporadaId,
    equipos,
    partidos,
  };
}
