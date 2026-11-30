
import {
  supabaseServidor,
} from "@servicios/supabase/servidor";

import {
  convertirFilaEventoPanel,
} from "@servicios/backend/eventos/convertirFilaEventoPanel";

import {
  obtenerRedesSocialesClub,
  type RedSocialClub,
} from "@servicios/backend/club/obtenerRedesSocialesClub";

import type {
  EntrevistaPromocionPublicacion,
  EventoPromocionPublicacion,
  IdiomaPublicacionPartidos,
  PromocionPublicacion,
  PromocionesDisponiblesPublicacion,
  RedesPromocionPublicacion,
  RedSocialPromocionPublicacion,
  TipoPromocionPublicacion,
  TipoRedSocialPromocion,
  WebPromocionPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const URL_WEB =
  "https://cbandratx.es";

const PLAYLIST_ID =
  "PLHGlkZ9buMtFPiauhzKiy-WfnNwxp36kh";

const PLAYLIST_URL =
  `https://www.youtube.com/playlist?list=${PLAYLIST_ID}`;

const FEED_ENTREVISTAS =
  `https://www.youtube.com/feeds/videos.xml?playlist_id=${PLAYLIST_ID}`;

const MAXIMO_ENTREVISTAS = 8;

const TAMANO_PAGINA_EVENTOS = 500;

const TIEMPO_MAXIMO_YOUTUBE = 8000;

const ICONOS_REDES = {
  instagram: "/iconos/redes/instagram.svg",

  facebook: "/iconos/redes/facebook.svg",

  youtube: "/iconos/redes/youtube.svg",

  tiktok: "/iconos/redes/tiktok.svg",

  x: "/iconos/redes/x.svg",
} as const;

// ======================================================
// TEXTOS SEGÚN IDIOMA
// ======================================================

const TEXTOS = {
  ca: {
    evento: "Esdeveniments CBA",

    entrevista: "Entrevistes CBA",

    verEvento: "Més informació a cbandratx.es",

    inscripcion: "Inscripcions a cbandratx.es",

    verEntrevista: "Mira l'entrevista completa",

    redesTitulo: "Segueix-nos a les xarxes",

    redesDescripcion:
      "Tota l'actualitat del club, fotografies, vídeos i molt més.",

    redesSubtitulo:
      "Forma part del sentiment blau-groc",

    redesAccion:
      "Segueix el nostre dia a dia",

    webTitulo:
      "Descobreix la nostra web",

    webDescripcion:
      "Tota la informació del club en un mateix lloc.",

    webAccion:
      "Visita cbandratx.es",

    asistenteTitulo:
      "Coneix el nostre assistent virtual",

    asistenteDescripcion:
      "Consulta els pròxims partits, les classificacions i molta més informació.",

    asistenteAccion:
      "Disponible a cbandratx.es",

    calendarioTitulo:
      "No et perdis cap partit",

    calendarioDescripcion:
      "Consulta el calendari de competició i els esdeveniments del club.",

    calendarioAccion:
      "Consulta el calendari",

    funcionalidades: [
      "Partits",
      "Classificacions",
      "Calendari",
      "Esdeveniments",
      "Assistent virtual",
    ],
  },

  es: {
    evento: "Eventos CBA",

    entrevista: "Entrevistas CBA",

    verEvento: "Más información en cbandratx.es",

    inscripcion: "Inscripciones en cbandratx.es",

    verEntrevista: "Mira la entrevista completa",

    redesTitulo: "Síguenos en redes sociales",

    redesDescripcion:
      "Toda la actualidad del club, fotografías, vídeos y mucho más.",

    redesSubtitulo:
      "Forma parte del sentimiento azul y amarillo",

    redesAccion:
      "Sigue nuestro día a día",

    webTitulo:
      "Descubre nuestra web",

    webDescripcion:
      "Toda la información del club en un mismo lugar.",

    webAccion:
      "Visita cbandratx.es",

    asistenteTitulo:
      "Conoce nuestro asistente virtual",

    asistenteDescripcion:
      "Consulta los próximos partidos, las clasificaciones y mucha más información.",

    asistenteAccion:
      "Disponible en cbandratx.es",

    calendarioTitulo:
      "No te pierdas ningún partido",

    calendarioDescripcion:
      "Consulta el calendario de competición y los eventos del club.",

    calendarioAccion:
      "Consulta el calendario",

    funcionalidades: [
      "Partidos",
      "Clasificaciones",
      "Calendario",
      "Eventos",
      "Asistente virtual",
    ],
  },
} as const;

// ======================================================
// TIPOS INTERNOS
// ======================================================

interface EntrevistaYoutube {
  videoId: string;

  titulo: string;

  fechaPublicacion: string | null;

  miniatura: string;

  miniaturaAlternativa: string;

  url: string;
}

interface OpcionesPromociones {
  idioma?: IdiomaPublicacionPartidos;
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
      .trim()
      .replace(/\s+/g, " ") ||
    null
  );
}

function normalizarTexto(
  valor: unknown,
): string {
  return (texto(valor) ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function limitarTexto(
  valor: unknown,

  longitudMaxima: number,
): string | null {
  const resultado =
    texto(valor);

  if (!resultado) {
    return null;
  }

  if (
    resultado.length <=
    longitudMaxima
  ) {
    return resultado;
  }

  const recortado =
    resultado.slice(
      0,
      longitudMaxima - 1,
    );

  const ultimaSeparacion =
    recortado.lastIndexOf(" ");

  const textoFinal =
    ultimaSeparacion >
    longitudMaxima * 0.7
      ? recortado.slice(
          0,
          ultimaSeparacion,
        )
      : recortado;

  return `${textoFinal.trim()}…`;
}

// ======================================================
// VALIDAR URL
// ======================================================

function normalizarUrl(
  valor: unknown,

  permitirRutaLocal = false,
): string | null {
  const resultado =
    texto(valor);

  if (!resultado) {
    return null;
  }

  if (
    permitirRutaLocal &&
    resultado.startsWith("/") &&
    !resultado.startsWith("//")
  ) {
    return resultado;
  }

  try {
    const url =
      new URL(resultado);

    if (
      url.protocol !== "https:" &&
      url.protocol !== "http:"
    ) {
      return null;
    }

    if (
      url.username ||
      url.password
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

// ======================================================
// FECHA Y HORA ACTUAL EN MALLORCA
// ======================================================

function obtenerMomentoMadrid(): string {
  const partes =
    new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone:
          "Europe/Madrid",

        year:
          "numeric",

        month:
          "2-digit",

        day:
          "2-digit",

        hour:
          "2-digit",

        minute:
          "2-digit",

        second:
          "2-digit",

        hourCycle:
          "h23",
      },
    ).formatToParts(new Date());

  const obtenerValor =
    (tipo: string) =>
      partes.find(
        (parte) =>
          parte.type === tipo,
      )?.value ?? "";

  return (
    `${obtenerValor("year")}-` +
    `${obtenerValor("month")}-` +
    `${obtenerValor("day")}T` +
    `${obtenerValor("hour")}:` +
    `${obtenerValor("minute")}:` +
    `${obtenerValor("second")}`
  );
}

function esFechaValida(
  valor: unknown,
): valor is string {
  if (
    typeof valor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    return false;
  }

  const fecha =
    new Date(
      `${valor}T12:00:00Z`,
    );

  return (
    !Number.isNaN(fecha.getTime()) &&
    fecha.toISOString().slice(0, 10) ===
      valor
  );
}

function normalizarHora(
  valor: unknown,
): string | null {
  const resultado =
    texto(valor);

  if (!resultado) {
    return null;
  }

  const coincidencia =
    resultado.match(
      /^([01]\d|2[0-3]):([0-5]\d)/,
    );

  if (!coincidencia) {
    return null;
  }

  return (
    `${coincidencia[1]}:` +
    coincidencia[2]
  );
}

// ======================================================
// FORMATEAR FECHAS DE EVENTOS
// ======================================================

function formatearFechaEvento(
  fecha: string,

  idioma: IdiomaPublicacionPartidos,
): string {
  if (!esFechaValida(fecha)) {
    return fecha;
  }

  const valor =
    new Date(
      `${fecha}T12:00:00Z`,
    );

  return new Intl.DateTimeFormat(
    idioma === "ca"
      ? "ca-ES"
      : "es-ES",
    {
      day: "numeric",

      month: "long",

      timeZone: "Europe/Madrid",
    },
  ).format(valor);
}

function formatearPeriodoEvento(
  fechaInicio: string,

  fechaFin: string | null,

  idioma: IdiomaPublicacionPartidos,
): string {
  const inicio =
    formatearFechaEvento(
      fechaInicio,
      idioma,
    );

  if (
    !fechaFin ||
    fechaInicio === fechaFin
  ) {
    return inicio;
  }

  const fin =
    formatearFechaEvento(
      fechaFin,
      idioma,
    );

  return idioma === "ca"
    ? `Del ${inicio} al ${fin}`
    : `Del ${inicio} al ${fin}`;
}

// ======================================================
// EVENTOS DEL CLUB
// ======================================================

async function obtenerEventosPromocion(
  idioma: IdiomaPublicacionPartidos,
): Promise<EventoPromocionPublicacion[]> {
  const ahora =
    obtenerMomentoMadrid();

  const hoy =
    ahora.slice(0, 10);

  const {
    data: temporada,

    error: errorTemporada,
  } = await supabaseServidor
    .from("temporadas")
    .select("id")
    .eq("activa", true)
    .limit(1)
    .maybeSingle();

  if (errorTemporada) {
    throw new Error(
      `No se ha podido obtener la temporada activa: ${errorTemporada.message}`,
    );
  }

  const promociones:
    EventoPromocionPublicacion[] = [];

  // --------------------------------------------------
  // CONSULTAR EVENTOS PUBLICADOS
  // --------------------------------------------------

  for (
    let desde = 0;
    ;
    desde += TAMANO_PAGINA_EVENTOS
  ) {
    let consulta =
      supabaseServidor
        .from("eventos")
        .select(`
          id,
          titulo,
          descripcion_corta,
          descripcion,
          fecha_inicio,
          fecha_fin,
          hora_inicio,
          hora_fin,
          todo_el_dia,
          ubicacion,
          direccion,
          imagen,
          banner_notificacion,
          url_informacion,
          url_inscripcion,
          requiere_inscripcion
        `)
        .eq(
          "estado",
          "publicado",
        )
        .eq(
          "alcance",
          "todo-club",
        )
        .eq(
          "mostrar_calendario",
          true,
        )
        .or(
          `fecha_fin.gte.${hoy},fecha_inicio.gte.${hoy}`,
        )
        .order(
          "fecha_inicio",
          {
            ascending: true,
          },
        )
        .order(
          "id",
          {
            ascending: true,
          },
        )
        .range(
          desde,

          desde +
            TAMANO_PAGINA_EVENTOS -
            1,
        );

    consulta =
      temporada?.id
        ? consulta.or(
            `temporada_id.eq.${temporada.id},temporada_id.is.null`,
          )
        : consulta.is(
            "temporada_id",
            null,
          );

    const {
      data,

      error,
    } = await consulta;

    if (error) {
      throw new Error(
        `No se han podido consultar los eventos: ${error.message}`,
      );
    }

    const filas =
      data ?? [];

    // ------------------------------------------------
    // CONVERTIR EVENTOS EN PROMOCIONES
    // ------------------------------------------------

    for (const fila of filas) {
      const evento =
        convertirFilaEventoPanel(
          fila,
        );

      if (
        !esFechaValida(
          evento.fechaInicio,
        )
      ) {
        continue;
      }

      const fechaFin =
        esFechaValida(
          evento.fechaFin,
        )
          ? evento.fechaFin
          : evento.fechaInicio;

      if (
        fechaFin <
        evento.fechaInicio
      ) {
        continue;
      }

      const horaInicio =
        normalizarHora(
          evento.horaInicio,
        );

      const horaFin =
        normalizarHora(
          evento.horaFin,
        );

      /*
       * Aplicamos el mismo criterio
       * de vigencia que utiliza la
       * consulta pública de eventos.
       */

      const horaFinal =
        evento.todoElDia
          ? "23:59:59"
          : horaFin
            ? `${horaFin}:00`
            : fila.fecha_fin
              ? "23:59:59"
              : horaInicio
                ? `${horaInicio}:00`
                : "23:59:59";

      if (
        `${fechaFin}T${horaFinal}` <=
        ahora
      ) {
        continue;
      }

      // ----------------------------------------------
      // IMAGEN PROMOCIONAL
      // ----------------------------------------------

      /*
       * El banner horizontal tiene
       * prioridad sobre la imagen
       * general del evento.
       */

      const imagen =
        normalizarUrl(
          evento.imagen,
          true,
        ) ??

        normalizarUrl(
          evento.imagen,
          true,
        );

      // ----------------------------------------------
      // ENLACES
      // ----------------------------------------------

      const urlInformacion =
        normalizarUrl(
          evento.urlInformacion,
          true,
        );

      const urlInscripcion =
        normalizarUrl(
          evento.urlInscripcion,
          true,
        );

      const url =
        urlInformacion ??

        (
          evento.requiereInscripcion
            ? urlInscripcion
            : null
        ) ??

        URL_WEB;

      // ----------------------------------------------
      // DESCRIPCIÓN
      // ----------------------------------------------

      const descripcion =
        limitarTexto(
          evento.descripcionCorta,
          180,
        ) ??

        limitarTexto(
          evento.descripcion,
          180,
        );

      const periodo =
        formatearPeriodoEvento(
          evento.fechaInicio,

          fechaFin,

          idioma,
        );

      // ----------------------------------------------
      // PROMOCIÓN
      // ----------------------------------------------

      promociones.push({
        id:
          `evento-${evento.id}`,

        tipo:
          "evento",

        titulo:
          evento.titulo,

        subtitulo:
          periodo,

        descripcion,

        imagen,

        url,

        textoAccion:
          evento.requiereInscripcion &&
          urlInscripcion
            ? TEXTOS[idioma].inscripcion
            : TEXTOS[idioma].verEvento,

        datosEvento: {
          eventoId:
            evento.id,

          fechaInicio:
            evento.fechaInicio,

          fechaFin,

          horaInicio,

          horaFin,

          todoElDia:
            evento.todoElDia,

          ubicacion:
            texto(evento.ubicacion),

          direccion:
            texto(evento.direccion),

          requiereInscripcion:
            evento.requiereInscripcion,

          urlInscripcion,
        },
      });
    }

    if (
      filas.length <
      TAMANO_PAGINA_EVENTOS
    ) {
      break;
    }
  }

  return promociones.sort(
    (primera, segunda) =>
      primera.datosEvento.fechaInicio
        .localeCompare(
          segunda.datosEvento.fechaInicio,
        ) ||

      primera.titulo.localeCompare(
        segunda.titulo,
        "es",
      ),
  );
}

// ======================================================
// EXTRAER ETIQUETAS DEL FEED DE YOUTUBE
// ======================================================

function extraerEtiquetaXml(
  contenido: string,

  etiqueta: string,
): string | null {
  const expresion =
    new RegExp(
      `<${etiqueta}(?:\\s[^>]*)?>` +
        `([\\s\\S]*?)` +
        `<\\/${etiqueta}>`,
      "i",
    );

  const coincidencia =
    contenido.match(
      expresion,
    );

  return (
    coincidencia?.[1]?.trim() ??
    null
  );
}

// ======================================================
// DECODIFICAR XML
// ======================================================

function convertirCaracterXml(
  valor: string,

  base: number,
): string {
  const codigo =
    Number.parseInt(
      valor,
      base,
    );

  if (
    !Number.isInteger(codigo) ||
    codigo < 0 ||
    codigo > 0x10ffff ||
    (
      codigo >= 0xd800 &&
      codigo <= 0xdfff
    )
  ) {
    return "";
  }

  return String.fromCodePoint(
    codigo,
  );
}

function decodificarXml(
  valor: string,
): string {
  return valor
    .replace(
      /^<!\[CDATA\[|\]\]>$/g,
      "",
    )
    .replace(
      /&#x([0-9a-f]+);/gi,

      (_, codigo: string) =>
        convertirCaracterXml(
          codigo,
          16,
        ),
    )
    .replace(
      /&#([0-9]+);/g,

      (_, codigo: string) =>
        convertirCaracterXml(
          codigo,
          10,
        ),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .trim();
}

// ======================================================
// CONVERTIR FEED DE YOUTUBE
// ======================================================

function convertirFeedEntrevistas(
  contenido: string,
): EntrevistaYoutube[] {
  const entradas =
    Array.from(
      contenido.matchAll(
        /<entry\b[^>]*>([\s\S]*?)<\/entry>/gi,
      ),
    );

  const entrevistas =
    new Map<
      string,
      EntrevistaYoutube
    >();

  for (const coincidencia of entradas) {
    const entrada =
      coincidencia[1];

    const videoId =
      extraerEtiquetaXml(
        entrada,
        "yt:videoId",
      );

    const tituloXml =
      extraerEtiquetaXml(
        entrada,
        "media:title",
      ) ??

      extraerEtiquetaXml(
        entrada,
        "title",
      );

    const fechaXml =
      extraerEtiquetaXml(
        entrada,
        "published",
      );

    if (
      !videoId ||
      !tituloXml ||
      !/^[A-Za-z0-9_-]{11}$/.test(videoId)
    ) {
      continue;
    }

    const titulo =
      decodificarXml(
        tituloXml,
      );

    if (!titulo) {
      continue;
    }

    const fecha =
      fechaXml
        ? new Date(fechaXml)
        : null;

    const fechaPublicacion =
      fecha &&
      !Number.isNaN(
        fecha.getTime(),
      )
        ? fecha.toISOString()
        : null;

    entrevistas.set(
      videoId,

      {
        videoId,

        titulo,

        fechaPublicacion,

        miniatura:
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,

        miniaturaAlternativa:
          `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,

        url:
          `https://www.youtube.com/watch?v=${videoId}`,
      },
    );
  }

  return [
    ...entrevistas.values(),
  ]
    .sort(
      (primera, segunda) =>
        (
          segunda.fechaPublicacion ??
          ""
        ).localeCompare(
          primera.fechaPublicacion ??
          "",
        ),
    )
    .slice(
      0,
      MAXIMO_ENTREVISTAS,
    );
}

// ======================================================
// OBTENER ENTREVISTAS DE YOUTUBE
// ======================================================

async function obtenerEntrevistasPromocion(
  idioma: IdiomaPublicacionPartidos,
): Promise<EntrevistaPromocionPublicacion[]> {
  const respuesta =
    await fetch(
      FEED_ENTREVISTAS,

      {
        headers: {
          Accept:
            "application/atom+xml, application/xml, text/xml",
        },

        signal:
          AbortSignal.timeout(
            TIEMPO_MAXIMO_YOUTUBE,
          ),
      },
    );

  if (!respuesta.ok) {
    throw new Error(
      `YouTube ha respondido con el estado ${respuesta.status}.`,
    );
  }

  const contenido =
    await respuesta.text();

  const entrevistas =
    convertirFeedEntrevistas(
      contenido,
    );

  return entrevistas.map(
    (entrevista) => ({
      id:
        `entrevista-${entrevista.videoId}`,

      tipo:
        "entrevista",

      titulo:
        entrevista.titulo,

      subtitulo:
        TEXTOS[idioma].entrevista,

      descripcion:
        null,

      imagen:
        entrevista.miniatura,

      url:
        entrevista.url,

      textoAccion:
        TEXTOS[idioma].verEntrevista,

      datosEntrevista: {
        videoId:
          entrevista.videoId,

        fechaPublicacion:
          entrevista.fechaPublicacion,

        miniaturaAlternativa:
          entrevista.miniaturaAlternativa,

        urlVideo:
          entrevista.url,
      },
    }),
  );
}

// ======================================================
// IDENTIFICAR RED SOCIAL
// ======================================================

function obtenerTipoRedSocial(
  red: RedSocialClub,
): TipoRedSocialPromocion | null {
  const identificacion =
    normalizarTexto(
      `${red.id} ${red.nombre} ${red.icono}`,
    );

  let dominio = "";

  try {
    dominio =
      new URL(
        red.url,
      ).hostname.toLowerCase();
  } catch {
    // Comprobamos igualmente el nombre.
  }

  function coincideDominio(
    valor: string,
  ): boolean {
    return (
      dominio === valor ||
      dominio.endsWith(`.${valor}`)
    );
  }

  if (
    coincideDominio("instagram.com") ||
    identificacion.includes("instagram")
  ) {
    return "instagram";
  }

  if (
    coincideDominio("facebook.com") ||
    coincideDominio("fb.com") ||
    identificacion.includes("facebook")
  ) {
    return "facebook";
  }

  if (
    coincideDominio("youtube.com") ||
    coincideDominio("youtu.be") ||
    identificacion.includes("youtube")
  ) {
    return "youtube";
  }

  if (
    coincideDominio("tiktok.com") ||
    identificacion.includes("tiktok")
  ) {
    return "tiktok";
  }

  if (
    coincideDominio("x.com") ||
    coincideDominio("twitter.com") ||
    identificacion.includes("twitter") ||
    normalizarTexto(red.id) === "x" ||
    normalizarTexto(red.nombre) === "x"
  ) {
    return "x";
  }

  return null;
}

// ======================================================
// CONVERTIR RED SOCIAL
// ======================================================

function convertirRedSocial(
  red: RedSocialClub,
): RedSocialPromocionPublicacion | null {
  const tipo =
    obtenerTipoRedSocial(
      red,
    );

  const url =
    normalizarUrl(
      red.url,
    );

  if (
    !tipo ||
    !url
  ) {
    return null;
  }

  return {
    tipo,

    nombre:
      red.nombre,

    usuario:
      texto(red.usuario),

    url,

    icono:
      ICONOS_REDES[tipo],
  };
}

// ======================================================
// OBTENER PROMOCIÓN DE REDES SOCIALES
// ======================================================

async function obtenerRedesPromocion(
  idioma: IdiomaPublicacionPartidos,
): Promise<RedesPromocionPublicacion[]> {
  const redesClub =
    await obtenerRedesSocialesClub();

  const redes =
    redesClub
      .map(
        convertirRedSocial,
      )
      .filter(
        (
          red,
        ): red is RedSocialPromocionPublicacion =>
          red !== null,
      );

  const redesUnicas =
    new Map<
      TipoRedSocialPromocion,
      RedSocialPromocionPublicacion
    >();

  for (const red of redes) {
    if (
      !redesUnicas.has(red.tipo)
    ) {
      redesUnicas.set(
        red.tipo,
        red,
      );
    }
  }

  const redesDisponibles = [
    ...redesUnicas.values(),
  ];

  if (
    redesDisponibles.length === 0
  ) {
    return [];
  }

  const textos =
    TEXTOS[idioma];

  return [
    {
      id:
        "redes-sociales-club",

      tipo:
        "redes",

      titulo:
        textos.redesTitulo,

      subtitulo:
        textos.redesSubtitulo,

      descripcion:
        textos.redesDescripcion,

      imagen:
        null,

      url:
        `${URL_WEB}/redes`,

      textoAccion:
        textos.redesAccion,

      datosRedes: {
        redes:
          redesDisponibles,
      },
    },
  ];
}

// ======================================================
// CONTENIDOS PROMOCIONALES DE LA WEB
// ======================================================

function obtenerWebPromocion(
  idioma: IdiomaPublicacionPartidos,
): WebPromocionPublicacion[] {
  const textos =
    TEXTOS[idioma];

  return [
    // ------------------------------------------------
    // PROMOCIÓN GENERAL
    // ------------------------------------------------

    {
      id:
        "web-oficial-club",

      tipo:
        "web",

      titulo:
        textos.webTitulo,

      subtitulo:
        "cbandratx.es",

      descripcion:
        textos.webDescripcion,

      imagen:
        null,

      url:
        URL_WEB,

      textoAccion:
        textos.webAccion,

      datosWeb: {
        seccionId:
          null,

        funcionalidades: [
          ...textos.funcionalidades,
        ],
      },
    },

    // ------------------------------------------------
    // ASISTENTE VIRTUAL
    // ------------------------------------------------

    {
      id:
        "web-asistente-virtual",

      tipo:
        "web",

      titulo:
        textos.asistenteTitulo,

      subtitulo:
        "cbandratx.es",

      descripcion:
        textos.asistenteDescripcion,

      imagen:
        null,

      url:
        URL_WEB,

      textoAccion:
        textos.asistenteAccion,

      datosWeb: {
        seccionId:
          "asistente-virtual",

        funcionalidades: [
          idioma === "ca"
            ? "Pròxims partits"
            : "Próximos partidos",

          idioma === "ca"
            ? "Classificacions"
            : "Clasificaciones",

          idioma === "ca"
            ? "Informació del club"
            : "Información del club",
        ],
      },
    },

    // ------------------------------------------------
    // CALENDARIO
    // ------------------------------------------------

    {
      id:
        "web-calendario",

      tipo:
        "web",

      titulo:
        textos.calendarioTitulo,

      subtitulo:
        "cbandratx.es",

      descripcion:
        textos.calendarioDescripcion,

      imagen:
        null,

      url:
        `${URL_WEB}/calendario`,

      textoAccion:
        textos.calendarioAccion,

      datosWeb: {
        seccionId:
          "calendario",

        funcionalidades: [
          idioma === "ca"
            ? "Partits"
            : "Partidos",

          idioma === "ca"
            ? "Esdeveniments"
            : "Eventos",
        ],
      },
    },
  ];
}

// ======================================================
// OBTENER TODOS LOS CONTENIDOS
// ======================================================

export async function obtenerPromocionesPublicacion(
  opciones: OpcionesPromociones = {},
): Promise<PromocionesDisponiblesPublicacion> {
  const idioma =
    opciones.idioma === "es"
      ? "es"
      : "ca";

  const avisos: string[] = [];

  /*
   * Consultamos las fuentes en paralelo.
   *
   * Promise.allSettled permite continuar
   * aunque alguna de las consultas falle.
   */

  const [
    resultadoEventos,

    resultadoEntrevistas,

    resultadoRedes,
  ] = await Promise.allSettled([
    obtenerEventosPromocion(
      idioma,
    ),

    obtenerEntrevistasPromocion(
      idioma,
    ),

    obtenerRedesPromocion(
      idioma,
    ),
  ]);

  // --------------------------------------------------
  // EVENTOS
  // --------------------------------------------------

  const eventos =
    resultadoEventos.status === "fulfilled"
      ? resultadoEventos.value
      : [];

  if (
    resultadoEventos.status === "rejected"
  ) {
    console.error(
      "[PUBLICACIONES] Error obteniendo eventos promocionales:",

      resultadoEventos.reason,
    );

    avisos.push(
      idioma === "ca"
        ? "No s'han pogut carregar els esdeveniments."
        : "No se han podido cargar los eventos.",
    );
  }

  // --------------------------------------------------
  // ENTREVISTAS
  // --------------------------------------------------

  const entrevistas =
    resultadoEntrevistas.status === "fulfilled"
      ? resultadoEntrevistas.value
      : [];

  if (
    resultadoEntrevistas.status === "rejected"
  ) {
    console.error(
      "[PUBLICACIONES] Error obteniendo entrevistas promocionales:",

      resultadoEntrevistas.reason,
    );

    avisos.push(
      idioma === "ca"
        ? "No s'han pogut carregar les entrevistes."
        : "No se han podido cargar las entrevistas.",
    );
  }

  // --------------------------------------------------
  // REDES SOCIALES
  // --------------------------------------------------

  const redes =
    resultadoRedes.status === "fulfilled"
      ? resultadoRedes.value
      : [];

  if (
    resultadoRedes.status === "rejected"
  ) {
    console.error(
      "[PUBLICACIONES] Error obteniendo redes sociales promocionales:",

      resultadoRedes.reason,
    );

    avisos.push(
      idioma === "ca"
        ? "No s'han pogut carregar les xarxes socials."
        : "No se han podido cargar las redes sociales.",
    );
  }

  // --------------------------------------------------
  // WEB
  // --------------------------------------------------

  const web =
    obtenerWebPromocion(
      idioma,
    );

  // --------------------------------------------------
  // RESULTADO
  // --------------------------------------------------

  return {
    eventos,

    entrevistas,

    redes,

    web,

    total:
      eventos.length +
      entrevistas.length +
      redes.length +
      web.length,

    fechaConsulta:
      new Date().toISOString(),

    avisos,
  };
}

// ======================================================
// AGRUPAR PROMOCIONES DISPONIBLES
// ======================================================

export function obtenerListadoPromociones(
  promociones: PromocionesDisponiblesPublicacion,
): PromocionPublicacion[] {
  return [
    ...promociones.eventos,

    ...promociones.entrevistas,

    ...promociones.redes,

    ...promociones.web,
  ];
}

// ======================================================
// FILTRAR POR TIPO
// ======================================================

export function filtrarPromocionesPorTipo(
  promociones: PromocionesDisponiblesPublicacion,

  tipo: TipoPromocionPublicacion,
): PromocionPublicacion[] {
  switch (tipo) {
    case "evento":
      return promociones.eventos;

    case "entrevista":
      return promociones.entrevistas;

    case "redes":
      return promociones.redes;

    case "web":
      return promociones.web;

    default:
      return [];
  }
}

// ======================================================
// OBTENER PROMOCIÓN POR IDENTIFICADOR
// ======================================================

export function obtenerPromocionPorId(
  promociones: PromocionesDisponiblesPublicacion,

  id: string,
): PromocionPublicacion | null {
  return (
    obtenerListadoPromociones(
      promociones,
    ).find(
      (promocion) =>
        promocion.id === id,
    ) ??

    null
  );
}

// ======================================================
// SELECCIONAR CONTENIDO ALEATORIO
// ======================================================

function seleccionarElementoAleatorio<
  T extends PromocionPublicacion,
>(
  elementos: readonly T[],

  excluirId?: string | null,
): T | null {
  if (
    elementos.length === 0
  ) {
    return null;
  }

  /*
   * Evitamos repetir el contenido
   * anterior cuando haya alternativas.
   */

  const alternativas =
    excluirId
      ? elementos.filter(
          (elemento) =>
            elemento.id !== excluirId,
        )
      : [...elementos];

  const disponibles =
    alternativas.length > 0
      ? alternativas
      : elementos;

  const indice =
    Math.floor(
      Math.random() *
      disponibles.length,
    );

  return disponibles[indice] ?? null;
}

// ======================================================
// SELECCIÓN AUTOMÁTICA
// ======================================================

export function seleccionarPromocionAutomatica(
  promociones: PromocionesDisponiblesPublicacion,

  excluirId?: string | null,
): PromocionPublicacion | null {
  /*
   * PRIORIDAD 1
   *
   * Si hay eventos vigentes,
   * elegimos uno aleatoriamente.
   */

  if (
    promociones.eventos.length > 0
  ) {
    return seleccionarElementoAleatorio(
      promociones.eventos,

      excluirId,
    );
  }

  /*
   * PRIORIDAD 2
   *
   * Si no hay eventos, seleccionamos
   * aleatoriamente un tipo de promoción.
   *
   * Así las entrevistas no tienen
   * más probabilidades únicamente
   * por existir más vídeos disponibles.
   */

  const grupos:
    PromocionPublicacion[][] = [
      promociones.entrevistas,

      promociones.redes,

      promociones.web,
    ].filter(
      (grupo) =>
        grupo.length > 0,
    );

  if (
    grupos.length === 0
  ) {
    return null;
  }

  const gruposAlternativos =
    grupos
      .map(
        (grupo) =>
          grupo.filter(
            (promocion) =>
              promocion.id !== excluirId,
          ),
      )
      .filter(
        (grupo) =>
          grupo.length > 0,
      );

  const gruposDisponibles =
    gruposAlternativos.length > 0
      ? gruposAlternativos
      : grupos;

  const indiceGrupo =
    Math.floor(
      Math.random() *
      gruposDisponibles.length,
    );

  return seleccionarElementoAleatorio(
    gruposDisponibles[indiceGrupo] ?? [],

    excluirId,
  );
}

// ======================================================
// SELECCIÓN MANUAL POR TIPO
// ======================================================

export function seleccionarPromocionPorTipo(
  promociones: PromocionesDisponiblesPublicacion,

  tipo: TipoPromocionPublicacion,

  excluirId?: string | null,
): PromocionPublicacion | null {
  return seleccionarElementoAleatorio(
    filtrarPromocionesPorTipo(
      promociones,

      tipo,
    ),

    excluirId,
  );
}

// ======================================================
// INFORMACIÓN DE LA PLAYLIST
// ======================================================

export const CONFIGURACION_ENTREVISTAS_PROMOCION = {
  playlistId:
    PLAYLIST_ID,

  playlistUrl:
    PLAYLIST_URL,

  maximoEntrevistas:
    MAXIMO_ENTREVISTAS,
} as const;
