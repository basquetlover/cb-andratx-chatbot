
import {
  useMemo,
  useState,
} from "react";

import FilaPartidoPublicacion from "./FilaPartidoPublicacion";

import FormularioPartidoManual from "./FormularioPartidoManual";

import type {
  CampoModificadoPartido,
  DatosOriginalesPartidoPublicacion,
  EstadoPartidoPublicacion,
  OrigenPartidoPublicacion,
  PartidoPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  fechaInicio: string;

  fechaFin: string;

  partidos: PartidoPublicacion[];

  // Compatibilidad temporal con el controlador.

  partidosPorImagen?: number;

  alCambiar: (
    partidos: PartidoPublicacion[],
  ) => void;

  deshabilitado?: boolean;
}

type FiltroEstado =
  | "todos"
  | "partido"
  | "modificado"
  | "cancelado"
  | "aplazado"
  | "ocultos";

type FiltroOrigen =
  | "todos"
  | OrigenPartidoPublicacion;

// ======================================================
// CONFIGURACIÓN
// ======================================================

const MAXIMO_PARTIDOS = 100;

const CAMPOS_MODIFICABLES: CampoModificadoPartido[] = [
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
];

const FILTROS_ESTADO: {
  valor: FiltroEstado;
  nombre: string;
}[] = [
  {
    valor: "todos",
    nombre: "Todos",
  },
  {
    valor: "partido",
    nombre: "Normales",
  },
  {
    valor: "modificado",
    nombre: "Modificados",
  },
  {
    valor: "cancelado",
    nombre: "Cancelados",
  },
  {
    valor: "aplazado",
    nombre: "Aplazados",
  },
  {
    valor: "ocultos",
    nombre: "Ocultos",
  },
];

const NOMBRES_ORIGEN: Record<
  OrigenPartidoPublicacion,
  string
> = {
  fbib: "Federación",
  cba: "Club",
  manual: "Manual",
};

// ======================================================
// ICONOS
// ======================================================

type NombreIcono =
  | "mas"
  | "buscar"
  | "ojo"
  | "ojo-cerrado"
  | "filtro"
  | "cerrar"
  | "calendario"
  | "alerta";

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
        <circle
          cx="11"
          cy="11"
          r="7"
        />

        <path d="m20 20-4-4" />
      </>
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

    filtro: (
      <path d="M4 6h16M7 12h10M10 18h4" />
    ),

    cerrar: (
      <path d="m6 6 12 12M18 6 6 18" />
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

function normalizarTexto(
  valor: string | null | undefined,
): string {
  return (valor ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function normalizarValor(
  valor: unknown,
): string | boolean | null {
  if (typeof valor === "boolean") {
    return valor;
  }

  if (typeof valor === "string") {
    return (
      valor
        .trim()
        .replace(/\s+/g, " ") ||
      null
    );
  }

  return null;
}

function valoresIguales(
  primero: unknown,
  segundo: unknown,
): boolean {
  return (
    normalizarValor(primero) ===
    normalizarValor(segundo)
  );
}

function formatearFecha(
  fecha: string,
): string {
  const partes = fecha.split("-");

  if (partes.length !== 3) {
    return fecha;
  }

  return (
    `${partes[2]}/${partes[1]}/${partes[0]}`
  );
}

// ======================================================
// NORMALIZAR ORDEN
// ======================================================

function normalizarOrden(
  partidos: PartidoPublicacion[],
): PartidoPublicacion[] {
  return partidos
    .filter(
      (partido) =>
        partido.estado !== "descansa",
    )
    .map((partido, indice) => ({
      ...partido,

      orden: indice + 1,
    }));
}

// ======================================================
// DATOS DE REFERENCIA
// ======================================================

function obtenerDatosOriginales(
  partido: PartidoPublicacion,
): DatosOriginalesPartidoPublicacion {
  return {
    fecha:
      partido.fecha,

    hora:
      partido.hora,

    nombreEquipo:
      partido.nombreEquipo,

    nombreRival:
      partido.nombreRival,

    categoria:
      partido.categoria ?? null,

    competicion:
      partido.competicion ?? null,

    nivel:
      partido.nivel ?? null,

    grupo:
      partido.grupo ?? null,

    jornada:
      partido.jornada ?? null,

    campo:
      partido.campo,

    pabellon:
      partido.pabellon ?? null,

    municipio:
      partido.municipio ?? null,

    direccion:
      partido.direccion ?? null,

    localidad:
      partido.localidad ?? null,

    codigoPostal:
      partido.codigoPostal ?? null,

    equipacion:
      partido.equipacion ?? null,

    local:
      partido.local,
  };
}

// ======================================================
// DETECTAR MODIFICACIONES MANUALES
// ======================================================

function detectarCamposModificados(
  anterior: PartidoPublicacion,

  actualizado: PartidoPublicacion,
): CampoModificadoPartido[] {
  return CAMPOS_MODIFICABLES.filter(
    (campo) =>
      !valoresIguales(
        anterior[campo],
        actualizado[campo],
      ),
  );
}

// ======================================================
// ACTUALIZAR ESCUDOS SEGÚN LOCAL O VISITANTE
// ======================================================

function actualizarEscudos(
  partido: PartidoPublicacion,
): PartidoPublicacion {
  const escudoClub =
    partido.imagenEquipo ??
    "/favicon.svg";

  const escudoRival =
    partido.logoRival ??
    null;

  return {
    ...partido,

    escudoEquipoLocal:
      partido.local === true
        ? escudoClub
        : partido.local === false
          ? escudoRival
          : null,

    escudoEquipoVisitante:
      partido.local === true
        ? escudoRival
        : partido.local === false
          ? escudoClub
          : null,
  };
}

// ======================================================
// REGISTRAR MODIFICACIONES
// ======================================================

function prepararPartidoActualizado(
  anterior: PartidoPublicacion,

  actualizado: PartidoPublicacion,
): PartidoPublicacion {
  const camposModificados =
    detectarCamposModificados(
      anterior,
      actualizado,
    );

  const cambioEstado =
    anterior.estado !== actualizado.estado;

  /*
   * Editar un dato del partido o cambiar
   * su estado son operaciones diferentes
   * de ocultarlo o cambiar su orden.
   */

  if (
    camposModificados.length === 0 &&
    !cambioEstado
  ) {
    return actualizarEscudos(
      actualizado,
    );
  }

  const estadoRestablecido =
    cambioEstado &&
    actualizado.estado === "partido";

  const marcaEliminada =
    anterior.mostrarMarcaEstado === true &&
    actualizado.mostrarMarcaEstado === false;

  const datosOriginales =
    anterior.datosOriginales ??
    obtenerDatosOriginales(anterior);

  const cambiosAnteriores =
    anterior.camposModificados ??
    [];

  const cambiosAcumulados =
    new Set<CampoModificadoPartido>([
      ...cambiosAnteriores,
      ...camposModificados,
    ]);

  /*
   * No sustituimos los estados cancelado
   * y aplazado cuando se modifica un dato.
   */

  let estado: EstadoPartidoPublicacion =
    actualizado.estado;

  if (
    camposModificados.length > 0 &&
    estado === "partido" &&
    !estadoRestablecido
  ) {
    estado = "modificado";
  }

  if (
    estadoRestablecido ||
    marcaEliminada
  ) {
    cambiosAcumulados.clear();
  }

  const mostrarMarcaEstado =
    marcaEliminada ||
    estadoRestablecido
      ? false
      : estado !== "partido";

  return actualizarEscudos({
    ...actualizado,

    estado,

    datosOriginales,

    camposModificados:
      [...cambiosAcumulados],

    mostrarMarcaEstado,

    ultimaModificacion:
      new Date().toISOString(),
  });
}

// ======================================================
// FILTRAR PARTIDOS
// ======================================================

function coincideEstado(
  partido: PartidoPublicacion,

  filtro: FiltroEstado,
): boolean {
  if (filtro === "todos") {
    return true;
  }

  if (filtro === "ocultos") {
    return !partido.visible;
  }

  return (
    partido.estado === filtro
  );
}

function coincideBusqueda(
  partido: PartidoPublicacion,

  busqueda: string,
): boolean {
  const consulta =
    normalizarTexto(busqueda);

  if (!consulta) {
    return true;
  }

  const texto = normalizarTexto(
    [
      partido.nombreEquipo,

      partido.nombreRival,

      partido.categoria,

      partido.competicion,

      partido.nivel,

      partido.grupo,

      partido.jornada,

      partido.fecha,

      partido.fecha
        ? formatearFecha(partido.fecha)
        : "",

      partido.hora,

      partido.campo,

      partido.pabellon,

      partido.municipio,

      partido.direccion,

      partido.equipacion,

      NOMBRES_ORIGEN[partido.origen],
    ]
      .filter(Boolean)
      .join(" "),
  );

  return consulta
    .split(/\s+/)
    .every(
      (palabra) =>
        texto.includes(palabra),
    );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function EditorPartidosPublicacion({
  fechaInicio,

  fechaFin,

  partidos,

  alCambiar,

  deshabilitado = false,
}: Propiedades) {
  // ====================================================
  // ESTADOS
  // ====================================================

  const [
    busqueda,
    setBusqueda,
  ] = useState("");

  const [
    filtroEstado,
    setFiltroEstado,
  ] = useState<FiltroEstado>("todos");

  const [
    filtroOrigen,
    setFiltroOrigen,
  ] = useState<FiltroOrigen>("todos");

  const [
    formularioManualAbierto,
    setFormularioManualAbierto,
  ] = useState(false);

  const [
    partidoAEliminar,
    setPartidoAEliminar,
  ] = useState<PartidoPublicacion | null>(
    null,
  );

  const [
    mensaje,
    setMensaje,
  ] = useState<string | null>(null);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  // ====================================================
  // PARTIDOS ORDENADOS
  // ====================================================

  const partidosOrdenados = useMemo(
    () =>
      [...partidos]
        .filter(
          (partido) =>
            partido.estado !== "descansa",
        )
        .sort(
          (primero, segundo) =>
            primero.orden - segundo.orden,
        ),

    [partidos],
  );

  // ====================================================
  // PARTIDOS FILTRADOS
  // ====================================================

  const partidosFiltrados = useMemo(
    () =>
      partidosOrdenados.filter(
        (partido) => {
          if (
            filtroOrigen !== "todos" &&
            partido.origen !== filtroOrigen
          ) {
            return false;
          }

          if (
            !coincideEstado(
              partido,
              filtroEstado,
            )
          ) {
            return false;
          }

          return coincideBusqueda(
            partido,
            busqueda,
          );
        },
      ),

    [
      partidosOrdenados,
      filtroEstado,
      filtroOrigen,
      busqueda,
    ],
  );

  // ====================================================
  // CONTADORES
  // ====================================================

  const totalVisibles =
    partidosOrdenados.filter(
      (partido) => partido.visible,
    ).length;

  const totalOcultos =
    partidosOrdenados.length -
    totalVisibles;

  const totalFbib =
    partidosOrdenados.filter(
      (partido) =>
        partido.origen === "fbib",
    ).length;

  const totalCba =
    partidosOrdenados.filter(
      (partido) =>
        partido.origen === "cba",
    ).length;

  const totalManuales =
    partidosOrdenados.filter(
      (partido) =>
        partido.origen === "manual",
    ).length;

  const totalPorEstado: Record<
    FiltroEstado,
    number
  > = {
    todos:
      partidosOrdenados.length,

    partido:
      partidosOrdenados.filter(
        (partido) =>
          partido.estado === "partido",
      ).length,

    modificado:
      partidosOrdenados.filter(
        (partido) =>
          partido.estado === "modificado",
      ).length,

    cancelado:
      partidosOrdenados.filter(
        (partido) =>
          partido.estado === "cancelado",
      ).length,

    aplazado:
      partidosOrdenados.filter(
        (partido) =>
          partido.estado === "aplazado",
      ).length,

    ocultos:
      totalOcultos,
  };

  const hayFiltros =
    busqueda.trim() !== "" ||
    filtroEstado !== "todos" ||
    filtroOrigen !== "todos";

  // ====================================================
  // NOTIFICACIONES
  // ====================================================

  function limpiarMensajes() {
    setMensaje(null);

    setError(null);
  }

  // ====================================================
  // ACTUALIZAR UN PARTIDO
  // ====================================================

  function actualizarPartido(
    partidoActualizado: PartidoPublicacion,
  ) {
    if (deshabilitado) {
      return;
    }

    const partidoAnterior =
      partidosOrdenados.find(
        (partido) =>
          partido.id === partidoActualizado.id,
      );

    if (!partidoAnterior) {
      return;
    }

    /*
     * El estado descanso ya no está permitido,
     * aunque se conserve en los tipos antiguos.
     */

    if (
      partidoActualizado.estado === "descansa"
    ) {
      setError(
        "No se pueden añadir equipos que descansan. Puedes ocultar el partido si no quieres mostrarlo.",
      );

      return;
    }

    const siguientePartido =
      prepararPartidoActualizado(
        partidoAnterior,
        partidoActualizado,
      );

    const siguientesPartidos =
      partidosOrdenados.map(
        (partido) =>
          partido.id === siguientePartido.id
            ? siguientePartido
            : partido,
      );

    alCambiar(
      normalizarOrden(
        siguientesPartidos,
      ),
    );

    limpiarMensajes();
  }

  // ====================================================
  // CAMBIAR POSICIÓN
  // ====================================================

  function moverPartido(
    partidoId: string,

    direccion: -1 | 1,
  ) {
    if (deshabilitado) {
      return;
    }

    const indice =
      partidosOrdenados.findIndex(
        (partido) =>
          partido.id === partidoId,
      );

    if (indice === -1) {
      return;
    }

    const nuevoIndice =
      indice + direccion;

    if (
      nuevoIndice < 0 ||
      nuevoIndice >= partidosOrdenados.length
    ) {
      return;
    }

    const siguientesPartidos =
      [...partidosOrdenados];

    const [partidoMovido] =
      siguientesPartidos.splice(
        indice,
        1,
      );

    siguientesPartidos.splice(
      nuevoIndice,

      0,

      partidoMovido,
    );

    alCambiar(
      normalizarOrden(
        siguientesPartidos,
      ),
    );

    limpiarMensajes();
  }

  // ====================================================
  // VISIBILIDAD GENERAL
  // ====================================================

  function cambiarVisibilidadTodos(
    visible: boolean,
  ) {
    if (deshabilitado) {
      return;
    }

    alCambiar(
      normalizarOrden(
        partidosOrdenados.map(
          (partido) => ({
            ...partido,

            visible,
          }),
        ),
      ),
    );

    setError(null);

    setMensaje(
      visible
        ? "Todos los partidos están visibles en la publicación."
        : "Todos los partidos se han ocultado de la publicación.",
    );
  }

  // ====================================================
  // ELIMINAR U OCULTAR PARTIDO
  // ====================================================

  function solicitarEliminarPartido(
    partido: PartidoPublicacion,
  ) {
    if (deshabilitado) {
      return;
    }

    limpiarMensajes();

    setPartidoAEliminar(partido);
  }

  function confirmarEliminarPartido() {
    if (
      deshabilitado ||
      !partidoAEliminar
    ) {
      return;
    }

    /*
     * Los partidos importados se ocultan
     * en lugar de eliminarse.
     *
     * Así evitamos que aparezcan de nuevo
     * al actualizar los partidos del origen.
     *
     * Los partidos manuales sí se eliminan
     * completamente del proyecto.
     */

    if (
      partidoAEliminar.origen !== "manual"
    ) {
      const siguientesPartidos =
        partidosOrdenados.map(
          (partido) =>
            partido.id === partidoAEliminar.id
              ? {
                  ...partido,

                  visible: false,
                }
              : partido,
        );

      alCambiar(
        normalizarOrden(
          siguientesPartidos,
        ),
      );

      setMensaje(
        "El partido se ha ocultado de la imagen.",
      );
    } else {
      alCambiar(
        normalizarOrden(
          partidosOrdenados.filter(
            (partido) =>
              partido.id !== partidoAEliminar.id,
          ),
        ),
      );

      setMensaje(
        "El partido manual se ha eliminado del proyecto.",
      );
    }

    setPartidoAEliminar(null);

    setError(null);
  }

  // ====================================================
  // AÑADIR PARTIDO MANUAL
  // ====================================================

  function anadirPartidoManual(
    partido: PartidoPublicacion,
  ) {
    if (deshabilitado) {
      return;
    }

    if (
      partidosOrdenados.length >=
      MAXIMO_PARTIDOS
    ) {
      setError(
        `La publicación no puede superar los ${MAXIMO_PARTIDOS} partidos.`,
      );

      return;
    }

    if (partido.estado === "descansa") {
      setError(
        "Solo se pueden añadir equipos que tengan partido.",
      );

      return;
    }

    if (
      !partido.nombreEquipo.trim() ||
      !partido.nombreRival.trim()
    ) {
      setError(
        "Debes indicar los dos equipos del partido.",
      );

      return;
    }

    if (
      !partido.fecha &&
      partido.estado !== "cancelado" &&
      partido.estado !== "aplazado"
    ) {
      setError(
        "Debes indicar la fecha del partido.",
      );

      return;
    }

    const nuevoPartido =
      actualizarEscudos({
        ...partido,

        id: `manual-${crypto.randomUUID()}`,

        origen: "manual",

        partidoFbibId: null,

        idPartidoFbib: null,

        idRegistro: null,

        orden:
          partidosOrdenados.length + 1,

        visible: true,

        datosOriginales:
          obtenerDatosOriginales(partido),

        camposModificados: [],

        mostrarMarcaEstado:
          partido.estado !== "partido",

        ultimaModificacion: null,
      });

    alCambiar(
      normalizarOrden([
        ...partidosOrdenados,

        nuevoPartido,
      ]),
    );

    setFormularioManualAbierto(false);

    setBusqueda("");

    setFiltroEstado("todos");

    setFiltroOrigen("todos");

    setError(null);

    setMensaje(
      "El partido se ha añadido al proyecto.",
    );
  }

  // ====================================================
  // LIMPIAR FILTROS
  // ====================================================

  function limpiarFiltros() {
    setBusqueda("");

    setFiltroEstado("todos");

    setFiltroOrigen("todos");
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <section className="min-w-0 space-y-4">

      {/* ===============================================
          CABECERA DEL LISTADO
      =============================================== */}

      <div className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm sm:p-5">

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">

          <div>
            <h3 className="font-bold text-on-surface">
              Gestionar partidos
            </h3>

            <div className="mt-1 flex items-center gap-1.5 text-xs text-on-surface-variant">

              <Icono
                nombre="calendario"
                clase="h-3.5 w-3.5"
              />

              {formatearFecha(fechaInicio)}
              {" – "}
              {formatearFecha(fechaFin)}
            </div>
          </div>

          <button
            type="button"
            disabled={
              deshabilitado ||
              formularioManualAbierto ||
              partidosOrdenados.length >= MAXIMO_PARTIDOS
            }
            onClick={() => {
              limpiarMensajes();

              setFormularioManualAbierto(true);
            }}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Icono
              nombre="mas"
              clase="h-4 w-4"
            />

            Añadir partido
          </button>
        </div>

        {/* ORIGEN DE LOS PARTIDOS */}

        <div className="mt-4 grid grid-cols-3 gap-2">

          <button
            type="button"
            aria-pressed={
              filtroOrigen === "fbib"
            }
            onClick={() =>
              setFiltroOrigen(
                filtroOrigen === "fbib"
                  ? "todos"
                  : "fbib",
              )
            }
            className={`rounded-xl border p-3 text-left transition ${
              filtroOrigen === "fbib"
                ? "border-primary bg-primary-container"
                : "border-transparent bg-surface-container-low hover:border-primary/30"
            }`}
          >
            <p className="text-lg font-black text-primary">
              {totalFbib}
            </p>

            <p className="text-xs text-on-surface-variant">
              FBIB
            </p>
          </button>

          <button
            type="button"
            aria-pressed={
              filtroOrigen === "cba"
            }
            onClick={() =>
              setFiltroOrigen(
                filtroOrigen === "cba"
                  ? "todos"
                  : "cba",
              )
            }
            className={`rounded-xl border p-3 text-left transition ${
              filtroOrigen === "cba"
                ? "border-primary bg-primary-container"
                : "border-transparent bg-surface-container-low hover:border-primary/30"
            }`}
          >
            <p className="text-lg font-black text-primary">
              {totalCba}
            </p>

            <p className="text-xs text-on-surface-variant">
              Club
            </p>
          </button>

          <button
            type="button"
            aria-pressed={
              filtroOrigen === "manual"
            }
            onClick={() =>
              setFiltroOrigen(
                filtroOrigen === "manual"
                  ? "todos"
                  : "manual",
              )
            }
            className={`rounded-xl border p-3 text-left transition ${
              filtroOrigen === "manual"
                ? "border-primary bg-primary-container"
                : "border-transparent bg-surface-container-low hover:border-primary/30"
            }`}
          >
            <p className="text-lg font-black text-primary">
              {totalManuales}
            </p>

            <p className="text-xs text-on-surface-variant">
              Manuales
            </p>
          </button>
        </div>

        {/* BUSCADOR */}

        <div className="relative mt-4">

          <div className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-on-surface-variant">
            <Icono
              nombre="buscar"
              clase="h-4 w-4"
            />
          </div>

          <input
            type="search"
            value={busqueda}
            onChange={(evento) =>
              setBusqueda(evento.target.value)
            }
            placeholder="Buscar equipo, rival o categoría..."
            aria-label="Buscar partidos"
            className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low pl-10 pr-3 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
          />
        </div>

        {/* FILTROS DE ESTADO */}

        <div className="mt-3 flex flex-wrap gap-1.5">

          {FILTROS_ESTADO.map(
            (filtro) => (
              <button
                key={filtro.valor}
                type="button"
                aria-pressed={
                  filtroEstado === filtro.valor
                }
                onClick={() =>
                  setFiltroEstado(
                    filtro.valor,
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-semibold transition ${
                  filtroEstado === filtro.valor
                    ? "bg-primary text-on-primary"
                    : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container-high"
                }`}
              >
                {filtro.nombre}

                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    filtroEstado === filtro.valor
                      ? "bg-white/15"
                      : "bg-surface-container-high"
                  }`}
                >
                  {totalPorEstado[filtro.valor]}
                </span>
              </button>
            ),
          )}
        </div>

        {/* LIMPIAR FILTROS */}

        {hayFiltros && (
          <button
            type="button"
            onClick={limpiarFiltros}
            className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <Icono
              nombre="cerrar"
              clase="h-3.5 w-3.5"
            />

            Limpiar filtros
          </button>
        )}
      </div>

      {/* ===============================================
          MENSAJES
      =============================================== */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-container p-3 text-sm text-on-error-container"
        >
          <Icono
            nombre="alerta"
            clase="h-5 w-5 shrink-0"
          />

          <p className="flex-1">
            {error}
          </p>

          <button
            type="button"
            aria-label="Cerrar aviso"
            onClick={() => setError(null)}
          >
            <Icono
              nombre="cerrar"
              clase="h-4 w-4"
            />
          </button>
        </div>
      )}

      {mensaje && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-primary/20 bg-primary-container/40 p-3 text-sm text-on-surface"
        >
          <p>
            {mensaje}
          </p>

          <button
            type="button"
            aria-label="Cerrar mensaje"
            onClick={() =>
              setMensaje(null)
            }
          >
            <Icono
              nombre="cerrar"
              clase="h-4 w-4"
            />
          </button>
        </div>
      )}

      {/* ===============================================
          FORMULARIO MANUAL
      =============================================== */}

      {formularioManualAbierto && (
        <div className="rounded-2xl border border-primary/30 bg-surface-container-lowest p-4 shadow-sm">

          <FormularioPartidoManual
            orden={
              partidosOrdenados.length + 1
            }
            alAnadir={
              anadirPartidoManual
            }
            alCancelar={() => {
              setFormularioManualAbierto(false);

              limpiarMensajes();
            }}
            deshabilitado={
              deshabilitado
            }
          />
        </div>
      )}

      {/* ===============================================
          ACCIONES GENERALES
      =============================================== */}

      {partidosOrdenados.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">

          <div>
            <p className="text-xs font-semibold text-on-surface">
              {partidosFiltrados.length} de{" "}
              {partidosOrdenados.length} partidos
            </p>

            <p className="mt-0.5 text-[11px] text-on-surface-variant">
              {totalVisibles} visibles
              {" · "}
              {totalOcultos} ocultos
            </p>
          </div>

          <div className="flex items-center gap-1.5">

            <button
              type="button"
              title="Mostrar todos los partidos"
              aria-label="Mostrar todos los partidos"
              disabled={
                deshabilitado ||
                totalOcultos === 0
              }
              onClick={() =>
                cambiarVisibilidadTodos(true)
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-outline-variant px-2.5 text-[11px] font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-35"
            >
              <Icono
                nombre="ojo"
                clase="h-4 w-4"
              />

              Mostrar todos
            </button>

            <button
              type="button"
              title="Ocultar todos los partidos"
              aria-label="Ocultar todos los partidos"
              disabled={
                deshabilitado ||
                totalVisibles === 0
              }
              onClick={() => {
                const confirmado =
                  window.confirm(
                    "¿Quieres ocultar todos los partidos de la imagen?",
                  );

                if (confirmado) {
                  cambiarVisibilidadTodos(false);
                }
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-outline-variant px-2.5 text-[11px] font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-35"
            >
              <Icono
                nombre="ojo-cerrado"
                clase="h-4 w-4"
              />

              Ocultar todos
            </button>
          </div>
        </div>
      )}

      {/* ===============================================
          LISTADO DE PARTIDOS
      =============================================== */}

      {partidosFiltrados.length > 0 && (
        <div className="space-y-2.5">

          {partidosFiltrados.map(
            (partido) => {
              const indiceReal =
                partidosOrdenados.findIndex(
                  (elemento) =>
                    elemento.id === partido.id,
                );

              return (
                <div
                  key={partido.id}
                  className="min-w-0"
                >
                  <FilaPartidoPublicacion
                    partido={partido}

                    esPrimero={
                      indiceReal === 0
                    }

                    esUltimo={
                      indiceReal ===
                      partidosOrdenados.length - 1
                    }

                    alActualizar={
                      actualizarPartido
                    }

                    alSubir={() =>
                      moverPartido(
                        partido.id,
                        -1,
                      )
                    }

                    alBajar={() =>
                      moverPartido(
                        partido.id,
                        1,
                      )
                    }

                    alEliminar={() =>
                      solicitarEliminarPartido(
                        partido,
                      )
                    }

                    deshabilitado={
                      deshabilitado
                    }
                  />
                </div>
              );
            },
          )}
        </div>
      )}

      {/* ===============================================
          LISTADO VACÍO
      =============================================== */}

      {partidosFiltrados.length === 0 &&
        !formularioManualAbierto && (
          <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-lowest px-5 py-10 text-center">

            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-on-primary-container">
              <Icono
                nombre={
                  hayFiltros
                    ? "buscar"
                    : "calendario"
                }
                clase="h-6 w-6"
              />
            </div>

            <h3 className="mt-4 font-bold text-on-surface">
              {hayFiltros
                ? "No se han encontrado partidos"
                : "No hay partidos en este proyecto"}
            </h3>

            <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-on-surface-variant">
              {hayFiltros
                ? "Prueba con otro equipo, categoría o estado."
                : "Puedes actualizar los partidos desde el botón superior del proyecto o añadir un partido manualmente."}
            </p>

            {hayFiltros ? (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="mt-4 rounded-lg border border-primary px-4 py-2 text-xs font-bold text-primary"
              >
                Limpiar filtros
              </button>
            ) : (
              <button
                type="button"
                disabled={deshabilitado}
                onClick={() =>
                  setFormularioManualAbierto(true)
                }
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-xs font-bold text-on-primary disabled:opacity-40"
              >
                <Icono
                  nombre="mas"
                  clase="h-4 w-4"
                />

                Añadir partido
              </button>
            )}
          </div>
        )}

      {/* ===============================================
          CONFIRMACIÓN DE ELIMINACIÓN
      =============================================== */}

      {partidoAEliminar && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
          onClick={(evento) => {
            if (
              evento.target ===
              evento.currentTarget
            ) {
              setPartidoAEliminar(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-eliminar-partido"
            className="w-full max-w-md rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-2xl sm:p-6"
          >
            <h3
              id="titulo-eliminar-partido"
              className="text-lg font-bold text-on-surface"
            >
              {partidoAEliminar.origen === "manual"
                ? "Eliminar partido"
                : "Ocultar partido"}
            </h3>

            <p className="mt-2 text-sm leading-5 text-on-surface-variant">
              {partidoAEliminar.origen === "manual"
                ? "El partido se eliminará de este proyecto. Esta acción no modifica el calendario general del club."
                : "El partido dejará de aparecer en la imagen, pero seguirá guardado en el proyecto para evitar que vuelva a mostrarse al actualizar los datos."}
            </p>

            <div className="mt-4 rounded-xl bg-surface-container-low p-3">

              <p className="text-sm font-bold text-on-surface">
                {partidoAEliminar.nombreEquipo}
              </p>

              <p className="mt-1 text-xs text-on-surface-variant">
                vs. {partidoAEliminar.nombreRival}
              </p>

              <p className="mt-2 text-[11px] text-on-surface-variant">
                Origen:{" "}
                {NOMBRES_ORIGEN[
                  partidoAEliminar.origen
                ]}
              </p>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">

              <button
                type="button"
                onClick={() =>
                  setPartidoAEliminar(null)
                }
                className="min-h-10 rounded-xl border border-outline-variant px-4 text-sm font-semibold text-on-surface-variant"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={deshabilitado}
                onClick={
                  confirmarEliminarPartido
                }
                className={`min-h-10 rounded-xl px-4 text-sm font-bold disabled:opacity-40 ${
                  partidoAEliminar.origen === "manual"
                    ? "bg-error text-on-error"
                    : "bg-primary text-on-primary"
                }`}
              >
                {partidoAEliminar.origen === "manual"
                  ? "Eliminar partido"
                  : "Ocultar partido"}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
