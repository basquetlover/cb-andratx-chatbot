
import {
  recuperarContenidoPublicacion,
} from "./gestionarContenidoPublicacion";

import type {
  CampoModificadoPartido,
  DatosOriginalesPartidoPublicacion,
  EstadoPartidoPublicacion,
  EstadoPublicacionPartidos,
  IdiomaPublicacionPartidos,
  OrigenPartidoPublicacion,
  PartidoPublicacion,
  PlantillaPublicacionPartidos,
  PublicacionPartidosPanel,
  ResumenPublicacionPartidos,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// ESTRUCTURA DE SUPABASE
// ======================================================

export interface FilaPublicacionPartidos {
  id: string;

  temporada_id: string | null;

  nombre: string | null;
  titulo: string | null;

  idioma: string | null;

  fecha_inicio: string;
  fecha_fin: string;

  plantilla: string | null;
  fondo: string | null;

  /*
   * Admite tanto el listado de partidos
   * antiguo como el nuevo contenido JSON
   * con configuración promocional.
   */

  partidos: unknown;

  partidos_por_imagen: number | null;

  estado: string | null;

  creado_por: string | null;
  actualizado_por: string | null;

  created_at: string;
  updated_at: string;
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

const FONDO_PREDETERMINADO =
  "/img/partidosSemana/fondo.png";

const ESCUDO_CLUB =
  "/favicon.svg";

// ======================================================
// CONVERSIÓN DE VALORES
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
  predeterminado = "",
): string {
  if (typeof valor !== "string") {
    return predeterminado;
  }

  return valor.trim() || predeterminado;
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

function convertirFecha(
  valor: unknown,
): string | null {
  const fecha =
    convertirTextoNullable(valor);

  if (!fecha) {
    return null;
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return null;
  }

  const resultado = new Date(
    `${fecha}T12:00:00Z`,
  );

  if (
    Number.isNaN(resultado.getTime()) ||
    resultado.toISOString().slice(0, 10) !== fecha
  ) {
    return null;
  }

  return fecha;
}

function convertirHora(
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

function convertirFechaHora(
  valor: unknown,
): string | null {
  const texto =
    convertirTextoNullable(valor);

  if (!texto) {
    return null;
  }

  const fecha = new Date(texto);

  if (Number.isNaN(fecha.getTime())) {
    return null;
  }

  return fecha.toISOString();
}

function formatearFechaCorta(
  valor: string,
): string {
  const fecha =
    convertirFecha(valor);

  if (!fecha) {
    return valor;
  }

  const [, mes, dia] =
    fecha.split("-");

  return `${dia}/${mes}`;
}

function generarNombrePublicacion(
  fechaInicio: string,
  fechaFin: string,
): string {
  return (
    `Semana ${formatearFechaCorta(fechaInicio)}` +
    ` al ${formatearFechaCorta(fechaFin)}`
  );
}

// ======================================================
// CONVERSIÓN DE ESTADOS
// ======================================================

function convertirIdioma(
  valor: unknown,
): IdiomaPublicacionPartidos {
  const idioma = convertirTexto(
    valor,
  ) as IdiomaPublicacionPartidos;

  return IDIOMAS_PERMITIDOS.has(idioma)
    ? idioma
    : "es";
}

function convertirEstadoPublicacion(
  valor: unknown,
): EstadoPublicacionPartidos {
  const estado = convertirTexto(
    valor,
  ) as EstadoPublicacionPartidos;

  return ESTADOS_PUBLICACION.has(estado)
    ? estado
    : "borrador";
}

function convertirPlantilla(
  valor: unknown,
): PlantillaPublicacionPartidos {
  const plantilla = convertirTexto(
    valor,
  ) as PlantillaPublicacionPartidos;

  return PLANTILLAS_PERMITIDAS.has(plantilla)
    ? plantilla
    : "partidos-semana";
}

function convertirOrigenPartido(
  valor: unknown,
): OrigenPartidoPublicacion {
  const origen = convertirTexto(
    valor,
  ) as OrigenPartidoPublicacion;

  return ORIGENES_PARTIDO.has(origen)
    ? origen
    : "manual";
}

function convertirEstadoPartido(
  valor: unknown,
): EstadoPartidoPublicacion {
  const estado = convertirTexto(
    valor,
  ) as EstadoPartidoPublicacion;

  return ESTADOS_PARTIDO.has(estado)
    ? estado
    : "partido";
}

// ======================================================
// CONVERSIÓN DEL FONDO
// ======================================================

function convertirFondo(
  valor: unknown,
): string {
  const fondo =
    convertirTextoNullable(valor);

  // Sustituir el fondo predeterminado antiguo.

  if (
    !fondo ||
    fondo === "/img/fondo.png"
  ) {
    return FONDO_PREDETERMINADO;
  }

  return fondo;
}

// ======================================================
// RECUPERAR DATOS ORIGINALES
// ======================================================

function convertirDatosOriginales(
  valor: unknown,
): DatosOriginalesPartidoPublicacion | null {
  if (!esObjeto(valor)) {
    return null;
  }

  return {
    fecha:
      convertirFecha(valor.fecha),

    hora:
      convertirHora(valor.hora),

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
// RECUPERAR CAMPOS MODIFICADOS
// ======================================================

function convertirCamposModificados(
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
// CONVERTIR UN PARTIDO
// ======================================================

function convertirPartido(
  valor: unknown,
  indice: number,
): PartidoPublicacion | null {
  if (!esObjeto(valor)) {
    return null;
  }

  const id =
    convertirTexto(valor.id);

  if (!id) {
    return null;
  }

  const origen =
    convertirOrigenPartido(valor.origen);

  const estado =
    convertirEstadoPartido(valor.estado);

  // Las publicaciones antiguas pueden incluir
  // equipos que descansan. Ya no deben aparecer.

  if (estado === "descansa") {
    return null;
  }

  // ====================================================
  // IDENTIFICADORES
  // ====================================================

  const partidoFbibId =
    origen === "cba"
      ? null
      : convertirTextoNullable(
          valor.partidoFbibId,
        );

  const idPartidoFbib =
    origen === "cba"
      ? null
      : convertirTextoNullable(
          valor.idPartidoFbib,
        ) ?? partidoFbibId;

  const idRegistro =
    convertirTextoNullable(
      valor.idRegistro,
    );

  // ====================================================
  // CONDICIÓN DE LOCAL O VISITANTE
  // ====================================================

  const local =
    convertirBooleanoNullable(
      valor.local,
    );

  // ====================================================
  // ESCUDOS
  // ====================================================

  const imagenEquipo =
    convertirTextoNullable(
      valor.imagenEquipo,
    ) ?? ESCUDO_CLUB;

  const logoRival =
    convertirTextoNullable(
      valor.logoRival,
    );

  const escudoEquipoLocal =
    convertirTextoNullable(
      valor.escudoEquipoLocal,
    ) ?? (
      local === true
        ? imagenEquipo
        : local === false
          ? logoRival
          : null
    );

  const escudoEquipoVisitante =
    convertirTextoNullable(
      valor.escudoEquipoVisitante,
    ) ?? (
      local === true
        ? logoRival
        : local === false
          ? imagenEquipo
          : null
    );

  // ====================================================
  // UBICACIÓN
  // ====================================================

  const campo =
    convertirTexto(valor.campo);

  const pabellon =
    convertirTextoNullable(
      valor.pabellon,
    ) ?? (
      local === true
        ? campo || null
        : null
    );

  const municipio =
    convertirTextoNullable(
      valor.municipio,
    );

  const localidad =
    convertirTextoNullable(
      valor.localidad,
    ) ?? municipio;

  // ====================================================
  // MODIFICACIONES ANTERIORES
  // ====================================================

  const datosOriginales =
    convertirDatosOriginales(
      valor.datosOriginales,
    );

  const camposModificados =
    convertirCamposModificados(
      valor.camposModificados,
    );

  const mostrarMarcaEstado =
    convertirBooleano(
      valor.mostrarMarcaEstado,
      estado !== "partido",
    );

  // ====================================================
  // RESULTADO
  // ====================================================

  return {
    id,

    orden:
      convertirEntero(
        valor.orden,
        indice + 1,
      ),

    visible:
      convertirBooleano(
        valor.visible,
        true,
      ),

    origen,
    estado,

    // Identificadores

    partidoFbibId,
    idPartidoFbib,
    idRegistro,

    equipoId:
      convertirTextoNullable(
        valor.equipoId,
      ),

    equipoFbibId:
      convertirTextoNullable(
        valor.equipoFbibId,
      ),

    rivalFbibId:
      convertirTextoNullable(
        valor.rivalFbibId,
      ),

    // Equipos

    nombreEquipo:
      convertirTexto(
        valor.nombreEquipo,
        "Equipo",
      ),

    nombreRival:
      convertirTexto(
        valor.nombreRival,
      ),

    // Escudos

    imagenEquipo,
    logoRival,

    escudoEquipoLocal,
    escudoEquipoVisitante,

    // Competición

    categoria:
      convertirTextoNullable(
        valor.categoria,
      ),

    competicion:
      convertirTextoNullable(
        valor.competicion,
      ),

    nivel:
      convertirTextoNullable(
        valor.nivel,
      ),

    grupo:
      convertirTextoNullable(
        valor.grupo,
      ),

    jornada:
      convertirTextoNullable(
        valor.jornada,
      ),

    // Fecha y hora

    fecha:
      convertirFecha(
        valor.fecha,
      ),

    hora:
      convertirHora(
        valor.hora,
      ),

    // Equipación

    equipacion:
      convertirTextoNullable(
        valor.equipacion,
      ),

    // Instalación

    campo,
    pabellon,
    municipio,
    localidad,

    direccion:
      convertirTextoNullable(
        valor.direccion,
      ),

    codigoPostal:
      convertirTextoNullable(
        valor.codigoPostal,
      ),

    local,

    // Modificaciones

    datosOriginales,
    camposModificados,
    mostrarMarcaEstado,

    ultimaModificacion:
      convertirFechaHora(
        valor.ultimaModificacion,
      ),
  };
}

// ======================================================
// EXTRAER LISTADO DE PARTIDOS
// ======================================================

function extraerListadoPartidos(
  valor: unknown,
): unknown[] {
  /*
   * Formato antiguo:
   * listado directo de partidos.
   */

  if (Array.isArray(valor)) {
    return valor;
  }

  /*
   * Nuevo formato:
   * contenido versionado con partidos
   * y configuración promocional.
   */

  if (
    esObjeto(valor) &&
    valor.version === 2 &&
    Array.isArray(valor.partidos)
  ) {
    return valor.partidos;
  }

  if (
    valor === null ||
    valor === undefined
  ) {
    return [];
  }

  throw new Error(
    "El listado de partidos almacenado no tiene un formato reconocido.",
  );
}

// ======================================================
// CONVERTIR EL LISTADO DE PARTIDOS
// ======================================================

export function convertirPartidosPublicacion(
  valor: unknown,
): PartidoPublicacion[] {
  const listado =
    extraerListadoPartidos(
      valor,
    );

  const idsEncontrados =
    new Set<string>();

  const partidos =
    listado.flatMap(
      (elemento, indice) => {
        const partido =
          convertirPartido(
            elemento,
            indice,
          );

        if (!partido) {
          return [];
        }

        if (
          idsEncontrados.has(
            partido.id,
          )
        ) {
          return [];
        }

        idsEncontrados.add(
          partido.id,
        );

        return [partido];
      },
    );

  return partidos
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
}

// ======================================================
// CONVERTIR UNA PUBLICACIÓN COMPLETA
// ======================================================

export function convertirFilaPublicacionPartidos(
  fila: FilaPublicacionPartidos,
): PublicacionPartidosPanel {
  // ====================================================
  // RECUPERAR CONTENIDO GUARDADO
  // ====================================================

  /*
   * El gestor de contenido reconoce
   * automáticamente las dos versiones.
   *
   * Para publicaciones anteriores,
   * devuelve una configuración
   * promocional automática sin selección.
   */

  const contenido =
    recuperarContenidoPublicacion(
      fila.partidos ?? [],
    );

  const partidos =
    convertirPartidosPublicacion(
      contenido.partidos,
    );

  const promocion =
    contenido.promocion;

  // ====================================================
  // CONFIGURACIÓN GENERAL
  // ====================================================

  const idioma =
    convertirIdioma(
      fila.idioma,
    );

  const tituloPredeterminado =
    idioma === "ca"
      ? "PARTITS DE LA SETMANA"
      : "PARTIDOS DE LA SEMANA";

  // ====================================================
  // RESULTADO
  // ====================================================

  return {
    id:
      fila.id,

    temporadaId:
      fila.temporada_id,

    nombre:
      convertirTexto(
        fila.nombre,
        generarNombrePublicacion(
          fila.fecha_inicio,
          fila.fecha_fin,
        ),
      ),

    titulo:
      convertirTexto(
        fila.titulo,
        tituloPredeterminado,
      ),

    idioma,

    fechaInicio:
      fila.fecha_inicio,

    fechaFin:
      fila.fecha_fin,

    plantilla:
      convertirPlantilla(
        fila.plantilla,
      ),

    fondo:
      convertirFondo(
        fila.fondo,
      ),

    partidos,

    /*
     * Nueva configuración promocional.
     *
     * La selección se recupera tal
     * como quedó almacenada en el proyecto.
     */

    promocion,

    /*
     * Campo antiguo conservado únicamente
     * por compatibilidad con Supabase.
     */

    partidosPorImagen: 20,

    estado:
      convertirEstadoPublicacion(
        fila.estado,
      ),

    creadoPor:
      fila.creado_por,

    actualizadoPor:
      fila.actualizado_por,

    createdAt:
      fila.created_at,

    updatedAt:
      fila.updated_at,
  };
}

// ======================================================
// GENERAR EL RESUMEN PARA EL HISTORIAL
// ======================================================

export function convertirResumenPublicacionPartidos(
  fila: FilaPublicacionPartidos,
): ResumenPublicacionPartidos {
  const publicacion =
    convertirFilaPublicacionPartidos(
      fila,
    );

  // ====================================================
  // CONTADORES DE PARTIDOS
  // ====================================================

  const partidosVisibles =
    publicacion.partidos.filter(
      (partido) =>
        partido.visible,
    );

  const totalPartidos =
    partidosVisibles.length;

  const totalCancelados =
    partidosVisibles.filter(
      (partido) =>
        partido.estado === "cancelado",
    ).length;

  const totalModificados =
    partidosVisibles.filter(
      (partido) =>
        partido.estado === "modificado",
    ).length;

  const totalAplazados =
    partidosVisibles.filter(
      (partido) =>
        partido.estado === "aplazado",
    ).length;

  const totalOcultos =
    publicacion.partidos.filter(
      (partido) =>
        !partido.visible,
    ).length;

  // ====================================================
  // INFORMACIÓN PROMOCIONAL
  // ====================================================

  /*
   * El historial puede mostrar qué
   * contenido promocional se ha
   * seleccionado en cada proyecto.
   *
   * Esto no significa necesariamente
   * que la promoción aparezca en la
   * imagen, ya que dependerá del
   * espacio disponible.
   */

  const promocionSeleccionada =
    publicacion.promocion?.modo !== "ninguno"
      ? publicacion.promocion?.seleccionada ??
        null
      : null;

  // ====================================================
  // RESULTADO
  // ====================================================

  return {
    id:
      publicacion.id,

    nombre:
      publicacion.nombre,

    titulo:
      publicacion.titulo,

    idioma:
      publicacion.idioma,

    fechaInicio:
      publicacion.fechaInicio,

    fechaFin:
      publicacion.fechaFin,

    estado:
      publicacion.estado,

    totalPartidos,

    totalCancelados,

    totalModificados,

    totalAplazados,

    totalOcultos,

    /*
     * Siempre se genera una única imagen,
     * independientemente de los partidos
     * y del contenido promocional.
     */

    totalPaginas:
      totalPartidos > 0
        ? 1
        : 0,

    tipoPromocion:
      promocionSeleccionada?.tipo ??
      null,

    tituloPromocion:
      promocionSeleccionada?.titulo ??
      null,

    creadoPor:
      publicacion.creadoPor,

    actualizadoPor:
      publicacion.actualizadoPor,

    createdAt:
      publicacion.createdAt,

    updatedAt:
      publicacion.updatedAt,
  };
}
