
// ======================================================
// CONFIGURACIÓN
// ======================================================

const URL_WEB = "https://cbandratx.es";

const RUTA_CALENDARIO_ICS =
  "/api/calendario/partidos.ics";

export const URL_AYUDA_SUSCRIPCIONES =
  "/calendario/suscripciones";

const MAXIMO_EQUIPOS = 100;

const REGEX_UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ======================================================
// TIPOS
// ======================================================

export type TipoSuscripcionCalendario =
  | "todos"
  | "local"
  | "visitante"
  | "equipos"
  | "favoritos";

export type PlataformaCalendario =
  | "google"
  | "apple"
  | "outlook"
  | "otros";

export interface OpcionesSuscripcionCalendario {
  tipo: TipoSuscripcionCalendario;

  equiposIds?: string[];
}

export interface EnlacesSuscripcionCalendario {
  urlIcs: string;

  urlWebcal: string;

  google: string;

  apple: string;

  outlook: string;

  otros: string;
}

export interface InformacionPlataformaCalendario {
  id: PlataformaCalendario;

  nombre: string;

  descripcion: string;

  instrucciones: string[];

  instruccionesBaja: string[];

  urlAyuda: string | null;
}

// ======================================================
// VALIDACIONES
// ======================================================

function normalizarEquiposIds(
  equiposIds: string[],
): string[] {
  const ids = [
    ...new Set(
      equiposIds
        .map((id) =>
          id.trim().toLowerCase(),
        )
        .filter(Boolean),
    ),
  ].sort();

  if (ids.length > MAXIMO_EQUIPOS) {
    throw new Error(
      `No puedes seleccionar más de ${MAXIMO_EQUIPOS} equipos.`,
    );
  }

  for (const id of ids) {
    if (!REGEX_UUID.test(id)) {
      throw new Error(
        "Uno de los equipos seleccionados no es válido.",
      );
    }
  }

  return ids;
}

// ======================================================
// GENERAR URL ICS
// ======================================================

/**
 * Genera la dirección permanente de suscripción.
 *
 * Siempre utiliza el dominio oficial del club,
 * incluso cuando estamos desarrollando en local.
 */
export function generarUrlCalendarioIcs(
  opciones: OpcionesSuscripcionCalendario,
): string {
  const url = new URL(
    RUTA_CALENDARIO_ICS,
    URL_WEB,
  );

  switch (opciones.tipo) {
    case "todos":
      break;

    case "local":
      url.searchParams.set(
        "tipo",
        "local",
      );

      break;

    case "visitante":
      url.searchParams.set(
        "tipo",
        "visitante",
      );

      break;

    case "equipos":
    case "favoritos": {
      const equiposIds =
        normalizarEquiposIds(
          opciones.equiposIds ?? [],
        );

      if (equiposIds.length === 0) {
        throw new Error(
          "Debes seleccionar al menos un equipo.",
        );
      }

      url.searchParams.set(
        "tipo",
        "equipos",
      );

      url.searchParams.set(
        "equipos",
        equiposIds.join(","),
      );

      break;
    }

    default:
      throw new Error(
        "El tipo de suscripción no es válido.",
      );
  }

  return url.toString();
}

// ======================================================
// GENERAR URL WEBCAL
// ======================================================

/**
 * El protocolo webcal indica al dispositivo
 * que debe abrir una aplicación de calendario
 * para iniciar una suscripción.
 */
export function generarUrlWebcal(
  urlIcs: string,
): string {
  return urlIcs.replace(
    /^https?:\/\//i,
    "webcal://",
  );
}

// ======================================================
// GOOGLE CALENDAR
// ======================================================

function generarEnlaceGoogle(): string {
  return (
    "https://calendar.google.com/" +
    "calendar/u/0/r/settings/addbyurl"
  );
}

// ======================================================
// APPLE CALENDAR
// ======================================================

function generarEnlaceApple(
  urlIcs: string,
): string {
  return generarUrlWebcal(urlIcs);
}

// ======================================================
// MICROSOFT OUTLOOK
// ======================================================

function generarEnlaceOutlook(): string {
  return "https://outlook.live.com/calendar/";
}

// ======================================================
// GENERAR TODOS LOS ENLACES
// ======================================================

export function generarEnlacesSuscripcionCalendario(
  opciones: OpcionesSuscripcionCalendario,
): EnlacesSuscripcionCalendario {
  const urlIcs =
    generarUrlCalendarioIcs(opciones);

  const urlWebcal =
    generarUrlWebcal(urlIcs);

  return {
    urlIcs,

    urlWebcal,

    google: generarEnlaceGoogle(),

    apple: generarEnlaceApple(urlIcs),

    outlook: generarEnlaceOutlook(),

    otros: urlWebcal,
  };
}

// ======================================================
// OBTENER ENLACE SEGÚN PLATAFORMA
// ======================================================

export function obtenerEnlacePlataformaCalendario(
  plataforma: PlataformaCalendario,

  opciones: OpcionesSuscripcionCalendario,
): string {
  const enlaces =
    generarEnlacesSuscripcionCalendario(
      opciones,
    );

  return enlaces[plataforma];
}

// ======================================================
// INFORMACIÓN DE LAS PLATAFORMAS
// ======================================================

export const PLATAFORMAS_CALENDARIO:
  InformacionPlataformaCalendario[] = [
    {
      id: "google",

      nombre: "Google Calendar",

      descripcion:
        "Disponible para cuentas de Google, Android y otros dispositivos.",

      instrucciones: [
        "Copia el enlace de suscripción generado por la web.",
        "Abre Google Calendar desde un navegador de ordenador.",
        "Accede a la opción Añadir calendario desde URL.",
        "Pega el enlace de suscripción.",
        "Pulsa Añadir calendario.",
      ],

      instruccionesBaja: [
        "Abre Google Calendar desde el navegador.",
        "Accede a Configuración.",
        "Selecciona el calendario del C.B. Andratx.",
        "Busca la opción Eliminar calendario.",
        "Pulsa Cancelar suscripción.",
      ],

      urlAyuda:
        "https://support.google.com/calendar/answer/37100?hl=es",
    },

    {
      id: "apple",

      nombre: "Apple Calendar",

      descripcion:
        "Disponible para iPhone, iPad y Mac.",

      instrucciones: [
        "Pulsa el botón de suscripción.",
        "Permite que se abra la aplicación Calendario.",
        "Comprueba los datos del calendario.",
        "Confirma la suscripción.",
        "Si no se abre automáticamente, copia el enlace y añade un calendario de suscripción manualmente.",
      ],

      instruccionesBaja: [
        "Abre la aplicación Calendario.",
        "Accede a la lista de calendarios.",
        "Localiza el calendario del C.B. Andratx.",
        "Abre las opciones del calendario.",
        "Selecciona Cancelar suscripción o Eliminar calendario.",
      ],

      urlAyuda:
        "https://support.apple.com/guide/calendar/subscribe-to-calendars-icl1022/mac",
    },

    {
      id: "outlook",

      nombre: "Microsoft Outlook",

      descripcion:
        "Disponible para cuentas personales y aplicaciones compatibles de Microsoft.",

      instrucciones: [
        "Copia el enlace de suscripción.",
        "Abre el calendario de Outlook.",
        "Selecciona Agregar calendario.",
        "Selecciona Suscribirse desde la web.",
        "Pega el enlace de suscripción.",
        "Introduce un nombre y confirma la suscripción.",
      ],

      instruccionesBaja: [
        "Abre el calendario de Outlook.",
        "Localiza el calendario del C.B. Andratx.",
        "Abre el menú de opciones del calendario.",
        "Selecciona Quitar o Eliminar.",
        "Confirma la eliminación si es necesario.",
      ],

      urlAyuda: null,
    },

    {
      id: "otros",

      nombre: "Otros calendarios",

      descripcion:
        "Aplicaciones compatibles con suscripciones al formato iCalendar.",

      instrucciones: [
        "Copia el enlace de suscripción.",
        "Abre tu aplicación de calendario.",
        "Busca la opción de añadir un calendario mediante URL.",
        "Pega el enlace.",
        "Confirma la suscripción.",
      ],

      instruccionesBaja: [
        "Abre tu aplicación de calendario.",
        "Localiza el calendario del C.B. Andratx.",
        "Accede a las opciones del calendario.",
        "Elimina el calendario suscrito o cancela la suscripción.",
      ],

      urlAyuda: null,
    },
  ];

// ======================================================
// OBTENER INFORMACIÓN DE UNA PLATAFORMA
// ======================================================

export function obtenerInformacionPlataformaCalendario(
  plataforma: PlataformaCalendario,
): InformacionPlataformaCalendario {
  const informacion =
    PLATAFORMAS_CALENDARIO.find(
      (elemento) =>
        elemento.id === plataforma,
    );

  if (!informacion) {
    throw new Error(
      "La plataforma seleccionada no es válida.",
    );
  }

  return informacion;
}

// ======================================================
// COPIAR ENLACE
// ======================================================

export async function copiarEnlaceSuscripcionCalendario(
  opciones: OpcionesSuscripcionCalendario,
): Promise<boolean> {
  const url = generarUrlCalendarioIcs(
    opciones,
  );

  if (typeof navigator === "undefined") {
    return false;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(
        url,
      );

      return true;
    }
  } catch {
    // Si falla el portapapeles moderno,
    // intentamos utilizar el método alternativo.
  }

  if (typeof document === "undefined") {
    return false;
  }

  const elemento =
    document.createElement("textarea");

  elemento.value = url;

  elemento.style.position = "fixed";
  elemento.style.opacity = "0";

  elemento.setAttribute(
    "readonly",
    "",
  );

  document.body.appendChild(elemento);

  try {
    elemento.focus();
    elemento.select();

    elemento.setSelectionRange(
      0,
      elemento.value.length,
    );

    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    elemento.remove();
  }
}
