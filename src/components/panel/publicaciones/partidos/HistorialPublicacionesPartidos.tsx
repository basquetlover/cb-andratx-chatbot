
import {
  useEffect,
  useRef,
  useState,
} from "react";

import type {
  EstadoPublicacionPartidos,
  IdiomaPublicacionPartidos,
  PublicacionPartidosPanel,
  ResumenPublicacionPartidos,
  RespuestaHistorialPublicaciones,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  publicacionesIniciales?: ResumenPublicacionPartidos[];
}

type FiltroEstado =
  | "todos"
  | EstadoPublicacionPartidos;

interface FormularioCreacion {
  fechaInicio: string;
  fechaFin: string;
  idioma: IdiomaPublicacionPartidos;
}

interface RespuestaCreacion {
  ok: boolean;

  data: {
    publicacion?: PublicacionPartidosPanel;

    codigo?: string;

    publicaciones?: ResumenPublicacionPartidos[];

    publicacionExistente?: ResumenPublicacionPartidos;

    importacion?: {
      total: number;
      totalFbib: number;
      totalCba: number;
    };
  } | null;

  error: string | null;
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const RUTA_API =
  "/api/panel/publicaciones/partidos";

const RUTA_PANEL =
  "/panel/publicaciones/partidos";

const RESULTADOS_POR_PAGINA = 12;

const FILTROS_ESTADO: {
  valor: FiltroEstado;
  nombre: string;
}[] = [
  {
    valor: "todos",
    nombre: "Todas",
  },
  {
    valor: "borrador",
    nombre: "Borradores",
  },
  {
    valor: "finalizada",
    nombre: "Finalizadas",
  },
  {
    valor: "archivada",
    nombre: "Archivadas",
  },
];

const NOMBRES_ESTADO: Record<
  EstadoPublicacionPartidos,
  string
> = {
  borrador: "Borrador",
  finalizada: "Finalizada",
  archivada: "Archivada",
};

const COLORES_ESTADO: Record<
  EstadoPublicacionPartidos,
  string
> = {
  borrador:
    "bg-secondary-container text-on-secondary-container",

  finalizada:
    "bg-success-container text-on-success-container",

  archivada:
    "bg-surface-container-high text-on-surface-variant",
};

// ======================================================
// ICONOS
// ======================================================

type NombreIcono =
  | "mas"
  | "buscar"
  | "calendario"
  | "cerrar"
  | "editar"
  | "archivar"
  | "anterior"
  | "siguiente"
  | "imagen"
  | "actualizar"
  | "alerta"
  | "abrir";

function Icono({
  nombre,
  clase = "h-5 w-5",
}: {
  nombre: NombreIcono;
  clase?: string;
}) {
  const trazados: Record<
    NombreIcono,
    React.ReactNode
  > = {
    mas: (
      <path d="M12 5v14M5 12h14" />
    ),

    buscar: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),

    calendario: (
      <>
        <rect
          x="3"
          y="5"
          width="18"
          height="16"
          rx="2"
        />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),

    cerrar: (
      <path d="m6 6 12 12M18 6 6 18" />
    ),

    editar: (
      <>
        <path d="m15 5 4 4" />
        <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20H4z" />
      </>
    ),

    archivar: (
      <>
        <rect
          x="3"
          y="4"
          width="18"
          height="5"
          rx="1"
        />
        <path d="M5 9v11h14V9M10 13h4" />
      </>
    ),

    anterior: (
      <path d="m15 18-6-6 6-6" />
    ),

    siguiente: (
      <path d="m9 18 6-6-6-6" />
    ),

    imagen: (
      <>
        <rect
          x="3"
          y="3"
          width="18"
          height="18"
          rx="2"
        />
        <circle cx="8" cy="8" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </>
    ),

    actualizar: (
      <>
        <path d="M20 7v5h-5" />
        <path d="M4 17v-5h5" />
        <path d="M6 8a7 7 0 0 1 12-2l2 6" />
        <path d="M18 16a7 7 0 0 1-12 2l-2-6" />
      </>
    ),

    alerta: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4M12 16h.01" />
      </>
    ),

    abrir: (
      <>
        <path d="M13 5h6v6M19 5l-9 9" />
        <path d="M19 13v6H5V5h6" />
      </>
    ),
  };

  return (
    <svg
      className={clase}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {trazados[nombre]}
    </svg>
  );
}

// ======================================================
// FECHAS
// ======================================================

function obtenerFechaMadrid(): Date {
  const partes =
    new Intl.DateTimeFormat("es-ES", {
      timeZone: "Europe/Madrid",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

  const obtenerParte = (
    tipo: Intl.DateTimeFormatPartTypes,
  ) =>
    Number(
      partes.find(
        (parte) => parte.type === tipo,
      )?.value ?? 0,
    );

  return new Date(
    Date.UTC(
      obtenerParte("year"),
      obtenerParte("month") - 1,
      obtenerParte("day"),
    ),
  );
}

function sumarDias(
  fecha: Date,
  dias: number,
): Date {
  const resultado = new Date(fecha);

  resultado.setUTCDate(
    resultado.getUTCDate() + dias,
  );

  return resultado;
}

function convertirFechaIso(
  fecha: Date,
): string {
  return fecha.toISOString().slice(0, 10);
}

function obtenerSemanaActual(
  desplazamiento = 0,
): FormularioCreacion {
  const hoy = obtenerFechaMadrid();

  const diaSemana = hoy.getUTCDay();

  const diasDesdeLunes =
    diaSemana === 0
      ? 6
      : diaSemana - 1;

  const lunes = sumarDias(
    hoy,
    -diasDesdeLunes +
      desplazamiento * 7,
  );

  const domingo = sumarDias(
    lunes,
    6,
  );

  return {
    fechaInicio: convertirFechaIso(lunes),

    fechaFin: convertirFechaIso(domingo),

    idioma: "ca",
  };
}

function esFechaValida(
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

function formatearFechaCorta(
  fecha: string,
): string {
  if (!esFechaValida(fecha)) {
    return "—";
  }

  const [, mes, dia] = fecha.split("-");

  return `${dia}/${mes}`;
}

function formatearFechaCompleta(
  fecha: string,
): string {
  if (!esFechaValida(fecha)) {
    return "Fecha pendiente";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/Madrid",
  }).format(
    new Date(`${fecha}T12:00:00Z`),
  );
}

function formatearActualizacion(
  fecha: string,
): string {
  const valor = new Date(fecha);

  if (Number.isNaN(valor.getTime())) {
    return "Sin modificaciones";
  }

  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Madrid",
  }).format(valor);
}

function generarNombre(
  fechaInicio: string,
  fechaFin: string,
): string {
  return (
    `Semana ${formatearFechaCorta(fechaInicio)}` +
    ` al ${formatearFechaCorta(fechaFin)}`
  );
}

function obtenerRutaPublicacion(
  id: string,
): string {
  return `${RUTA_PANEL}/${encodeURIComponent(id)}`;
}

// ======================================================
// COMPONENTE DE CARGA
// ======================================================

function IndicadorCarga({
  clase = "h-5 w-5",
}: {
  clase?: string;
}) {
  return (
    <span
      className={`${clase} inline-block animate-spin rounded-full border-2 border-current/30 border-t-current`}
      aria-hidden="true"
    />
  );
}

// ======================================================
// MODAL
// ======================================================

function Modal({
  titulo,
  descripcion,
  ocupado = false,
  alCerrar,
  children,
}: {
  titulo: string;
  descripcion?: string;
  ocupado?: boolean;
  alCerrar: () => void;
  children: React.ReactNode;
}) {
  const referencia =
    useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo =
      referencia.current;

    if (!dialogo) {
      return;
    }

    if (!dialogo.open) {
      dialogo.showModal();
    }

    const overflowAnterior =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    return () => {
      if (dialogo.open) {
        dialogo.close();
      }

      document.body.style.overflow =
        overflowAnterior;
    };
  }, []);

  return (
    <dialog
      ref={referencia}
      aria-label={titulo}
      onCancel={(evento) => {
        evento.preventDefault();

        if (!ocupado) {
          alCerrar();
        }
      }}
      onClick={(evento) => {
        if (
          evento.target === referencia.current &&
          !ocupado
        ) {
          alCerrar();
        }
      }}
      className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
    >
      <div className="p-5 sm:p-6">
        <header className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">
              {titulo}
            </h2>

            {descripcion && (
              <p className="mt-1 text-sm text-on-surface-variant">
                {descripcion}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={alCerrar}
            disabled={ocupado}
            aria-label="Cerrar ventana"
            className="rounded-lg p-2 text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-40"
          >
            <Icono nombre="cerrar" />
          </button>
        </header>

        {children}
      </div>
    </dialog>
  );
}

// ======================================================
// TARJETA DE PUBLICACIÓN
// ======================================================

function TarjetaPublicacion({
  publicacion,
  alArchivar,
}: {
  publicacion: ResumenPublicacionPartidos;
  alArchivar: () => void;
}) {
  const archivada =
    publicacion.estado === "archivada";

  return (
    <article className="group overflow-hidden rounded-2xl border border-outline-variant/70 bg-surface-container-lowest shadow-sm transition hover:border-primary/40 hover:shadow-md">
      <a
        href={obtenerRutaPublicacion(publicacion.id)}
        className="relative flex h-28 items-center justify-center overflow-hidden bg-[#032a55]"
        aria-label={`Abrir ${publicacion.nombre}`}
      >
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-14 h-40 w-40 rotate-45 bg-[#0b87ca]/40"
        />

        <div
          aria-hidden="true"
          className="absolute -bottom-12 -left-8 h-28 w-52 -rotate-12 bg-[#ffc801]"
        />

        <div className="relative flex flex-col items-center gap-2">
          <img
            src="/favicon.svg"
            alt=""
            className="h-12 w-12 object-contain"
          />

          <span className="text-sm font-black italic tracking-wide text-white">
            PARTITS DE LA SETMANA
          </span>
        </div>

        <span className="absolute right-3 top-3 rounded-md bg-white/15 px-2 py-1 text-[10px] font-bold uppercase text-white backdrop-blur">
          {publicacion.idioma}
        </span>
      </a>

      <div className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <a
              href={obtenerRutaPublicacion(publicacion.id)}
              className="line-clamp-2 text-lg font-bold text-on-surface transition hover:text-primary"
            >
              {publicacion.nombre}
            </a>

            <p className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">
              <Icono
                nombre="calendario"
                clase="h-3.5 w-3.5"
              />

              {formatearFechaCorta(publicacion.fechaInicio)}
              {" – "}
              {formatearFechaCompleta(publicacion.fechaFin)}
            </p>
          </div>

          <span
            className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${COLORES_ESTADO[publicacion.estado]}`}
          >
            {NOMBRES_ESTADO[publicacion.estado]}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-surface-container-low p-3">
            <p className="text-xl font-black text-primary">
              {publicacion.totalPartidos}
            </p>

            <p className="text-xs text-on-surface-variant">
              Partidos visibles
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-low p-3">
            <p className="text-xl font-black text-primary">
              {publicacion.totalPaginas}
            </p>

            <p className="text-xs text-on-surface-variant">
              Imagen
            </p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(publicacion.totalModificados ?? 0) > 0 && (
            <span className="rounded-md bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-600">
              {publicacion.totalModificados} modificados
            </span>
          )}

          {(publicacion.totalCancelados ?? 0) > 0 && (
            <span className="rounded-md bg-red-500/10 px-2 py-1 text-[11px] font-semibold text-red-600">
              {publicacion.totalCancelados} cancelados
            </span>
          )}

          {(publicacion.totalAplazados ?? 0) > 0 && (
            <span className="rounded-md bg-blue-500/10 px-2 py-1 text-[11px] font-semibold text-blue-600">
              {publicacion.totalAplazados} aplazados
            </span>
          )}
        </div>

        <p className="mt-4 text-[11px] text-on-surface-variant">
          Actualizada:{" "}
          {formatearActualizacion(publicacion.updatedAt)}
        </p>

        <div className="mt-4 flex items-center gap-2 border-t border-outline-variant/50 pt-4">
          <a
            href={obtenerRutaPublicacion(publicacion.id)}
            className="inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-on-primary transition hover:opacity-90"
          >
            <Icono
              nombre="editar"
              clase="h-4 w-4"
            />

            Abrir proyecto
          </a>

          {!archivada && (
            <button
              type="button"
              onClick={alArchivar}
              title="Archivar publicación"
              aria-label={`Archivar ${publicacion.nombre}`}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-outline-variant text-on-surface-variant transition hover:border-error hover:text-error"
            >
              <Icono
                nombre="archivar"
                clase="h-4 w-4"
              />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function HistorialPublicacionesPartidos({
  publicacionesIniciales = [],
}: Propiedades) {
  // Historial.

  const [
    publicaciones,
    setPublicaciones,
  ] = useState<ResumenPublicacionPartidos[]>(
    publicacionesIniciales,
  );

  const [
    cargando,
    setCargando,
  ] = useState(true);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  const [
    total,
    setTotal,
  ] = useState(publicacionesIniciales.length);

  const [
    pagina,
    setPagina,
  ] = useState(1);

  const [
    totalPaginas,
    setTotalPaginas,
  ] = useState(0);

  const [
    filtroEstado,
    setFiltroEstado,
  ] = useState<FiltroEstado>("todos");

  const [
    busqueda,
    setBusqueda,
  ] = useState("");

  const [
    busquedaAplicada,
    setBusquedaAplicada,
  ] = useState("");

  const [
    intento,
    setIntento,
  ] = useState(0);

  // Popup de creación.

  const [
    modalCreacion,
    setModalCreacion,
  ] = useState(false);

  const [
    formulario,
    setFormulario,
  ] = useState<FormularioCreacion>(
    () => obtenerSemanaActual(),
  );

  const [
    creando,
    setCreando,
  ] = useState(false);

  const [
    errorCreacion,
    setErrorCreacion,
  ] = useState<string | null>(null);

  const [
    publicacionesExistentes,
    setPublicacionesExistentes,
  ] = useState<ResumenPublicacionPartidos[]>([]);

  // Archivo de publicaciones.

  const [
    publicacionAArchivar,
    setPublicacionAArchivar,
  ] = useState<ResumenPublicacionPartidos | null>(
    null,
  );

  const [
    archivando,
    setArchivando,
  ] = useState(false);

  const [
    errorArchivo,
    setErrorArchivo,
  ] = useState<string | null>(null);

  // ====================================================
  // BUSCADOR CON RETARDO
  // ====================================================

  useEffect(() => {
    const temporizador =
      window.setTimeout(() => {
        setPagina(1);
        setBusquedaAplicada(busqueda.trim());
      }, 300);

    return () => {
      window.clearTimeout(temporizador);
    };
  }, [busqueda]);

  // ====================================================
  // CARGAR HISTORIAL
  // ====================================================

  useEffect(() => {
    const controlador =
      new AbortController();

    const cargar = async () => {
      try {
        setCargando(true);
        setError(null);

        const parametros =
          new URLSearchParams({
            pagina: String(pagina),

            limite: String(
              RESULTADOS_POR_PAGINA,
            ),

            estado: filtroEstado,

            incluirArchivadas: "true",
          });

        if (busquedaAplicada) {
          parametros.set(
            "busqueda",
            busquedaAplicada,
          );
        }

        const respuesta = await fetch(
          `${RUTA_API}?${parametros.toString()}`,
          {
            method: "GET",

            credentials: "same-origin",

            cache: "no-store",

            headers: {
              Accept: "application/json",
            },

            signal: controlador.signal,
          },
        );

        const contenido =
          await respuesta.json() as RespuestaHistorialPublicaciones;

        if (
          !respuesta.ok ||
          !contenido.ok ||
          !contenido.data
        ) {
          throw new Error(
            contenido.error ??
              "No se ha podido cargar el historial.",
          );
        }

        if (controlador.signal.aborted) {
          return;
        }

        setPublicaciones(
          contenido.data.publicaciones,
        );

        setTotal(
          contenido.data.total,
        );

        setTotalPaginas(
          contenido.data.totalPaginas ??
            Math.ceil(
              contenido.data.total /
              RESULTADOS_POR_PAGINA,
            ),
        );

        if (
          contenido.data.pagina &&
          contenido.data.pagina !== pagina
        ) {
          setPagina(
            contenido.data.pagina,
          );
        }
      } catch (error) {
        if (controlador.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "No se ha podido cargar el historial.",
        );
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    };

    cargar();

    return () => {
      controlador.abort();
    };
  }, [
    pagina,
    filtroEstado,
    busquedaAplicada,
    intento,
  ]);

  // ====================================================
  // ABRIR POPUP DE CREACIÓN
  // ====================================================

  function abrirCreacion() {
    setFormulario(
      obtenerSemanaActual(),
    );

    setErrorCreacion(null);

    setPublicacionesExistentes([]);

    setModalCreacion(true);
  }

  function cerrarCreacion() {
    if (creando) {
      return;
    }

    setModalCreacion(false);

    setErrorCreacion(null);

    setPublicacionesExistentes([]);
  }

  function actualizarFormulario<
    Campo extends keyof FormularioCreacion,
  >(
    campo: Campo,
    valor: FormularioCreacion[Campo],
  ) {
    setFormulario((anterior) => ({
      ...anterior,
      [campo]: valor,
    }));

    setErrorCreacion(null);

    setPublicacionesExistentes([]);
  }

  function seleccionarSemana(
    desplazamiento: number,
  ) {
    const semana =
      obtenerSemanaActual(desplazamiento);

    setFormulario((anterior) => ({
      ...semana,
      idioma: anterior.idioma,
    }));

    setErrorCreacion(null);

    setPublicacionesExistentes([]);
  }

  // ====================================================
  // CREAR PUBLICACIÓN AUTOMÁTICAMENTE
  // ====================================================

  async function crearPublicacion(
    permitirDuplicado = false,
  ) {
    if (creando) {
      return;
    }

    const {
      fechaInicio,
      fechaFin,
      idioma,
    } = formulario;

    if (
      !esFechaValida(fechaInicio) ||
      !esFechaValida(fechaFin)
    ) {
      setErrorCreacion(
        "Selecciona las dos fechas del periodo.",
      );

      return;
    }

    if (fechaFin < fechaInicio) {
      setErrorCreacion(
        "La fecha final no puede ser anterior a la inicial.",
      );

      return;
    }

    try {
      setCreando(true);

      setErrorCreacion(null);

      const respuesta = await fetch(
        RUTA_API,
        {
          method: "POST",

          credentials: "same-origin",

          headers: {
            Accept: "application/json",

            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            accion: "crear-desde-periodo",

            fechaInicio,
            fechaFin,
            idioma,

            permitirDuplicado,
          }),
        },
      );

      const contenido =
        await respuesta.json() as RespuestaCreacion;

      // Ya existe una publicación para estas fechas.

      if (
        respuesta.status === 409 &&
        contenido.data?.codigo ===
          "PUBLICACION_EXISTENTE"
      ) {
        const existentes =
          contenido.data.publicaciones ??
          (
            contenido.data.publicacionExistente
              ? [
                  contenido.data.publicacionExistente,
                ]
              : []
          );

        setPublicacionesExistentes(
          existentes,
        );

        if (existentes.length === 0) {
          setErrorCreacion(
            contenido.error ??
              "Ya existe una publicación para este periodo.",
          );
        }

        return;
      }

      if (
        !respuesta.ok ||
        !contenido.ok ||
        !contenido.data?.publicacion
      ) {
        throw new Error(
          contenido.error ??
            "No se ha podido crear la publicación.",
        );
      }

      // El proyecto ya está guardado como borrador.
      // Abrimos directamente el editor.

      window.location.assign(
        obtenerRutaPublicacion(
          contenido.data.publicacion.id,
        ),
      );
    } catch (error) {
      setErrorCreacion(
        error instanceof Error
          ? error.message
          : "No se ha podido crear la publicación.",
      );
    } finally {
      setCreando(false);
    }
  }

  // ====================================================
  // ARCHIVAR PUBLICACIÓN
  // ====================================================

  async function archivarPublicacion() {
    if (
      !publicacionAArchivar ||
      archivando
    ) {
      return;
    }

    try {
      setArchivando(true);

      setErrorArchivo(null);

      const respuesta = await fetch(
        `${RUTA_API}/${encodeURIComponent(
          publicacionAArchivar.id,
        )}`,
        {
          method: "DELETE",

          credentials: "same-origin",

          headers: {
            Accept: "application/json",
          },
        },
      );

      const contenido =
        await respuesta.json();

      if (
        !respuesta.ok ||
        !contenido.ok
      ) {
        throw new Error(
          contenido.error ??
            "No se ha podido archivar la publicación.",
        );
      }

      setPublicacionAArchivar(null);

      setIntento(
        (anterior) => anterior + 1,
      );
    } catch (error) {
      setErrorArchivo(
        error instanceof Error
          ? error.message
          : "No se ha podido archivar la publicación.",
      );
    } finally {
      setArchivando(false);
    }
  }

  // ====================================================
  // DATOS DERIVADOS
  // ====================================================

  const periodoValido =
    esFechaValida(formulario.fechaInicio) &&
    esFechaValida(formulario.fechaFin) &&
    formulario.fechaInicio <= formulario.fechaFin;

  const nombreProyecto =
    generarNombre(
      formulario.fechaInicio,
      formulario.fechaFin,
    );

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <div className="space-y-6">

      {/* CABECERA */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold text-on-surface">
              Tus publicaciones
            </h2>

            <p className="mt-1 text-sm text-on-surface-variant">
              Crea y administra las publicaciones
              semanales de partidos del club.
            </p>
          </div>

          <button
            type="button"
            onClick={abrirCreacion}
            className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 font-bold text-on-primary transition hover:opacity-90"
          >
            <Icono nombre="mas" />

            Nueva publicación
          </button>
        </div>
      </section>

      {/* BUSCADOR Y FILTROS */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-on-surface-variant">
              <Icono nombre="buscar" />
            </div>

            <input
              type="search"
              value={busqueda}
              onChange={(evento) =>
                setBusqueda(evento.target.value)
              }
              placeholder="Buscar publicación por nombre o fecha..."
              aria-label="Buscar publicaciones"
              className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low pl-11 pr-4 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setIntento(
                (anterior) => anterior + 1,
              )
            }
            disabled={cargando}
            aria-label="Actualizar historial"
            title="Actualizar historial"
            className="flex h-11 items-center justify-center gap-2 rounded-xl border border-outline-variant px-4 text-sm font-semibold text-on-surface transition hover:border-primary hover:text-primary disabled:opacity-50"
          >
            {cargando ? (
              <IndicadorCarga clase="h-4 w-4" />
            ) : (
              <Icono
                nombre="actualizar"
                clase="h-4 w-4"
              />
            )}

            Actualizar
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          {FILTROS_ESTADO.map((filtro) => (
            <button
              key={filtro.valor}
              type="button"
              aria-pressed={
                filtroEstado === filtro.valor
              }
              onClick={() => {
                setPagina(1);

                setFiltroEstado(
                  filtro.valor,
                );
              }}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                filtroEstado === filtro.valor
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
              }`}
            >
              {filtro.nombre}
            </button>
          ))}
        </div>
      </section>

      {/* RESUMEN */}

      {!error && (
        <div className="flex items-center justify-between gap-3 px-1">
          <p className="text-sm text-on-surface-variant">
            {cargando
              ? "Cargando publicaciones..."
              : `${total} ${
                  total === 1
                    ? "publicación"
                    : "publicaciones"
                }`}
          </p>

          {totalPaginas > 1 && (
            <span className="text-xs text-on-surface-variant">
              Página {pagina} de {totalPaginas}
            </span>
          )}
        </div>
      )}

      {/* ERROR */}

      {error && (
        <section
          role="alert"
          className="rounded-2xl border border-error/30 bg-error-container p-5 text-on-error-container"
        >
          <div className="flex items-start gap-3">
            <Icono nombre="alerta" />

            <div className="flex-1">
              <p className="font-bold">
                No se han podido cargar las publicaciones
              </p>

              <p className="mt-1 text-sm">
                {error}
              </p>

              <button
                type="button"
                onClick={() =>
                  setIntento(
                    (anterior) => anterior + 1,
                  )
                }
                className="mt-3 text-sm font-bold underline"
              >
                Volver a intentar
              </button>
            </div>
          </div>
        </section>
      )}

      {/* CARGA */}

      {!error && cargando && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from(
            { length: 6 },
            (_, indice) => (
              <div
                key={indice}
                className="animate-pulse overflow-hidden rounded-2xl border border-outline-variant/50 bg-surface-container-lowest"
              >
                <div className="h-28 bg-surface-container-high" />

                <div className="space-y-4 p-5">
                  <div className="h-5 w-3/4 rounded bg-surface-container-high" />

                  <div className="h-3 w-1/2 rounded bg-surface-container-high" />

                  <div className="grid grid-cols-2 gap-3">
                    <div className="h-16 rounded-xl bg-surface-container-high" />

                    <div className="h-16 rounded-xl bg-surface-container-high" />
                  </div>

                  <div className="h-10 rounded-xl bg-surface-container-high" />
                </div>
              </div>
            ),
          )}
        </div>
      )}

      {/* HISTORIAL VACÍO */}

      {!error &&
        !cargando &&
        publicaciones.length === 0 && (
          <section className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest p-8 text-center sm:p-12">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <Icono
                nombre="imagen"
                clase="h-8 w-8"
              />
            </div>

            <h3 className="mt-5 text-lg font-bold text-on-surface">
              {busquedaAplicada ||
              filtroEstado !== "todos"
                ? "No se han encontrado publicaciones"
                : "Todavía no hay publicaciones"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-on-surface-variant">
              {busquedaAplicada ||
              filtroEstado !== "todos"
                ? "Prueba con otro nombre, periodo o estado."
                : "Selecciona un periodo para generar automáticamente tu primera publicación."}
            </p>

            {busquedaAplicada ||
            filtroEstado !== "todos" ? (
              <button
                type="button"
                onClick={() => {
                  setBusqueda("");
                  setBusquedaAplicada("");
                  setFiltroEstado("todos");
                  setPagina(1);
                }}
                className="mt-5 rounded-xl border border-primary px-5 py-3 text-sm font-bold text-primary"
              >
                Limpiar filtros
              </button>
            ) : (
              <button
                type="button"
                onClick={abrirCreacion}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
              >
                <Icono
                  nombre="mas"
                  clase="h-4 w-4"
                />

                Nueva publicación
              </button>
            )}
          </section>
        )}

      {/* TARJETAS */}

      {!error &&
        !cargando &&
        publicaciones.length > 0 && (
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {publicaciones.map(
              (publicacion) => (
                <TarjetaPublicacion
                  key={publicacion.id}
                  publicacion={publicacion}
                  alArchivar={() => {
                    setErrorArchivo(null);

                    setPublicacionAArchivar(
                      publicacion,
                    );
                  }}
                />
              ),
            )}
          </section>
        )}

      {/* PAGINACIÓN */}

      {!error &&
        !cargando &&
        totalPaginas > 1 && (
          <nav
            aria-label="Paginación de publicaciones"
            className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-3"
          >
            <button
              type="button"
              disabled={pagina <= 1}
              onClick={() =>
                setPagina((anterior) =>
                  Math.max(1, anterior - 1),
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold text-on-surface disabled:opacity-35"
            >
              <Icono
                nombre="anterior"
                clase="h-4 w-4"
              />

              Anterior
            </button>

            <span className="text-sm font-semibold text-on-surface-variant">
              {pagina} / {totalPaginas}
            </span>

            <button
              type="button"
              disabled={pagina >= totalPaginas}
              onClick={() =>
                setPagina((anterior) =>
                  Math.min(
                    totalPaginas,
                    anterior + 1,
                  ),
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold text-on-surface disabled:opacity-35"
            >
              Siguiente

              <Icono
                nombre="siguiente"
                clase="h-4 w-4"
              />
            </button>
          </nav>
        )}

      {/* =================================================
          POPUP DE CREACIÓN
      ================================================= */}

      {modalCreacion && (
        <Modal
          titulo="Nueva publicación"
          descripcion="Selecciona el periodo de partidos que quieres publicar."
          ocupado={creando}
          alCerrar={cerrarCreacion}
        >
          <form
            onSubmit={(evento) => {
              evento.preventDefault();

              void crearPublicacion();
            }}
            className="space-y-5"
          >
            {/* ACCESOS RÁPIDOS */}

            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  nombre: "Anterior",
                  desplazamiento: -1,
                },
                {
                  nombre: "Esta semana",
                  desplazamiento: 0,
                },
                {
                  nombre: "Próxima",
                  desplazamiento: 1,
                },
              ].map((semana) => (
                <button
                  key={semana.desplazamiento}
                  type="button"
                  disabled={creando}
                  onClick={() =>
                    seleccionarSemana(
                      semana.desplazamiento,
                    )
                  }
                  className="rounded-lg border border-outline-variant bg-surface-container-low px-2 py-3 text-xs font-semibold transition hover:border-primary hover:text-primary disabled:opacity-50"
                >
                  {semana.nombre}
                </button>
              ))}
            </div>

            {/* SELECTOR DE FECHAS */}

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="flex flex-col gap-2">
                <span className="text-sm font-semibold">
                  Fecha inicial
                </span>

                <input
                  type="date"
                  value={formulario.fechaInicio}
                  required
                  disabled={creando}
                  onChange={(evento) =>
                    actualizarFormulario(
                      "fechaInicio",
                      evento.target.value,
                    )
                  }
                  className="h-12 w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-2">
                <span className="text-sm font-semibold">
                  Fecha final
                </span>

                <input
                  type="date"
                  value={formulario.fechaFin}
                  min={formulario.fechaInicio}
                  required
                  disabled={creando}
                  onChange={(evento) =>
                    actualizarFormulario(
                      "fechaFin",
                      evento.target.value,
                    )
                  }
                  className="h-12 w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-primary"
                />
              </label>
            </div>

            {/* IDIOMA */}

            <fieldset disabled={creando}>
              <legend className="mb-2 text-sm font-semibold">
                Idioma de la publicación
              </legend>

              <div className="grid grid-cols-2 gap-2">
                {[
                  {
                    valor: "ca" as const,
                    nombre: "Català",
                  },
                  {
                    valor: "es" as const,
                    nombre: "Castellano",
                  },
                ].map((idioma) => (
                  <button
                    key={idioma.valor}
                    type="button"
                    aria-pressed={
                      formulario.idioma === idioma.valor
                    }
                    onClick={() =>
                      actualizarFormulario(
                        "idioma",
                        idioma.valor,
                      )
                    }
                    className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                      formulario.idioma === idioma.valor
                        ? "border-primary bg-primary-container text-on-primary-container"
                        : "border-outline-variant bg-surface-container-low text-on-surface"
                    }`}
                  >
                    {idioma.nombre}
                  </button>
                ))}
              </div>
            </fieldset>

            {/* NOMBRE AUTOMÁTICO */}

            <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-4">
              <p className="text-xs text-on-surface-variant">
                Nombre del proyecto
              </p>

              <p className="mt-1 font-bold text-on-surface">
                {nombreProyecto}
              </p>
            </div>

            {/* INFORMACIÓN DE IMPORTACIÓN */}

            {publicacionesExistentes.length === 0 && (
              <div className="flex items-start gap-3 rounded-xl bg-primary-container/40 p-4 text-on-surface">
                <Icono
                  nombre="actualizar"
                  clase="mt-0.5 h-5 w-5 shrink-0 text-primary"
                />

                <div>
                  <p className="text-sm font-bold">
                    Importación automática
                  </p>

                  <p className="mt-1 text-xs leading-5 text-on-surface-variant">
                    Se cargarán los partidos de la
                    federación, los partidos propios
                    del club y las correcciones de
                    horarios e instalaciones.
                    No se incluirán equipos que
                    no tengan partido.
                  </p>
                </div>
              </div>
            )}

            {/* PUBLICACIONES EXISTENTES */}

            {publicacionesExistentes.length > 0 && (
              <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
                <div className="flex items-start gap-2">
                  <Icono
                    nombre="alerta"
                    clase="mt-0.5 h-5 w-5 shrink-0 text-amber-600"
                  />

                  <div>
                    <p className="text-sm font-bold text-on-surface">
                      Ya existe una publicación
                    </p>

                    <p className="mt-1 text-xs text-on-surface-variant">
                      Puedes recuperar uno de los proyectos
                      existentes o crear una nueva publicación
                      independiente.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  {publicacionesExistentes.map(
                    (publicacion) => (
                      <a
                        key={publicacion.id}
                        href={obtenerRutaPublicacion(
                          publicacion.id,
                        )}
                        className="flex items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface-container-lowest p-3 transition hover:border-primary"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-on-surface">
                            {publicacion.nombre}
                          </p>

                          <p className="mt-1 text-xs text-on-surface-variant">
                            {publicacion.totalPartidos} partidos
                            {" · "}
                            {NOMBRES_ESTADO[
                              publicacion.estado
                            ]}
                          </p>

                          <p className="mt-1 text-[11px] text-on-surface-variant">
                            {formatearActualizacion(
                              publicacion.updatedAt,
                            )}
                          </p>
                        </div>

                        <Icono
                          nombre="abrir"
                          clase="h-4 w-4 shrink-0 text-primary"
                        />
                      </a>
                    ),
                  )}
                </div>

                <button
                  type="button"
                  disabled={creando}
                  onClick={() => {
                    void crearPublicacion(true);
                  }}
                  className="text-xs font-semibold text-primary underline disabled:opacity-40"
                >
                  Crear igualmente una publicación nueva
                </button>
              </div>
            )}

            {/* ERROR DE CREACIÓN */}

            {errorCreacion && (
              <div
                role="alert"
                className="rounded-xl border border-error/30 bg-error-container p-3 text-sm text-on-error-container"
              >
                {errorCreacion}
              </div>
            )}

            {/* INDICADOR DE IMPORTACIÓN */}

            {creando && (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary-container/40 p-4"
              >
                <IndicadorCarga clase="h-6 w-6 shrink-0 text-primary" />

                <div>
                  <p className="text-sm font-bold">
                    Preparando la publicación...
                  </p>

                  <p className="mt-1 text-xs text-on-surface-variant">
                    Consultando los partidos y guardando
                    el nuevo proyecto.
                  </p>
                </div>
              </div>
            )}

            {/* BOTONES */}

            <footer className="flex flex-col-reverse gap-2 border-t border-outline-variant/50 pt-5 sm:flex-row sm:justify-end">
              <button
                type="button"
                disabled={creando}
                onClick={cerrarCreacion}
                className="min-h-11 rounded-xl border border-outline-variant px-5 text-sm font-bold text-on-surface-variant disabled:opacity-40"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={
                  creando ||
                  !periodoValido ||
                  publicacionesExistentes.length > 0
                }
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {creando ? (
                  <IndicadorCarga clase="h-4 w-4" />
                ) : (
                  <Icono
                    nombre="mas"
                    clase="h-4 w-4"
                  />
                )}

                {creando
                  ? "Creando proyecto..."
                  : "Crear publicación"}
              </button>
            </footer>
          </form>
        </Modal>
      )}

      {/* =================================================
          POPUP DE ARCHIVO
      ================================================= */}

      {publicacionAArchivar && (
        <Modal
          titulo="Archivar publicación"
          descripcion="La publicación seguirá guardada y podrás consultarla desde el historial."
          ocupado={archivando}
          alCerrar={() => {
            setPublicacionAArchivar(null);
            setErrorArchivo(null);
          }}
        >
          <div className="rounded-xl bg-surface-container-low p-4">
            <p className="font-bold text-on-surface">
              {publicacionAArchivar.nombre}
            </p>

            <p className="mt-1 text-sm text-on-surface-variant">
              {publicacionAArchivar.totalPartidos} partidos
            </p>
          </div>

          {errorArchivo && (
            <p
              role="alert"
              className="mt-3 rounded-lg bg-error-container p-3 text-sm text-on-error-container"
            >
              {errorArchivo}
            </p>
          )}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={archivando}
              onClick={() =>
                setPublicacionAArchivar(null)
              }
              className="min-h-11 rounded-xl border border-outline-variant px-5 text-sm font-bold text-on-surface-variant disabled:opacity-40"
            >
              Cancelar
            </button>

            <button
              type="button"
              disabled={archivando}
              onClick={() => {
                void archivarPublicacion();
              }}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-error px-5 text-sm font-bold text-on-error disabled:opacity-40"
            >
              {archivando && (
                <IndicadorCarga clase="h-4 w-4" />
              )}

              {archivando
                ? "Archivando..."
                : "Archivar publicación"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
