
import {
  CONFIGURACION_PROMOCION_PREDETERMINADA,
} from "@tipos/PublicacionPartidosPanel";

import type {
  ConfiguracionPromocionPublicacion,
  DatosBasePromocionPublicacion,
  ErrorCampoPublicacion,
  PartidoPublicacion,
  PromocionPublicacion,
  RedSocialPromocionPublicacion,
  TipoRedSocialPromocion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

export interface ContenidoPublicacionGuardado {
  version: 2;

  partidos: PartidoPublicacion[];

  promocion: ConfiguracionPromocionPublicacion;
}

export interface ContenidoPublicacionRecuperado {
  version: 1 | 2;

  partidos: unknown[];

  promocion: ConfiguracionPromocionPublicacion;
}

export interface ResultadoValidacionPromocion {
  valido: boolean;

  promocion: ConfiguracionPromocionPublicacion;

  errores: ErrorCampoPublicacion[];
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const VERSION_CONTENIDO = 2 as const;

const MAXIMO_TITULO = 300;

const MAXIMO_DESCRIPCION = 600;

const MAXIMO_URL = 2048;

const MAXIMO_IDENTIFICADOR = 150;

const MAXIMO_REDES = 5;

const MAXIMO_FUNCIONALIDADES = 10;

const TIPOS_REDES =
  new Set<TipoRedSocialPromocion>([
    "instagram",
    "facebook",
    "youtube",
    "tiktok",
    "x",
  ]);

// ======================================================
// UTILIDADES
// ======================================================

function esObjeto(
  valor: unknown,
): valor is Record<string, unknown> {
  return (
    typeof valor === "object" &&
    valor !== null &&
    !Array.isArray(valor)
  );
}

function texto(
  valor: unknown,
  longitudMaxima: number,
): string | null {
  if (
    typeof valor !== "string" &&
    typeof valor !== "number"
  ) {
    return null;
  }

  const resultado = String(valor)
    .trim()
    .replace(/\s+/g, " ");

  if (!resultado) {
    return null;
  }

  return resultado.slice(
    0,
    longitudMaxima,
  );
}

function identificador(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" ||
    valor.length > MAXIMO_IDENTIFICADOR
  ) {
    return null;
  }

  const resultado =
    valor.trim();

  if (
    !resultado ||
    !/^[A-Za-z0-9_-]+$/.test(resultado)
  ) {
    return null;
  }

  return resultado;
}

function booleano(
  valor: unknown,
  predeterminado = false,
): boolean {
  return typeof valor === "boolean"
    ? valor
    : predeterminado;
}

// ======================================================
// VALIDAR URL
// ======================================================

function normalizarUrl(
  valor: unknown,
  permitirRutaLocal = true,
): string | null {
  if (typeof valor !== "string") {
    return null;
  }

  const resultado =
    valor.trim();

  if (
    !resultado ||
    resultado.length > MAXIMO_URL ||
    /[\u0000-\u001f\u007f\\]/.test(resultado)
  ) {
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
// VALIDAR FECHA
// ======================================================

function normalizarFecha(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor)
  ) {
    return null;
  }

  const fecha =
    new Date(
      `${valor}T12:00:00Z`,
    );

  if (
    Number.isNaN(fecha.getTime()) ||
    fecha.toISOString().slice(0, 10) !== valor
  ) {
    return null;
  }

  return valor;
}

// ======================================================
// VALIDAR HORA
// ======================================================

function normalizarHora(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string"
  ) {
    return null;
  }

  const coincidencia =
    valor.trim().match(
      /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/,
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
// VALIDAR FECHA Y HORA
// ======================================================

function normalizarFechaHora(
  valor: unknown,
): string | null {
  if (
    typeof valor !== "string" ||
    !valor.trim() ||
    valor.length > 50
  ) {
    return null;
  }

  const fecha =
    new Date(valor);

  if (
    Number.isNaN(
      fecha.getTime(),
    )
  ) {
    return null;
  }

  return fecha.toISOString();
}

// ======================================================
// CONFIGURACIÓN PREDETERMINADA
// ======================================================

export function crearConfiguracionPromocionPredeterminada():
  ConfiguracionPromocionPublicacion {
  return {
    ...CONFIGURACION_PROMOCION_PREDETERMINADA,
  };
}

// ======================================================
// DATOS BASE DE UNA PROMOCIÓN
// ======================================================

function normalizarDatosBasePromocion(
  valor: Record<string, unknown>,
): DatosBasePromocionPublicacion | null {
  const id =
    identificador(valor.id);

  const titulo =
    texto(
      valor.titulo,
      MAXIMO_TITULO,
    );

  if (
    !id ||
    !titulo
  ) {
    return null;
  }

  return {
    id,

    titulo,

    subtitulo:
      texto(
        valor.subtitulo,
        MAXIMO_TITULO,
      ),

    descripcion:
      texto(
        valor.descripcion,
        MAXIMO_DESCRIPCION,
      ),

    imagen:
      normalizarUrl(
        valor.imagen,
      ),

    url:
      normalizarUrl(
        valor.url,
      ),

    textoAccion:
      texto(
        valor.textoAccion,
        150,
      ),
  };
}

// ======================================================
// NORMALIZAR RED SOCIAL
// ======================================================

function normalizarRedSocial(
  valor: unknown,
): RedSocialPromocionPublicacion | null {
  if (!esObjeto(valor)) {
    return null;
  }

  const tipo =
    valor.tipo as TipoRedSocialPromocion;

  if (
    !TIPOS_REDES.has(tipo)
  ) {
    return null;
  }

  const nombre =
    texto(
      valor.nombre,
      100,
    );

  const url =
    normalizarUrl(
      valor.url,
      false,
    );

  if (
    !nombre ||
    !url
  ) {
    return null;
  }

  return {
    tipo,

    nombre,

    usuario:
      texto(
        valor.usuario,
        150,
      ),

    url,

    icono:
      normalizarUrl(
        valor.icono,
      ),
  };
}

// ======================================================
// NORMALIZAR LISTADO DE REDES
// ======================================================

function normalizarRedesSociales(
  valor: unknown,
): RedSocialPromocionPublicacion[] {
  if (
    !Array.isArray(valor)
  ) {
    return [];
  }

  const redes =
    new Map<
      TipoRedSocialPromocion,
      RedSocialPromocionPublicacion
    >();

  for (
    const elemento of valor.slice(0, 20)
  ) {
    const red =
      normalizarRedSocial(
        elemento,
      );

    if (
      red &&
      !redes.has(red.tipo)
    ) {
      redes.set(
        red.tipo,
        red,
      );
    }

    if (
      redes.size >= MAXIMO_REDES
    ) {
      break;
    }
  }

  return [
    ...redes.values(),
  ];
}

// ======================================================
// NORMALIZAR FUNCIONALIDADES DE LA WEB
// ======================================================

function normalizarFuncionalidades(
  valor: unknown,
): string[] {
  if (
    !Array.isArray(valor)
  ) {
    return [];
  }

  const funcionalidades =
    valor
      .slice(
        0,
        MAXIMO_FUNCIONALIDADES,
      )
      .map(
        (elemento) =>
          texto(
            elemento,
            100,
          ),
      )
      .filter(
        (
          elemento,
        ): elemento is string =>
          elemento !== null,
      );

  return [
    ...new Set(funcionalidades),
  ];
}

// ======================================================
// NORMALIZAR CONTENIDO PROMOCIONAL
// ======================================================

export function normalizarPromocionPublicacion(
  valor: unknown,
): PromocionPublicacion | null {
  if (!esObjeto(valor)) {
    return null;
  }

  const datosBase =
    normalizarDatosBasePromocion(
      valor,
    );

  if (!datosBase) {
    return null;
  }

  switch (valor.tipo) {
    // ==================================================
    // EVENTO
    // ==================================================

    case "evento": {
      if (
        !esObjeto(valor.datosEvento)
      ) {
        return null;
      }

      const datos =
        valor.datosEvento;

      const eventoId =
        identificador(
          datos.eventoId,
        );

      const fechaInicio =
        normalizarFecha(
          datos.fechaInicio,
        );

      const fechaFin =
        normalizarFecha(
          datos.fechaFin,
        );

      if (
        !eventoId ||
        !fechaInicio
      ) {
        return null;
      }

      if (
        fechaFin &&
        fechaFin < fechaInicio
      ) {
        return null;
      }

      return {
        ...datosBase,

        tipo: "evento",

        datosEvento: {
          eventoId,

          fechaInicio,

          fechaFin,

          horaInicio:
            normalizarHora(
              datos.horaInicio,
            ),

          horaFin:
            normalizarHora(
              datos.horaFin,
            ),

          todoElDia:
            booleano(
              datos.todoElDia,
            ),

          ubicacion:
            texto(
              datos.ubicacion,
              300,
            ),

          direccion:
            texto(
              datos.direccion,
              300,
            ),

          requiereInscripcion:
            booleano(
              datos.requiereInscripcion,
            ),

          urlInscripcion:
            normalizarUrl(
              datos.urlInscripcion,
            ),
        },
      };
    }

    // ==================================================
    // ENTREVISTA
    // ==================================================

    case "entrevista": {
      if (
        !esObjeto(
          valor.datosEntrevista,
        )
      ) {
        return null;
      }

      const datos =
        valor.datosEntrevista;

      const videoId =
        identificador(
          datos.videoId,
        );

      if (
        !videoId ||
        !/^[A-Za-z0-9_-]{11}$/.test(videoId)
      ) {
        return null;
      }

      /*
       * La URL de YouTube se reconstruye
       * desde el identificador del vídeo.
       */

      const urlVideo =
        `https://www.youtube.com/watch?v=${videoId}`;

      return {
        ...datosBase,

        tipo: "entrevista",

        url:
          urlVideo,

        imagen:
          datosBase.imagen ??
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,

        datosEntrevista: {
          videoId,

          fechaPublicacion:
            normalizarFechaHora(
              datos.fechaPublicacion,
            ),

          miniaturaAlternativa:
            normalizarUrl(
              datos.miniaturaAlternativa,
            ) ??
            `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,

          urlVideo,
        },
      };
    }

    // ==================================================
    // REDES SOCIALES
    // ==================================================

    case "redes": {
      if (
        !esObjeto(
          valor.datosRedes,
        )
      ) {
        return null;
      }

      const redes =
        normalizarRedesSociales(
          valor.datosRedes.redes,
        );

      if (
        redes.length === 0
      ) {
        return null;
      }

      return {
        ...datosBase,

        tipo: "redes",

        datosRedes: {
          redes,
        },
      };
    }

    // ==================================================
    // PÁGINA WEB
    // ==================================================

    case "web": {
      if (
        !esObjeto(
          valor.datosWeb,
        )
      ) {
        return null;
      }

      return {
        ...datosBase,

        tipo: "web",

        datosWeb: {
          seccionId:
            identificador(
              valor.datosWeb.seccionId,
            ),

          funcionalidades:
            normalizarFuncionalidades(
              valor.datosWeb.funcionalidades,
            ),
        },
      };
    }

    default:
      return null;
  }
}

// ======================================================
// VALIDAR CONFIGURACIÓN PROMOCIONAL
// ======================================================

export function validarConfiguracionPromocion(
  valor: unknown,
): ResultadoValidacionPromocion {
  const errores:
    ErrorCampoPublicacion[] = [];

  /*
   * Las publicaciones antiguas no contienen
   * ninguna configuración promocional.
   *
   * En ese caso utilizamos el modo automático.
   */

  if (
    valor === undefined ||
    valor === null
  ) {
    return {
      valido: true,

      promocion:
        crearConfiguracionPromocionPredeterminada(),

      errores,
    };
  }

  if (!esObjeto(valor)) {
    return {
      valido: false,

      promocion:
        crearConfiguracionPromocionPredeterminada(),

      errores: [
        {
          campo: "promocion",

          mensaje:
            "La configuración promocional no es válida.",
        },
      ],
    };
  }

  const modo =
    valor.modo;

  if (
    modo !== "auto" &&
    modo !== "manual" &&
    modo !== "ninguno"
  ) {
    return {
      valido: false,

      promocion:
        crearConfiguracionPromocionPredeterminada(),

      errores: [
        {
          campo: "promocion.modo",

          mensaje:
            "El modo de selección promocional no es válido.",
        },
      ],
    };
  }

  // --------------------------------------------------
  // PUBLICACIÓN SIN PROMOCIÓN
  // --------------------------------------------------

  if (modo === "ninguno") {
    return {
      valido: true,

      promocion: {
        modo: "ninguno",

        seleccionada: null,

        fechaSeleccion: null,
      },

      errores,
    };
  }

  // --------------------------------------------------
  // NORMALIZAR CONTENIDO SELECCIONADO
  // --------------------------------------------------

  const seleccionada =
    normalizarPromocionPublicacion(
      valor.seleccionada,
    );

  if (
    valor.seleccionada !== undefined &&
    valor.seleccionada !== null &&
    !seleccionada
  ) {
    errores.push({
      campo:
        "promocion.seleccionada",

      mensaje:
        "Los datos del contenido promocional seleccionado no son válidos.",
    });
  }

  // --------------------------------------------------
  // SELECCIÓN MANUAL
  // --------------------------------------------------

  if (
    modo === "manual" &&
    !seleccionada
  ) {
    errores.push({
      campo:
        "promocion.seleccionada",

      mensaje:
        "Debes seleccionar un contenido promocional.",
    });
  }

  // --------------------------------------------------
  // RESULTADO
  // --------------------------------------------------

  return {
    valido:
      errores.length === 0,

    promocion: {
      modo,

      seleccionada,

      fechaSeleccion:
        seleccionada
          ? normalizarFechaHora(
              valor.fechaSeleccion,
            )
          : null,
    },

    errores,
  };
}

// ======================================================
// RECUPERAR CONFIGURACIÓN GUARDADA
// ======================================================

export function recuperarConfiguracionPromocion(
  valor: unknown,
): ConfiguracionPromocionPublicacion {
  const resultado =
    validarConfiguracionPromocion(
      valor,
    );

  if (
    !resultado.valido
  ) {
    return crearConfiguracionPromocionPredeterminada();
  }

  return resultado.promocion;
}

// ======================================================
// LEER CONTENIDO JSON DE SUPABASE
// ======================================================

export function recuperarContenidoPublicacion(
  valor: unknown,
): ContenidoPublicacionRecuperado {
  /*
   * VERSION 1
   *
   * Formato de las publicaciones existentes:
   *
   * [
   *   { partido },
   *   { partido }
   * ]
   */

  if (Array.isArray(valor)) {
    return {
      version: 1,

      partidos: valor,

      promocion:
        crearConfiguracionPromocionPredeterminada(),
    };
  }

  /*
   * VERSION 2
   *
   * Nuevo formato:
   *
   * {
   *   version: 2,
   *   partidos: [],
   *   promocion: {}
   * }
   */

  if (
    esObjeto(valor) &&
    valor.version === VERSION_CONTENIDO &&
    Array.isArray(valor.partidos)
  ) {
    return {
      version: VERSION_CONTENIDO,

      partidos:
        valor.partidos,

      promocion:
        recuperarConfiguracionPromocion(
          valor.promocion,
        ),
    };
  }

  /*
   * Si se recibe un formato desconocido,
   * no debemos interpretarlo como un listado
   * de partidos válido.
   */

  throw new Error(
    "El contenido almacenado de la publicación no tiene un formato reconocido.",
  );
}

// ======================================================
// PREPARAR CONTENIDO PARA SUPABASE
// ======================================================

export function prepararContenidoPublicacion(
  partidos: PartidoPublicacion[],

  promocion?: ConfiguracionPromocionPublicacion,
): ContenidoPublicacionGuardado {
  if (
    !Array.isArray(partidos)
  ) {
    throw new Error(
      "El listado de partidos no es válido.",
    );
  }

  const validacion =
    validarConfiguracionPromocion(
      promocion,
    );

  if (
    !validacion.valido
  ) {
    throw new Error(
      validacion.errores
        .map(
          (error) =>
            error.mensaje,
        )
        .join(" "),
    );
  }

  return {
    version: VERSION_CONTENIDO,

    partidos,

    promocion:
      validacion.promocion,
  };
}
