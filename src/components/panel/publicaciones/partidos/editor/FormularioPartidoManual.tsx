
import {
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import BuscadorRivalFbib from "./BuscadorRivalFbib";

import SelectorEquipoClubPublicacion, {
  type EquipoClubPublicacion,
} from "./SelectorEquipoClubPublicacion";

import SelectorLogoRival from "./SelectorLogoRival";

import type {
  EstadoPartidoPublicacion,
  PartidoPublicacion,
  DatosOriginalesPartidoPublicacion,
  RivalFbibPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  orden: number;

  alAnadir: (
    partido: PartidoPublicacion,
  ) => void;

  alCancelar: () => void;

  deshabilitado?: boolean;
}

type EstadoSeleccionable = Exclude<
  EstadoPartidoPublicacion,
  "descansa"
>;

interface EstadoFormulario {
  estado: EstadoSeleccionable;

  equipoId: string | null;

  equipoFbibId: string | null;

  imagenEquipo: string | null;

  nombreEquipo: string;

  rivalFbibId: string | null;

  nombreRival: string;

  logoRival: string | null;

  categoria: string;

  competicion: string;

  nivel: string;

  grupo: string;

  jornada: string;

  fecha: string;

  hora: string;

  equipacion: string;

  local: boolean;

  campo: string;

  direccion: string;

  localidad: string;

  codigoPostal: string;

  mostrarMarcaEstado: boolean;
}

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ESCUDO_CLUB =
  "/favicon.svg";

const CLASE_INPUT =
  "min-h-11 w-full min-w-0 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10 disabled:cursor-not-allowed disabled:opacity-50";

const ESTADOS_DISPONIBLES: {
  valor: EstadoSeleccionable;

  nombre: string;

  color: string;
}[] = [
  {
    valor: "partido",

    nombre: "Normal",

    color:
      "text-on-surface-variant",
  },
  {
    valor: "modificado",

    nombre: "Modificado",

    color:
      "text-amber-600",
  },
  {
    valor: "cancelado",

    nombre: "Cancelado",

    color:
      "text-red-600",
  },
  {
    valor: "aplazado",

    nombre: "Aplazado",

    color:
      "text-blue-600",
  },
];

// ======================================================
// ESTADO INICIAL
// ======================================================

function crearEstadoInicial(): EstadoFormulario {
  return {
    estado: "partido",

    equipoId: null,

    equipoFbibId: null,

    imagenEquipo:
      ESCUDO_CLUB,

    nombreEquipo: "",

    rivalFbibId: null,

    nombreRival: "",

    logoRival: null,

    categoria: "",

    competicion: "",

    nivel: "",

    grupo: "",

    jornada: "",

    fecha: "",

    hora: "",

    equipacion: "",

    local: true,

    campo: "",

    direccion: "",

    localidad: "",

    codigoPostal: "",

    mostrarMarcaEstado: false,
  };
}

// ======================================================
// UTILIDADES
// ======================================================

function textoNullable(
  valor: string,
): string | null {
  return valor.trim() || null;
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

function esHoraValida(
  valor: string,
): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(
    valor,
  );
}

// ======================================================
// ICONOS
// ======================================================

type NombreIcono =
  | "mas"
  | "cerrar"
  | "buscar"
  | "check"
  | "alerta"
  | "camiseta";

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
    mas: (
      <path d="M12 5v14M5 12h14" />
    ),

    cerrar: (
      <path d="m6 6 12 12M18 6 6 18" />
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

    check: (
      <path d="m5 12 4 4L19 6" />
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

    camiseta: (
      <path d="m8 3-5 3-2 6 5 2v7h12v-7l5-2-2-6-5-3a4 4 0 0 1-8 0Z" />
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
// CAMPOS DEL FORMULARIO
// ======================================================

function CampoFormulario({
  nombre,

  obligatorio = false,

  error,

  clase = "",

  children,
}: {
  nombre: string;

  obligatorio?: boolean;

  error?: string;

  clase?: string;

  children: ReactNode;
}) {
  return (
    <label
      className={`block min-w-0 space-y-1.5 ${clase}`}
    >
      <span className="block text-xs font-semibold text-on-surface">
        {nombre}

        {obligatorio && (
          <span className="ml-1 text-error">
            *
          </span>
        )}
      </span>

      {children}

      {error && (
        <span className="block text-[11px] font-medium text-error">
          {error}
        </span>
      )}
    </label>
  );
}

// ======================================================
// SECCIONES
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

export default function FormularioPartidoManual({
  orden,

  alAnadir,

  alCancelar,

  deshabilitado = false,
}: Propiedades) {
  // ====================================================
  // ESTADOS
  // ====================================================

  const [
    formulario,
    setFormulario,
  ] = useState<EstadoFormulario>(
    crearEstadoInicial,
  );

  const [
    errores,
    setErrores,
  ] = useState<Record<string, string>>(
    {},
  );

  const [
    buscadorAbierto,
    setBuscadorAbierto,
  ] = useState(false);

  // ====================================================
  // DATOS DERIVADOS
  // ====================================================

  const fechaObligatoria =
    formulario.estado === "partido" ||
    formulario.estado === "modificado";

  const nombreLocal =
    formulario.local
      ? formulario.nombreEquipo
      : formulario.nombreRival;

  const nombreVisitante =
    formulario.local
      ? formulario.nombreRival
      : formulario.nombreEquipo;

  const escudoClub =
    formulario.imagenEquipo ??
    ESCUDO_CLUB;

  const escudoLocal =
    formulario.local
      ? escudoClub
      : formulario.logoRival;

  const escudoVisitante =
    formulario.local
      ? formulario.logoRival
      : escudoClub;

  // ====================================================
  // ACTUALIZAR CAMPOS
  // ====================================================

  function actualizarCampo<
    Campo extends keyof EstadoFormulario,
  >(
    campo: Campo,

    valor: EstadoFormulario[Campo],
  ) {
    if (deshabilitado) {
      return;
    }

    setFormulario((anterior) => ({
      ...anterior,

      [campo]: valor,
    }));

    limpiarErrores(campo);
  }

  function limpiarErrores(
    ...campos: string[]
  ) {
    setErrores((anteriores) => {
      const siguientes = {
        ...anteriores,
      };

      for (const campo of campos) {
        delete siguientes[campo];
      }

      return siguientes;
    });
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

    setFormulario((anterior) => ({
      ...anterior,

      estado,

      mostrarMarcaEstado:
        estado !== "partido",
    }));

    limpiarErrores(
      "estado",
      "fecha",
    );
  }

  // ====================================================
  // SELECCIONAR EQUIPO DEL CLUB
  // ====================================================

  function seleccionarEquipoClub(
    equipo: EquipoClubPublicacion | null,
  ) {
    if (deshabilitado) {
      return;
    }

    if (!equipo) {
      setFormulario((anterior) => ({
        ...anterior,

        equipoId: null,

        equipoFbibId: null,

        imagenEquipo:
          ESCUDO_CLUB,

        nombreEquipo: "",

        categoria: "",

        nivel: "",
      }));

      return;
    }

    setFormulario((anterior) => ({
      ...anterior,

      equipoId:
        equipo.id,

      equipoFbibId:
        equipo.idEquipoFbib,

      imagenEquipo:
        equipo.imagen ??
        ESCUDO_CLUB,

      nombreEquipo:
        equipo.nombre,

      categoria:
        equipo.categoria ??
        "",

      nivel:
        equipo.nivel ??
        "",
    }));

    limpiarErrores(
      "equipoId",
      "nombreEquipo",
      "categoria",
      "nivel",
    );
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

    setFormulario((anterior) => ({
      ...anterior,

      rivalFbibId:
        rival.id,

      nombreRival:
        rival.nombre,

      logoRival:
        rival.escudo ??
        null,
    }));

    limpiarErrores(
      "nombreRival",
    );

    setBuscadorAbierto(false);
  }

  function cambiarNombreRival(
    nombreRival: string,
  ) {
    if (deshabilitado) {
      return;
    }

    /*
     * Se permite personalizar el nombre
     * sin perder el escudo seleccionado.
     */

    setFormulario((anterior) => ({
      ...anterior,

      nombreRival,
    }));

    limpiarErrores(
      "nombreRival",
    );
  }

  // ====================================================
  // VALIDAR FORMULARIO
  // ====================================================

  function validar(): boolean {
    const nuevosErrores:
      Record<string, string> = {};

    if (!formulario.equipoId) {
      nuevosErrores.equipoId =
        "Debes seleccionar un equipo del club.";
    }

    if (!formulario.nombreEquipo.trim()) {
      nuevosErrores.nombreEquipo =
        "Debes indicar el nombre del equipo.";
    }

    if (!formulario.nombreRival.trim()) {
      nuevosErrores.nombreRival =
        "Debes indicar el equipo rival.";
    }

    if (
      fechaObligatoria &&
      !formulario.fecha
    ) {
      nuevosErrores.fecha =
        "Debes indicar la fecha del partido.";
    }

    if (
      formulario.fecha &&
      !esFechaValida(formulario.fecha)
    ) {
      nuevosErrores.fecha =
        "La fecha indicada no es válida.";
    }

    if (
      formulario.hora &&
      !esHoraValida(formulario.hora)
    ) {
      nuevosErrores.hora =
        "La hora indicada no es válida.";
    }

    const camposTexto: {
      campo: keyof EstadoFormulario;

      maximo: number;
    }[] = [
      {
        campo: "nombreEquipo",
        maximo: 200,
      },
      {
        campo: "nombreRival",
        maximo: 200,
      },
      {
        campo: "categoria",
        maximo: 200,
      },
      {
        campo: "competicion",
        maximo: 200,
      },
      {
        campo: "nivel",
        maximo: 200,
      },
      {
        campo: "grupo",
        maximo: 200,
      },
      {
        campo: "jornada",
        maximo: 200,
      },
      {
        campo: "campo",
        maximo: 200,
      },
      {
        campo: "localidad",
        maximo: 200,
      },
      {
        campo: "direccion",
        maximo: 300,
      },
      {
        campo: "codigoPostal",
        maximo: 20,
      },
      {
        campo: "equipacion",
        maximo: 50,
      },
    ];

    for (const campo of camposTexto) {
      const valor =
        formulario[campo.campo];

      if (
        typeof valor === "string" &&
        valor.trim().length > campo.maximo
      ) {
        nuevosErrores[campo.campo] =
          `El campo no puede superar los ${campo.maximo} caracteres.`;
      }
    }

    setErrores(nuevosErrores);

    return (
      Object.keys(nuevosErrores).length === 0
    );
  }

  // ====================================================
  // GUARDAR PARTIDO
  // ====================================================

  function guardarPartido(
    evento: FormEvent<HTMLFormElement>,
  ) {
    evento.preventDefault();

    if (
      deshabilitado ||
      !validar()
    ) {
      return;
    }

    const datosOriginales: DatosOriginalesPartidoPublicacion = {
      nombreEquipo:
        formulario.nombreEquipo.trim(),

      nombreRival:
        formulario.nombreRival.trim(),

      categoria:
        textoNullable(
          formulario.categoria,
        ),

      competicion:
        textoNullable(
          formulario.competicion,
        ),

      nivel:
        textoNullable(
          formulario.nivel,
        ),

      grupo:
        textoNullable(
          formulario.grupo,
        ),

      jornada:
        textoNullable(
          formulario.jornada,
        ),

      fecha:
        textoNullable(
          formulario.fecha,
        ),

      hora:
        textoNullable(
          formulario.hora,
        ),

      equipacion:
        textoNullable(
          formulario.equipacion,
        ),

      campo:
        formulario.campo.trim(),

      pabellon:
        textoNullable(
          formulario.campo,
        ),

      municipio:
        textoNullable(
          formulario.localidad,
        ),

      localidad:
        textoNullable(
          formulario.localidad,
        ),

      direccion:
        textoNullable(
          formulario.direccion,
        ),

      codigoPostal:
        textoNullable(
          formulario.codigoPostal,
        ),

      local:
        formulario.local,
    };

    const partido: PartidoPublicacion = {
      ...datosOriginales,

      id:
        `manual-${crypto.randomUUID()}`,

      orden,

      visible: true,

      origen: "manual",

      estado:
        formulario.estado,

      partidoFbibId: null,

      idPartidoFbib: null,

      idRegistro: null,

      equipoId:
        formulario.equipoId,

      equipoFbibId:
        formulario.equipoFbibId,

      rivalFbibId:
        formulario.rivalFbibId,

      imagenEquipo:
        escudoClub,

      logoRival:
        formulario.logoRival,

      escudoEquipoLocal:
        escudoLocal,

      escudoEquipoVisitante:
        escudoVisitante,

      datosOriginales,

      camposModificados: [],

      mostrarMarcaEstado:
        formulario.estado !== "partido" &&
        formulario.mostrarMarcaEstado,

      ultimaModificacion: null,
    };

    alAnadir(partido);
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <div className="min-w-0">

      <form
        onSubmit={guardarPartido}
        noValidate
        className="space-y-4"
      >

        {/* =============================================
            CABECERA
        ============================================= */}

        <header className="flex items-start justify-between gap-3 border-b border-outline-variant/50 pb-4">

          <div>
            <h3 className="text-lg font-bold text-on-surface">
              Añadir partido manualmente
            </h3>

            <p className="mt-1 text-xs leading-5 text-on-surface-variant">
              Añade un encuentro que no esté incluido
              en la importación automática. El partido
              solo se guardará en este proyecto.
            </p>
          </div>

          <button
            type="button"
            disabled={deshabilitado}
            onClick={alCancelar}
            aria-label="Cerrar formulario"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-40"
          >
            <Icono nombre="cerrar" />
          </button>
        </header>

        {/* =============================================
            EQUIPO DEL CLUB
        ============================================= */}

        <SeccionFormulario
          titulo="Equipo del club"
          descripcion="Selecciona el equipo que disputará el encuentro."
        >
          <div className="space-y-3">

            <SelectorEquipoClubPublicacion
              equipoId={
                formulario.equipoId
              }
              alCambiar={
                seleccionarEquipoClub
              }
              deshabilitado={
                deshabilitado
              }
              error={
                errores.equipoId
              }
            />

            <CampoFormulario
              nombre="Nombre del equipo en la imagen"
              obligatorio
              error={
                errores.nombreEquipo
              }
            >
              <input
                type="text"
                value={
                  formulario.nombreEquipo
                }
                disabled={
                  deshabilitado
                }
                maxLength={200}
                onChange={(evento) =>
                  actualizarCampo(
                    "nombreEquipo",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
                placeholder="Nombre del equipo"
              />
            </CampoFormulario>
          </div>
        </SeccionFormulario>

        {/* =============================================
            EQUIPO RIVAL
        ============================================= */}

        <SeccionFormulario
          titulo="Equipo rival"
          descripcion="Selecciona un equipo de la federación o introduce sus datos manualmente."
        >
          <div className="space-y-3">

            <button
              type="button"
              disabled={deshabilitado}
              onClick={() =>
                setBuscadorAbierto(true)
              }
              className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-primary/40 bg-primary-container/40 px-3 text-sm font-semibold text-primary transition hover:bg-primary-container disabled:opacity-40"
            >
              <Icono nombre="buscar" />

              Buscar rival en FBIB
            </button>

            <CampoFormulario
              nombre="Nombre del rival"
              obligatorio
              error={
                errores.nombreRival
              }
            >
              <input
                type="text"
                value={
                  formulario.nombreRival
                }
                disabled={
                  deshabilitado
                }
                maxLength={200}
                onChange={(evento) =>
                  cambiarNombreRival(
                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
                placeholder="Nombre del equipo rival"
              />
            </CampoFormulario>

            <SelectorLogoRival
              logoActual={
                formulario.logoRival
              }
              nombreRival={
                formulario.nombreRival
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

            {formulario.rivalFbibId && (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">

                <Icono nombre="check" />

                Rival seleccionado de FBIB
              </div>
            )}
          </div>
        </SeccionFormulario>

        {/* =============================================
            LOCAL O VISITANTE
        ============================================= */}

        <SeccionFormulario
          titulo="Local o visitante"
          descripcion="Indica la posición del equipo del club en el encuentro."
        >
          <div className="grid grid-cols-2 gap-2">

            <button
              type="button"
              disabled={deshabilitado}
              aria-pressed={
                formulario.local
              }
              onClick={() =>
                actualizarCampo(
                  "local",

                  true,
                )
              }
              className={`min-h-12 rounded-xl border px-3 text-sm font-bold transition ${
                formulario.local
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-outline-variant bg-surface-container-low text-on-surface-variant"
              }`}
            >
              Local
            </button>

            <button
              type="button"
              disabled={deshabilitado}
              aria-pressed={
                !formulario.local
              }
              onClick={() =>
                actualizarCampo(
                  "local",

                  false,
                )
              }
              className={`min-h-12 rounded-xl border px-3 text-sm font-bold transition ${
                !formulario.local
                  ? "border-primary bg-primary-container text-on-primary-container"
                  : "border-outline-variant bg-surface-container-low text-on-surface-variant"
              }`}
            >
              Visitante
            </button>
          </div>

          {/* PREVISUALIZACIÓN DEL ENFRENTAMIENTO */}

          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 rounded-xl bg-surface-container-low p-4">

            <div className="flex min-w-0 flex-col items-center gap-2 text-center">

              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-container-lowest p-1.5">

                {escudoLocal ? (
                  <img
                    src={escudoLocal}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xl font-bold text-on-surface-variant">
                    ?
                  </span>
                )}
              </div>

              <p className="break-words text-xs font-bold text-on-surface">
                {nombreLocal ||
                  "Equipo local"}
              </p>

              <span className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">
                Local
              </span>
            </div>

            <span className="text-sm font-black italic text-on-surface-variant">
              VS
            </span>

            <div className="flex min-w-0 flex-col items-center gap-2 text-center">

              <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-surface-container-lowest p-1.5">

                {escudoVisitante ? (
                  <img
                    src={escudoVisitante}
                    alt=""
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <span className="text-xl font-bold text-on-surface-variant">
                    ?
                  </span>
                )}
              </div>

              <p className="break-words text-xs font-bold text-on-surface">
                {nombreVisitante ||
                  "Equipo visitante"}
              </p>

              <span className="text-[10px] font-medium uppercase tracking-wide text-on-surface-variant">
                Visitante
              </span>
            </div>
          </div>
        </SeccionFormulario>

        {/* =============================================
            CATEGORÍA Y COMPETICIÓN
        ============================================= */}

        <SeccionFormulario
          titulo="Categoría y competición"
          descripcion="Información que aparecerá en el bloque amarillo de la publicación."
        >
          <div className="grid gap-3 sm:grid-cols-2">

            <CampoFormulario
              nombre="Categoría"
              error={errores.categoria}
            >
              <input
                type="text"
                value={
                  formulario.categoria
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Mini Femení A"
                onChange={(evento) =>
                  actualizarCampo(
                    "categoria",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Nivel"
              error={errores.nivel}
            >
              <input
                type="text"
                value={
                  formulario.nivel
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Nivell A"
                onChange={(evento) =>
                  actualizarCampo(
                    "nivel",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Competición"
              error={errores.competicion}
              clase="sm:col-span-2"
            >
              <input
                type="text"
                value={
                  formulario.competicion
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Liga, amistoso, torneo..."
                onChange={(evento) =>
                  actualizarCampo(
                    "competicion",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Grupo"
              error={errores.grupo}
            >
              <input
                type="text"
                value={
                  formulario.grupo
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Grupo A"
                onChange={(evento) =>
                  actualizarCampo(
                    "grupo",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Jornada"
              error={errores.jornada}
            >
              <input
                type="text"
                value={
                  formulario.jornada
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Jornada 5"
                onChange={(evento) =>
                  actualizarCampo(
                    "jornada",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>
          </div>
        </SeccionFormulario>

        {/* =============================================
            FECHA Y HORA
        ============================================= */}

        <SeccionFormulario
          titulo="Fecha y hora"
        >
          <div className="grid gap-3 sm:grid-cols-2">

            <CampoFormulario
              nombre="Fecha del partido"
              obligatorio={
                fechaObligatoria
              }
              error={errores.fecha}
            >
              <input
                type="date"
                value={
                  formulario.fecha
                }
                disabled={deshabilitado}
                onChange={(evento) =>
                  actualizarCampo(
                    "fecha",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Hora del partido"
              error={errores.hora}
            >
              <input
                type="time"
                value={
                  formulario.hora
                }
                disabled={deshabilitado}
                onChange={(evento) =>
                  actualizarCampo(
                    "hora",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>
          </div>

          {!fechaObligatoria && (
            <p className="mt-3 text-[11px] leading-4 text-on-surface-variant">
              Puedes dejar la fecha y la hora pendientes
              cuando el partido esté cancelado o aplazado.
            </p>
          )}
        </SeccionFormulario>

        {/* =============================================
            EQUIPACIÓN
        ============================================= */}

        <SeccionFormulario
          titulo="Equipación"
          descripcion="Indica la equipación que debe utilizar el equipo del club."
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
                valor: "",

                nombre: "Sin indicar",
              },
            ].map((equipacion) => (
              <button
                key={
                  equipacion.valor ||
                  "ninguna"
                }
                type="button"
                disabled={deshabilitado}
                aria-pressed={
                  formulario.equipacion ===
                  equipacion.valor
                }
                onClick={() =>
                  actualizarCampo(
                    "equipacion",

                    equipacion.valor,
                  )
                }
                className={`flex min-h-12 items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold transition ${
                  formulario.equipacion === equipacion.valor
                    ? "border-primary bg-primary-container text-on-primary-container"
                    : "border-outline-variant bg-surface-container-low text-on-surface-variant"
                }`}
              >
                {equipacion.valor && (
                  <Icono nombre="camiseta" />
                )}

                {equipacion.nombre}
              </button>
            ))}
          </div>

          <div className="mt-3">

            <CampoFormulario
              nombre="Equipación personalizada"
              error={errores.equipacion}
            >
              <input
                type="text"
                value={
                  formulario.equipacion
                }
                disabled={deshabilitado}
                maxLength={50}
                placeholder="Otra equipación..."
                onChange={(evento) =>
                  actualizarCampo(
                    "equipacion",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>
          </div>
        </SeccionFormulario>

        {/* =============================================
            INSTALACIÓN
        ============================================= */}

        <SeccionFormulario
          titulo="Instalación"
          descripcion="Introduce la ubicación que aparecerá en la publicación."
        >
          <div className="grid gap-3 sm:grid-cols-2">

            <CampoFormulario
              nombre="Nombre de la instalación"
              error={errores.campo}
              clase="sm:col-span-2"
            >
              <input
                type="text"
                value={
                  formulario.campo
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Palau Municipal d'Andratx"
                onChange={(evento) =>
                  actualizarCampo(
                    "campo",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Dirección"
              error={errores.direccion}
              clase="sm:col-span-2"
            >
              <input
                type="text"
                value={
                  formulario.direccion
                }
                disabled={deshabilitado}
                maxLength={300}
                placeholder="Calle y número"
                onChange={(evento) =>
                  actualizarCampo(
                    "direccion",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Localidad"
              error={errores.localidad}
            >
              <input
                type="text"
                value={
                  formulario.localidad
                }
                disabled={deshabilitado}
                maxLength={200}
                placeholder="Andratx"
                onChange={(evento) =>
                  actualizarCampo(
                    "localidad",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>

            <CampoFormulario
              nombre="Código postal"
              error={errores.codigoPostal}
            >
              <input
                type="text"
                value={
                  formulario.codigoPostal
                }
                disabled={deshabilitado}
                maxLength={20}
                placeholder="07150"
                onChange={(evento) =>
                  actualizarCampo(
                    "codigoPostal",

                    evento.target.value,
                  )
                }
                className={CLASE_INPUT}
              />
            </CampoFormulario>
          </div>
        </SeccionFormulario>

        {/* =============================================
            ESTADO
        ============================================= */}

        <SeccionFormulario
          titulo="Estado del partido"
          descripcion="Selecciona si debe aparecer alguna marca especial en la imagen."
        >
          <div className="grid grid-cols-2 gap-2">

            {ESTADOS_DISPONIBLES.map(
              (estado) => (
                <button
                  key={estado.valor}
                  type="button"
                  disabled={deshabilitado}
                  aria-pressed={
                    formulario.estado ===
                    estado.valor
                  }
                  onClick={() =>
                    cambiarEstado(
                      estado.valor,
                    )
                  }
                  className={`flex min-h-12 items-center justify-between gap-2 rounded-xl border px-3 text-xs font-bold transition ${
                    formulario.estado === estado.valor
                      ? "border-primary bg-primary-container/50"
                      : "border-outline-variant bg-surface-container-low"
                  }`}
                >
                  <span
                    className={estado.color}
                  >
                    {estado.nombre}
                  </span>

                  {formulario.estado === estado.valor && (
                    <Icono
                      nombre="check"
                      clase="h-4 w-4 text-primary"
                    />
                  )}
                </button>
              ),
            )}
          </div>

          {formulario.estado !== "partido" && (
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-xl bg-surface-container-low p-3">

              <input
                type="checkbox"
                checked={
                  formulario.mostrarMarcaEstado
                }
                disabled={deshabilitado}
                onChange={(evento) =>
                  actualizarCampo(
                    "mostrarMarcaEstado",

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
                  El partido aparecerá en la imagen
                  con la marca correspondiente.
                </span>
              </span>
            </label>
          )}
        </SeccionFormulario>

        {/* =============================================
            ERRORES
        ============================================= */}

        {Object.keys(errores).length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-error/30 bg-error-container p-4 text-on-error-container"
          >
            <div className="flex items-start gap-2">

              <Icono
                nombre="alerta"
                clase="mt-0.5 h-5 w-5 shrink-0"
              />

              <div>
                <p className="text-sm font-bold">
                  Revisa los datos del partido
                </p>

                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs">

                  {Object.entries(errores).map(
                    ([campo, mensaje]) => (
                      <li key={campo}>
                        {mensaje}
                      </li>
                    ),
                  )}
                </ul>
              </div>
            </div>
          </div>
        )}

        {/* =============================================
            ACCIONES
        ============================================= */}

        <footer className="flex flex-col-reverse gap-2 border-t border-outline-variant/50 pt-4 sm:flex-row sm:justify-end">

          <button
            type="button"
            disabled={deshabilitado}
            onClick={alCancelar}
            className="min-h-11 rounded-xl border border-outline-variant px-5 text-sm font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-40"
          >
            Cancelar
          </button>

          <button
            type="submit"
            disabled={deshabilitado}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:opacity-40"
          >
            <Icono nombre="mas" />

            Añadir partido
          </button>
        </footer>
      </form>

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
    </div>
  );
}
