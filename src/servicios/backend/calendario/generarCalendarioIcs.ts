
import type {
  PartidoCombinado,
} from "@servicios/backend/partidos/obtenerPartidosCombinados";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const DOMINIO = "cbandratx.es";

const URL_WEB = `https://${DOMINIO}`;

const URL_CALENDARIO = `${URL_WEB}/calendario`;

const URL_SUSCRIPCIONES =
  `${URL_CALENDARIO}/suscripciones`;

const ZONA_HORARIA = "Europe/Madrid";

const NOMBRE_CALENDARIO = "C.B. Andratx · Partidos";

const CODIFICADOR = new TextEncoder();

// ======================================================
// TIPOS
// ======================================================

export interface OpcionesCalendarioIcs {
  partidos: PartidoCombinado[];

  nombre?: string;

  descripcion?: string;

  generadoEn?: Date;
}

// ======================================================
// UTILIDADES DEL FORMATO ICS
// ======================================================

/**
 * Escapa los caracteres especiales utilizados
 * por el formato iCalendar.
 */
function escaparTexto(valor: string): string {
  return valor
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

/**
 * Las líneas ICS no deben superar los 75 bytes.
 *
 * Se cuentan bytes y no caracteres para respetar
 * los acentos y otros caracteres UTF-8.
 */
function plegarLinea(linea: string): string {
  const partes: string[] = [];

  let fragmento = "";
  let bytes = 0;

  for (const caracter of linea) {
    const longitud =
      CODIFICADOR.encode(caracter).length;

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

/**
 * Convierte una fecha ISO al formato ICS.
 *
 * 2026-12-12 -> 20261212
 */
function convertirFechaIcs(
  fecha: string,
): string {
  return fecha.replace(/-/g, "");
}

/**
 * Convierte una fecha JavaScript
 * a una marca temporal UTC.
 */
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
    valor.toISOString().slice(0, 10) === fecha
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
    .match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);

  if (!coincidencia) {
    return null;
  }

  const horas = Number(coincidencia[1]);
  const minutos = Number(coincidencia[2]);
  const segundos = Number(coincidencia[3] ?? 0);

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
  ].join("");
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
// IDENTIFICACIÓN DEL PARTIDO
// ======================================================

/**
 * El UID no depende de la fecha, hora o instalación.
 *
 * Si cambia cualquiera de estos datos, el calendario
 * externo seguirá identificando el mismo partido.
 */
function obtenerUid(
  partido: PartidoCombinado,
): string {
  return `${partido.id}@${DOMINIO}`;
}

function obtenerTitulo(
  partido: PartidoCombinado,
): string {
  const titulo = [
    partido.local.nombre,
    partido.visitante.nombre,
  ].join(" – ");

  if (partido.estadoPortada === "aplazado") {
    return `[APLAZADO] ${titulo}`;
  }

  return titulo;
}

function obtenerUbicacion(
  partido: PartidoCombinado,
): string | null {
  const valores = [
    partido.ubicacion ?? partido.campo,
    partido.direccion,
    partido.localidad,
  ]
    .filter(
      (valor): valor is string =>
        typeof valor === "string" &&
        valor.trim().length > 0,
    )
    .map((valor) => valor.trim());

  const ubicacion = [
    ...new Set(valores),
  ].join(", ");

  return ubicacion || null;
}

// ======================================================
// DESCRIPCIÓN DEL EVENTO
// ======================================================

function obtenerDescripcion(
  partido: PartidoCombinado,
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
  } else if (partido.jornada !== null) {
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
    lineas.push("Partido en casa");
  } else if (partido.esEnCasa === false) {
    lineas.push("Partido fuera de casa");
  }

  if (partido.estadoPortada === "aplazado") {
    lineas.push(
      "",
      "ESTADO: Partido aplazado.",
      "Consulta la web del club para conocer las novedades.",
    );
  }

  if (!normalizarHora(partido.hora)) {
    lineas.push(
      "",
      "Horario pendiente de confirmar.",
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
      "Ficha del partido:",
      partido.enlaceFbib,
    );
  }

  lineas.push(
    "",
    "INFORMACIÓN ACTUALIZADA",
    URL_CALENDARIO,
    "",
    "Este evento forma parte de una suscripción automática al calendario del C.B. Andratx.",
    "",
    "Los cambios pueden tardar en aparecer dependiendo de la aplicación de calendario utilizada.",
    "",
    "Para modificaciones de última hora, consulta siempre la web oficial del club.",
    "",
    "INFORMACIÓN Y CANCELACIÓN DE LA SUSCRIPCIÓN",
    URL_SUSCRIPCIONES,
  );

  return lineas.join("\n");
}

// ======================================================
// ZONA HORARIA
// ======================================================

/**
 * Define el horario de invierno y verano
 * de Europe/Madrid según las reglas vigentes.
 */
function generarZonaHoraria(): string[] {
  return [
    "BEGIN:VTIMEZONE",

    `TZID:${ZONA_HORARIA}`,
    `X-LIC-LOCATION:${ZONA_HORARIA}`,

    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19960331T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",

    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19961027T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",

    "END:VTIMEZONE",
  ];
}

// ======================================================
// GENERACIÓN DE UN EVENTO
// ======================================================

function generarEvento(
  partido: PartidoCombinado,
  generadoEn: Date,
): string[] {
  if (!validarFecha(partido.fecha)) {
    return [];
  }

  const fecha = convertirFechaIcs(
    partido.fecha,
  );

  const hora = normalizarHora(
    partido.hora,
  );

  const titulo = obtenerTitulo(
    partido,
  );

  const ubicacion = obtenerUbicacion(
    partido,
  );

  const descripcion = obtenerDescripcion(
    partido,
  );

  const lineas: string[] = [
    "BEGIN:VEVENT",

    `UID:${escaparTexto(obtenerUid(partido))}`,

    `DTSTAMP:${convertirFechaUtcIcs(generadoEn)}`,

    `SUMMARY:${escaparTexto(titulo)}`,
  ];

  // --------------------------------------------------
  // FECHA Y HORA
  // --------------------------------------------------

  if (hora) {
    lineas.push(
      `DTSTART;TZID=${ZONA_HORARIA}:${fecha}T${hora}`,
    );
  } else {
    // Si todavía no hay horario confirmado,
    // se muestra como un evento de día completo.

    const fechaFin = convertirFechaIcs(
      obtenerFechaSiguiente(partido.fecha),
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
      `LOCATION:${escaparTexto(ubicacion)}`,
    );
  }

  // --------------------------------------------------
  // DESCRIPCIÓN
  // --------------------------------------------------

  lineas.push(
    `DESCRIPTION:${escaparTexto(descripcion)}`,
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

  // El calendario informa de los partidos
  // sin bloquear la disponibilidad personal.

  lineas.push(
    "TRANSP:TRANSPARENT",
    "CLASS:PUBLIC",
  );

  // --------------------------------------------------
  // CATEGORÍA
  // --------------------------------------------------

  if (partido.categoria) {
    lineas.push(
      `CATEGORIES:${escaparTexto(partido.categoria)}`,
    );
  }

  // --------------------------------------------------
  // ENLACE OFICIAL
  // --------------------------------------------------

  lineas.push(
    `URL:${URL_CALENDARIO}`,
  );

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
  } = opciones;

  // --------------------------------------------------
  // CABECERA DEL CALENDARIO
  // --------------------------------------------------

  const lineas: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",

    "PRODID:-//CB Andratx//Calendario Oficial//ES",

    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",

    `NAME:${escaparTexto(nombre)}`,
    `X-WR-CALNAME:${escaparTexto(nombre)}`,

    `DESCRIPTION:${escaparTexto(descripcion)}`,
    `X-WR-CALDESC:${escaparTexto(descripcion)}`,

    `X-WR-TIMEZONE:${ZONA_HORARIA}`,

    `URL:${URL_CALENDARIO}`,

    // Intervalo de actualización recomendado.
    // Cada aplicación decide si lo respeta.
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];

  // --------------------------------------------------
  // ZONA HORARIA
  // --------------------------------------------------

  lineas.push(
    ...generarZonaHoraria(),
  );

  // --------------------------------------------------
  // ELIMINACIÓN DE DUPLICADOS
  // --------------------------------------------------

  const partidosPorId = new Map<
    string,
    PartidoCombinado
  >();

  for (const partido of partidos) {
    if (
      partido.id &&
      validarFecha(partido.fecha)
    ) {
      partidosPorId.set(
        partido.id,
        partido,
      );
    }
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

  for (const partido of partidosOrdenados) {
    lineas.push(
      ...generarEvento(
        partido,
        generadoEn,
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
