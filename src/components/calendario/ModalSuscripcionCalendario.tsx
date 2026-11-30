
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  generarEnlacesSuscripcionCalendario,
  obtenerInformacionPlataformaCalendario,
  copiarEnlaceSuscripcionCalendario,
  PLATAFORMAS_CALENDARIO,
  URL_AYUDA_SUSCRIPCIONES,
} from "../../utils/calendario/suscripcionesCalendario";

import type {
  TipoSuscripcionCalendario,
  PlataformaCalendario,
  OpcionesSuscripcionCalendario,
} from "../../utils/calendario/suscripcionesCalendario";

// ======================================================
// TIPOS
// ======================================================

export interface EquipoSuscripcionCalendario {
  id: string;
  nombre: string;
  nombreCorto?: string | null;
  categoria?: string | null;
}

interface PropiedadesModalSuscripcion {
  abierto: boolean;

  onCerrar: () => void;

  equipos: EquipoSuscripcionCalendario[];

  favoritosIds?: string[];

  equiposInicialesIds?: string[];

  tipoInicial?: TipoSuscripcionCalendario;
}

type EstadoCopia =
  | "normal"
  | "copiado"
  | "error";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const TIPOS_SUSCRIPCION: {
  id: TipoSuscripcionCalendario;
  titulo: string;
  descripcion: string;
}[] = [
  {
    id: "todos",
    titulo: "Todos los partidos",
    descripcion:
      "Todos los equipos del C.B. Andratx.",
  },
  {
    id: "local",
    titulo: "Partidos en casa",
    descripcion:
      "Únicamente los partidos disputados en casa.",
  },
  {
    id: "visitante",
    titulo: "Partidos fuera",
    descripcion:
      "Únicamente los partidos fuera de casa.",
  },
  {
    id: "equipos",
    titulo: "Seleccionar equipos",
    descripcion:
      "Personaliza los equipos que quieres seguir.",
  },
  {
    id: "favoritos",
    titulo: "Mis equipos favoritos",
    descripcion:
      "Utiliza tus equipos favoritos de la web.",
  },
];

// ======================================================
// ICONOS
// ======================================================

type TipoIcono =
  | "calendario"
  | "cerrar"
  | "copiar"
  | "correcto"
  | "externo"
  | "actualizar"
  | "candado"
  | "informacion"
  | "estrella";

function Icono({
  tipo,
  className = "h-5 w-5",
}: {
  tipo: TipoIcono;
  className?: string;
}) {
  const trazados: Record<TipoIcono, React.ReactNode> = {
    calendario: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
        <path d="M12 13v5M9.5 15.5h5" />
      </>
    ),

    cerrar: (
      <path d="m18 6-12 12M6 6l12 12" />
    ),

    copiar: (
      <>
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
      </>
    ),

    correcto: (
      <path d="m5 12 4 4L19 6" />
    ),

    externo: (
      <>
        <path d="M13 5h6v6M19 5l-9 9" />
        <path d="M19 13v6H5V5h6" />
      </>
    ),

    actualizar: (
      <>
        <path d="M20 7v5h-5M4 17v-5h5" />
        <path d="M6 8a7 7 0 0 1 11-2l3 6M4 12l3 6a7 7 0 0 0 11-2" />
      </>
    ),

    candado: (
      <>
        <rect x="4" y="11" width="16" height="10" rx="2" />
        <path d="M8 11V7a4 4 0 0 1 8 0v4" />
      </>
    ),

    informacion: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </>
    ),

    estrella: (
      <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z" />
    ),
  };

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {trazados[tipo]}
    </svg>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function ModalSuscripcionCalendario({
  abierto,
  onCerrar,
  equipos,
  favoritosIds = [],
  equiposInicialesIds = [],
  tipoInicial = "todos",
}: PropiedadesModalSuscripcion) {
  const dialogoRef =
    useRef<HTMLDialogElement>(null);

  const temporizadorCopia =
    useRef<ReturnType<typeof setTimeout> | null>(
      null,
    );

  const [tipo, setTipo] =
    useState<TipoSuscripcionCalendario>(
      tipoInicial,
    );

  const [plataforma, setPlataforma] =
    useState<PlataformaCalendario>(
      "google",
    );

  const [
    equiposSeleccionados,
    setEquiposSeleccionados,
  ] = useState<string[]>(
    equiposInicialesIds,
  );

  const [
    buscadorEquipos,
    setBuscadorEquipos,
  ] = useState("");

  const [estadoCopia, setEstadoCopia] =
    useState<EstadoCopia>("normal");

  // ====================================================
  // APERTURA Y CIERRE DEL MODAL
  // ====================================================

  useEffect(() => {
    const dialogo = dialogoRef.current;

    if (!dialogo) {
      return;
    }

    if (abierto && !dialogo.open) {
      dialogo.showModal();
    }

    if (!abierto && dialogo.open) {
      dialogo.close();
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto) {
      return;
    }

    const overflowAnterior =
      document.body.style.overflow;

    document.body.style.overflow =
      "hidden";

    return () => {
      document.body.style.overflow =
        overflowAnterior;
    };
  }, [abierto]);

  useEffect(() => {
    return () => {
      if (temporizadorCopia.current) {
        clearTimeout(
          temporizadorCopia.current,
        );
      }
    };
  }, []);

  // ====================================================
  // EQUIPOS DISPONIBLES
  // ====================================================

  const equiposDisponibles = useMemo(
    () =>
      [...equipos].sort((a, b) =>
        a.nombre.localeCompare(
          b.nombre,
          "es",
        ),
      ),
    [equipos],
  );

  const idsDisponibles = useMemo(
    () =>
      new Set(
        equiposDisponibles.map(
          (equipo) => equipo.id,
        ),
      ),
    [equiposDisponibles],
  );

  const favoritosDisponibles =
    useMemo(
      () =>
        [
          ...new Set(favoritosIds),
        ].filter((id) =>
          idsDisponibles.has(id),
        ),
      [
        favoritosIds,
        idsDisponibles,
      ],
    );

  const equiposFiltrados = useMemo(
    () => {
      const consulta = buscadorEquipos
        .trim()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();

      if (!consulta) {
        return equiposDisponibles;
      }

      return equiposDisponibles.filter(
        (equipo) => {
          const texto = [
            equipo.nombre,
            equipo.nombreCorto,
            equipo.categoria,
          ]
            .filter(Boolean)
            .join(" ")
            .normalize("NFD")
            .replace(
              /[\u0300-\u036f]/g,
              "",
            )
            .toLowerCase();

          return texto.includes(
            consulta,
          );
        },
      );
    },
    [
      equiposDisponibles,
      buscadorEquipos,
    ],
  );

  // ====================================================
  // CONFIGURACIÓN DE LA SUSCRIPCIÓN
  // ====================================================

  const opcionesSuscripcion =
    useMemo<OpcionesSuscripcionCalendario>(
      () => ({
        tipo,

        equiposIds:
          tipo === "favoritos"
            ? favoritosDisponibles
            : tipo === "equipos"
              ? equiposSeleccionados.filter(
                  (id) =>
                    idsDisponibles.has(id),
                )
              : [],
      }),
      [
        tipo,
        favoritosDisponibles,
        equiposSeleccionados,
        idsDisponibles,
      ],
    );

  const seleccionValida =
    (
      tipo !== "equipos" &&
      tipo !== "favoritos"
    ) ||
    (
      opcionesSuscripcion.equiposIds
        ?.length ?? 0
    ) > 0;

  const enlaces = useMemo(() => {
    if (!seleccionValida) {
      return null;
    }

    try {
      return generarEnlacesSuscripcionCalendario(
        opcionesSuscripcion,
      );
    } catch {
      return null;
    }
  }, [
    seleccionValida,
    opcionesSuscripcion,
  ]);

  const informacionPlataforma =
    obtenerInformacionPlataformaCalendario(
      plataforma,
    );

  useEffect(() => {
    setEstadoCopia("normal");

    if (temporizadorCopia.current) {
      clearTimeout(
        temporizadorCopia.current,
      );
    }
  }, [
    enlaces?.urlIcs,
    plataforma,
    abierto,
  ]);

  // ====================================================
  // SELECCIÓN DE EQUIPOS
  // ====================================================

  function alternarEquipo(
    id: string,
  ) {
    setEquiposSeleccionados(
      (actuales) =>
        actuales.includes(id)
          ? actuales.filter(
              (actual) => actual !== id,
            )
          : [...actuales, id],
    );
  }

  function seleccionarTodosEquipos() {
    setEquiposSeleccionados(
      equiposDisponibles.map(
        (equipo) => equipo.id,
      ),
    );
  }

  function limpiarSeleccion() {
    setEquiposSeleccionados([]);
  }

  // ====================================================
  // COPIAR ENLACE
  // ====================================================

  async function copiarEnlace() {
    if (!enlaces) {
      return;
    }

    let copiado = false;

    try {
      copiado =
        await copiarEnlaceSuscripcionCalendario(
          opcionesSuscripcion,
        );
    } catch {
      copiado = false;
    }

    setEstadoCopia(
      copiado
        ? "copiado"
        : "error",
    );

    if (temporizadorCopia.current) {
      clearTimeout(
        temporizadorCopia.current,
      );
    }

    temporizadorCopia.current =
      setTimeout(() => {
        setEstadoCopia("normal");
      }, 4000);
  }

  // ====================================================
  // RENDERIZADO
  // ====================================================

  return (
    <dialog
      ref={dialogoRef}
      aria-labelledby="titulo-suscripcion-calendario"
      onCancel={(evento) => {
        evento.preventDefault();
        onCerrar();
      }}
      onClick={(evento) => {
        if (
          evento.target ===
          evento.currentTarget
        ) {
          const limites =
            evento.currentTarget.getBoundingClientRect();

          if (
            evento.clientX < limites.left ||
            evento.clientX > limites.right ||
            evento.clientY < limites.top ||
            evento.clientY > limites.bottom
          ) {
            onCerrar();
          }
        }
      }}
      className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-2xl backdrop:bg-black/60 backdrop:backdrop-blur-sm"
    >
      {abierto && (
        <div className="flex max-h-[92dvh] flex-col">

          {/* CABECERA */}

          <header className="flex shrink-0 items-start gap-4 border-b border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-container text-on-primary-container">
              <Icono
                tipo="calendario"
                className="h-7 w-7"
              />
            </span>

            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
                Calendario oficial
              </p>

              <h2
                id="titulo-suscripcion-calendario"
                className="mt-1 text-xl font-black sm:text-2xl"
              >
                Sincroniza tu calendario
              </h2>

              <p className="mt-2 text-sm leading-5 text-on-surface-variant">
                Añade los partidos del
                C.B. Andratx a tu calendario
                personal.
              </p>
            </div>

            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar ventana"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container"
            >
              <Icono tipo="cerrar" />
            </button>
          </header>

          {/* CONTENIDO */}

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">

            {/* TIPOS DE SUSCRIPCIÓN */}

            <fieldset>
              <legend className="mb-3 text-base font-bold">
                ¿Qué partidos quieres seguir?
              </legend>

              <div className="space-y-2">
                {TIPOS_SUSCRIPCION.map(
                  (opcion) => {
                    const seleccionado =
                      tipo === opcion.id;

                    return (
                      <label
                        key={opcion.id}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                          seleccionado
                            ? "border-primary bg-primary-container/30"
                            : "border-outline-variant hover:bg-surface-container"
                        }`}
                      >
                        <input
                          type="radio"
                          name="tipo-suscripcion"
                          value={opcion.id}
                          checked={seleccionado}
                          onChange={() =>
                            setTipo(opcion.id)
                          }
                          className="mt-1 h-4 w-4 shrink-0 accent-primary"
                        />

                        <div className="min-w-0 flex-1">
                          <span className="block text-sm font-bold">
                            {opcion.titulo}
                          </span>

                          <span className="mt-1 block text-xs leading-5 text-on-surface-variant">
                            {opcion.descripcion}
                          </span>
                        </div>

                        {opcion.id ===
                          "favoritos" && (
                          <Icono
                            tipo="estrella"
                            className="h-5 w-5 shrink-0 text-primary"
                          />
                        )}
                      </label>
                    );
                  },
                )}
              </div>
            </fieldset>

            {/* SELECTOR DE EQUIPOS */}

            {tipo === "equipos" && (
              <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold">
                    Selecciona tus equipos
                  </h3>

                  <span className="rounded-full bg-primary-container px-3 py-1 text-xs font-bold text-on-primary-container">
                    {
                      opcionesSuscripcion
                        .equiposIds?.length ?? 0
                    }{" "}
                    seleccionados
                  </span>
                </div>

                <input
                  type="search"
                  value={buscadorEquipos}
                  onChange={(evento) =>
                    setBuscadorEquipos(
                      evento.target.value,
                    )
                  }
                  placeholder="Buscar equipos..."
                  aria-label="Buscar equipos"
                  className="mt-3 w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-3 text-sm outline-none focus:border-primary"
                />

                <div className="my-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={
                      seleccionarTodosEquipos
                    }
                    className="text-xs font-bold text-primary hover:underline"
                  >
                    Seleccionar todos
                  </button>

                  <button
                    type="button"
                    onClick={limpiarSeleccion}
                    className="text-xs font-bold text-on-surface-variant hover:underline"
                  >
                    Limpiar selección
                  </button>
                </div>

                <div className="max-h-60 space-y-1 overflow-y-auto">
                  {equiposFiltrados.map(
                    (equipo) => (
                      <label
                        key={equipo.id}
                        className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-surface-container"
                      >
                        <input
                          type="checkbox"
                          checked={equiposSeleccionados.includes(
                            equipo.id,
                          )}
                          onChange={() =>
                            alternarEquipo(
                              equipo.id,
                            )
                          }
                          className="h-4 w-4 shrink-0 accent-primary"
                        />

                        <div>
                          <span className="block text-sm font-medium">
                            {
                              equipo.nombre
                            }
                          </span>

                          {equipo.categoria && (
                            <span className="block text-xs text-on-surface-variant">
                              {
                                equipo.categoria
                              }
                            </span>
                          )}
                        </div>
                      </label>
                    ),
                  )}

                  {equiposFiltrados.length ===
                    0 && (
                    <p className="py-4 text-center text-sm text-on-surface-variant">
                      No hay equipos
                      disponibles que coincidan
                      con la búsqueda.
                    </p>
                  )}
                </div>
              </section>
            )}

            {/* EQUIPOS FAVORITOS */}

            {tipo === "favoritos" && (
              <section className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
                <div className="flex items-center gap-2">
                  <Icono
                    tipo="estrella"
                    className="h-5 w-5 text-primary"
                  />

                  <h3 className="text-sm font-bold">
                    Mis equipos favoritos
                  </h3>
                </div>

                {favoritosDisponibles.length >
                0 ? (
                  <>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {equiposDisponibles
                        .filter((equipo) =>
                          favoritosDisponibles.includes(
                            equipo.id,
                          ),
                        )
                        .map((equipo) => (
                          <span
                            key={equipo.id}
                            className="rounded-lg bg-primary-container px-3 py-2 text-xs font-medium text-on-primary-container"
                          >
                            {equipo.nombre}
                          </span>
                        ))}
                    </div>

                    <p className="mt-3 text-xs leading-5 text-on-surface-variant">
                      La suscripción utilizará
                      tus favoritos actuales.
                      Si los modificas,
                      deberás generar una
                      nueva suscripción.
                    </p>
                  </>
                ) : (
                  <p className="mt-3 text-sm leading-6 text-on-surface-variant">
                    Todavía no tienes equipos
                    favoritos disponibles.
                    Puedes seleccionar
                    equipos manualmente.
                  </p>
                )}
              </section>
            )}

            {/* PLATAFORMAS */}

            <fieldset>
              <legend className="mb-3 text-base font-bold">
                ¿Qué calendario utilizas?
              </legend>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PLATAFORMAS_CALENDARIO.map(
                  (elemento) => {
                    const seleccionada =
                      plataforma ===
                      elemento.id;

                    return (
                      <button
                        key={elemento.id}
                        type="button"
                        aria-pressed={
                          seleccionada
                        }
                        onClick={() =>
                          setPlataforma(
                            elemento.id,
                          )
                        }
                        className={`flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 text-center transition-colors ${
                          seleccionada
                            ? "border-primary bg-primary-container/40 text-primary"
                            : "border-outline-variant text-on-surface-variant hover:bg-surface-container"
                        }`}
                      >
                        <Icono
                          tipo="calendario"
                          className="h-7 w-7"
                        />

                        <span className="text-xs font-bold">
                          {elemento.nombre}
                        </span>
                      </button>
                    );
                  },
                )}
              </div>

              <p className="mt-3 text-xs leading-5 text-on-surface-variant">
                {
                  informacionPlataforma.descripcion
                }
              </p>
            </fieldset>

            {/* ENLACE PERSONALIZADO */}

            {enlaces && (
              <section>
                <h3 className="mb-2 text-sm font-bold">
                  Tu enlace de suscripción
                </h3>

                <div className="flex items-center gap-2 rounded-xl border border-outline-variant bg-surface-container-low p-2">
                  <input
                    readOnly
                    value={enlaces.urlIcs}
                    onFocus={(evento) =>
                      evento.target.select()
                    }
                    aria-label="Enlace de suscripción"
                    className="min-w-0 flex-1 bg-transparent px-2 text-xs text-on-surface-variant outline-none"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      void copiarEnlace()
                    }
                    className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-primary-container px-3 text-xs font-bold text-on-primary-container"
                  >
                    <Icono
                      tipo={
                        estadoCopia ===
                        "copiado"
                          ? "correcto"
                          : "copiar"
                      }
                      className="h-4 w-4"
                    />

                    {estadoCopia === "copiado"
                      ? "Copiado"
                      : "Copiar"}
                  </button>
                </div>

                <p
                  aria-live="polite"
                  className="mt-2 text-xs text-on-surface-variant"
                >
                  {estadoCopia === "copiado"
                    ? "Enlace copiado correctamente."
                    : estadoCopia === "error"
                      ? "No se ha podido copiar. Selecciona el enlace y cópialo manualmente."
                      : "Utiliza este enlace para suscribirte, no para importar un archivo."}
                </p>
              </section>
            )}

            {/* INSTRUCCIONES DE ALTA */}

            <section className="rounded-2xl border border-outline-variant p-4">
              <h3 className="text-sm font-bold">
                Cómo suscribirte con{" "}
                {informacionPlataforma.nombre}
              </h3>

              <ol className="mt-3 space-y-3">
                {informacionPlataforma.instrucciones.map(
                  (instruccion, indice) => (
                    <li
                      key={instruccion}
                      className="flex items-start gap-3"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-bold text-on-primary-container">
                        {indice + 1}
                      </span>

                      <span className="pt-1 text-xs leading-5 text-on-surface-variant">
                        {instruccion}
                      </span>
                    </li>
                  ),
                )}
              </ol>
            </section>

            {/* INFORMACIÓN DEL SERVICIO */}

            <section className="space-y-3 rounded-2xl bg-surface-container p-4">
              <div className="flex items-center gap-3">
                <Icono
                  tipo="actualizar"
                  className="h-5 w-5 shrink-0 text-primary"
                />

                <span className="text-sm font-bold">
                  Actualización automática
                </span>
              </div>

              <div className="flex items-center gap-3">
                <Icono
                  tipo="candado"
                  className="h-5 w-5 shrink-0 text-primary"
                />

                <span className="text-sm font-bold">
                  Calendario de solo lectura
                </span>
              </div>

              <div className="flex items-start gap-3">
                <Icono
                  tipo="informacion"
                  className="h-5 w-5 shrink-0 text-primary"
                />

                <p className="text-xs leading-5 text-on-surface-variant">
                  Los cambios pueden tardar
                  varias horas en aparecer.
                  Para modificaciones de
                  última hora, consulta
                  siempre el calendario
                  oficial de nuestra web.
                </p>
              </div>
            </section>

            {/* PREGUNTAS Y CANCELACIÓN */}

            <section className="divide-y divide-outline-variant rounded-2xl border border-outline-variant">

              <details className="p-4">
                <summary className="cursor-pointer text-sm font-bold">
                  ¿Cómo funciona la sincronización?
                </summary>

                <p className="mt-3 text-xs leading-6 text-on-surface-variant">
                  Tu aplicación de calendario
                  consulta periódicamente la
                  información oficial del club.
                  Cuando modificamos un partido,
                  los cambios se incorporan
                  durante las siguientes
                  sincronizaciones. No necesitas
                  descargar archivos cada semana.
                </p>
              </details>

              <details className="p-4">
                <summary className="cursor-pointer text-sm font-bold">
                  ¿Cómo puedo darme de baja?
                </summary>

                <ol className="mt-3 list-decimal space-y-2 pl-5 text-xs leading-5 text-on-surface-variant">
                  {informacionPlataforma.instruccionesBaja.map(
                    (instruccion) => (
                      <li key={instruccion}>
                        {instruccion}
                      </li>
                    ),
                  )}
                </ol>

                <p className="mt-3 text-xs leading-5 text-on-surface-variant">
                  Puedes cancelar la suscripción
                  en cualquier momento desde
                  tu aplicación, sin necesidad
                  de contactar con el club.
                </p>
              </details>

              <details className="p-4">
                <summary className="cursor-pointer text-sm font-bold">
                  Privacidad y permisos
                </summary>

                <p className="mt-3 text-xs leading-6 text-on-surface-variant">
                  No solicitamos acceso a tu
                  calendario personal ni a tu
                  cuenta de Google, Apple o
                  Microsoft. La suscripción
                  únicamente contiene partidos
                  públicos del club y no incluye
                  los entrenamientos restringidos
                  a socios.
                </p>
              </details>

            </section>

            <a
              href={URL_AYUDA_SUSCRIPCIONES}
              className="inline-flex items-center gap-2 text-sm font-bold text-primary hover:underline"
            >
              Más información sobre las
              suscripciones

              <Icono
                tipo="externo"
                className="h-4 w-4"
              />
            </a>
          </div>

          {/* PIE DEL MODAL */}

          <footer className="shrink-0 border-t border-outline-variant bg-surface-container-lowest p-4 sm:px-6 sm:py-5">
            {!enlaces ? (
              <>
                <p className="mb-3 text-center text-xs text-on-surface-variant">
                  Selecciona al menos un
                  equipo para continuar.
                </p>

                <button
                  type="button"
                  disabled
                  className="flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-xl bg-primary px-4 py-3 text-sm font-bold text-on-primary opacity-50"
                >
                  Suscribirme al calendario
                </button>
              </>
            ) : (
              <a
                href={enlaces[plataforma]}
                target={
                  plataforma === "google" ||
                  plataforma === "outlook"
                    ? "_blank"
                    : undefined
                }
                rel={
                  plataforma === "google" ||
                  plataforma === "outlook"
                    ? "noopener noreferrer"
                    : undefined
                }
                className="flex min-h-12 w-full items-center justify-center gap-3 rounded-xl bg-primary px-4 py-3 text-center text-sm font-bold text-on-primary transition-opacity hover:opacity-90"
              >
                <Icono tipo="calendario" />

                {plataforma === "apple" ||
                plataforma === "otros"
                  ? "Suscribirme al calendario"
                  : `Abrir ${informacionPlataforma.nombre}`}

                <Icono
                  tipo="externo"
                  className="h-4 w-4"
                />
              </a>
            )}
          </footer>

        </div>
      )}
    </dialog>
  );
}
