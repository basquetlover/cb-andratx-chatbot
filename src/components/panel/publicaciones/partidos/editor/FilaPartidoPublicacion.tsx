
import {
  useState,
  type ReactNode,
} from "react";

import BuscadorRivalFbib from "./BuscadorRivalFbib";

import SelectorEquipoClubPublicacion, {
  type EquipoClubPublicacion,
} from "./SelectorEquipoClubPublicacion";

import SelectorLogoRival from "./SelectorLogoRival";

import type {
  CampoModificadoPartido,
  EstadoPartidoPublicacion,
  OrigenPartidoPublicacion,
  PartidoPublicacion,
  RivalFbibPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  partido: PartidoPublicacion;

  esPrimero: boolean;

  esUltimo: boolean;

  alActualizar: (
    partido: PartidoPublicacion,
  ) => void;

  alSubir: () => void;

  alBajar: () => void;

  alEliminar: () => void;

  deshabilitado?: boolean;
}

type EstadoSeleccionable = Exclude<
  EstadoPartidoPublicacion,
  "descansa"
>;

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ESCUDO_CLUB = "/favicon.svg";

const NOMBRES_ESTADO: Record<
  EstadoPartidoPublicacion,
  string
> = {
  partido: "Normal",

  modificado: "Modificado",

  cancelado: "Cancelado",

  aplazado: "Aplazado",

  descansa: "Descanso",
};

const NOMBRES_ORIGEN: Record<
  OrigenPartidoPublicacion,
  string
> = {
  fbib: "FBIB",

  cba: "Club",

  manual: "Manual",
};

const COLORES_ESTADO: Record<
  EstadoPartidoPublicacion,
  string
> = {
  partido:
    "bg-surface-container-high text-on-surface-variant",

  modificado:
    "bg-amber-500/10 text-amber-600",

  cancelado:
    "bg-red-500/10 text-red-600",

  aplazado:
    "bg-blue-500/10 text-blue-600",

  descansa:
    "bg-surface-container-high text-on-surface-variant",
};

const COLORES_BORDE: Record<
  EstadoPartidoPublicacion,
  string
> = {
  partido:
    "border-outline-variant/60",

  modificado:
    "border-amber-500/50",

  cancelado:
    "border-red-500/50",

  aplazado:
    "border-blue-500/50",

  descansa:
    "border-outline-variant/60",
};

const ESTADOS_DISPONIBLES: {
  valor: EstadoSeleccionable;

  nombre: string;

  descripcion: string;
}[] = [
  {
    valor: "partido",

    nombre: "Normal",

    descripcion:
      "Mostrar sin sello de estado.",
  },
  {
    valor: "modificado",

    nombre: "Modificado",

    descripcion:
      "Indicar que se han cambiado los datos.",
  },
  {
    valor: "cancelado",

    nombre: "Cancelado",

    descripcion:
      "Mantener el partido con el sello de cancelación.",
  },
  {
    valor: "aplazado",

    nombre: "Aplazado",

    descripcion:
      "Indicar que el partido ha sido aplazado.",
  },
];

const NOMBRES_CAMPOS: Record<
  CampoModificadoPartido,
  string
> = {
  fecha: "Fecha",

  hora: "Hora",

  campo: "Instalación",

  pabellon: "Pabellón",

  municipio: "Municipio",

  direccion: "Dirección",

  localidad: "Localidad",

  codigoPostal: "Código postal",

  equipacion: "Equipación",

  nombreEquipo: "Equipo",

  nombreRival: "Rival",

  categoria: "Categoría",

  competicion: "Competición",

  nivel: "Nivel",

  grupo: "Grupo",

  jornada: "Jornada",

  local: "Local o visitante",
};

// ======================================================
// ESTILOS
// ======================================================

const CLASE_INPUT =
  "min-h-10 w-full min-w-0 rounded-lg border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-50";

const CLASE_BOTON_ICONO =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-container-high hover:text-primary disabled:cursor-not-allowed disabled:opacity-30";

// ======================================================
// ICONOS
// ======================================================

type NombreIcono =
  | "editar"
  | "subir"
  | "bajar"
  | "expandir"
  | "contraer"
  | "ojo"
  | "ojo-cerrado"
  | "eliminar"
  | "calendario"
  | "reloj"
  | "ubicacion"
  | "camiseta"
  | "buscar"
  | "cancelar"
  | "restaurar"
  | "alerta"
  | "check";

function Icono({
  nombre,

  clase = "h-4 w-4",
}: {
  nombre: NombreIcono;

  clase?: string;
}) {
  const trazados: Record<
    NombreIcono,
    ReactNode
  > = {
    editar: (
      <>
        <path d="m15 5 4 4" />

        <path d="m4 16 12-12a2.8 2.8 0 0 1 4 4L8 20H4z" />
      </>
    ),

    subir: (
      <path d="m6 14 6-6 6 6" />
    ),

    bajar: (
      <path d="m6 10 6 6 6-6" />
    ),

    expandir: (
      <path d="m6 9 6 6 6-6" />
    ),

    contraer: (
      <path d="m6 15 6-6 6 6" />
    ),

    ojo: (
      <>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />

        <circle
          cx="12"
          cy="12"
          r="3"
        />
      </>
    ),

    "ojo-cerrado": (
      <>
        <path d="m3 3 18 18" />

        <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8M9.5 5.3A12 12 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3 3.8M6.2 6.2C3.5 8.2 2 12 2 12s3.5 7 10 7a12 12 0 0 0 4.2-.8" />
      </>
    ),

    eliminar: (
      <>
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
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

    reloj: (
      <>
        <circle
          cx="12"
          cy="12"
          r="9"
        />

        <path d="M12 7v5l3 2" />
      </>
    ),

    ubicacion: (
      <>
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />

        <circle
          cx="12"
          cy="10"
          r="2.5"
        />
      </>
    ),

    camiseta: (
      <path d="m8 3-5 3-2 6 5 2v7h12v-7l5-2-2-6-5-3a4 4 0 0 1-8 0Z" />
    ),

    buscar: (
      <>
        <circle
          cx="11"
          cy="11"
          r="7"
        />

        <path d="m20 20-4-4" />
      </>
    ),

    cancelar: (
      <>
        <circle
          cx="12"
          cy="12"
          r="9"
        />

        <path d="m6 6 12 12" />
      </>
    ),

    restaurar: (
      <>
        <path d="M3 12a9 9 0 1 1 3 6.7M3 5v7h7" />
      </>
    ),

    alerta: (
      <>
        <circle
          cx="12"
          cy="12"
          r="9"
        />

        <path d="M12 8v4M12 16h.01" />
      </>
    ),

    check: (
      <path d="m5 12 4 4L19 6" />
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
// UTILIDADES
// ======================================================

function formatearFecha(
  fecha: string | null,
): string {
  if (!fecha) {
    return "Sin fecha";
  }

  const valor = new Date(
    `${fecha}T12:00:00Z`,
  );

  if (Number.isNaN(valor.getTime())) {
    return "Sin fecha";
  }

  return new Intl.DateTimeFormat("es-ES", {
    weekday: "short",

    day: "numeric",

    month: "short",

    timeZone: "Europe/Madrid",
  }).format(valor);
}

function formatearFechaCompleta(
  fecha: string | null,
): string {
  if (!fecha) {
    return "—";
  }

  const partes = fecha.split("-");

  if (partes.length !== 3) {
    return fecha;
  }

  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

function normalizarTextoNullable(
  valor: string,
): string | null {
  return valor === ""
    ? null
    : valor;
}

function mostrarValor(
  valor: unknown,
  campo?: CampoModificadoPartido,
): string {
  if (campo === "fecha") {
    return formatearFechaCompleta(
      typeof valor === "string"
        ? valor
        : null,
    );
  }

  if (typeof valor === "boolean") {
    return valor
      ? "Local"
      : "Visitante";
  }

  if (
    typeof valor === "string" &&
    valor.trim()
  ) {
    return valor;
  }

  return "—";
}

// ======================================================
// ESCUDO DE EQUIPO
// ======================================================

function EscudoEquipo({
  url,

  nombre,

  clase = "h-10 w-10",
}: {
  url: string | null | undefined;

  nombre: string;

  clase?: string;
}) {
  const [imagenError, setImagenError] =
    useState(false);

  const inicial =
    nombre.trim().charAt(0).toUpperCase() ||
    "?";

  return (
    <div
      className={`${clase} relative flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-container-low p-1`}
    >
      {url && !imagenError ? (
        <img
          src={url}
          alt={`Escudo de ${nombre}`}
          className="h-full w-full object-contain"
          onError={() =>
            setImagenError(true)
          }
          draggable={false}
        />
      ) : (
        <span className="text-sm font-bold text-on-surface-variant">
          {inicial}
        </span>
      )}
    </div>
  );
}

// ======================================================
// CAMPO DEL FORMULARIO
// ======================================================

function CampoFormulario({
  nombre,

  modificado = false,

  children,

  clase = "",
}: {
  nombre: string;

  modificado?: boolean;

  children: ReactNode;

  clase?: string;
}) {
  return (
    <label
      className={`block min-w-0 space-y-1.5 ${clase}`}
    >
      <span className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-on-surface">
        {nombre}

        {modificado && (
          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-bold text-amber-600">
            MODIFICADO
          </span>
        )}
      </span>

      {children}
    </label>
  );
}

// ======================================================
// SECCIÓN DEL FORMULARIO
// ======================================================

function SeccionFormulario({
  titulo,

  descripcion,

  children,
}: {
  titulo: string;

  descripcion?: string;

  children: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-outline-variant/50 bg-surface-container-lowest p-4">
      <h4 className="text-sm font-bold text-on-surface">
        {titulo}
      </h4>

      {descripcion && (
        <p className="mt-1 text-xs leading-5 text-on-surface-variant">
          {descripcion}
        </p>
      )}

      <div className="mt-4">
        {children}
      </div>
    </section>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function FilaPartidoPublicacion({
  partido,

  esPrimero,

  esUltimo,

  alActualizar,

  alSubir,

  alBajar,

  alEliminar,

  deshabilitado = false,
}: Propiedades) {
  // ====================================================
  // ESTADOS
  // ====================================================

  const [
    expandido,
    setExpandido,
  ] = useState(false);

  const [
    buscadorAbierto,
    setBuscadorAbierto,
  ] = useState(false);

  const [
    mostrarDatosOriginales,
    setMostrarDatosOriginales,
  ] = useState(false);

  const [
    mostrarEstados,
    setMostrarEstados,
  ] = useState(false);

  // ====================================================
  // DATOS DERIVADOS
  // ====================================================

  const camposModificados =
    new Set<CampoModificadoPartido>(
      partido.camposModificados ?? [],
    );

  const escudoClub =
    partido.imagenEquipo ??
    ESCUDO_CLUB;

  const escudoRival =
    partido.logoRival;

  const esLocal =
    partido.local !== false;

  const nombreLocal =
    esLocal
      ? partido.nombreEquipo
      : partido.nombreRival;

  const nombreVisitante =
    esLocal
      ? partido.nombreRival
      : partido.nombreEquipo;

  const logoLocal =
    esLocal
      ? escudoClub
      : escudoRival;

  const logoVisitante =
    esLocal
      ? escudoRival
      : escudoClub;

  const ubicacion =
    partido.pabellon ||
    partido.campo ||
    partido.localidad ||
    partido.municipio ||
    "Ubicación pendiente";

  const mostrarMarca =
    partido.estado !== "partido" &&
    (
      partido.mostrarMarcaEstado ??
      true
    );

  // ====================================================
  // ACTUALIZAR DATOS
  // ====================================================

  function actualizarCampo<
    Campo extends keyof PartidoPublicacion,
  >(
    campo: Campo,

    valor: PartidoPublicacion[Campo],
  ) {
    if (deshabilitado) {
      return;
    }

    alActualizar({
      ...partido,

      [campo]: valor,
    });
  }

  function campoModificado(
    campo: CampoModificadoPartido,
  ): boolean {
    return camposModificados.has(
      campo,
    );
  }

  // ====================================================
  // CAMBIAR ESTADO
  // ====================================================

  function cambiarEstado(
    estado: EstadoSeleccionable,
  ) {
    if (deshabilitado) {
      return;
    }

    if (estado === partido.estado) {
      setMostrarEstados(false);

      return;
    }

    if (estado === "cancelado") {
      const confirmado =
        window.confirm(
          `¿Quieres marcar como cancelado el partido ${partido.nombreEquipo} – ${partido.nombreRival}?`,
        );

      if (!confirmado) {
        return;
      }
    }

    alActualizar({
      ...partido,

      estado,

      mostrarMarcaEstado:
        estado !== "partido",

      camposModificados:
        estado === "partido"
          ? []
          : partido.camposModificados ??
            [],

      ultimaModificacion:
        new Date().toISOString(),
    });

    setMostrarEstados(false);
  }

  // ====================================================
  // CAMBIAR VISIBILIDAD
  // ====================================================

  function cambiarVisibilidad() {
    actualizarCampo(
      "visible",

      !partido.visible,
    );
  }

  // ====================================================
  // MOSTRAR U OCULTAR SELLO
  // ====================================================

  function cambiarMarcaEstado(
    visible: boolean,
  ) {
    if (deshabilitado) {
      return;
    }

    alActualizar({
      ...partido,

      mostrarMarcaEstado:
        visible,
    });
  }

  // ====================================================
  // SELECCIONAR EQUIPO DEL CLUB
  // ====================================================

  function seleccionarEquipoClub(
    equipo: EquipoClubPublicacion | null,
  ) {
    if (
      deshabilitado ||
      !equipo
    ) {
      return;
    }

    alActualizar({
      ...partido,

      equipoId:
        equipo.id,

      equipoFbibId:
        equipo.idEquipoFbib,

      nombreEquipo:
        equipo.nombre,

      imagenEquipo:
        equipo.imagen ??
        ESCUDO_CLUB,

      categoria:
        equipo.categoria ??
        partido.categoria ??
        null,

      nivel:
        equipo.nivel ??
        partido.nivel ??
        null,
    });
  }

  // ====================================================
  // SELECCIONAR RIVAL
  // ====================================================

  function seleccionarRival(
    rival: RivalFbibPublicacion,
  ) {
    if (deshabilitado) {
      return;
    }

    alActualizar({
      ...partido,

      rivalFbibId:
        rival.id,

      nombreRival:
        rival.nombre,

      logoRival:
        rival.escudo ??
        null,
    });

    setBuscadorAbierto(false);
  }

  // ====================================================
  // CAMBIAR LOCAL O VISITANTE
  // ====================================================

  function cambiarCondicion(
    local: boolean | null,
  ) {
    if (deshabilitado) {
      return;
    }

    /*
     * No modificamos automáticamente
     * la ubicación al cambiar la condición.
     *
     * La instalación se puede editar
     * independientemente.
     */

    alActualizar({
      ...partido,

      local,
    });
  }

  // ====================================================
  // RESTAURAR DATOS ORIGINALES
  // ====================================================

  function restaurarDatosOriginales() {
    if (
      deshabilitado ||
      !partido.datosOriginales
    ) {
      return;
    }

    const confirmado =
      window.confirm(
        "¿Quieres recuperar los datos de referencia del partido? Se sustituirán los cambios realizados en el proyecto.",
      );

    if (!confirmado) {
      return;
    }

    alActualizar({
      ...partido,

      ...partido.datosOriginales,

      estado: "partido",

      camposModificados: [],

      mostrarMarcaEstado: false,

      ultimaModificacion:
        new Date().toISOString(),
    });
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <article
      className={`min-w-0 overflow-hidden rounded-xl border bg-surface-container-lowest shadow-sm transition ${COLORES_BORDE[partido.estado]} ${
        !partido.visible
          ? "opacity-60"
          : ""
      }`}
    >

      {/* ===============================================
          TARJETA COMPACTA
      =============================================== */}

      <div className="p-3 sm:p-4">

        {/* CABECERA */}

        <div className="flex flex-wrap items-center justify-between gap-2">

          <div className="flex flex-wrap items-center gap-1.5">

            <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-surface-container-high px-1.5 text-[10px] font-bold text-on-surface-variant">
              {String(partido.orden).padStart(2, "0")}
            </span>

            <span className="rounded-md bg-primary-container/60 px-2 py-1 text-[10px] font-bold text-on-primary-container">
              {NOMBRES_ORIGEN[partido.origen]}
            </span>

            <span
              className={`rounded-md px-2 py-1 text-[10px] font-bold ${COLORES_ESTADO[partido.estado]}`}
            >
              {NOMBRES_ESTADO[partido.estado]}
            </span>

            {!partido.visible && (
              <span className="rounded-md bg-surface-container-high px-2 py-1 text-[10px] font-semibold text-on-surface-variant">
                Oculto
              </span>
            )}
          </div>

          <div className="flex items-center gap-0.5">

            <button
              type="button"
              title="Subir partido"
              aria-label="Subir partido"
              disabled={
                esPrimero ||
                deshabilitado
              }
              onClick={alSubir}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="subir" />
            </button>

            <button
              type="button"
              title="Bajar partido"
              aria-label="Bajar partido"
              disabled={
                esUltimo ||
                deshabilitado
              }
              onClick={alBajar}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="bajar" />
            </button>

            <button
              type="button"
              title={
                partido.visible
                  ? "Ocultar de la imagen"
                  : "Mostrar en la imagen"
              }
              aria-label={
                partido.visible
                  ? "Ocultar partido"
                  : "Mostrar partido"
              }
              disabled={deshabilitado}
              onClick={cambiarVisibilidad}
              className={CLASE_BOTON_ICONO}
            >
              <Icono
                nombre={
                  partido.visible
                    ? "ojo"
                    : "ojo-cerrado"
                }
              />
            </button>

            <button
              type="button"
              title={
                partido.origen === "manual"
                  ? "Eliminar partido"
                  : "Ocultar partido"
              }
              aria-label={
                partido.origen === "manual"
                  ? "Eliminar partido"
                  : "Ocultar partido"
              }
              disabled={deshabilitado}
              onClick={alEliminar}
              className={`${CLASE_BOTON_ICONO} hover:bg-error-container hover:text-error`}
            >
              <Icono nombre="eliminar" />
            </button>
          </div>
        </div>

        {/* CATEGORÍA */}

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1">

          <h3 className="text-sm font-black text-on-surface">
            {partido.categoria ||
              partido.nombreEquipo ||
              "Sin categoría"}
          </h3>

          {partido.nivel && (
            <span className="text-xs font-semibold text-primary">
              {partido.nivel}
            </span>
          )}

          {partido.grupo && (
            <span className="text-[11px] text-on-surface-variant">
              {partido.grupo}
            </span>
          )}
        </div>

        {/* ENFRENTAMIENTO */}

        <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 rounded-xl bg-surface-container-low p-3">

          <div className="flex min-w-0 flex-col items-center gap-2 text-center">

            <EscudoEquipo
              key={logoLocal ?? "local"}
              url={logoLocal}
              nombre={nombreLocal}
              clase="h-11 w-11 sm:h-12 sm:w-12"
            />

            <span className="line-clamp-3 break-words text-[11px] font-bold leading-tight text-on-surface">
              {nombreLocal ||
                "Equipo local"}
            </span>
          </div>

          <span className="text-xs font-black italic text-on-surface-variant">
            VS
          </span>

          <div className="flex min-w-0 flex-col items-center gap-2 text-center">

            <EscudoEquipo
              key={logoVisitante ?? "visitante"}
              url={logoVisitante}
              nombre={nombreVisitante}
              clase="h-11 w-11 sm:h-12 sm:w-12"
            />

            <span className="line-clamp-3 break-words text-[11px] font-bold leading-tight text-on-surface">
              {nombreVisitante ||
                "Equipo visitante"}
            </span>
          </div>
        </div>

        {/* DATOS PRINCIPALES */}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-on-surface-variant">

          <span
            className={`inline-flex items-center gap-1.5 ${
              mostrarMarca &&
              campoModificado("fecha")
                ? "font-bold text-amber-600"
                : ""
            }`}
          >
            <Icono nombre="calendario" />

            {formatearFecha(partido.fecha)}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 ${
              mostrarMarca &&
              campoModificado("hora")
                ? "font-bold text-amber-600"
                : ""
            }`}
          >
            <Icono nombre="reloj" />

            {partido.hora ||
              "Sin hora"}
          </span>

          {partido.equipacion && (
            <span className="inline-flex items-center gap-1.5">

              <Icono nombre="camiseta" />

              {partido.equipacion}
            </span>
          )}

          <span
            className={`inline-flex min-w-0 items-center gap-1.5 ${
              mostrarMarca &&
              (
                campoModificado("campo") ||
                campoModificado("pabellon") ||
                campoModificado("direccion")
              )
                ? "font-bold text-amber-600"
                : ""
            }`}
          >
            <Icono
              nombre="ubicacion"
              clase="h-4 w-4 shrink-0"
            />

            <span className="break-words">
              {ubicacion}
            </span>
          </span>
        </div>

        {/* ACCIONES RÁPIDAS */}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/40 pt-3">

          <div className="flex flex-wrap gap-1.5">

            {!deshabilitado && (
              <button
                type="button"
                onClick={() =>
                  setMostrarEstados(
                    (anterior) => !anterior,
                  )
                }
                aria-expanded={mostrarEstados}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-outline-variant px-2.5 text-[11px] font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary"
              >
                Cambiar estado

                <Icono
                  nombre={
                    mostrarEstados
                      ? "contraer"
                      : "expandir"
                  }
                  clase="h-3.5 w-3.5"
                />
              </button>
            )}

            {partido.estado !== "cancelado" &&
              !deshabilitado && (
                <button
                  type="button"
                  onClick={() =>
                    cambiarEstado("cancelado")
                  }
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-red-500/30 px-2.5 text-[11px] font-semibold text-red-600 transition hover:bg-red-500/10"
                >
                  <Icono
                    nombre="cancelar"
                    clase="h-3.5 w-3.5"
                  />

                  Cancelar partido
                </button>
              )}

            {partido.estado === "cancelado" &&
              !deshabilitado && (
                <button
                  type="button"
                  onClick={() =>
                    cambiarEstado("partido")
                  }
                  className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-primary/40 px-2.5 text-[11px] font-semibold text-primary"
                >
                  <Icono
                    nombre="restaurar"
                    clase="h-3.5 w-3.5"
                  />

                  Restablecer
                </button>
              )}
          </div>

          <button
            type="button"
            onClick={() =>
              setExpandido(
                (anterior) => !anterior,
              )
            }
            aria-expanded={expandido}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-primary-container px-3 text-[11px] font-bold text-on-primary-container"
          >
            <Icono
              nombre={
                expandido
                  ? "contraer"
                  : "editar"
              }
              clase="h-3.5 w-3.5"
            />

            {expandido
              ? "Cerrar edición"
              : deshabilitado
                ? "Ver datos"
                : "Editar partido"}
          </button>
        </div>

        {/* SELECTOR RÁPIDO DE ESTADO */}

        {mostrarEstados && (
          <div className="mt-3 grid gap-2 rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 sm:grid-cols-2">

            {ESTADOS_DISPONIBLES.map(
              (estado) => (
                <button
                  key={estado.valor}
                  type="button"
                  disabled={deshabilitado}
                  onClick={() =>
                    cambiarEstado(
                      estado.valor,
                    )
                  }
                  className={`rounded-lg border p-3 text-left transition ${
                    partido.estado === estado.valor
                      ? "border-primary bg-primary-container/50"
                      : "border-outline-variant/40 bg-surface-container-lowest hover:border-primary/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">

                    <span
                      className={`rounded-md px-2 py-1 text-[10px] font-bold ${COLORES_ESTADO[estado.valor]}`}
                    >
                      {estado.nombre}
                    </span>

                    {partido.estado === estado.valor && (
                      <Icono
                        nombre="check"
                        clase="h-4 w-4 text-primary"
                      />
                    )}
                  </div>

                  <p className="mt-2 text-[10px] leading-4 text-on-surface-variant">
                    {estado.descripcion}
                  </p>
                </button>
              ),
            )}
          </div>
        )}

        {/* RESUMEN DE MODIFICACIONES */}

        {camposModificados.size > 0 &&
          partido.estado === "modificado" && (
            <div className="mt-3 rounded-lg bg-amber-500/5 p-2.5">

              <div className="flex items-start gap-1.5 text-amber-600">

                <Icono
                  nombre="alerta"
                  clase="mt-0.5 h-3.5 w-3.5 shrink-0"
                />

                <div>
                  <p className="text-[11px] font-bold">
                    Datos modificados
                  </p>

                  <p className="mt-1 text-[10px] leading-4">
                    {[...camposModificados]
                      .map(
                        (campo) =>
                          NOMBRES_CAMPOS[campo],
                      )
                      .join(" · ")}
                  </p>
                </div>
              </div>
            </div>
          )}
      </div>

      {/* ===============================================
          EDITOR DESPLEGABLE
      =============================================== */}

      {expandido && (
        <div className="space-y-3 border-t border-outline-variant/50 bg-surface-container-low p-3 sm:p-4">

          {/* ESTADO Y VISIBILIDAD */}

          <SeccionFormulario
            titulo="Estado de la publicación"
            descripcion="Estos cambios afectan únicamente a la imagen del proyecto."
          >
            <div className="grid gap-3 sm:grid-cols-2">

              <CampoFormulario nombre="Estado">

                <select
                  value={
                    partido.estado === "descansa"
                      ? "partido"
                      : partido.estado
                  }
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    cambiarEstado(
                      evento.target.value as EstadoSeleccionable,
                    )
                  }
                  className={CLASE_INPUT}
                >
                  {ESTADOS_DISPONIBLES.map(
                    (estado) => (
                      <option
                        key={estado.valor}
                        value={estado.valor}
                      >
                        {estado.nombre}
                      </option>
                    ),
                  )}
                </select>
              </CampoFormulario>

              <CampoFormulario nombre="Visibilidad">

                <select
                  value={
                    partido.visible
                      ? "visible"
                      : "oculto"
                  }
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    actualizarCampo(
                      "visible",

                      evento.target.value ===
                        "visible",
                    )
                  }
                  className={CLASE_INPUT}
                >
                  <option value="visible">
                    Mostrar en la imagen
                  </option>

                  <option value="oculto">
                    Ocultar de la imagen
                  </option>
                </select>
              </CampoFormulario>
            </div>

            {partido.estado !== "partido" && (
              <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-outline-variant/50 bg-surface-container-low p-3">

                <input
                  type="checkbox"
                  checked={mostrarMarca}
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    cambiarMarcaEstado(
                      evento.target.checked,
                    )
                  }
                  className="mt-0.5 h-4 w-4 accent-primary"
                />

                <span>
                  <span className="block text-xs font-bold text-on-surface">
                    Mostrar sello de estado
                  </span>

                  <span className="mt-1 block text-[11px] leading-4 text-on-surface-variant">
                    Mostrar la marca de{" "}
                    {NOMBRES_ESTADO[
                      partido.estado
                    ].toLowerCase()}
                    {" "}sobre el partido.
                  </span>
                </span>
              </label>
            )}
          </SeccionFormulario>

          {/* EQUIPOS */}

          <SeccionFormulario
            titulo="Equipos"
            descripcion="Configura los nombres y escudos que aparecerán en la imagen."
          >
            <div className="space-y-4">

              <div>
                <p className="mb-1.5 text-xs font-semibold text-on-surface">
                  Equipo del club
                </p>

                <SelectorEquipoClubPublicacion
                  equipoId={
                    partido.equipoId ??
                    null
                  }
                  alCambiar={
                    seleccionarEquipoClub
                  }
                  deshabilitado={
                    deshabilitado ||
                    partido.origen !== "manual"
                  }
                />
              </div>

              <CampoFormulario
                nombre="Nombre del equipo en la imagen"
                modificado={
                  campoModificado(
                    "nombreEquipo",
                  )
                }
              >
                <input
                  type="text"
                  value={partido.nombreEquipo}
                  maxLength={200}
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    actualizarCampo(
                      "nombreEquipo",

                      evento.target.value,
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">

                  <span className="text-xs font-semibold text-on-surface">
                    Equipo rival
                  </span>

                  <button
                    type="button"
                    disabled={deshabilitado}
                    onClick={() =>
                      setBuscadorAbierto(true)
                    }
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary disabled:opacity-40"
                  >
                    <Icono
                      nombre="buscar"
                      clase="h-3.5 w-3.5"
                    />

                    Buscar en FBIB
                  </button>
                </div>

                <CampoFormulario
                  nombre="Nombre del rival en la imagen"
                  modificado={
                    campoModificado(
                      "nombreRival",
                    )
                  }
                >
                  <input
                    type="text"
                    value={partido.nombreRival}
                    maxLength={200}
                    disabled={deshabilitado}
                    onChange={(evento) =>
                      actualizarCampo(
                        "nombreRival",

                        evento.target.value,
                      )
                    }
                    className={CLASE_INPUT}
                  />
                </CampoFormulario>
              </div>

              <SelectorLogoRival
                logoActual={
                  partido.logoRival
                }
                nombreRival={
                  partido.nombreRival
                }
                alCambiar={(logo) =>
                  actualizarCampo(
                    "logoRival",

                    logo,
                  )
                }
                deshabilitado={
                  deshabilitado
                }
              />

              <CampoFormulario
                nombre="Condición del equipo del club"
                modificado={
                  campoModificado("local")
                }
              >
                <div className="grid grid-cols-2 gap-2">

                  <button
                    type="button"
                    disabled={deshabilitado}
                    aria-pressed={
                      partido.local === true
                    }
                    onClick={() =>
                      cambiarCondicion(true)
                    }
                    className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition ${
                      partido.local === true
                        ? "border-primary bg-primary-container text-on-primary-container"
                        : "border-outline-variant text-on-surface-variant"
                    }`}
                  >
                    Local
                  </button>

                  <button
                    type="button"
                    disabled={deshabilitado}
                    aria-pressed={
                      partido.local === false
                    }
                    onClick={() =>
                      cambiarCondicion(false)
                    }
                    className={`rounded-lg border px-3 py-2.5 text-xs font-bold transition ${
                      partido.local === false
                        ? "border-primary bg-primary-container text-on-primary-container"
                        : "border-outline-variant text-on-surface-variant"
                    }`}
                  >
                    Visitante
                  </button>
                </div>
              </CampoFormulario>
            </div>
          </SeccionFormulario>

          {/* CATEGORÍA Y COMPETICIÓN */}

          <SeccionFormulario
            titulo="Categoría y competición"
            descripcion="Información que se mostrará en el bloque amarillo del diseño."
          >
            <div className="grid gap-3 sm:grid-cols-2">

              <CampoFormulario
                nombre="Categoría"
                modificado={
                  campoModificado("categoria")
                }
              >
                <input
                  type="text"
                  value={
                    partido.categoria ??
                    ""
                  }
                  placeholder="Mini Femení A"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) =>
                    actualizarCampo(
                      "categoria",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Nivel"
                modificado={
                  campoModificado("nivel")
                }
              >
                <input
                  type="text"
                  value={
                    partido.nivel ??
                    ""
                  }
                  placeholder="Nivell A"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) =>
                    actualizarCampo(
                      "nivel",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Competición"
                modificado={
                  campoModificado("competicion")
                }
              >
                <input
                  type="text"
                  value={
                    partido.competicion ??
                    ""
                  }
                  placeholder="Competición"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) =>
                    actualizarCampo(
                      "competicion",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Grupo"
                modificado={
                  campoModificado("grupo")
                }
              >
                <input
                  type="text"
                  value={
                    partido.grupo ??
                    ""
                  }
                  placeholder="Grupo"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) =>
                    actualizarCampo(
                      "grupo",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Jornada"
                modificado={
                  campoModificado("jornada")
                }
              >
                <input
                  type="text"
                  value={
                    partido.jornada ??
                    ""
                  }
                  placeholder="Jornada"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) =>
                    actualizarCampo(
                      "jornada",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>
            </div>
          </SeccionFormulario>

          {/* FECHA, HORA Y EQUIPACIÓN */}

          <SeccionFormulario
            titulo="Fecha, hora y equipación"
          >
            <div className="grid gap-3 sm:grid-cols-2">

              <CampoFormulario
                nombre="Fecha"
                modificado={
                  campoModificado("fecha")
                }
              >
                <input
                  type="date"
                  value={
                    partido.fecha ??
                    ""
                  }
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    actualizarCampo(
                      "fecha",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Hora"
                modificado={
                  campoModificado("hora")
                }
              >
                <input
                  type="time"
                  value={
                    partido.hora ??
                    ""
                  }
                  disabled={deshabilitado}
                  onChange={(evento) =>
                    actualizarCampo(
                      "hora",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Equipación"
                modificado={
                  campoModificado("equipacion")
                }
                clase="sm:col-span-2"
              >
                <div className="grid grid-cols-3 gap-2">

                  {[
                    {
                      valor: "J1",
                      nombre: "J1",
                    },
                    {
                      valor: "J2",
                      nombre: "J2",
                    },
                    {
                      valor: null,
                      nombre: "Sin indicar",
                    },
                  ].map((equipacion) => (
                    <button
                      key={
                        equipacion.valor ??
                        "ninguna"
                      }
                      type="button"
                      disabled={deshabilitado}
                      aria-pressed={
                        (partido.equipacion ?? null) ===
                          equipacion.valor
                      }
                      onClick={() =>
                        actualizarCampo(
                          "equipacion",

                          equipacion.valor,
                        )
                      }
                      className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-bold transition ${
                        (partido.equipacion ?? null) ===
                          equipacion.valor
                          ? "border-primary bg-primary-container text-on-primary-container"
                          : "border-outline-variant text-on-surface-variant"
                      }`}
                    >
                      {equipacion.valor && (
                        <Icono nombre="camiseta" />
                      )}

                      {equipacion.nombre}
                    </button>
                  ))}
                </div>

                <input
                  type="text"
                  value={
                    partido.equipacion ??
                    ""
                  }
                  placeholder="Otra equipación"
                  disabled={deshabilitado}
                  maxLength={50}
                  onChange={(evento) =>
                    actualizarCampo(
                      "equipacion",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={`${CLASE_INPUT} mt-2`}
                />
              </CampoFormulario>
            </div>
          </SeccionFormulario>

          {/* INSTALACIÓN */}

          <SeccionFormulario
            titulo="Instalación"
            descripcion="La ubicación completa se utilizará en el bloque derecho del partido."
          >
            <div className="grid gap-3 sm:grid-cols-2">

              <CampoFormulario
                nombre="Nombre de la instalación"
                modificado={
                  campoModificado("campo") ||
                  campoModificado("pabellon")
                }
                clase="sm:col-span-2"
              >
                <input
                  type="text"
                  value={partido.campo}
                  placeholder="Palau Municipal d'Andratx"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) => {
                    if (deshabilitado) {
                      return;
                    }

                    const valor =
                      evento.target.value;

                    alActualizar({
                      ...partido,

                      campo: valor,

                      pabellon:
                        normalizarTextoNullable(
                          valor,
                        ),
                    });
                  }}
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Dirección"
                modificado={
                  campoModificado("direccion")
                }
                clase="sm:col-span-2"
              >
                <input
                  type="text"
                  value={
                    partido.direccion ??
                    ""
                  }
                  placeholder="Calle y número"
                  disabled={deshabilitado}
                  maxLength={300}
                  onChange={(evento) =>
                    actualizarCampo(
                      "direccion",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Localidad"
                modificado={
                  campoModificado("localidad") ||
                  campoModificado("municipio")
                }
              >
                <input
                  type="text"
                  value={
                    partido.localidad ??
                    partido.municipio ??
                    ""
                  }
                  placeholder="Andratx"
                  disabled={deshabilitado}
                  maxLength={200}
                  onChange={(evento) => {
                    if (deshabilitado) {
                      return;
                    }

                    const valor =
                      normalizarTextoNullable(
                        evento.target.value,
                      );

                    alActualizar({
                      ...partido,

                      localidad: valor,

                      municipio: valor,
                    });
                  }}
                  className={CLASE_INPUT}
                />
              </CampoFormulario>

              <CampoFormulario
                nombre="Código postal"
                modificado={
                  campoModificado("codigoPostal")
                }
              >
                <input
                  type="text"
                  value={
                    partido.codigoPostal ??
                    ""
                  }
                  placeholder="07150"
                  disabled={deshabilitado}
                  maxLength={20}
                  onChange={(evento) =>
                    actualizarCampo(
                      "codigoPostal",

                      normalizarTextoNullable(
                        evento.target.value,
                      ),
                    )
                  }
                  className={CLASE_INPUT}
                />
              </CampoFormulario>
            </div>
          </SeccionFormulario>

          {/* DATOS ORIGINALES */}

          {partido.datosOriginales && (
            <SeccionFormulario
              titulo="Datos de referencia"
              descripcion="Consulta la información utilizada como referencia durante las actualizaciones de FBIB y CBA."
            >
              <button
                type="button"
                onClick={() =>
                  setMostrarDatosOriginales(
                    (anterior) => !anterior,
                  )
                }
                aria-expanded={
                  mostrarDatosOriginales
                }
                className="inline-flex items-center gap-2 rounded-lg border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant"
              >
                {mostrarDatosOriginales
                  ? "Ocultar comparación"
                  : "Comparar datos"}

                <Icono
                  nombre={
                    mostrarDatosOriginales
                      ? "contraer"
                      : "expandir"
                  }
                />
              </button>

              {mostrarDatosOriginales && (
                <div className="mt-4 overflow-x-auto">

                  <table className="w-full text-left text-[11px]">

                    <thead className="border-b border-outline-variant">

                      <tr>
                        <th className="px-2 py-2 font-bold">
                          Campo
                        </th>

                        <th className="px-2 py-2 font-bold">
                          Referencia
                        </th>

                        <th className="px-2 py-2 font-bold">
                          Actual
                        </th>
                      </tr>
                    </thead>

                    <tbody>

                      {(
                        Object.keys(
                          NOMBRES_CAMPOS,
                        ) as CampoModificadoPartido[]
                      ).map((campo) => {
                        const original =
                          partido.datosOriginales?.[
                            campo
                          ];

                        const actual =
                          partido[campo];

                        const valorOriginal =
                          mostrarValor(
                            original,

                            campo,
                          );

                        const valorActual =
                          mostrarValor(
                            actual,

                            campo,
                          );

                        const diferente =
                          valorOriginal !== valorActual;

                        return (
                          <tr
                            key={campo}
                            className={`border-b border-outline-variant/30 ${
                              diferente
                                ? "bg-amber-500/5"
                                : ""
                            }`}
                          >
                            <td className="px-2 py-2 font-semibold">
                              {NOMBRES_CAMPOS[campo]}
                            </td>

                            <td className="px-2 py-2 text-on-surface-variant">
                              {valorOriginal}
                            </td>

                            <td
                              className={`px-2 py-2 ${
                                diferente
                                  ? "font-bold text-amber-600"
                                  : "text-on-surface"
                              }`}
                            >
                              {valorActual}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {!deshabilitado && (
                <button
                  type="button"
                  onClick={
                    restaurarDatosOriginales
                  }
                  className="mt-4 inline-flex items-center gap-2 rounded-lg border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary"
                >
                  <Icono
                    nombre="restaurar"
                  />

                  Recuperar datos de referencia
                </button>
              )}
            </SeccionFormulario>
          )}

          {/* INFORMACIÓN INTERNA */}

          <div className="rounded-xl border border-outline-variant/40 p-3 text-[10px] leading-5 text-on-surface-variant">

            <p>
              Origen:{" "}
              <strong>
                {NOMBRES_ORIGEN[
                  partido.origen
                ]}
              </strong>
            </p>

            {partido.idPartidoFbib && (
              <p>
                ID FBIB:{" "}
                {partido.idPartidoFbib}
              </p>
            )}

            {partido.idRegistro && (
              <p>
                ID registro CBA:{" "}
                {partido.idRegistro}
              </p>
            )}

            {partido.ultimaModificacion && (
              <p>
                Última modificación:{" "}
                {new Date(
                  partido.ultimaModificacion,
                ).toLocaleString("es-ES", {
                  timeZone: "Europe/Madrid",
                })}
              </p>
            )}
          </div>

          {/* CERRAR EDICIÓN */}

          <button
            type="button"
            onClick={() =>
              setExpandido(false)
            }
            className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-primary-container text-sm font-bold text-on-primary-container"
          >
            <Icono nombre="check" />

            Cerrar edición
          </button>
        </div>
      )}

      {/* ===============================================
          BUSCADOR DE RIVALES
      =============================================== */}

      {buscadorAbierto && (
        <BuscadorRivalFbib
          alSeleccionar={
            seleccionarRival
          }
          alCerrar={() =>
            setBuscadorAbierto(false)
          }
          deshabilitado={
            deshabilitado
          }
        />
      )}
    </article>
  );
}
