
import {
  useMemo,
  useState,
} from "react";

import type {
  DiaListadoDesignacion,
  EstadoDesignacion,
  PartidoListadoDesignacion,
  ResultadoListadoDesignaciones,
} from "@servicios/backend/designaciones/obtenerListadoDesignaciones";

// ======================================================
// C.B. ANDRATX
// LISTADO DE DESIGNACIONES
//
// - Partidos locales y visitantes separados.
// - Prioridad para los partidos de casa.
// - Consulta directa de partidos FBIB.
// - Correcciones guardadas en Supabase.
// - Navegación semanal.
// - Sin escrituras en Supabase.
// ======================================================

// ======================================================
// TIPOS
// ======================================================

interface Props {
  resultadoInicial: ResultadoListadoDesignaciones;
  puedeCrear: boolean;
  puedeEditar: boolean;
}

type FiltroEstado =
  | "todos"
  | EstadoDesignacion;

type FiltroOrigen =
  | "todos"
  | "fbib"
  | "cba";

type FiltroUbicacion =
  | "todos"
  | "casa"
  | "fuera"
  | "sin_confirmar";

type TipoBloque =
  | "casa"
  | "fuera"
  | "sin_confirmar";

interface OpcionNavegacion {
  titulo: string;
  href: string;
  activa: boolean;
}

interface ConfiguracionEstado {
  etiqueta: string;
  clases: string;
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const RUTA_BASE =
  "/panel/designaciones";

const CAMPO =
  "min-h-11 w-full rounded-xl border border-outline-variant " +
  "bg-surface-container-lowest px-3 text-sm text-on-surface " +
  "outline-none focus:border-primary";

const OPCIONES_ESTADO: {
  valor: FiltroEstado;
  nombre: string;
}[] = [
  {
    valor: "todos",
    nombre: "Todos los estados",
  },
  {
    valor: "sin_designar",
    nombre: "Sin designar",
  },
  {
    valor: "pendiente",
    nombre: "Pendientes",
  },
  {
    valor: "realizado",
    nombre: "Realizados",
  },
];

const OPCIONES_ORIGEN: {
  valor: FiltroOrigen;
  nombre: string;
}[] = [
  {
    valor: "todos",
    nombre: "Todos los partidos",
  },
  {
    valor: "fbib",
    nombre: "Partidos FBIB",
  },
  {
    valor: "cba",
    nombre: "Partidos CBA",
  },
];

const OPCIONES_UBICACION: {
  valor: FiltroUbicacion;
  nombre: string;
}[] = [
  {
    valor: "todos",
    nombre: "Todas las ubicaciones",
  },
  {
    valor: "casa",
    nombre: "En casa",
  },
  {
    valor: "fuera",
    nombre: "Fuera de casa",
  },
  {
    valor: "sin_confirmar",
    nombre: "Ubicación sin confirmar",
  },
];

// ======================================================
// UTILIDADES
// ======================================================

function normalizar(
  valor: string,
): string {
  return valor
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es");
}

function obtenerTipoBloque(
  partido: PartidoListadoDesignacion,
): TipoBloque {
  // Utilizamos la ubicación efectiva
  // calculada desde el servicio.
  //
  // La instalación seleccionada manualmente
  // tiene prioridad sobre la instalación FBIB.

  if (partido.esEnCasa === true) {
    return "casa";
  }

  if (partido.esEnCasa === false) {
    return "fuera";
  }

  return "sin_confirmar";
}

function contarPartidos(
  dias: DiaListadoDesignacion[],
): number {
  return dias.reduce(
    (total, dia) =>
      total + dia.partidos.length,
    0,
  );
}

function separarDias(
  dias: DiaListadoDesignacion[],
  tipo: TipoBloque,
): DiaListadoDesignacion[] {
  return dias
    .map((dia) => ({
      fecha: dia.fecha,

      partidos: dia.partidos.filter(
        (partido) =>
          obtenerTipoBloque(partido) === tipo,
      ),
    }))
    .filter(
      (dia) =>
        dia.partidos.length > 0,
    );
}

// ======================================================
// UTILIDADES DE FECHAS
// ======================================================

function convertirFecha(
  valor: string,
): Date | null {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(
      valor,
    )
  ) {
    return null;
  }

  const fecha = new Date(
    `${valor}T12:00:00Z`,
  );

  if (
    Number.isNaN(
      fecha.getTime(),
    )
  ) {
    return null;
  }

  if (
    fecha.toISOString().slice(0, 10) !==
    valor
  ) {
    return null;
  }

  return fecha;
}

function formatoFecha(
  valor: string,
  opciones: Intl.DateTimeFormatOptions = {},
): string {
  const fecha =
    convertirFecha(valor);

  if (!fecha) {
    return valor;
  }

  return new Intl.DateTimeFormat(
    "es-ES",
    {
      timeZone: "UTC",
      ...opciones,
    },
  ).format(fecha);
}

function formatoDia(
  fecha: string,
): string {
  return formatoFecha(
    fecha,
    {
      weekday: "long",
      day: "numeric",
      month: "long",
    },
  );
}

function formatoRangoSemana(
  inicio: string,
  fin: string,
): string {
  const fechaInicio =
    convertirFecha(inicio);

  const fechaFin =
    convertirFecha(fin);

  if (
    !fechaInicio ||
    !fechaFin
  ) {
    return `${inicio} - ${fin}`;
  }

  const mismoMes =
    fechaInicio.getUTCMonth() ===
      fechaFin.getUTCMonth() &&
    fechaInicio.getUTCFullYear() ===
      fechaFin.getUTCFullYear();

  if (mismoMes) {
    return (
      `${fechaInicio.getUTCDate()}–` +
      `${fechaFin.getUTCDate()} de ` +
      formatoFecha(fin, {
        month: "long",
        year: "numeric",
      })
    );
  }

  return (
    `${formatoFecha(inicio, {
      day: "numeric",
      month: "short",
    })} – ` +
    formatoFecha(fin, {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
  );
}

function capitalizar(
  valor: string,
): string {
  if (!valor) {
    return valor;
  }

  return (
    valor
      .charAt(0)
      .toLocaleUpperCase("es") +
    valor.slice(1)
  );
}

// ======================================================
// ENLACES
// ======================================================

function crearUrlSemana(
  fecha: string,
): string {
  const parametros =
    new URLSearchParams();

  parametros.set(
    "semana",
    fecha,
  );

  return (
    `${RUTA_BASE}?` +
    parametros.toString()
  );
}

function crearUrlPartido(
  partido: PartidoListadoDesignacion,
): string {
  const parametros =
    new URLSearchParams();

  parametros.set(
    "idPartido",
    partido.id,
  );

  // Los partidos FBIB sin guardar
  // necesitan la fecha de referencia.
  //
  // Los partidos guardados utilizan
  // directamente el UUID de Supabase.

  if (
    partido.origen === "fbib" &&
    !partido.guardado
  ) {
    parametros.set(
      "fecha",
      partido.fecha,
    );
  }

  return (
    `${RUTA_BASE}/partido?` +
    parametros.toString()
  );
}

// ======================================================
// ESTADOS
// ======================================================

function obtenerConfiguracionEstado(
  estado: EstadoDesignacion,
): ConfiguracionEstado {
  switch (estado) {
    case "realizado":
      return {
        etiqueta: "Realizado",

        clases:
          "bg-success-container text-on-success-container",
      };

    case "pendiente":
      return {
        etiqueta: "Pendiente",

        clases:
          "bg-tertiary-fixed text-on-tertiary-fixed",
      };

    default:
      return {
        etiqueta: "Sin designar",

        clases:
          "bg-surface-container-high text-on-surface-variant",
      };
  }
}

// ======================================================
// ICONOS
// ======================================================

type NombreIcono =
  | "anterior"
  | "siguiente"
  | "calendario"
  | "partido"
  | "personal"
  | "estadisticas"
  | "anadir"
  | "ubicacion"
  | "reloj"
  | "buscar"
  | "flecha"
  | "casa"
  | "fuera"
  | "aviso"
  | "editar"
  | "confirmado";

interface IconoProps {
  nombre: NombreIcono;
  className?: string;
}

function Icono({
  nombre,
  className = "h-5 w-5",
}: IconoProps) {
  const propiedades = {
    width: 24,
    height: 24,

    viewBox: "0 0 24 24",

    fill: "none",
    stroke: "currentColor",

    strokeWidth: 1.8,

    strokeLinecap:
      "round" as const,

    strokeLinejoin:
      "round" as const,

    className,

    "aria-hidden":
      true as const,
  };

  switch (nombre) {
    case "anterior":
      return (
        <svg {...propiedades}>
          <path d="m15 18-6-6 6-6" />
        </svg>
      );

    case "siguiente":
    case "flecha":
      return (
        <svg {...propiedades}>
          <path d="m9 18 6-6-6-6" />
        </svg>
      );

    case "calendario":
      return (
        <svg {...propiedades}>
          <rect
            x="3"
            y="5"
            width="18"
            height="16"
            rx="2"
          />

          <path d="M16 3v4M8 3v4M3 10h18" />
        </svg>
      );

    case "partido":
      return (
        <svg {...propiedades}>
          <circle
            cx="12"
            cy="12"
            r="9"
          />

          <path d="M3 12h18M12 3v18" />

          <path d="M5.6 5.6c4 2.1 8.8 10.9 12.8 12.8" />
        </svg>
      );

    case "personal":
      return (
        <svg {...propiedades}>
          <circle
            cx="9"
            cy="8"
            r="3"
          />

          <path d="M3 20v-2a6 6 0 0 1 12 0v2" />

          <path d="M17 5a3 3 0 0 1 0 6" />

          <path d="M18 14a5 5 0 0 1 3 4v2" />
        </svg>
      );

    case "estadisticas":
      return (
        <svg {...propiedades}>
          <path d="M4 20V12M10 20V5M16 20v-9M22 20V8" />
        </svg>
      );

    case "anadir":
      return (
        <svg {...propiedades}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );

    case "ubicacion":
      return (
        <svg {...propiedades}>
          <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />

          <circle
            cx="12"
            cy="10"
            r="2.5"
          />
        </svg>
      );

    case "reloj":
      return (
        <svg {...propiedades}>
          <circle
            cx="12"
            cy="12"
            r="9"
          />

          <path d="M12 7v5l3 2" />
        </svg>
      );

    case "buscar":
      return (
        <svg {...propiedades}>
          <circle
            cx="10.5"
            cy="10.5"
            r="6.5"
          />

          <path d="m16 16 5 5" />
        </svg>
      );

    case "casa":
      return (
        <svg {...propiedades}>
          <path d="m3 10 9-7 9 7" />

          <path d="M5 9v12h14V9" />

          <path d="M9 21v-7h6v7" />
        </svg>
      );

    case "fuera":
      return (
        <svg {...propiedades}>
          <path d="M3 12h17" />

          <path d="m14 6 6 6-6 6" />

          <path d="M4 5v14" />
        </svg>
      );

    case "aviso":
      return (
        <svg {...propiedades}>
          <path d="M10.3 4.5 2.8 18a2 2 0 0 0 1.7 3h15a2 2 0 0 0 1.7-3L13.7 4.5a2 2 0 0 0-3.4 0Z" />

          <path d="M12 9v4M12 17h.01" />
        </svg>
      );

    case "editar":
      return (
        <svg {...propiedades}>
          <path d="m15 5 4 4" />

          <path d="M4 20l4.5-1 12-12a2.8 2.8 0 0 0-4-4l-12 12L4 20Z" />
        </svg>
      );

    case "confirmado":
      return (
        <svg {...propiedades}>
          <circle
            cx="12"
            cy="12"
            r="9"
          />

          <path d="m8 12 3 3 5-6" />
        </svg>
      );
  }
}

// ======================================================
// TARJETA DE RESUMEN
// ======================================================

interface ResumenProps {
  titulo: string;
  valor: number;
  descripcion?: string;
  principal?: boolean;
  icono?: NombreIcono;
}

function TarjetaResumen({
  titulo,
  valor,
  descripcion,
  principal = false,
  icono,
}: ResumenProps) {
  return (
    <div
      className={[
        "rounded-2xl border p-4 shadow-sm sm:p-5",

        principal
          ? "border-primary bg-primary text-on-primary"
          : "border-outline-variant/60 bg-surface-container-lowest text-on-surface",
      ].join(" ")}
    >
      <div className="flex items-center justify-between gap-2">
        <p
          className={[
            "text-xs font-bold uppercase tracking-wide",

            principal
              ? "text-on-primary/80"
              : "text-on-surface-variant",
          ].join(" ")}
        >
          {titulo}
        </p>

        {icono && (
          <Icono
            nombre={icono}
            className={[
              "h-5 w-5 shrink-0",

              principal
                ? "text-on-primary/80"
                : "text-on-surface-variant",
            ].join(" ")}
          />
        )}
      </div>

      <p className="mt-2 text-3xl font-extrabold tabular-nums">
        {valor}
      </p>

      {descripcion && (
        <p
          className={[
            "mt-1 text-xs",

            principal
              ? "text-on-primary/80"
              : "text-on-surface-variant",
          ].join(" ")}
        >
          {descripcion}
        </p>
      )}
    </div>
  );
}

// ======================================================
// TARJETA DE PARTIDO
// ======================================================

interface TarjetaPartidoProps {
  partido: PartidoListadoDesignacion;
  tipo: TipoBloque;
  puedeEditar: boolean;
}

function TarjetaPartido({
  partido,
  tipo,
  puedeEditar,
}: TarjetaPartidoProps) {
  const estado =
    obtenerConfiguracionEstado(
      partido.estado,
    );

  const url =
    crearUrlPartido(partido);

  const esEnCasa =
    tipo === "casa";

  const tieneDesignaciones =
    partido.totalDesignados > 0;

  const mostrarEstado =
    esEnCasa ||
    tieneDesignaciones;

  const instalacionCorregida =
    partido.origen === "fbib" &&
    Boolean(partido.instalacionId);

  const nombreInstalacion =
    partido.nombreInstalacion ??
    partido.nombreCampoFbib ??
    (
      partido.instalacionId
        ? "Instalación asignada"
        : "Ubicación sin confirmar"
    );

  return (
    <a
      href={url}
      className={[
        "group block rounded-2xl border bg-surface-container-lowest p-4 shadow-sm transition-all",
        "hover:border-primary/50 hover:shadow-md",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",

        esEnCasa
          ? "border-outline-variant/60 sm:p-5"
          : "border-outline-variant/50",
      ].join(" ")}
    >
      {/* CABECERA */}

      <div className="flex flex-wrap items-center justify-between gap-3">

        <div className="flex flex-wrap items-center gap-2">

          <span
            className={[
              "rounded-lg px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide",

              partido.origen === "fbib"
                ? "bg-primary-fixed text-on-primary-fixed"
                : "bg-secondary-container text-on-secondary-container",
            ].join(" ")}
          >
            {partido.origen}
          </span>

          <span className="text-xs font-semibold text-on-surface-variant">
            Nº {partido.numeroPartido ?? "—"}
          </span>

          {partido.origen === "fbib" &&
            !partido.guardado && (
              <span className="rounded-lg bg-surface-container px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                Sin guardar
              </span>
            )}

          {instalacionCorregida && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-surface-container px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">

              <Icono
                nombre="ubicacion"
                className="h-3 w-3"
              />

              Sede corregida

            </span>
          )}

        </div>

        {/* ESTADO DE DESIGNACIÓN */}

        {mostrarEstado ? (
          <span
            className={[
              "rounded-lg px-3 py-1 text-xs font-bold",

              estado.clases,
            ].join(" ")}
          >
            {estado.etiqueta}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-low px-3 py-1 text-xs font-semibold text-on-surface-variant">

            <Icono
              nombre={
                puedeEditar
                  ? "editar"
                  : "flecha"
              }
              className="h-3.5 w-3.5"
            />

            {puedeEditar
              ? "Editar datos"
              : "Ver datos"}

          </span>
        )}

      </div>

      {/* EQUIPOS Y HORA */}

      <div className="mt-4 grid gap-4 sm:grid-cols-[5rem_minmax(0,1fr)_auto] sm:items-center">

        <div className="flex items-center gap-2 sm:flex-col sm:items-start sm:gap-1">

          <Icono
            nombre="reloj"
            className="h-4 w-4 text-on-surface-variant"
          />

          <span
            className={[
              "font-extrabold tabular-nums text-on-surface",

              esEnCasa
                ? "text-xl"
                : "text-lg",
            ].join(" ")}
          >
            {partido.hora ?? "—"}
          </span>

        </div>

        <div className="min-w-0">

          <p className="break-words font-bold text-on-surface">
            {partido.equipoLocal}
          </p>

          <p className="my-1 text-xs font-medium text-on-surface-variant">
            vs
          </p>

          <p className="break-words font-bold text-on-surface">
            {partido.equipoVisitante}
          </p>

        </div>

        <Icono
          nombre="flecha"
          className="hidden h-5 w-5 text-on-surface-variant transition-transform group-hover:translate-x-1 group-hover:text-primary sm:block"
        />

      </div>

      {/* CATEGORÍA Y COMPETICIÓN */}

      {(
        partido.categoria ||
        partido.grupo ||
        partido.jornada ||
        partido.competicion
      ) && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-outline-variant/60 pt-4">

          {partido.categoria && (
            <span className="rounded-lg bg-surface-container-low px-2.5 py-1 text-xs text-on-surface-variant">
              {partido.categoria}
            </span>
          )}

          {partido.grupo && (
            <span className="rounded-lg bg-surface-container-low px-2.5 py-1 text-xs text-on-surface-variant">
              {partido.grupo}
            </span>
          )}

          {partido.jornada && (
            <span className="rounded-lg bg-surface-container-low px-2.5 py-1 text-xs text-on-surface-variant">
              Jornada {partido.jornada}
            </span>
          )}

          {partido.competicion && (
            <span className="rounded-lg bg-surface-container-low px-2.5 py-1 text-xs text-on-surface-variant">
              {partido.competicion}
            </span>
          )}

        </div>
      )}

      {/* INSTALACIÓN Y DESIGNACIONES */}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-on-surface-variant">

        <div className="flex min-w-0 items-start gap-2">

          <Icono
            nombre="ubicacion"
            className={[
              "mt-0.5 h-4 w-4 shrink-0",

              esEnCasa
                ? "text-primary"
                : "",
            ].join(" ")}
          />

          <div className="min-w-0">

            <p className="break-words font-medium">
              {nombreInstalacion}
            </p>

            {partido.origen === "fbib" && (
              <p className="mt-0.5 text-[10px]">

                {instalacionCorregida
                  ? "Instalación seleccionada manualmente"
                  : "Instalación FBIB"}

              </p>
            )}

          </div>

        </div>

        {mostrarEstado && (
          <span className="font-semibold tabular-nums">

            {partido.totalDesignados}
            {" designados"}
            {" · "}
            {partido.totalRealizados}
            {" realizados"}

          </span>
        )}

      </div>

    </a>
  );
}

// ======================================================
// DÍA CON PARTIDOS
// ======================================================

interface BloqueDiaProps {
  dia: DiaListadoDesignacion;
  tipo: TipoBloque;
  puedeEditar: boolean;
}

function BloqueDia({
  dia,
  tipo,
  puedeEditar,
}: BloqueDiaProps) {
  return (
    <section className="space-y-3">

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/60 pb-3">

        <h4 className="text-base font-extrabold text-on-surface sm:text-lg">
          {capitalizar(
            formatoDia(dia.fecha),
          )}
        </h4>

        <span className="rounded-full bg-surface-container px-3 py-1 text-xs font-bold text-on-surface-variant">

          {dia.partidos.length}

          {" "}

          {dia.partidos.length === 1
            ? "partido"
            : "partidos"}

        </span>

      </div>

      <div className="grid gap-3 xl:grid-cols-2">

        {dia.partidos.map(
          (partido) => (
            <TarjetaPartido
              key={partido.id}
              partido={partido}
              tipo={tipo}
              puedeEditar={puedeEditar}
            />
          ),
        )}

      </div>

    </section>
  );
}

// ======================================================
// CONFIGURACIÓN DE BLOQUES
// ======================================================

function obtenerConfiguracionBloque(
  tipo: TipoBloque,
): {
  titulo: string;
  descripcion: string;
  icono: NombreIcono;
  clasesIcono: string;
  clasesCabecera: string;
} {
  switch (tipo) {
    case "casa":
      return {
        titulo:
          "Partidos en casa",

        descripcion:
          "Designaciones y gestión de los partidos disputados en Andratx.",

        icono:
          "casa",

        clasesIcono:
          "bg-primary text-on-primary",

        clasesCabecera:
          "border-primary/30 bg-primary/5",
      };

    case "fuera":
      return {
        titulo:
          "Partidos fuera de casa",

        descripcion:
          "Consulta y corrección de los datos de los partidos visitantes.",

        icono:
          "fuera",

        clasesIcono:
          "bg-surface-container-high text-on-surface-variant",

        clasesCabecera:
          "border-outline-variant/60 bg-surface-container-lowest",
      };

    default:
      return {
        titulo:
          "Partidos con ubicación sin confirmar",

        descripcion:
          "No se dispone de información suficiente para determinar dónde se disputan.",

        icono:
          "aviso",

        clasesIcono:
          "bg-tertiary-fixed text-on-tertiary-fixed",

        clasesCabecera:
          "border-outline-variant/60 bg-surface-container-lowest",
      };
  }
}

// ======================================================
// BLOQUE DE PARTIDOS POR UBICACIÓN
// ======================================================

interface BloquePartidosProps {
  tipo: TipoBloque;
  dias: DiaListadoDesignacion[];
  puedeEditar: boolean;
  mostrarVacio?: boolean;
  hayFiltros?: boolean;
}

function BloquePartidos({
  tipo,
  dias,
  puedeEditar,
  mostrarVacio = false,
  hayFiltros = false,
}: BloquePartidosProps) {
  const total =
    contarPartidos(dias);

  if (
    total === 0 &&
    !mostrarVacio
  ) {
    return null;
  }

  const configuracion =
    obtenerConfiguracionBloque(
      tipo,
    );

  return (
    <section
      aria-label={
        configuracion.titulo
      }
      className="space-y-5"
    >

      {/* CABECERA DEL BLOQUE */}

      <div
        className={[
          "rounded-2xl border p-4 sm:p-5",

          configuracion.clasesCabecera,
        ].join(" ")}
      >

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex min-w-0 items-center gap-3">

            <span
              className={[
                "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl",

                configuracion.clasesIcono,
              ].join(" ")}
            >

              <Icono
                nombre={
                  configuracion.icono
                }
                className="h-6 w-6"
              />

            </span>

            <div className="min-w-0">

              <h3
                className={[
                  "font-extrabold text-on-surface",

                  tipo === "casa"
                    ? "text-xl sm:text-2xl"
                    : "text-lg sm:text-xl",
                ].join(" ")}
              >
                {configuracion.titulo}
              </h3>

              <p className="mt-1 text-xs leading-relaxed text-on-surface-variant sm:text-sm">
                {configuracion.descripcion}
              </p>

            </div>

          </div>

          <span
            className={[
              "shrink-0 rounded-xl px-3 py-2 text-xs font-bold tabular-nums",

              tipo === "casa"
                ? "bg-primary text-on-primary"
                : "bg-surface-container text-on-surface-variant",
            ].join(" ")}
          >

            {total}

            {" "}

            {total === 1
              ? "partido"
              : "partidos"}

          </span>

        </div>

      </div>

      {/* PARTIDOS DEL BLOQUE */}

      {total > 0 ? (
        <div className="space-y-7">

          {dias.map((dia) => (
            <BloqueDia
              key={dia.fecha}
              dia={dia}
              tipo={tipo}
              puedeEditar={puedeEditar}
            />
          ))}

        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest px-5 py-8 text-center">

          <Icono
            nombre={
              configuracion.icono
            }
            className="mx-auto h-8 w-8 text-on-surface-variant"
          />

          <p className="mt-3 text-sm font-bold text-on-surface">

            {hayFiltros
              ? "No hay partidos en casa con estos filtros"
              : "No hay partidos en casa esta semana"}

          </p>

          <p className="mt-1 text-xs text-on-surface-variant">

            {hayFiltros
              ? "Puedes modificar los filtros para consultar más partidos."
              : "Los partidos visitantes se muestran en el bloque inferior, si los hay."}

          </p>

        </div>
      )}

    </section>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function ListadoDesignaciones({
  resultadoInicial,
  puedeCrear,
  puedeEditar,
}: Props) {
  const [busqueda, setBusqueda] =
    useState("");

  const [
    filtroEstado,
    setFiltroEstado,
  ] = useState<FiltroEstado>(
    "todos",
  );

  const [
    filtroOrigen,
    setFiltroOrigen,
  ] = useState<FiltroOrigen>(
    "todos",
  );

  const [
    filtroUbicacion,
    setFiltroUbicacion,
  ] = useState<FiltroUbicacion>(
    "todos",
  );

  const {
    temporada,
    semana,
    dias,
    resumen,
    avisos,
    equiposDesignables,
  } = resultadoInicial;

  // ====================================================
  // RESUMEN SEMANAL
  // ====================================================

  const resumenSemanal =
    useMemo(() => {
      const todosPartidos =
        dias.flatMap(
          (dia) => dia.partidos,
        );

      const partidosCasa =
        todosPartidos.filter(
          (partido) =>
            obtenerTipoBloque(
              partido,
            ) === "casa",
        );

      const partidosFuera =
        todosPartidos.filter(
          (partido) =>
            obtenerTipoBloque(
              partido,
            ) === "fuera",
        );

      const partidosSinConfirmar =
        todosPartidos.filter(
          (partido) =>
            obtenerTipoBloque(
              partido,
            ) === "sin_confirmar",
        );

      // Los indicadores de arbitraje se
      // calculan sobre los partidos de casa.
      //
      // Los visitantes no deben aparecer
      // como designaciones pendientes
      // de la gestión habitual del club.

      return {
        total:
          todosPartidos.length,

        casa:
          partidosCasa.length,

        fuera:
          partidosFuera.length,

        sinConfirmar:
          partidosSinConfirmar.length,

        sinDesignar:
          partidosCasa.filter(
            (partido) =>
              partido.estado ===
              "sin_designar",
          ).length,

        pendientes:
          partidosCasa.filter(
            (partido) =>
              partido.estado ===
              "pendiente",
          ).length,

        realizados:
          partidosCasa.filter(
            (partido) =>
              partido.estado ===
              "realizado",
          ).length,
      };
    }, [
      dias,
    ]);

  // ====================================================
  // FILTRADO LOCAL
  // ====================================================

  const diasFiltrados =
    useMemo(() => {
      const consulta =
        normalizar(busqueda);

      return dias
        .map((dia) => ({
          fecha:
            dia.fecha,

          partidos:
            dia.partidos.filter(
              (partido) => {
                if (
                  filtroEstado !== "todos" &&
                  partido.estado !==
                    filtroEstado
                ) {
                  return false;
                }

                if (
                  filtroOrigen !== "todos" &&
                  partido.origen !==
                    filtroOrigen
                ) {
                  return false;
                }

                if (
                  filtroUbicacion !==
                    "todos" &&
                  obtenerTipoBloque(
                    partido,
                  ) !== filtroUbicacion
                ) {
                  return false;
                }

                if (!consulta) {
                  return true;
                }

                const contenido =
                  normalizar(
                    [
                      partido.numeroPartido,
                      partido.equipoLocal,
                      partido.equipoVisitante,
                      partido.categoria,
                      partido.grupo,
                      partido.jornada,
                      partido.competicion,
                      partido.nombreInstalacion,
                      partido.nombreCampoFbib,
                      partido.codigoPostalFbib,
                      partido.hora,
                    ]
                      .filter(Boolean)
                      .join(" "),
                  );

                return contenido.includes(
                  consulta,
                );
              },
            ),
        }))
        .filter(
          (dia) =>
            dia.partidos.length > 0,
        );
    }, [
      dias,
      busqueda,
      filtroEstado,
      filtroOrigen,
      filtroUbicacion,
    ]);

  // ====================================================
  // SEPARAR PARTIDOS POR UBICACIÓN
  // ====================================================

  const bloques =
    useMemo(() => {
      return {
        casa:
          separarDias(
            diasFiltrados,
            "casa",
          ),

        fuera:
          separarDias(
            diasFiltrados,
            "fuera",
          ),

        sinConfirmar:
          separarDias(
            diasFiltrados,
            "sin_confirmar",
          ),
      };
    }, [
      diasFiltrados,
    ]);

  const totalFiltrado =
    contarPartidos(
      diasFiltrados,
    );

  const totalCasaFiltrado =
    contarPartidos(
      bloques.casa,
    );

  const totalFueraFiltrado =
    contarPartidos(
      bloques.fuera,
    );

  const totalSinConfirmarFiltrado =
    contarPartidos(
      bloques.sinConfirmar,
    );

  const hayFiltros =
    Boolean(busqueda.trim()) ||
    filtroEstado !== "todos" ||
    filtroOrigen !== "todos" ||
    filtroUbicacion !== "todos";

  function limpiarFiltros() {
    setBusqueda("");
    setFiltroEstado("todos");
    setFiltroOrigen("todos");
    setFiltroUbicacion("todos");
  }

  // ====================================================
  // NAVEGACIÓN PRINCIPAL
  // ====================================================

  const navegacion: OpcionNavegacion[] = [
    {
      titulo: "Partidos",
      href: RUTA_BASE,
      activa: true,
    },
    {
      titulo: "Personal",
      href: `${RUTA_BASE}/personal`,
      activa: false,
    },
    {
      titulo: "Estadísticas",
      href: `${RUTA_BASE}/estadisticas`,
      activa: false,
    },
    {
      titulo: "Liquidaciones",
      href: `${RUTA_BASE}/liquidaciones`,
      activa: false,
    },
  ];

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <div className="space-y-6">

      {/* ENCABEZADO */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-sm sm:p-6">

        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">

          <div className="min-w-0">

            <div className="flex items-center gap-3">

              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-fixed text-on-primary-fixed">

                <Icono nombre="partido" />

              </span>

              <div>

                <h2 className="text-xl font-extrabold text-on-surface sm:text-2xl">
                  Designaciones
                </h2>

                <p className="mt-1 text-sm text-on-surface-variant">
                  Árbitros y oficiales de mesa del C.B. Andratx
                </p>

              </div>

            </div>

            {temporada && (
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-on-surface-variant">

                Temporada {temporada.nombre}

              </p>
            )}

          </div>

          {puedeCrear && (
            <a
              href={`${RUTA_BASE}/nuevo`}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary shadow-sm transition-opacity hover:opacity-90"
            >

              <Icono
                nombre="anadir"
                className="h-5 w-5"
              />

              Crear partido

            </a>
          )}

        </div>

        <nav
          aria-label="Apartados de designaciones"
          className="mt-6 flex flex-wrap gap-2 border-t border-outline-variant/60 pt-4"
        >

          {navegacion.map((opcion) => (
            <a
              key={opcion.href}
              href={opcion.href}
              aria-current={
                opcion.activa
                  ? "page"
                  : undefined
              }
              className={[
                "inline-flex min-h-10 items-center justify-center rounded-xl px-4 py-2 text-sm font-bold transition-colors",

                opcion.activa
                  ? "bg-primary text-on-primary"
                  : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-primary",
              ].join(" ")}
            >

              {opcion.titulo}

            </a>
          ))}

        </nav>

      </section>

      {/* RESUMEN SEMANAL */}

      <section
        aria-label="Resumen semanal de partidos y designaciones"
        className="space-y-3"
      >

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">

          <TarjetaResumen
            titulo="En casa"
            valor={resumenSemanal.casa}
            descripcion="Partidos en Andratx"
            icono="casa"
            principal
          />

          <TarjetaResumen
            titulo="Fuera"
            valor={resumenSemanal.fuera}
            descripcion="Partidos visitantes"
            icono="fuera"
          />

          <TarjetaResumen
            titulo="Total"
            valor={resumenSemanal.total}
            descripcion="Todos los partidos"
            icono="partido"
          />

          <TarjetaResumen
            titulo="Sin designar"
            valor={resumenSemanal.sinDesignar}
            descripcion="Partidos en casa"
          />

          <TarjetaResumen
            titulo="Pendientes"
            valor={resumenSemanal.pendientes}
            descripcion="Partidos en casa"
          />

          <TarjetaResumen
            titulo="Realizados"
            valor={resumenSemanal.realizados}
            descripcion="Partidos en casa"
          />

        </div>

        {resumenSemanal.sinConfirmar > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-outline-variant/60 bg-surface-container-low p-3 text-xs text-on-surface-variant">

            <Icono
              nombre="aviso"
              className="h-4 w-4 shrink-0"
            />

            <span>

              Hay{" "}

              <strong className="text-on-surface">
                {resumenSemanal.sinConfirmar}
              </strong>

              {" "}

              {resumenSemanal.sinConfirmar === 1
                ? "partido con ubicación sin confirmar."
                : "partidos con ubicación sin confirmar."}

            </span>

          </div>
        )}

      </section>

      {/* SELECTOR DE SEMANA */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm sm:p-5">

        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">

          <div className="flex min-w-0 items-center gap-3">

            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-container text-primary">

              <Icono
                nombre="calendario"
                className="h-5 w-5"
              />

            </span>

            <div className="min-w-0">

              <p className="text-xs font-bold uppercase tracking-wide text-on-surface-variant">
                Semana seleccionada
              </p>

              <h3 className="mt-1 text-base font-extrabold text-on-surface sm:text-lg">

                {formatoRangoSemana(
                  semana.inicio,
                  semana.fin,
                )}

              </h3>

            </div>

          </div>

          <div className="flex flex-wrap items-center gap-2">

            <a
              href={crearUrlSemana(
                semana.anterior,
              )}
              aria-label="Semana anterior"
              title="Semana anterior"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:border-primary hover:text-primary"
            >

              <Icono nombre="anterior" />

            </a>

            {!semana.esSemanaActual && (
              <a
                href={crearUrlSemana(
                  semana.actual,
                )}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-outline-variant px-4 text-sm font-bold text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                Semana actual
              </a>
            )}

            <a
              href={crearUrlSemana(
                semana.siguiente,
              )}
              aria-label="Semana siguiente"
              title="Semana siguiente"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:border-primary hover:text-primary"
            >

              <Icono nombre="siguiente" />

            </a>

          </div>

        </div>

        <form
          action={RUTA_BASE}
          method="get"
          className="mt-4 flex flex-wrap items-end gap-3 border-t border-outline-variant/60 pt-4"
        >

          <label className="flex-1 sm:max-w-xs">

            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">
              Ir a una fecha
            </span>

            <input
              type="date"
              name="semana"
              defaultValue={
                semana.inicio
              }
              required
              className={CAMPO}
            />

          </label>

          <button
            type="submit"
            className="min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition-opacity hover:opacity-90"
          >
            Ver semana
          </button>

        </form>

      </section>

      {/* AVISOS */}

      {avisos.length > 0 && (
        <section
          aria-label="Avisos"
          className="space-y-2"
        >

          {avisos.map(
            (aviso, indice) => (
              <div
                key={`${indice}-${aviso}`}
                className="flex items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4 text-sm text-on-surface-variant"
              >

                <Icono
                  nombre="aviso"
                  className="mt-0.5 h-4 w-4 shrink-0"
                />

                <span>
                  {aviso}
                </span>

              </div>
            ),
          )}

        </section>
      )}

      {/* FILTROS */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm sm:p-5">

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_12rem_12rem_13rem]">

          {/* BÚSQUEDA */}

          <label className="relative block">

            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">
              Buscar partido
            </span>

            <span className="absolute bottom-3 left-3 text-on-surface-variant">

              <Icono
                nombre="buscar"
                className="h-4 w-4"
              />

            </span>

            <input
              type="search"
              value={busqueda}
              onChange={(evento) =>
                setBusqueda(
                  evento.target.value,
                )
              }
              placeholder="Equipo, categoría, instalación..."
              className="min-h-11 w-full rounded-xl border border-outline-variant bg-surface-container-lowest py-2 pl-10 pr-3 text-sm text-on-surface outline-none focus:border-primary"
            />

          </label>

          {/* ESTADO */}

          <label className="block">

            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">
              Estado
            </span>

            <select
              value={filtroEstado}
              onChange={(evento) =>
                setFiltroEstado(
                  evento.target.value as FiltroEstado,
                )
              }
              className={CAMPO}
            >

              {OPCIONES_ESTADO.map(
                (opcion) => (
                  <option
                    key={opcion.valor}
                    value={opcion.valor}
                  >
                    {opcion.nombre}
                  </option>
                ),
              )}

            </select>

          </label>

          {/* ORIGEN */}

          <label className="block">

            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">
              Origen
            </span>

            <select
              value={filtroOrigen}
              onChange={(evento) =>
                setFiltroOrigen(
                  evento.target.value as FiltroOrigen,
                )
              }
              className={CAMPO}
            >

              {OPCIONES_ORIGEN.map(
                (opcion) => (
                  <option
                    key={opcion.valor}
                    value={opcion.valor}
                  >
                    {opcion.nombre}
                  </option>
                ),
              )}

            </select>

          </label>

          {/* UBICACIÓN */}

          <label className="block">

            <span className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-on-surface-variant">
              Ubicación
            </span>

            <select
              value={filtroUbicacion}
              onChange={(evento) =>
                setFiltroUbicacion(
                  evento.target.value as FiltroUbicacion,
                )
              }
              className={CAMPO}
            >

              {OPCIONES_UBICACION.map(
                (opcion) => (
                  <option
                    key={opcion.valor}
                    value={opcion.valor}
                  >
                    {opcion.nombre}
                  </option>
                ),
              )}

            </select>

          </label>

        </div>

        {/* RESULTADOS DE LOS FILTROS */}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">

            <p className="text-sm text-on-surface-variant">

              <span className="font-bold text-on-surface">
                {totalFiltrado}
              </span>

              {" "}

              {totalFiltrado === 1
                ? "partido visible"
                : "partidos visibles"}

            </p>

            <span className="text-xs text-on-surface-variant">

              {totalCasaFiltrado}
              {" en casa"}

              {" · "}

              {totalFueraFiltrado}
              {" fuera"}

              {totalSinConfirmarFiltrado > 0 &&
                ` · ${totalSinConfirmarFiltrado} sin confirmar`}

            </span>

          </div>

          {hayFiltros && (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="text-sm font-bold text-primary hover:underline"
            >
              Limpiar filtros
            </button>
          )}

        </div>

      </section>

      {/* LISTADO SEMANAL */}

      {totalFiltrado > 0 ? (
        <div className="space-y-10">

          {/* ========================================== */}
          {/* PRIORIDAD 1: PARTIDOS EN CASA               */}
          {/* ========================================== */}

          {(filtroUbicacion === "todos" ||
            filtroUbicacion === "casa") && (
            <BloquePartidos
              tipo="casa"
              dias={bloques.casa}
              puedeEditar={puedeEditar}
              mostrarVacio
              hayFiltros={hayFiltros}
            />
          )}

          {/* ========================================== */}
          {/* PRIORIDAD 2: PARTIDOS FUERA                 */}
          {/* ========================================== */}

          {(filtroUbicacion === "todos" ||
            filtroUbicacion === "fuera") &&
            totalFueraFiltrado > 0 && (
              <div
                className={
                  filtroUbicacion === "todos"
                    ? "border-t border-outline-variant/60 pt-8"
                    : ""
                }
              >

                <BloquePartidos
                  tipo="fuera"
                  dias={bloques.fuera}
                  puedeEditar={puedeEditar}
                />

              </div>
            )}

          {/* ========================================== */}
          {/* PRIORIDAD 3: UBICACIÓN SIN CONFIRMAR        */}
          {/* ========================================== */}

          {(filtroUbicacion === "todos" ||
            filtroUbicacion === "sin_confirmar") &&
            totalSinConfirmarFiltrado > 0 && (
              <div
                className={
                  filtroUbicacion === "todos"
                    ? "border-t border-outline-variant/60 pt-8"
                    : ""
                }
              >

                <BloquePartidos
                  tipo="sin_confirmar"
                  dias={bloques.sinConfirmar}
                  puedeEditar={puedeEditar}
                />

              </div>
            )}

        </div>
      ) : (
        <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest px-5 py-12 text-center shadow-sm">

          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-container text-primary">

            <Icono
              nombre="calendario"
              className="h-8 w-8"
            />

          </span>

          <h3 className="mt-5 text-lg font-extrabold text-on-surface">

            {resumen.total === 0
              ? "No hay partidos esta semana"
              : "No hay partidos con estos filtros"}

          </h3>

          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-on-surface-variant">

            {resumen.total === 0
              ? "No se han encontrado partidos FBIB o CBA para esta semana. Puedes consultar otra semana o crear un partido del club."
              : "Prueba a cambiar la búsqueda, el estado, el origen o la ubicación de los partidos."}

          </p>

          {resumen.total === 0 ? (
            <div className="mt-6 flex flex-wrap justify-center gap-3">

              <a
                href={crearUrlSemana(
                  semana.siguiente,
                )}
                className="inline-flex min-h-11 items-center justify-center rounded-xl border border-outline-variant px-5 text-sm font-bold text-on-surface hover:border-primary hover:text-primary"
              >
                Semana siguiente
              </a>

              {puedeCrear && (
                <a
                  href={`${RUTA_BASE}/nuevo`}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:opacity-90"
                >
                  Crear partido
                </a>
              )}

            </div>
          ) : (
            <button
              type="button"
              onClick={limpiarFiltros}
              className="mt-6 min-h-11 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary hover:opacity-90"
            >
              Mostrar todos
            </button>
          )}

        </section>
      )}

      {/* PIE INFORMATIVO */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-low p-4 sm:p-5">

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">

          <p className="text-sm text-on-surface-variant">

            Equipos configurados como designables:

            {" "}

            <span className="font-bold text-on-surface">
              {equiposDesignables.length}
            </span>

          </p>

          <p className="text-xs text-on-surface-variant">

            {resumen.fbib}
            {" partidos FBIB"}

            {" · "}

            {resumen.cba}
            {" partidos CBA"}

          </p>

        </div>

        <div className="mt-3 border-t border-outline-variant/60 pt-3">

          <p className="text-xs leading-relaxed text-on-surface-variant">
            Los partidos se clasifican según su ubicación efectiva.
            Si se ha seleccionado una instalación manualmente,
            esta tendrá prioridad sobre la información FBIB.
          </p>

          <p className="mt-2 text-xs leading-relaxed text-on-surface-variant">
            Los indicadores de designaciones corresponden
            exclusivamente a los partidos en casa.
            Los partidos visitantes también se pueden consultar
            y modificar sin necesidad de registrar designaciones.
          </p>

        </div>

        {!puedeEditar && (
          <p className="mt-3 text-xs text-on-surface-variant">
            Tienes acceso de consulta.
            Para modificar los partidos o sus designaciones
            necesitas permisos de edición.
          </p>
        )}

      </section>

    </div>
  );
}
