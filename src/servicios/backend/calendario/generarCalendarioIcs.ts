
import type {
  PartidoCombinado,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const DOMINIO = "cbandratx.es";

const URL_WEB = `https://${DOMINIO}`;

const URL_CALENDARIO =
  `${URL_WEB}/calendario`;

const URL_SUSCRIPCIONES =
  `${URL_CALENDARIO}/suscripciones`;

const ZONA_HORARIA = "Europe/Madrid";

const NOMBRE_CALENDARIO =
  "C.B. Andratx · Partidos";

// Duración orientativa de cada partido.

const DURACION_PARTIDO_MINUTOS = 90;

// Colores de los partidos.

const COLOR_PARTIDO_LOCAL = "dodgerblue";

const COLOR_PARTIDO_VISITANTE = "gold";

const CODIFICADOR = new TextEncoder();

const FORMATEADOR_MADRID =
  new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_HORARIA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

// ======================================================
// TIPOS
// ======================================================

export interface OpcionesCalendarioIcs {
  partidos: PartidoCombinado[];

  nombre?: string;

  descripcion?: string;

  generadoEn?: Date;

  duracionPartidoMinutos?: number;
}

// ======================================================
// UTILIDADES DEL FORMATO ICS
// ======================================================

function escaparTexto(
  valor: string,
): string {
  return valor
    .replace(
      /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g,
      "",
    )
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Divide las líneas largas respetando
 * el límite de 75 bytes del formato ICS.
 *
 * Se cuentan bytes UTF-8, no caracteres.
 */
function plegarLinea(
  linea: string,
): string {
  const partes: string[] = [];

  let fragmento = "";
  let bytes = 0;

  for (const caracter of linea) {
    const longitud =
      CODIFICADOR.encode(
        caracter,
      ).length;

    if (bytes + longitud > 75) {
      partes.push(fragmento);

      fragmento = " ";
      bytes = 1;
    }

    fragmento += caracter;
    bytes += longitud;
  }

  partes.push(fragmento);

  return partes.join("\r\n");
}

// ======================================================
// FECHAS
// ======================================================

function convertirFechaIcs(
  fecha: string,
): string {
  return fecha.replace(/-/g, "");
}

function convertirFechaUtcIcs(
  fecha: Date,
): string {
  return fecha
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function validarFecha(
  fecha: string | null | undefined,
): fecha is string {
  if (
    !fecha ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return false;
  }

  const valor = new Date(
    `${fecha}T00:00:00Z`,
  );

  return (
    Number.isFinite(valor.getTime()) &&
    valor.toISOString().slice(0, 10) ===
      fecha
  );
}

function normalizarHora(
  hora: string | null | undefined,
): string | null {
  if (!hora) {
    return null;
  }

  const coincidencia = hora
    .trim()
    .match(
      /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/,
    );

  if (!coincidencia) {
    return null;
  }

  const horas =
    Number(coincidencia[1]);

  const minutos =
    Number(coincidencia[2]);

  const segundos =
    Number(coincidencia[3] ?? 0);

  if (
    horas > 23 ||
    minutos > 59 ||
    segundos > 59
  ) {
    return null;
  }

  return [
    String(horas).padStart(2, "0"),

    String(minutos).padStart(2, "0"),

    String(segundos).padStart(2, "0"),
  ].join(":");
}

function obtenerFechaSiguiente(
  fecha: string,
): string {
  const resultado = new Date(
    `${fecha}T00:00:00Z`,
  );

  resultado.setUTCDate(
    resultado.getUTCDate() + 1,
  );

  return resultado
    .toISOString()
    .slice(0, 10);
}

// ======================================================
// CONVERSIÓN DE EUROPE/MADRID A UTC
// ======================================================

/**
 * Obtiene la diferencia entre la hora de Madrid
 * y la hora UTC para una fecha determinada.
 *
 * Tiene en cuenta los cambios de horario.
 */
function obtenerDesfaseMadrid(
  fecha: Date,
): number {
  const partes =
    FORMATEADOR_MADRID.formatToParts(
      fecha,
    );

  const valores = Object.fromEntries(
    partes.map((parte) => [
      parte.type,
      parte.value,
    ]),
  );

  const fechaRepresentada = Date.UTC(
    Number(valores.year),

    Number(valores.month) - 1,

    Number(valores.day),

    Number(valores.hour),

    Number(valores.minute),

    Number(valores.second),
  );

  const fechaOriginal =
    Math.floor(
      fecha.getTime() / 1000,
    ) * 1000;

  return (
    fechaRepresentada -
    fechaOriginal
  );
}

/**
 * Convierte la hora local del partido a UTC.
 * No depende de la zona horaria del servidor.
 */
function convertirMadridAUtc(
  fecha: string,
  hora: string,
): Date {
  const fechaLocal = new Date(
    `${fecha}T${hora}Z`,
  );

  if (
    !Number.isFinite(
      fechaLocal.getTime(),
    )
  ) {
    throw new Error(
      `Fecha u hora de partido no válida: ${fecha} ${hora}`,
    );
  }

  const instanteLocal =
    fechaLocal.getTime();

  const desfases = [
    ...new Set([
      obtenerDesfaseMadrid(
        new Date(
          instanteLocal -
          86400000,
        ),
      ),

      obtenerDesfaseMadrid(
        fechaLocal,
      ),

      obtenerDesfaseMadrid(
        new Date(
          instanteLocal +
          86400000,
        ),
      ),
    ]),
  ];

  const candidatos = desfases
    .map(
      (desfase) =>
        new Date(
          instanteLocal - desfase,
        ),
    )
    .filter(
      (candidato) =>
        candidato.getTime() +
          obtenerDesfaseMadrid(
            candidato,
          ) === instanteLocal,
    )
    .sort(
      (a, b) =>
        a.getTime() - b.getTime(),
    );

  if (candidatos.length === 0) {
    throw new Error(
      `La hora local ${fecha} ${hora} no existe en ${ZONA_HORARIA}.`,
    );
  }

  // Si una hora se repite durante el cambio
  // de horario, utilizamos la primera.

  return candidatos[0]!;
}

function sumarMinutos(
  fecha: Date,
  minutos: number,
): Date {
  return new Date(
    fecha.getTime() +
      minutos * 60 * 1000,
  );
}

// ======================================================
// IDENTIFICACIÓN DEL PARTIDO
// ======================================================

/**
 * El UID permanece igual aunque se modifique
 * la fecha, la hora o la instalación.
 */
function obtenerUid(
  partido: PartidoCombinado,
): string {
  return `${partido.id}@${DOMINIO}`;
}

function obtenerTitulo(
  partido: PartidoCombinado,
): string {
  const indicador =
    partido.esEnCasa === true
      ? "🔵 "
      : partido.esEnCasa === false
        ? "🟡 "
        : "";

  const estado =
    partido.estadoPortada === "aplazado"
      ? "[APLAZADO] "
      : "";

  return (
    `${indicador}${estado}` +
    `${partido.local.nombre} – ${partido.visitante.nombre}`
  );
}

function obtenerUbicacion(
  partido: PartidoCombinado,
): string | null {
  const valores = [
    partido.ubicacion ??
      partido.campo,

    partido.direccion,

    partido.localidad,
  ]
    .filter(
      (valor): valor is string =>
        typeof valor === "string" &&
        valor.trim().length > 0,
    )
    .map(
      (valor) => valor.trim(),
    );

  const ubicacion = [
    ...new Set(valores),
  ].join(", ");

  return ubicacion || null;
}

// ======================================================
// COLOR DEL PARTIDO
// ======================================================

/**
 * Asigna el color según la ubicación efectiva
 * del partido, utilizando el mismo criterio
 * que la descripción del evento.
 *
 * Casa: azul.
 * Fuera: amarillo.
 *
 * Si no conocemos la ubicación, no enviamos
 * ninguna propiedad de color.
 */
function obtenerColorPartido(
  partido: PartidoCombinado,
): string | null {
  if (partido.esEnCasa === true) {
    return COLOR_PARTIDO_LOCAL;
  }

  if (partido.esEnCasa === false) {
    return COLOR_PARTIDO_VISITANTE;
  }

  return null;
}

// ======================================================
// DESCRIPCIÓN DEL EVENTO
// ======================================================

function obtenerDescripcion(
  partido: PartidoCombinado,
  duracionMinutos: number,
): string {
  const lineas: string[] = [
    "Calendario oficial del C.B. Andratx",
    "",
  ];

  if (partido.categoria) {
    lineas.push(
      `Categoría: ${partido.categoria}`,
    );
  }

  if (partido.competicion) {
    lineas.push(
      `Competición: ${partido.competicion}`,
    );
  }

  if (partido.grupo) {
    lineas.push(
      `Grupo: ${partido.grupo}`,
    );
  }

  if (partido.jornadaTexto) {
    const jornada =
      partido.jornadaTexto.trim();

    lineas.push(
      /^(jornada|j\.)/i.test(jornada)
        ? jornada
        : `Jornada: ${jornada}`,
    );

  } else if (
    typeof partido.jornada === "number"
  ) {
    lineas.push(
      `Jornada: ${partido.jornada}`,
    );
  }

  if (partido.numeroPartido) {
    lineas.push(
      `Número de partido: ${partido.numeroPartido}`,
    );
  }

  if (partido.esEnCasa === true) {
    lineas.push(
      "Partido en casa",
    );

  } else if (
    partido.esEnCasa === false
  ) {
    lineas.push(
      "Partido fuera de casa",
    );
  }

  if (
    partido.estadoPortada === "aplazado"
  ) {
    lineas.push(
      "",
      "ESTADO: Partido aplazado.",
      "Consulta la web del club para conocer la nueva programación.",
    );
  }

  const hora =
    normalizarHora(partido.hora);

  if (!hora) {
    lineas.push(
      "",
      "Horario pendiente de confirmar.",
    );

  } else {
    lineas.push(
      "",
      `Duración orientativa: ${duracionMinutos} minutos.`,
      "La hora de finalización es estimada.",
    );
  }

  if (partido.resultado) {
    lineas.push(
      "",
      `Resultado: ${partido.resultado.local} – ${partido.resultado.visitante}`,
    );
  }

  if (partido.enlaceFbib) {
    lineas.push(
      "",
      "Ficha oficial del partido:",
      partido.enlaceFbib,
    );
  }

  lineas.push(
    "",
    "CALENDARIO OFICIAL",
    URL_CALENDARIO,

    "",
    "Este evento se actualiza automáticamente mediante una suscripción.",

    "Los cambios pueden tardar en aparecer. Para modificaciones de última hora, consulta siempre la web del club.",

    "",
    "INFORMACIÓN Y CANCELACIÓN DE LA SUSCRIPCIÓN",
    URL_SUSCRIPCIONES,
  );

  return lineas.join("\n");
}

// ======================================================
// GENERACIÓN DE EVENTOS
// ======================================================

function generarEvento(
  partido: PartidoCombinado,
  generadoEn: Date,
  duracionMinutos: number,
): string[] {
  if (!validarFecha(partido.fecha)) {
    throw new Error(
      `El partido ${partido.id} no tiene una fecha válida.`,
    );
  }

  const fecha =
    convertirFechaIcs(
      partido.fecha,
    );

  const hora =
    normalizarHora(
      partido.hora,
    );

  const titulo =
    obtenerTitulo(partido);

  const ubicacion =
    obtenerUbicacion(partido);

  const descripcion =
    obtenerDescripcion(
      partido,
      duracionMinutos,
    );

  const color =
    obtenerColorPartido(
      partido,
    );

  const lineas: string[] = [
    "BEGIN:VEVENT",

    `UID:${escaparTexto(
      obtenerUid(partido),
    )}`,

    `DTSTAMP:${convertirFechaUtcIcs(
      generadoEn,
    )}`,

    `SUMMARY:${escaparTexto(
      titulo,
    )}`,
  ];

  // --------------------------------------------------
  // FECHA Y HORA
  // --------------------------------------------------

  if (hora) {
    const inicioUtc =
      convertirMadridAUtc(
        partido.fecha,
        hora,
      );

    const finUtc =
      sumarMinutos(
        inicioUtc,
        duracionMinutos,
      );

    lineas.push(
      `DTSTART:${convertirFechaUtcIcs(
        inicioUtc,
      )}`,

      `DTEND:${convertirFechaUtcIcs(
        finUtc,
      )}`,
    );

  } else {
    // Si no conocemos la hora,
    // se muestra como evento de día completo.

    const fechaFin =
      convertirFechaIcs(
        obtenerFechaSiguiente(
          partido.fecha,
        ),
      );

    lineas.push(
      `DTSTART;VALUE=DATE:${fecha}`,

      `DTEND;VALUE=DATE:${fechaFin}`,
    );
  }

  // --------------------------------------------------
  // UBICACIÓN
  // --------------------------------------------------

  if (ubicacion) {
    lineas.push(
      `LOCATION:${escaparTexto(
        ubicacion,
      )}`,
    );
  }

  // --------------------------------------------------
  // DESCRIPCIÓN
  // --------------------------------------------------

  lineas.push(
    `DESCRIPTION:${escaparTexto(
      descripcion,
    )}`,
  );

  // --------------------------------------------------
  // ESTADO DEL PARTIDO
  // --------------------------------------------------

  if (
    partido.estadoPortada === "aplazado" ||
    !hora
  ) {
    lineas.push(
      "STATUS:TENTATIVE",
    );

  } else {
    lineas.push(
      "STATUS:CONFIRMED",
    );
  }

  // --------------------------------------------------
  // DISPONIBILIDAD Y PRIVACIDAD
  // --------------------------------------------------

  lineas.push(
    "TRANSP:TRANSPARENT",

    "CLASS:PUBLIC",
  );

  // --------------------------------------------------
  // CATEGORÍA
  // --------------------------------------------------

  if (partido.categoria) {
    lineas.push(
      `CATEGORIES:${escaparTexto(
        partido.categoria,
      )}`,
    );
  }

  // --------------------------------------------------
  // COLOR DEL EVENTO
  // --------------------------------------------------

  // Solo se asigna un color si sabemos
  // si el partido es en casa o fuera.

  if (color !== null) {
    lineas.push(
      `COLOR:${color}`,
    );
  }

  // --------------------------------------------------
  // ENLACE OFICIAL
  // --------------------------------------------------

  lineas.push(
    `URL:${URL_CALENDARIO}`,
  );

  // --------------------------------------------------
  // CIERRE DEL EVENTO
  // --------------------------------------------------

  lineas.push(
    "END:VEVENT",
  );

  return lineas;
}

// ======================================================
// FUNCIÓN PRINCIPAL
// ======================================================

export function generarCalendarioIcs(
  opciones: OpcionesCalendarioIcs,
): string {
  const {
    partidos,

    nombre = NOMBRE_CALENDARIO,

    descripcion =
      "Calendario oficial de partidos del C.B. Andratx",

    generadoEn = new Date(),

    duracionPartidoMinutos =
      DURACION_PARTIDO_MINUTOS,

  } = opciones;

  // --------------------------------------------------
  // VALIDAR CONFIGURACIÓN
  // --------------------------------------------------

  if (
    !Number.isFinite(
      generadoEn.getTime(),
    )
  ) {
    throw new Error(
      "La fecha de generación del calendario no es válida.",
    );
  }

  if (
    !Number.isInteger(
      duracionPartidoMinutos,
    ) ||
    duracionPartidoMinutos <= 0 ||
    duracionPartidoMinutos > 1440
  ) {
    throw new Error(
      "La duración de los partidos no es válida.",
    );
  }

  // --------------------------------------------------
  // CABECERA DEL CALENDARIO
  // --------------------------------------------------

  const lineas: string[] = [
    "BEGIN:VCALENDAR",

    "VERSION:2.0",

    "PRODID:-//CB Andratx//Calendario Oficial//ES",

    "CALSCALE:GREGORIAN",

    `NAME:${escaparTexto(nombre)}`,

    `X-WR-CALNAME:${escaparTexto(nombre)}`,

    `DESCRIPTION:${escaparTexto(
      descripcion,
    )}`,

    `X-WR-CALDESC:${escaparTexto(
      descripcion,
    )}`,

    `X-WR-TIMEZONE:${ZONA_HORARIA}`,

    `URL:${URL_CALENDARIO}`,

    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",

    "X-PUBLISHED-TTL:PT1H",
  ];

  // --------------------------------------------------
  // ELIMINACIÓN DE DUPLICADOS
  // --------------------------------------------------

  const partidosPorId = new Map<
    string,
    PartidoCombinado
  >();

  for (const partido of partidos) {
    if (
      !partido.id ||
      !validarFecha(partido.fecha)
    ) {
      throw new Error(
        `No se puede generar un evento válido para el partido ${partido.id || "desconocido"}.`,
      );
    }

    partidosPorId.set(
      partido.id,
      partido,
    );
  }

  // --------------------------------------------------
  // ORDENACIÓN
  // --------------------------------------------------

  const partidosOrdenados = [
    ...partidosPorId.values(),
  ].sort(
    (a, b) =>
      (a.fecha ?? "").localeCompare(
        b.fecha ?? "",
      ) ||

      (a.hora ?? "").localeCompare(
        b.hora ?? "",
      ) ||

      a.id.localeCompare(b.id),
  );

  // --------------------------------------------------
  // GENERACIÓN DE PARTIDOS
  // --------------------------------------------------

  for (
    const partido of partidosOrdenados
  ) {
    lineas.push(
      ...generarEvento(
        partido,
        generadoEn,
        duracionPartidoMinutos,
      ),
    );
  }

  // --------------------------------------------------
  // CIERRE DEL CALENDARIO
  // --------------------------------------------------

  lineas.push(
    "END:VCALENDAR",
  );

  return (
    lineas
      .map(plegarLinea)
      .join("\r\n") +
    "\r\n"
  );
}
