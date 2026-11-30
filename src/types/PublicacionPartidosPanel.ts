
export type IdiomaPublicacionPartidos =
  | "es"
  | "ca";

export type EstadoPublicacionPartidos =
  | "borrador"
  | "finalizada"
  | "archivada";

export type PlantillaPublicacionPartidos =
  | "partidos-semana";

export type OrigenPartidoPublicacion =
  | "fbib"
  | "cba"
  | "manual";

export type EstadoPartidoPublicacion =
  | "partido"
  | "modificado"
  | "cancelado"
  | "aplazado"
  | "descansa";

export type CampoModificadoPartido =
  | "fecha"
  | "hora"
  | "campo"
  | "pabellon"
  | "municipio"
  | "direccion"
  | "localidad"
  | "codigoPostal"
  | "equipacion"
  | "nombreEquipo"
  | "nombreRival"
  | "categoria"
  | "competicion"
  | "nivel"
  | "grupo"
  | "jornada"
  | "local";

// ======================================================
// DATOS ORIGINALES DEL PARTIDO
// ======================================================

export interface DatosOriginalesPartidoPublicacion {
  fecha: string | null;
  hora: string | null;

  nombreEquipo: string;
  nombreRival: string;

  categoria: string | null;
  competicion: string | null;
  nivel: string | null;
  grupo: string | null;
  jornada: string | null;

  campo: string;

  pabellon: string | null;
  municipio: string | null;

  direccion: string | null;
  localidad: string | null;
  codigoPostal: string | null;

  equipacion: string | null;

  local: boolean | null;
}

// ======================================================
// PARTIDO DE UNA PUBLICACIÓN
// ======================================================

export interface PartidoPublicacion {
  id: string;

  orden: number;

  visible: boolean;

  origen: OrigenPartidoPublicacion;

  estado: EstadoPartidoPublicacion;

  // Identificadores

  partidoFbibId: string | null;

  idPartidoFbib?: string | null;

  idRegistro?: string | null;

  equipoId?: string | null;

  equipoFbibId?: string | null;

  rivalFbibId: string | null;

  // Equipos y escudos

  nombreEquipo: string;

  nombreRival: string;

  imagenEquipo?: string | null;

  logoRival: string | null;

  escudoEquipoLocal?: string | null;

  escudoEquipoVisitante?: string | null;

  // Información de la competición

  categoria?: string | null;

  competicion?: string | null;

  nivel?: string | null;

  grupo?: string | null;

  jornada?: string | null;

  // Fecha y hora

  fecha: string | null;

  hora: string | null;

  // Equipación

  equipacion?: string | null;

  // Instalación

  campo: string;

  pabellon?: string | null;

  municipio?: string | null;

  direccion?: string | null;

  localidad?: string | null;

  codigoPostal?: string | null;

  // Casa o fuera

  local: boolean | null;

  // Control de modificaciones

  datosOriginales?:
    | DatosOriginalesPartidoPublicacion
    | null;

  camposModificados?:
    CampoModificadoPartido[];

  mostrarMarcaEstado?: boolean;

  ultimaModificacion?: string | null;
}

// ======================================================
// DATOS DE LA PUBLICACIÓN
// ======================================================

export interface DatosPublicacionPartidos {
  temporadaId: string | null;

  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  fechaInicio: string;

  fechaFin: string;

  plantilla: PlantillaPublicacionPartidos;

  fondo: string | null;

  partidos: PartidoPublicacion[];

  /*
   * Campo conservado por compatibilidad con
   * la estructura actual de Supabase.
   *
   * El nuevo generador no utilizará este valor
   * para dividir los partidos en imágenes.
   */

  partidosPorImagen: number;

  estado: EstadoPublicacionPartidos;
}

// ======================================================
// PUBLICACIÓN GUARDADA
// ======================================================

export interface PublicacionPartidosPanel
  extends DatosPublicacionPartidos {
  id: string;

  creadoPor: string | null;

  actualizadoPor: string | null;

  createdAt: string;

  updatedAt: string;
}

// ======================================================
// RESUMEN PARA EL HISTORIAL
// ======================================================

export interface ResumenPublicacionPartidos {
  id: string;

  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  fechaInicio: string;

  fechaFin: string;

  estado: EstadoPublicacionPartidos;

  totalPartidos: number;

  totalCancelados?: number;

  totalModificados?: number;

  totalAplazados?: number;

  totalOcultos?: number;

  /*
   * Compatibilidad con el historial anterior.
   * En el nuevo sistema será 1 cuando existan
   * partidos visibles.
   */

  totalPaginas: number;

  creadoPor: string | null;

  actualizadoPor: string | null;

  createdAt: string;

  updatedAt: string;
}

// ======================================================
// CREACIÓN DE PUBLICACIONES
// ======================================================

export interface CrearPublicacionPartidos {
  temporadaId?: string | null;

  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  fechaInicio: string;

  fechaFin: string;

  plantilla?: PlantillaPublicacionPartidos;

  fondo?: string | null;

  partidos?: PartidoPublicacion[];

  partidosPorImagen?: number;

  estado?: EstadoPublicacionPartidos;
}

// ======================================================
// ACTUALIZACIÓN DE PUBLICACIONES
// ======================================================

export interface ActualizarPublicacionPartidos {
  temporadaId?: string | null;

  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  fechaInicio: string;

  fechaFin: string;

  plantilla: PlantillaPublicacionPartidos;

  fondo: string | null;

  partidos: PartidoPublicacion[];

  partidosPorImagen: number;

  estado: EstadoPublicacionPartidos;
}

// ======================================================
// PARTIDOS CARGADOS DESDE EL SERVICIO CENTRAL
// ======================================================

export interface PartidoPeriodoFbibPublicacion {
  id?: string;

  origen?: "fbib" | "cba";

  idRegistro?: string | null;

  idPartidoFbib?: string | null;

  partidoFbibId: string;

  // Equipo del club

  equipoId: string;

  equipoFbibId: string;

  imagenEquipo?: string | null;

  nombreEquipo: string;

  // Equipo rival

  rivalFbibId: string | null;

  nombreRival: string;

  logoRival: string | null;

  escudoEquipoLocal?: string | null;

  escudoEquipoVisitante?: string | null;

  // Competición

  categoria?: string | null;

  competicion?: string | null;

  nivel?: string | null;

  grupo?: string | null;

  jornada?: string | null;

  // Fecha y hora

  fecha: string;

  hora: string | null;

  // Instalación

  campo: string;

  municipio?: string | null;

  pabellon?: string | null;

  direccion?: string | null;

  localidad?: string | null;

  codigoPostal?: string | null;

  local: boolean;

  // Información adicional

  equipacion?: string | null;

  estadoPartido?:
    | "partido"
    | "aplazado"
    | "cancelado"
    | "modificado";
}

// ======================================================
// COMPARACIÓN Y ACTUALIZACIÓN DE PARTIDOS
// ======================================================

export interface DiferenciaPartidoPublicacion {
  campo: CampoModificadoPartido;

  valorAnterior:
    | string
    | boolean
    | null;

  valorNuevo:
    | string
    | boolean
    | null;
}

export interface CambioPartidoPublicacion {
  partidoId: string;

  nombreEquipo: string;

  nombreRival: string;

  tipo:
    | "nuevo"
    | "modificado"
    | "no-encontrado"
    | "sin-cambios";

  diferencias: DiferenciaPartidoPublicacion[];

  partidoAnterior: PartidoPublicacion | null;

  partidoNuevo: PartidoPublicacion | null;
}

export interface ResultadoActualizacionPartidos {
  partidos: PartidoPublicacion[];

  cambios: CambioPartidoPublicacion[];

  totalNuevos: number;

  totalModificados: number;

  totalNoEncontrados: number;

  totalSinCambios: number;
}

// ======================================================
// SELECCIÓN DEL PERIODO
// ======================================================

export interface PeriodoPublicacionPartidos {
  fechaInicio: string;

  fechaFin: string;
}

export interface ConfiguracionInicialPublicacion
  extends PeriodoPublicacionPartidos {
  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;
}

// ======================================================
// BÚSQUEDA DE RIVALES
// ======================================================

export interface RivalFbibPublicacion {
  id: string;

  nombre: string;

  nombreCorto: string | null;

  clubId: string | null;

  clubNombre: string | null;

  escudo: string | null;
}

// ======================================================
// ERRORES DE VALIDACIÓN
// ======================================================

export interface ErrorCampoPublicacion {
  campo: string;

  mensaje: string;
}

// ======================================================
// RESPUESTA DEL HISTORIAL
// ======================================================

export interface RespuestaHistorialPublicaciones {
  ok: boolean;

  data: {
    publicaciones: ResumenPublicacionPartidos[];

    total: number;

    pagina?: number;

    totalPaginas?: number;

    resultadosPorPagina?: number;
  } | null;

  error: string | null;
}

// ======================================================
// RESPUESTA DE UNA PUBLICACIÓN
// ======================================================

export interface RespuestaPublicacionPartidos {
  ok: boolean;

  data: {
    publicacion: PublicacionPartidosPanel;
  } | null;

  error: string | null;

  errores?: ErrorCampoPublicacion[];
}

// ======================================================
// RESPUESTA DE CARGA DE PARTIDOS
// ======================================================

export interface RespuestaPartidosPeriodoFbib {
  ok: boolean;

  data: {
    partidos: PartidoPeriodoFbibPublicacion[];

    total: number;

    fechaInicio: string;

    fechaFin: string;
  } | null;

  error: string | null;
}

// ======================================================
// RESPUESTA DE BÚSQUEDA DE RIVALES
// ======================================================

export interface RespuestaBusquedaRivalesFbib {
  ok: boolean;

  data: {
    resultados: RivalFbibPublicacion[];

    total: number;
  } | null;

  error: string | null;
}

// ======================================================
// RESPUESTA DEL LOGO RIVAL
// ======================================================

export interface RespuestaLogoRival {
  ok: boolean;

  data: {
    url: string;
  } | null;

  error: string | null;
}
