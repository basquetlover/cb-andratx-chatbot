
import {
  supabaseServidor,
} from "@servicios/supabase/servidor";

import {
  obtenerPartidosCombinados,
  type PartidoCombinado,
  type EquipoPartidosCombinados,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

import type {
  PartidoPeriodoFbibPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface DatosEquipoClub {
  id: string;
  nombre: string | null;
  nombre_corto: string | null;
  categoria: string | null;
  genero: string | null;
  nivel: string | null;
  imagen: string | null;
  id_equipo_fbib: string | null;
}

interface DatosUbicacionPublicacion {
  campo: string;
  pabellon: string | null;
  municipio: string | null;
  localidad: string | null;
  direccion: string | null;
  codigoPostal: string | null;
}

export interface PartidoPeriodoPublicacion
  extends PartidoPeriodoFbibPublicacion {
  id: string;

  origen: "fbib" | "cba";

  idRegistro: string | null;

  idPartidoFbib: string | null;

  categoria: string | null;

  competicion: string | null;

  nivel: string | null;

  grupo: string | null;

  jornada: string | null;

  direccion: string | null;

  localidad: string | null;

  codigoPostal: string | null;

  equipacion: string | null;

  estadoPartido:
    | "partido"
    | "aplazado";

  escudoEquipoLocal: string | null;

  escudoEquipoVisitante: string | null;
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ESCUDO_CLUB =
  "/favicon.svg";

const ENDPOINT_ESCUDO_FBIB =
  "/api/panel/publicaciones/partidos/escudo-fbib";

// ======================================================
// ERRORES
// ======================================================

export class ErrorObtenerPartidosPeriodoPublicacion
  extends Error {
  status: number;

  constructor(
    mensaje: string,
    status = 500,
  ) {
    super(mensaje);

    this.name =
      "ErrorObtenerPartidosPeriodoPublicacion";

    this.status = status;
  }
}

// ======================================================
// UTILIDADES DE TEXTO
// ======================================================

function texto(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  return (
    String(valor)
      .normalize("NFC")
      .replace(/\s+/g, " ")
      .trim() ||
    null
  );
}

function normalizarTexto(
  valor: unknown,
): string {
  return (texto(valor) ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normalizarNombreEquipo(
  valor: unknown,
): string {
  return normalizarTexto(valor)
    .replace(/[.,'’·]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ======================================================
// VALIDAR FECHAS
// ======================================================

function esFechaIsoValida(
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
    fecha.toISOString().slice(0, 10) === valor
  );
}

// ======================================================
// NORMALIZAR HORAS
// ======================================================

function normalizarHora(
  valor: string | null,
): string | null {
  const hora =
    texto(valor);

  if (!hora) {
    return null;
  }

  /*
   * Unificar los formatos de hora
   * recibidos desde las distintas fuentes.
   *
   * 9:30     -> 09:30
   * 09:30    -> 09:30
   * 09:30:00 -> 09:30
   */

  const coincidencia =
    hora.match(
      /^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/,
    );

  if (!coincidencia) {
    return null;
  }

  return (
    `${coincidencia[1].padStart(2, "0")}:` +
    coincidencia[2]
  );
}

// ======================================================
// CARGAR INFORMACIÓN DE LOS EQUIPOS
// ======================================================

async function obtenerDatosEquiposClub(
  temporadaId: string | null,
): Promise<Map<string, DatosEquipoClub>> {
  if (!temporadaId) {
    return new Map();
  }

  const {
    data,
    error,
  } = await supabaseServidor
    .from("equipos")
    .select(`
      id,
      nombre,
      nombre_corto,
      categoria,
      genero,
      nivel,
      imagen,
      id_equipo_fbib
    `)
    .eq(
      "temporada_id",
      temporadaId,
    )
    .eq(
      "activo",
      true,
    );

  if (error) {
    throw new ErrorObtenerPartidosPeriodoPublicacion(
      `No se ha podido obtener la información de los equipos del club: ${error.message}`,

      500,
    );
  }

  const equipos =
    (data ?? []) as DatosEquipoClub[];

  return new Map(
    equipos.map(
      equipo => [
        equipo.id,
        equipo,
      ],
    ),
  );
}

// ======================================================
// IDENTIFICAR EQUIPO DEL CLUB
// ======================================================

function obtenerEquipoClub(
  partido: PartidoCombinado,

  equipos: EquipoPartidosCombinados[],
): EquipoPartidosCombinados | null {
  if (partido.equipoIdClub) {
    const equipo =
      equipos.find(
        elemento =>
          elemento.id === partido.equipoIdClub,
      );

    if (equipo) {
      return equipo;
    }
  }

  const equipoParticipante =
    equipos.find(
      equipo =>
        partido.equiposIdsClub.includes(
          equipo.id,
        ),
    );

  if (equipoParticipante) {
    return equipoParticipante;
  }

  const identificadores = [
    partido.local.id,
    partido.visitante.id,
  ].filter(Boolean);

  const equipoFbib =
    equipos.find(
      equipo =>
        equipo.idEquipoFbib &&
        identificadores.includes(
          equipo.idEquipoFbib,
        ),
    );

  return equipoFbib ?? null;
}

// ======================================================
// IDENTIFICAR POSICIÓN REAL DEL EQUIPO
// ======================================================

function obtenerPosicionEquipoClub(
  partido: PartidoCombinado,

  equipo: EquipoPartidosCombinados | null,
): "local" | "visitante" | null {
  if (equipo?.idEquipoFbib) {
    if (
      partido.local.id === equipo.idEquipoFbib
    ) {
      return "local";
    }

    if (
      partido.visitante.id === equipo.idEquipoFbib
    ) {
      return "visitante";
    }
  }

  if (partido.posicionEquipo) {
    return partido.posicionEquipo;
  }

  if (equipo) {
    const nombres = [
      equipo.nombre,
      equipo.nombreCorto,
    ]
      .map(normalizarNombreEquipo)
      .filter(Boolean);

    const nombreLocal =
      normalizarNombreEquipo(
        partido.local.nombre,
      );

    const nombreVisitante =
      normalizarNombreEquipo(
        partido.visitante.nombre,
      );

    if (
      nombres.includes(nombreLocal) &&
      !nombres.includes(nombreVisitante)
    ) {
      return "local";
    }

    if (
      nombres.includes(nombreVisitante) &&
      !nombres.includes(nombreLocal)
    ) {
      return "visitante";
    }
  }

  // Partidos propios sin identificador FBIB.

  const localAndratx =
    normalizarNombreEquipo(
      partido.local.nombre,
    ).includes("andratx");

  const visitanteAndratx =
    normalizarNombreEquipo(
      partido.visitante.nombre,
    ).includes("andratx");

  if (
    localAndratx &&
    !visitanteAndratx
  ) {
    return "local";
  }

  if (
    visitanteAndratx &&
    !localAndratx
  ) {
    return "visitante";
  }

  return null;
}

// ======================================================
// NORMALIZAR GÉNERO DEL EQUIPO
// ======================================================

function obtenerGenero(
  valor: string | null | undefined,
): string | null {
  const genero =
    normalizarTexto(valor);

  if (!genero) {
    return null;
  }

  if (
    /^(f|fem|femeni|femenino|femenina|female|feminino)$/.test(
      genero,
    )
  ) {
    return "Femení";
  }

  if (
    /^(m|masc|masculi|masculino|masculina|male)$/.test(
      genero,
    )
  ) {
    return "Masculí";
  }

  if (
    /^(mix|mixt|mixta|mixto|mixte|mixed)$/.test(
      genero,
    )
  ) {
    return "Mixt";
  }

  return texto(valor);
}

function categoriaContieneGenero(
  categoria: string,
): boolean {
  const valor =
    normalizarTexto(categoria);

  return /\b(fem|femeni|femenino|femenina|masc|masculi|masculino|masculina|mixt|mixto|mixta|mixte)\b/.test(
    valor,
  );
}

// ======================================================
// NORMALIZAR CATEGORÍA
// ======================================================

function normalizarCategoria(
  valor: string,
): string {
  const categoria =
    texto(valor) ?? "";

  const normalizada =
    normalizarTexto(categoria);

  const equivalencias: Record<
    string,
    string
  > = {
    escoleta: "Escoleta",
    escuela: "Escoleta",

    iniciacion: "Iniciació",
    iniciacio: "Iniciació",

    premini: "Premini",
    "pre mini": "Premini",

    mini: "Mini",
    minibasquet: "Mini",

    infantil: "Infantil",

    cadete: "Cadet",
    cadet: "Cadet",

    junior: "Júnior",

    senior: "Sènior",

    veteranos: "Veterans",
    veterans: "Veterans",
  };

  return (
    equivalencias[normalizada] ??
    categoria
  );
}

function extraerCategoriaDesdeNombre(
  nombre: string | null | undefined,
): string | null {
  const valor =
    normalizarTexto(nombre);

  if (!valor) {
    return null;
  }

  const categorias = [
    {
      patron: /\b(premini|pre mini)\b/,
      nombre: "Premini",
    },
    {
      patron: /\b(mini|minibasquet)\b/,
      nombre: "Mini",
    },
    {
      patron: /\binfantil\b/,
      nombre: "Infantil",
    },
    {
      patron: /\b(cadet|cadete)\b/,
      nombre: "Cadet",
    },
    {
      patron: /\bjunior\b/,
      nombre: "Júnior",
    },
    {
      patron: /\bsenior\b/,
      nombre: "Sènior",
    },
    {
      patron: /\b(iniciacio|iniciacion)\b/,
      nombre: "Iniciació",
    },
    {
      patron: /\b(escoleta|escuela)\b/,
      nombre: "Escoleta",
    },
    {
      patron: /\+40\b/,
      nombre: "+40",
    },
    {
      patron: /\b(veterans|veteranos)\b/,
      nombre: "Veterans",
    },
  ];

  const categoria =
    categorias.find(
      elemento =>
        elemento.patron.test(valor),
    );

  if (!categoria) {
    return null;
  }

  let resultado =
    categoria.nombre;

  if (
    /\b(fem|femeni|femenino|femenina)\b/.test(
      valor,
    )
  ) {
    resultado += " Femení";
  } else if (
    /\b(masc|masculi|masculino|masculina)\b/.test(
      valor,
    )
  ) {
    resultado += " Masculí";
  } else if (
    /\b(mixt|mixta|mixto|mixte)\b/.test(
      valor,
    )
  ) {
    resultado += " Mixt";
  }

  return resultado;
}

// ======================================================
// IDENTIFICAR LETRA DEL EQUIPO
// ======================================================

function obtenerLetraEquipo(
  equipo: DatosEquipoClub | null,

  equipoCombinado:
    | EquipoPartidosCombinados
    | null,
): string | null {
  const nombres = [
    equipo?.nombre_corto,
    equipo?.nombre,
    equipoCombinado?.nombreCorto,
    equipoCombinado?.nombre,
  ];

  for (const nombre of nombres) {
    const valor =
      texto(nombre);

    if (!valor) {
      continue;
    }

    /*
     * Solo detectar letras independientes
     * situadas al final del nombre.
     */

    const coincidencia =
      valor.match(
        /(?:\s|[-–])([A-Z])\s*$/i,
      );

    if (coincidencia) {
      return coincidencia[1].toUpperCase();
    }
  }

  return null;
}

// ======================================================
// OBTENER CATEGORÍA DEL EQUIPO
// ======================================================

function obtenerCategoriaEquipo(
  partido: PartidoCombinado,

  equipo: DatosEquipoClub | null,

  equipoCombinado:
    | EquipoPartidosCombinados
    | null,
): string | null {
  const categoriaRegistrada =
    texto(equipo?.categoria);

  const nombres = [
    equipo?.nombre_corto,
    equipo?.nombre,
    equipoCombinado?.nombreCorto,
    equipoCombinado?.nombre,
  ];

  let categoria =
    categoriaRegistrada
      ? normalizarCategoria(
          categoriaRegistrada,
        )
      : null;

  if (
    categoria &&
    /\b(lliga|liga|copa|competicio|competicion)\b/.test(
      normalizarTexto(categoria),
    )
  ) {
    categoria = null;
  }

  if (!categoria) {
    for (const nombre of nombres) {
      categoria =
        extraerCategoriaDesdeNombre(
          nombre,
        );

      if (categoria) {
        break;
      }
    }
  }

  if (!categoria) {
    categoria =
      extraerCategoriaDesdeNombre(
        partido.categoria,
      );
  }

  if (!categoria) {
    categoria =
      texto(equipo?.nombre_corto) ??
      texto(equipoCombinado?.nombreCorto) ??
      texto(equipo?.nombre) ??
      texto(equipoCombinado?.nombre) ??
      texto(partido.categoria);
  }

  if (!categoria) {
    return null;
  }

  const genero =
    obtenerGenero(
      equipo?.genero,
    );

  if (
    genero &&
    !categoriaContieneGenero(categoria)
  ) {
    categoria += ` ${genero}`;
  }

  const letra =
    obtenerLetraEquipo(
      equipo,
      equipoCombinado,
    );

  if (
    letra &&
    !categoria
      .toUpperCase()
      .endsWith(` ${letra}`)
  ) {
    categoria += ` ${letra}`;
  }

  return categoria;
}

// ======================================================
// OBTENER NIVEL
// ======================================================

function obtenerNivelEquipo(
  equipo: DatosEquipoClub | null,
): string | null {
  const nivel =
    texto(equipo?.nivel);

  if (!nivel) {
    return null;
  }

  if (/^[A-Z]$/i.test(nivel)) {
    return `Nivell ${nivel.toUpperCase()}`;
  }

  return nivel;
}

// ======================================================
// OBTENER ESCUDO RIVAL
// ======================================================

function crearUrlEscudoFbib(
  equipoFbibId: string | null,
): string | null {
  const identificador =
    texto(equipoFbibId);

  if (!identificador) {
    return null;
  }

  if (
    !/^[A-Za-z0-9_-]+$/.test(
      identificador,
    )
  ) {
    return null;
  }

  const parametros =
    new URLSearchParams({
      equipoFbibId: identificador,
    });

  return (
    `${ENDPOINT_ESCUDO_FBIB}?` +
    parametros.toString()
  );
}

function normalizarUrlImagen(
  valor: unknown,
): string | null {
  const imagen =
    texto(valor);

  if (!imagen) {
    return null;
  }

  if (
    imagen.startsWith("https://") ||
    imagen.startsWith("/")
  ) {
    return imagen;
  }

  if (imagen.startsWith("http://")) {
    return imagen.replace(
      /^http:\/\//,
      "https://",
    );
  }

  return null;
}

function obtenerEscudoRival(
  rivalFbibId: string | null,

  escudoOriginal: string | null,

  rivalEsDelClub: boolean,
): string | null {
  if (rivalEsDelClub) {
    return ESCUDO_CLUB;
  }

  // Prioridad al endpoint interno de FBIB.

  const escudoInterno =
    crearUrlEscudoFbib(
      rivalFbibId,
    );

  if (escudoInterno) {
    return escudoInterno;
  }

  return normalizarUrlImagen(
    escudoOriginal,
  );
}

// ======================================================
// NORMALIZACIÓN DE UBICACIONES
// ======================================================

/*
 * Los campos de ubicación pueden llegar
 * con diferentes formatos desde FBIB
 * y desde las instalaciones registradas
 * en la base de datos.
 *
 * Centralizamos su preparación para
 * evitar diferencias artificiales entre
 * las sucesivas importaciones.
 */

// ======================================================
// NORMALIZAR LOCALIDAD
// ======================================================

function normalizarLocalidad(
  valor: unknown,
): string | null {
  const localidad =
    texto(valor);

  if (!localidad) {
    return null;
  }

  /*
   * El código postal dispone de un campo
   * independiente. No debe formar parte
   * del nombre de la localidad.
   *
   * 07150 Andratx  -> Andratx
   * 07150, Andratx -> Andratx
   */

  const resultado =
    localidad
      .replace(
        /^\d{5}(?=$|[\s,·-])[\s,·-]*/,
        "",
      )
      .replace(/\s+/g, " ")
      .trim();

  return resultado || null;
}

// ======================================================
// COMPARAR LOCALIDADES
// ======================================================

function compararLocalidades(
  primera: unknown,

  segunda: unknown,
): boolean {
  const primeraNormalizada =
    normalizarTexto(
      normalizarLocalidad(primera),
    );

  const segundaNormalizada =
    normalizarTexto(
      normalizarLocalidad(segunda),
    );

  return (
    primeraNormalizada.length > 0 &&
    segundaNormalizada.length > 0 &&
    primeraNormalizada === segundaNormalizada
  );
}

// ======================================================
// OBTENER LOCALIDAD
// ======================================================

function obtenerLocalidad(
  partido: PartidoCombinado,
): string | null {
  return normalizarLocalidad(
    partido.localidad,
  );
}

// ======================================================
// LIMPIAR NOMBRE DE LA INSTALACIÓN
// ======================================================

function limpiarNombreInstalacion(
  valor: unknown,

  localidad: string | null,
): string | null {
  const instalacion =
    texto(valor);

  if (!instalacion) {
    return null;
  }

  const partes =
    instalacion
      .split("·")
      .map(
        parte =>
          parte.trim(),
      )
      .filter(Boolean);

  if (partes.length === 0) {
    return null;
  }

  /*
   * Eliminar únicamente las localidades
   * duplicadas al final de la instalación.
   *
   * No se eliminan nombres de pistas,
   * anexos ni otros datos de la instalación.
   */

  while (
    partes.length > 1 &&
    localidad
  ) {
    const ultimaParte =
      partes[partes.length - 1];

    if (
      !compararLocalidades(
        ultimaParte,
        localidad,
      )
    ) {
      break;
    }

    partes.pop();
  }

  return (
    partes.join(" · ").trim() ||
    null
  );
}

// ======================================================
// OBTENER INSTALACIÓN
// ======================================================

function obtenerInstalacion(
  partido: PartidoCombinado,

  localidad: string | null,
): string {
  /*
   * Mantener la prioridad original
   * del servicio de partidos combinados.
   *
   * La ubicación efectiva puede incluir
   * correcciones internas del club.
   */

  const ubicacion =
    limpiarNombreInstalacion(
      partido.ubicacion,
      localidad,
    );

  const campo =
    limpiarNombreInstalacion(
      partido.campo,
      localidad,
    );

  /*
   * Si la ubicación únicamente contiene
   * la localidad, utilizar el campo cuando
   * aporte un nombre de instalación distinto.
   */

  if (
    ubicacion &&
    localidad &&
    compararLocalidades(
      ubicacion,
      localidad,
    ) &&
    campo &&
    !compararLocalidades(
      campo,
      localidad,
    )
  ) {
    return campo;
  }

  /*
   * No utilizar la localidad como si fuera
   * el nombre de una instalación cuando
   * no existe información adicional.
   */

  const instalacion =
    ubicacion ??
    campo ??
    "";

  if (
    localidad &&
    compararLocalidades(
      instalacion,
      localidad,
    )
  ) {
    return "";
  }

  return instalacion;
}

// ======================================================
// OBTENER DIRECCIÓN
// ======================================================

function obtenerDireccion(
  partido: PartidoCombinado,
): string | null {
  /*
   * Conservar la dirección original.
   *
   * Solo eliminar espacios innecesarios,
   * sin modificar números ni nombres.
   */

  return texto(
    partido.direccion,
  );
}

// ======================================================
// OBTENER CÓDIGO POSTAL
// ======================================================

function obtenerCodigoPostal(
  partido: PartidoCombinado,
): string | null {
  const codigoPostal =
    texto(partido.codigoPostal);

  /*
   * Prioridad al código postal recibido
   * explícitamente desde el servicio.
   */

  if (codigoPostal) {
    if (/^\d{4,5}$/.test(codigoPostal)) {
      return codigoPostal.padStart(
        5,
        "0",
      );
    }

    const coincidencia =
      codigoPostal.match(
        /\b\d{5}\b/,
      );

    if (coincidencia) {
      return coincidencia[0];
    }
  }

  /*
   * Si la localidad incluye el código
   * postal, recuperarlo antes de limpiar
   * el nombre de la población.
   */

  const localidad =
    texto(partido.localidad) ?? "";

  const codigoEnLocalidad =
    localidad.match(
      /^\d{5}(?=$|[\s,·-])/,
    )?.[0];

  if (codigoEnLocalidad) {
    return codigoEnLocalidad;
  }

  const direccion =
    texto(partido.direccion) ?? "";

  return (
    direccion.match(
      /\b\d{5}\b/,
    )?.[0] ??
    null
  );
}

// ======================================================
// OBTENER DATOS COMPLETOS DE UBICACIÓN
// ======================================================

function obtenerDatosUbicacion(
  partido: PartidoCombinado,
): DatosUbicacionPublicacion {
  const localidad =
    obtenerLocalidad(
      partido,
    );

  const campo =
    obtenerInstalacion(
      partido,
      localidad,
    );

  const direccion =
    obtenerDireccion(
      partido,
    );

  const codigoPostal =
    obtenerCodigoPostal(
      partido,
    );

  /*
   * Los campos equivalentes deben
   * contener siempre la misma información.
   *
   * Se mantienen ambos nombres por
   * compatibilidad con los tipos y
   * publicaciones existentes.
   */

  return {
    campo,

    pabellon:
      campo || null,

    municipio:
      localidad,

    localidad,

    direccion,

    codigoPostal,
  };
}

// ======================================================
// CONVERTIR PARTIDO COMBINADO
// ======================================================

function convertirPartido(
  partido: PartidoCombinado,

  equipos: EquipoPartidosCombinados[],

  datosEquipos: Map<
    string,
    DatosEquipoClub
  >,
): PartidoPeriodoPublicacion | null {
  if (!partido.fecha) {
    return null;
  }

  // --------------------------------------------------
  // EQUIPO DEL CLUB
  // --------------------------------------------------

  const equipoCombinado =
    obtenerEquipoClub(
      partido,
      equipos,
    );

  const equipoId =
    equipoCombinado?.id ??
    partido.equipoIdClub ??
    "";

  const equipo =
    equipoId
      ? datosEquipos.get(equipoId) ??
        null
      : null;

  // --------------------------------------------------
  // POSICIÓN REAL EN EL ENCUENTRO
  // --------------------------------------------------

  const posicion =
    obtenerPosicionEquipoClub(
      partido,
      equipoCombinado,
    );

  if (!posicion) {
    console.warn(
      `[PUBLICACIONES] No se ha podido identificar el equipo del club en el partido ${partido.id}.`,
    );

    return null;
  }

  const datosEquipoClub =
    posicion === "local"
      ? partido.local
      : partido.visitante;

  const datosEquipoRival =
    posicion === "local"
      ? partido.visitante
      : partido.local;

  const equipoFbibId =
    texto(equipo?.id_equipo_fbib) ??
    equipoCombinado?.idEquipoFbib ??
    datosEquipoClub.id ??
    "";

  const rivalFbibId =
    texto(datosEquipoRival.id);

  // --------------------------------------------------
  // NOMBRES DE LOS EQUIPOS
  // --------------------------------------------------

  const nombreEquipo =
    texto(equipo?.nombre) ??
    texto(equipoCombinado?.nombre) ??
    texto(datosEquipoClub.nombre) ??
    "C.B. Andratx";

  const nombreRival =
    texto(datosEquipoRival.nombre) ??
    "Rival pendiente";

  // --------------------------------------------------
  // ESCUDOS
  // --------------------------------------------------

  const rivalEsDelClub =
    Boolean(
      rivalFbibId &&
      equipos.some(
        elemento =>
          elemento.idEquipoFbib === rivalFbibId,
      ),
    );

  const escudoEquipoClub =
    ESCUDO_CLUB;

  const logoRival =
    obtenerEscudoRival(
      rivalFbibId,
      datosEquipoRival.escudo,
      rivalEsDelClub,
    );

  // --------------------------------------------------
  // CASA O FUERA
  // --------------------------------------------------

  /*
   * Mantener el criterio original
   * del sistema de publicaciones.
   *
   * La instalación determina si el
   * partido se considera en casa.
   *
   * Si no se conoce, se utiliza la
   * posición real del equipo.
   */

  const local =
    partido.esEnCasa ??
    (posicion === "local");

  const escudoEquipoLocal =
    local
      ? escudoEquipoClub
      : logoRival;

  const escudoEquipoVisitante =
    local
      ? logoRival
      : escudoEquipoClub;

  // --------------------------------------------------
  // CATEGORÍA Y COMPETICIÓN
  // --------------------------------------------------

  const categoria =
    obtenerCategoriaEquipo(
      partido,
      equipo,
      equipoCombinado,
    );

  const nivel =
    obtenerNivelEquipo(
      equipo,
    );

  const competicion =
    texto(partido.competicion) ??
    (
      /\b(lliga|liga|copa|competicion)\b/.test(
        normalizarTexto(partido.categoria),
      )
        ? texto(partido.categoria)
        : null
    );

  const grupo =
    texto(partido.grupo);

  const jornada =
    texto(partido.jornadaTexto) ??
    texto(partido.jornada);

  // --------------------------------------------------
  // INSTALACIÓN Y DIRECCIÓN
  // --------------------------------------------------

  const ubicacion =
    obtenerDatosUbicacion(
      partido,
    );

  // --------------------------------------------------
  // ESTADO DEL PARTIDO
  // --------------------------------------------------

  const estadoPartido =
    partido.estadoPortada === "aplazado"
      ? "aplazado"
      : "partido";

  // --------------------------------------------------
  // IDENTIFICADORES
  // --------------------------------------------------

  const idPartidoFbib =
    partido.origen === "fbib"
      ? texto(partido.idPartidoFbib)
      : null;

  const idRegistro =
    texto(partido.idRegistro);

  const identificador =
    idPartidoFbib ??
    idRegistro ??
    partido.id.replace(
      /^(fbib|cba)-/,
      "",
    );

  // --------------------------------------------------
  // RESULTADO
  // --------------------------------------------------

  return {
    id:
      identificador,

    origen:
      partido.origen,

    idRegistro,

    idPartidoFbib,

    partidoFbibId:
      idPartidoFbib ??
      identificador,

    equipoId,

    equipoFbibId,

    imagenEquipo:
      escudoEquipoClub,

    nombreEquipo,

    rivalFbibId,

    nombreRival,

    logoRival,

    escudoEquipoLocal,

    escudoEquipoVisitante,

    categoria,

    competicion,

    nivel,

    grupo,

    jornada,

    fecha:
      partido.fecha,

    hora:
      normalizarHora(
        partido.hora,
      ),

    // Ubicación normalizada.

    campo:
      ubicacion.campo,

    pabellon:
      ubicacion.pabellon,

    municipio:
      ubicacion.municipio,

    direccion:
      ubicacion.direccion,

    localidad:
      ubicacion.localidad,

    codigoPostal:
      ubicacion.codigoPostal,

    local,

    equipacion:
      null,

    estadoPartido,
  };
}

// ======================================================
// ELIMINAR DUPLICADOS
// ======================================================

function eliminarDuplicados(
  partidos: PartidoPeriodoPublicacion[],
): PartidoPeriodoPublicacion[] {
  const encontrados =
    new Map<
      string,
      PartidoPeriodoPublicacion
    >();

  for (const partido of partidos) {
    const clave =
      partido.origen === "fbib"
        ? `fbib-${partido.idPartidoFbib ?? partido.id}`
        : `cba-${partido.idRegistro ?? partido.id}`;

    if (!encontrados.has(clave)) {
      encontrados.set(
        clave,
        partido,
      );
    }
  }

  return [
    ...encontrados.values(),
  ];
}

// ======================================================
// ORDENAR PARTIDOS
// ======================================================

function ordenarPartidos(
  partidos: PartidoPeriodoPublicacion[],
): PartidoPeriodoPublicacion[] {
  return [...partidos].sort(
    (primero, segundo) => {
      const fechaPrimero =
        `${primero.fecha}T${primero.hora ?? "23:59"}`;

      const fechaSegundo =
        `${segundo.fecha}T${segundo.hora ?? "23:59"}`;

      return (
        fechaPrimero.localeCompare(
          fechaSegundo,
        ) ||

        primero.nombreEquipo.localeCompare(
          segundo.nombreEquipo,
          "es",
        )
      );
    },
  );
}

// ======================================================
// FUNCIÓN PRINCIPAL
// ======================================================

export async function obtenerPartidosPeriodoPublicacion(
  fechaInicio: string,

  fechaFin: string,
): Promise<PartidoPeriodoPublicacion[]> {
  const inicio =
    fechaInicio.trim();

  const fin =
    fechaFin.trim();

  // --------------------------------------------------
  // 1. VALIDAR PERIODO
  // --------------------------------------------------

  if (
    !esFechaIsoValida(inicio) ||
    !esFechaIsoValida(fin)
  ) {
    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "El periodo seleccionado no es válido.",

      400,
    );
  }

  if (fin < inicio) {
    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "La fecha final no puede ser anterior a la inicial.",

      400,
    );
  }

  try {
    // ------------------------------------------------
    // 2. CARGAR PARTIDOS COMBINADOS
    // ------------------------------------------------

    const resultado =
      await obtenerPartidosCombinados({
        inicio,
        fin,
      });

    if (
      resultado.partidos.length === 0
    ) {
      return [];
    }

    // ------------------------------------------------
    // 3. CARGAR INFORMACIÓN DE LOS EQUIPOS
    // ------------------------------------------------

    const datosEquipos =
      await obtenerDatosEquiposClub(
        resultado.temporadaId,
      );

    // ------------------------------------------------
    // 4. CONVERTIR AL FORMATO DE PUBLICACIONES
    // ------------------------------------------------

    const partidos =
      resultado.partidos
        .map(
          partido =>
            convertirPartido(
              partido,
              resultado.equipos,
              datosEquipos,
            ),
        )
        .filter(
          (
            partido,
          ): partido is PartidoPeriodoPublicacion =>
            partido !== null,
        );

    // ------------------------------------------------
    // 5. FILTRAR PERIODO EFECTIVO
    // ------------------------------------------------

    const partidosPeriodo =
      partidos.filter(
        partido =>
          partido.fecha >= inicio &&
          partido.fecha <= fin,
      );

    // ------------------------------------------------
    // 6. ELIMINAR DUPLICADOS Y ORDENAR
    // ------------------------------------------------

    return ordenarPartidos(
      eliminarDuplicados(
        partidosPeriodo,
      ),
    );
  } catch (error) {
    if (
      error instanceof
      ErrorObtenerPartidosPeriodoPublicacion
    ) {
      throw error;
    }

    console.error(
      "[PUBLICACIONES] Error importando los partidos del periodo:",

      error,
    );

    throw new ErrorObtenerPartidosPeriodoPublicacion(
      "No se han podido importar los partidos de FBIB y del club.",

      502,
    );
  }
}
