
import {
  validarConfiguracionPromocion,
} from "./gestionarContenidoPublicacion";

import type {
  ActualizarPublicacionPartidos,
  CampoModificadoPartido,
  DatosOriginalesPartidoPublicacion,
  ErrorCampoPublicacion,
  EstadoPartidoPublicacion,
  EstadoPublicacionPartidos,
  IdiomaPublicacionPartidos,
  OrigenPartidoPublicacion,
  PartidoPublicacion,
  PlantillaPublicacionPartidos,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface ResultadoValidacion {
  valido: boolean;
  datos: ActualizarPublicacionPartidos | null;
  errores: ErrorCampoPublicacion[];
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const IDIOMAS_PERMITIDOS =
  new Set<IdiomaPublicacionPartidos>([
    "es",
    "ca",
  ]);

const ESTADOS_PUBLICACION =
  new Set<EstadoPublicacionPartidos>([
    "borrador",
    "finalizada",
    "archivada",
  ]);

const PLANTILLAS_PERMITIDAS =
  new Set<PlantillaPublicacionPartidos>([
    "partidos-semana",
  ]);

const ORIGENES_PARTIDO =
  new Set<OrigenPartidoPublicacion>([
    "fbib",
    "cba",
    "manual",
  ]);

const ESTADOS_PARTIDO =
  new Set<EstadoPartidoPublicacion>([
    "partido",
    "modificado",
    "cancelado",
    "aplazado",
    "descansa",
  ]);

const CAMPOS_MODIFICABLES =
  new Set<CampoModificadoPartido>([
    "fecha",
    "hora",
    "campo",
    "pabellon",
    "municipio",
    "direccion",
    "localidad",
    "codigoPostal",
    "equipacion",
    "nombreEquipo",
    "nombreRival",
    "categoria",
    "competicion",
    "nivel",
    "grupo",
    "jornada",
    "local",
  ]);

const MAXIMO_PARTIDOS = 100;

// Valor conservado por compatibilidad con Supabase.
// El nuevo generador no utiliza la paginación.

const PARTIDOS_POR_IMAGEN_COMPATIBILIDAD = 20;

// ======================================================
// NORMALIZACIÓN DE VALORES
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

function convertirTexto(
  valor: unknown,
): string {
  return typeof valor === "string"
    ? valor.trim()
    : "";
}

function convertirTextoNullable(
  valor: unknown,
): string | null {
  return convertirTexto(valor) || null;
}

function convertirBooleano(
  valor: unknown,
  predeterminado = false,
): boolean {
  return typeof valor === "boolean"
    ? valor
    : predeterminado;
}

function convertirBooleanoNullable(
  valor: unknown,
): boolean | null {
  return typeof valor === "boolean"
    ? valor
    : null;
}

function convertirEntero(
  valor: unknown,
  predeterminado: number,
): number {
  if (
    typeof valor !== "number" ||
    !Number.isInteger(valor)
  ) {
    return predeterminado;
  }

  return valor;
}

// ======================================================
// FECHAS Y HORAS
// ======================================================

function esFechaIsoValida(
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

function normalizarFecha(
  valor: unknown,
): string | null {
  const fecha =
    convertirTextoNullable(valor);

  return fecha && esFechaIsoValida(fecha)
    ? fecha
    : null;
}

function normalizarHora(
  valor: unknown,
): string | null {
  const hora =
    convertirTextoNullable(valor);

  if (!hora) {
    return null;
  }

  const coincidencia = hora.match(
    /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/,
  );

  if (!coincidencia) {
    return null;
  }

  return `${coincidencia[1]}:${coincidencia[2]}`;
}

function normalizarFechaHora(
  valor: unknown,
): string | null {
  const texto =
    convertirTextoNullable(valor);

  if (!texto) {
    return null;
  }

  const fecha =
    new Date(texto);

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
// VALIDACIÓN DE URL
// ======================================================

function esUrlPermitida(
  valor: string,
): boolean {
  if (
    valor.startsWith("/") &&
    !valor.startsWith("//") &&
    !valor.includes("\\")
  ) {
    return true;
  }

  try {
    const url =
      new URL(valor);

    return (
      url.protocol === "https:" ||
      url.protocol === "http:"
    );
  } catch {
    return false;
  }
}

// ======================================================
// GESTIÓN DE ERRORES
// ======================================================

function agregarError(
  errores: ErrorCampoPublicacion[],
  campo: string,
  mensaje: string,
): void {
  errores.push({
    campo,
    mensaje,
  });
}

function validarLongitud(
  valor: string | null,
  maximo: number,
  campo: string,
  errores: ErrorCampoPublicacion[],
): void {
  if (
    valor &&
    valor.length > maximo
  ) {
    agregarError(
      errores,
      campo,
      `El campo no puede superar los ${maximo} caracteres.`,
    );
  }
}

function validarUrlOpcional(
  valor: unknown,
  campo: string,
  errores: ErrorCampoPublicacion[],
): string | null {
  const url =
    convertirTextoNullable(valor);

  if (
    url &&
    !esUrlPermitida(url)
  ) {
    agregarError(
      errores,
      campo,
      "La dirección de la imagen no es válida.",
    );
  }

  validarLongitud(
    url,
    2048,
    campo,
    errores,
  );

  return url;
}

// ======================================================
// DATOS ORIGINALES
// ======================================================

function normalizarDatosOriginales(
  valor: unknown,
): DatosOriginalesPartidoPublicacion | null {
  if (!esObjeto(valor)) {
    return null;
  }

  return {
    fecha:
      normalizarFecha(valor.fecha),

    hora:
      normalizarHora(valor.hora),

    nombreEquipo:
      convertirTexto(valor.nombreEquipo),

    nombreRival:
      convertirTexto(valor.nombreRival),

    categoria:
      convertirTextoNullable(valor.categoria),

    competicion:
      convertirTextoNullable(valor.competicion),

    nivel:
      convertirTextoNullable(valor.nivel),

    grupo:
      convertirTextoNullable(valor.grupo),

    jornada:
      convertirTextoNullable(valor.jornada),

    campo:
      convertirTexto(valor.campo),

    pabellon:
      convertirTextoNullable(valor.pabellon),

    municipio:
      convertirTextoNullable(valor.municipio),

    direccion:
      convertirTextoNullable(valor.direccion),

    localidad:
      convertirTextoNullable(valor.localidad),

    codigoPostal:
      convertirTextoNullable(valor.codigoPostal),

    equipacion:
      convertirTextoNullable(valor.equipacion),

    local:
      convertirBooleanoNullable(valor.local),
  };
}

// ======================================================
// CAMPOS MODIFICADOS
// ======================================================

function normalizarCamposModificados(
  valor: unknown,
): CampoModificadoPartido[] {
  if (!Array.isArray(valor)) {
    return [];
  }

  const campos =
    new Set<CampoModificadoPartido>();

  for (const elemento of valor) {
    const campo = convertirTexto(
      elemento,
    ) as CampoModificadoPartido;

    if (
      CAMPOS_MODIFICABLES.has(campo)
    ) {
      campos.add(campo);
    }
  }

  return [...campos];
}

// ======================================================
// VALIDAR PARTIDO
// ======================================================

function validarPartido(
  valor: unknown,
  indice: number,
  errores: ErrorCampoPublicacion[],
): PartidoPublicacion | null {
  const ruta =
    `partidos.${indice}`;

  if (!esObjeto(valor)) {
    agregarError(
      errores,
      ruta,
      "El partido no tiene un formato válido.",
    );

    return null;
  }

  const estado = convertirTexto(
    valor.estado,
  ) as EstadoPartidoPublicacion;

  // Las publicaciones antiguas pueden contener
  // descansos. No se guardarán en el nuevo sistema.

  if (estado === "descansa") {
    return null;
  }

  const origen = convertirTexto(
    valor.origen,
  ) as OrigenPartidoPublicacion;

  const id =
    convertirTexto(valor.id);

  const orden =
    convertirEntero(
      valor.orden,
      indice + 1,
    );

  const visible =
    convertirBooleano(
      valor.visible,
      true,
    );

  // ====================================================
  // IDENTIFICADORES
  // ====================================================

  const partidoFbibId =
    convertirTextoNullable(
      valor.partidoFbibId,
    );

  const idPartidoFbib =
    convertirTextoNullable(
      valor.idPartidoFbib,
    );

  const idRegistro =
    convertirTextoNullable(
      valor.idRegistro,
    );

  const equipoId =
    convertirTextoNullable(
      valor.equipoId,
    );

  const equipoFbibId =
    convertirTextoNullable(
      valor.equipoFbibId,
    );

  const rivalFbibId =
    convertirTextoNullable(
      valor.rivalFbibId,
    );

  // ====================================================
  // EQUIPOS
  // ====================================================

  const nombreEquipo =
    convertirTexto(
      valor.nombreEquipo,
    );

  const nombreRival =
    convertirTexto(
      valor.nombreRival,
    );

  // ====================================================
  // ESCUDOS
  // ====================================================

  const imagenEquipo =
    validarUrlOpcional(
      valor.imagenEquipo,

      `${ruta}.imagenEquipo`,

      errores,
    );

  const logoRival =
    validarUrlOpcional(
      valor.logoRival,

      `${ruta}.logoRival`,

      errores,
    );

  const escudoEquipoLocal =
    validarUrlOpcional(
      valor.escudoEquipoLocal,

      `${ruta}.escudoEquipoLocal`,

      errores,
    );

  const escudoEquipoVisitante =
    validarUrlOpcional(
      valor.escudoEquipoVisitante,

      `${ruta}.escudoEquipoVisitante`,

      errores,
    );

  // ====================================================
  // COMPETICIÓN
  // ====================================================

  const categoria =
    convertirTextoNullable(
      valor.categoria,
    );

  const competicion =
    convertirTextoNullable(
      valor.competicion,
    );

  const nivel =
    convertirTextoNullable(
      valor.nivel,
    );

  const grupo =
    convertirTextoNullable(
      valor.grupo,
    );

  const jornada =
    convertirTextoNullable(
      valor.jornada,
    );

  // ====================================================
  // FECHA Y HORA
  // ====================================================

  const fechaOriginal =
    convertirTextoNullable(
      valor.fecha,
    );

  const fecha =
    normalizarFecha(
      valor.fecha,
    );

  const horaOriginal =
    convertirTextoNullable(
      valor.hora,
    );

  const hora =
    normalizarHora(
      valor.hora,
    );

  // ====================================================
  // EQUIPACIÓN
  // ====================================================

  const equipacion =
    convertirTextoNullable(
      valor.equipacion,
    );

  // ====================================================
  // INSTALACIÓN
  // ====================================================

  const campo =
    convertirTexto(
      valor.campo,
    );

  const pabellon =
    convertirTextoNullable(
      valor.pabellon,
    );

  const municipio =
    convertirTextoNullable(
      valor.municipio,
    );

  const direccion =
    convertirTextoNullable(
      valor.direccion,
    );

  const localidad =
    convertirTextoNullable(
      valor.localidad,
    );

  const codigoPostal =
    convertirTextoNullable(
      valor.codigoPostal,
    );

  const local =
    convertirBooleanoNullable(
      valor.local,
    );

  // ====================================================
  // MODIFICACIONES
  // ====================================================

  const datosOriginales =
    normalizarDatosOriginales(
      valor.datosOriginales,
    );

  const camposModificados =
    normalizarCamposModificados(
      valor.camposModificados,
    );

  const mostrarMarcaEstado =
    convertirBooleano(
      valor.mostrarMarcaEstado,

      estado !== "partido",
    );

  const ultimaModificacion =
    normalizarFechaHora(
      valor.ultimaModificacion,
    );

  // ====================================================
  // COMPROBACIONES
  // ====================================================

  if (!id) {
    agregarError(
      errores,
      `${ruta}.id`,
      "El partido necesita un identificador.",
    );
  }

  if (
    !ORIGENES_PARTIDO.has(origen)
  ) {
    agregarError(
      errores,
      `${ruta}.origen`,
      "El origen del partido no es válido.",
    );
  }

  if (
    !ESTADOS_PARTIDO.has(estado)
  ) {
    agregarError(
      errores,
      `${ruta}.estado`,
      "El estado del partido no es válido.",
    );
  }

  if (
    orden < 1 ||
    orden > MAXIMO_PARTIDOS
  ) {
    agregarError(
      errores,
      `${ruta}.orden`,
      "El orden del partido no es válido.",
    );
  }

  if (!nombreEquipo) {
    agregarError(
      errores,
      `${ruta}.nombreEquipo`,
      "Debes indicar el nombre del equipo.",
    );
  }

  if (!nombreRival) {
    agregarError(
      errores,
      `${ruta}.nombreRival`,
      "Debes indicar el equipo rival.",
    );
  }

  // ====================================================
  // COMPROBAR FECHA Y HORA
  // ====================================================

  const requiereFecha =
    estado === "partido" ||
    estado === "modificado";

  if (
    requiereFecha &&
    !fecha
  ) {
    agregarError(
      errores,
      `${ruta}.fecha`,
      "Debes indicar una fecha válida para el partido.",
    );
  } else if (
    fechaOriginal &&
    !fecha
  ) {
    agregarError(
      errores,
      `${ruta}.fecha`,
      "La fecha del partido no es válida.",
    );
  }

  if (
    horaOriginal &&
    !hora
  ) {
    agregarError(
      errores,
      `${ruta}.hora`,
      "La hora del partido no es válida.",
    );
  }

  // ====================================================
  // LONGITUD DE IDENTIFICADORES
  // ====================================================

  const identificadores = {
    id,
    partidoFbibId,
    idPartidoFbib,
    idRegistro,
    equipoId,
    equipoFbibId,
    rivalFbibId,
  };

  for (
    const [clave, contenido]
    of Object.entries(identificadores)
  ) {
    validarLongitud(
      contenido,
      200,
      `${ruta}.${clave}`,
      errores,
    );
  }

  // ====================================================
  // LONGITUD DE TEXTOS
  // ====================================================

  const textos = {
    nombreEquipo,
    nombreRival,
    categoria,
    competicion,
    nivel,
    grupo,
    jornada,
    campo,
    pabellon,
    municipio,
    localidad,
  };

  for (
    const [clave, contenido]
    of Object.entries(textos)
  ) {
    validarLongitud(
      contenido,
      200,
      `${ruta}.${clave}`,
      errores,
    );
  }

  validarLongitud(
    direccion,
    300,
    `${ruta}.direccion`,
    errores,
  );

  validarLongitud(
    codigoPostal,
    20,
    `${ruta}.codigoPostal`,
    errores,
  );

  validarLongitud(
    equipacion,
    50,
    `${ruta}.equipacion`,
    errores,
  );

  // ====================================================
  // LONGITUD DE DATOS ORIGINALES
  // ====================================================

  if (datosOriginales) {
    for (
      const [clave, contenido]
      of Object.entries(datosOriginales)
    ) {
      if (
        typeof contenido === "string"
      ) {
        validarLongitud(
          contenido,
          300,
          `${ruta}.datosOriginales.${clave}`,
          errores,
        );
      }
    }
  }

  // ====================================================
  // RESULTADO DEL PARTIDO
  // ====================================================

  return {
    id,

    orden,

    visible,

    origen,

    estado,

    partidoFbibId:
      origen === "cba"
        ? null
        : partidoFbibId,

    idPartidoFbib:
      origen === "cba"
        ? null
        : idPartidoFbib ?? partidoFbibId,

    idRegistro,

    equipoId,
    equipoFbibId,
    rivalFbibId,

    nombreEquipo,
    nombreRival,

    imagenEquipo,
    logoRival,

    escudoEquipoLocal,
    escudoEquipoVisitante,

    categoria,
    competicion,
    nivel,
    grupo,
    jornada,

    fecha,
    hora,

    equipacion,

    campo,
    pabellon,
    municipio,

    direccion,
    localidad,
    codigoPostal,

    local,

    datosOriginales,
    camposModificados,

    mostrarMarcaEstado,

    ultimaModificacion,
  };
}

// ======================================================
// VALIDAR PUBLICACIÓN COMPLETA
// ======================================================

export function validarPublicacionPartidos(
  valor: unknown,
): ResultadoValidacion {
  const errores:
    ErrorCampoPublicacion[] = [];

  if (!esObjeto(valor)) {
    return {
      valido: false,

      datos: null,

      errores: [
        {
          campo: "datos",

          mensaje:
            "Los datos de la publicación no tienen un formato válido.",
        },
      ],
    };
  }

  // ====================================================
  // DATOS GENERALES
  // ====================================================

  const nombre =
    convertirTexto(
      valor.nombre,
    );

  const titulo =
    convertirTexto(
      valor.titulo,
    );

  const idioma = convertirTexto(
    valor.idioma,
  ) as IdiomaPublicacionPartidos;

  const fechaInicio =
    convertirTexto(
      valor.fechaInicio,
    );

  const fechaFin =
    convertirTexto(
      valor.fechaFin,
    );

  const plantilla = (
    convertirTexto(
      valor.plantilla,
    ) ||
    "partidos-semana"
  ) as PlantillaPublicacionPartidos;

  const estado = convertirTexto(
    valor.estado,
  ) as EstadoPublicacionPartidos;

  const temporadaId =
    convertirTextoNullable(
      valor.temporadaId,
    );

  const fondo =
    validarUrlOpcional(
      valor.fondo,
      "fondo",
      errores,
    );

  // ====================================================
  // VALIDAR CONFIGURACIÓN PROMOCIONAL
  // ====================================================

  /*
   * La promoción es independiente
   * del listado de partidos.
   *
   * Si no se recibe la propiedad,
   * la mantenemos como ausente para
   * permitir que el servicio de guardado
   * conserve la selección anterior.
   *
   * En publicaciones nuevas se aplicará
   * la configuración predeterminada.
   */

  const validacionPromocion =
    valor.promocion !== undefined
      ? validarConfiguracionPromocion(
          valor.promocion,
        )
      : null;

  if (
    validacionPromocion &&
    !validacionPromocion.valido
  ) {
    errores.push(
      ...validacionPromocion.errores,
    );
  }

  // ====================================================
  // VALIDAR DATOS GENERALES
  // ====================================================

  if (!nombre) {
    agregarError(
      errores,
      "nombre",
      "Debes indicar un nombre para la publicación.",
    );
  }

  if (!titulo) {
    agregarError(
      errores,
      "titulo",
      "Debes indicar un título para la publicación.",
    );
  }

  validarLongitud(
    nombre,
    150,
    "nombre",
    errores,
  );

  validarLongitud(
    titulo,
    150,
    "titulo",
    errores,
  );

  validarLongitud(
    temporadaId,
    200,
    "temporadaId",
    errores,
  );

  if (
    !IDIOMAS_PERMITIDOS.has(idioma)
  ) {
    agregarError(
      errores,
      "idioma",
      "El idioma seleccionado no es válido.",
    );
  }

  if (
    !esFechaIsoValida(fechaInicio)
  ) {
    agregarError(
      errores,
      "fechaInicio",
      "La fecha inicial no es válida.",
    );
  }

  if (
    !esFechaIsoValida(fechaFin)
  ) {
    agregarError(
      errores,
      "fechaFin",
      "La fecha final no es válida.",
    );
  }

  if (
    esFechaIsoValida(fechaInicio) &&
    esFechaIsoValida(fechaFin) &&
    fechaFin < fechaInicio
  ) {
    agregarError(
      errores,
      "fechaFin",
      "La fecha final no puede ser anterior a la inicial.",
    );
  }

  if (
    !PLANTILLAS_PERMITIDAS.has(
      plantilla,
    )
  ) {
    agregarError(
      errores,
      "plantilla",
      "La plantilla seleccionada no es válida.",
    );
  }

  if (
    !ESTADOS_PUBLICACION.has(
      estado,
    )
  ) {
    agregarError(
      errores,
      "estado",
      "El estado de la publicación no es válido.",
    );
  }

  // ====================================================
  // VALIDAR LISTADO DE PARTIDOS
  // ====================================================

  if (
    !Array.isArray(valor.partidos)
  ) {
    agregarError(
      errores,
      "partidos",
      "El listado de partidos no es válido.",
    );
  }

  const partidosEntrada =
    Array.isArray(valor.partidos)
      ? valor.partidos
      : [];

  if (
    partidosEntrada.length >
    MAXIMO_PARTIDOS
  ) {
    agregarError(
      errores,
      "partidos",
      `Una publicación no puede contener más de ${MAXIMO_PARTIDOS} partidos.`,
    );
  }

  const partidos =
    partidosEntrada.flatMap(
      (partido, indice) => {
        const validado =
          validarPartido(
            partido,
            indice,
            errores,
          );

        return validado
          ? [validado]
          : [];
      },
    );

  // ====================================================
  // COMPROBAR PARTIDOS DUPLICADOS
  // ====================================================

  const ids =
    new Set<string>();

  const idsFbib =
    new Set<string>();

  const idsRegistrosCba =
    new Set<string>();

  partidos.forEach(
    (partido, indice) => {
      // ----------------------------------------------
      // IDENTIFICADOR DE LA PUBLICACIÓN
      // ----------------------------------------------

      if (
        ids.has(partido.id)
      ) {
        agregarError(
          errores,
          `partidos.${indice}.id`,
          "El partido está duplicado.",
        );
      }

      ids.add(partido.id);

      // ----------------------------------------------
      // IDENTIFICADOR FBIB
      // ----------------------------------------------

      const idFbib =
        partido.idPartidoFbib ??
        partido.partidoFbibId;

      if (idFbib) {
        if (
          idsFbib.has(idFbib)
        ) {
          agregarError(
            errores,
            `partidos.${indice}.partidoFbibId`,
            "Este partido de FBIB ya está incluido.",
          );
        }

        idsFbib.add(idFbib);
      }

      // ----------------------------------------------
      // IDENTIFICADOR INTERNO DEL CLUB
      // ----------------------------------------------

      if (
        partido.origen === "cba" &&
        partido.idRegistro
      ) {
        if (
          idsRegistrosCba.has(
            partido.idRegistro,
          )
        ) {
          agregarError(
            errores,
            `partidos.${indice}.idRegistro`,
            "Este partido del club ya está incluido.",
          );
        }

        idsRegistrosCba.add(
          partido.idRegistro,
        );
      }
    },
  );

  // ====================================================
  // VALIDACIÓN SEGÚN EL ESTADO
  // ====================================================

  const partidosVisibles =
    partidos.filter(
      (partido) =>
        partido.visible,
    );

  if (
    estado === "finalizada" &&
    partidosVisibles.length === 0
  ) {
    agregarError(
      errores,
      "partidos",
      "La publicación debe contener al menos un partido visible para poder finalizarse.",
    );
  }

  /*
   * No obligamos a mostrar una promoción
   * para poder finalizar una publicación.
   *
   * La publicidad puede estar desactivada
   * o no disponer de espacio suficiente.
   */

  // ====================================================
  // COMPROBAR ERRORES
  // ====================================================

  if (errores.length > 0) {
    return {
      valido: false,

      datos: null,

      errores,
    };
  }

  // ====================================================
  // NORMALIZAR ORDEN FINAL
  // ====================================================

  const partidosOrdenados = [
    ...partidos,
  ]
    .sort(
      (primero, segundo) =>
        primero.orden -
        segundo.orden,
    )
    .map(
      (partido, indice) => ({
        ...partido,

        orden:
          indice + 1,
      }),
    );

  // ====================================================
  // PREPARAR DATOS VALIDADOS
  // ====================================================

  const datos: ActualizarPublicacionPartidos = {
    temporadaId,

    nombre,
    titulo,
    idioma,

    fechaInicio,
    fechaFin,

    plantilla,

    fondo,

    partidos:
      partidosOrdenados,

    partidosPorImagen:
      PARTIDOS_POR_IMAGEN_COMPATIBILIDAD,

    estado,

    /*
     * Solo incorporamos la promoción si
     * el cliente ha enviado esta propiedad.
     *
     * Así distinguimos entre una petición
     * antigua y un cambio explícito de
     * configuración promocional.
     */

    ...(validacionPromocion
      ? {
          promocion:
            validacionPromocion.promocion,
        }
      : {}),
  };

  // ====================================================
  // RESULTADO
  // ====================================================

  return {
    valido: true,

    datos,

    errores: [],
  };
}
