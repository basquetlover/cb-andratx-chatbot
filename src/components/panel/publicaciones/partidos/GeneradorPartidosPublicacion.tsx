
import {
  useEffect,
  useRef,
  useState,
} from "react";

import EditorPartidosPublicacion from "./editor/EditorPartidosPublicacion";

import PrevisualizacionPublicacionPartidos from "./preview/PrevisualizacionPublicacionPartidos";

import type {
  CampoModificadoPartido,
  DatosOriginalesPartidoPublicacion,
  EstadoPublicacionPartidos,
  IdiomaPublicacionPartidos,
  PartidoPeriodoFbibPublicacion,
  PartidoPublicacion,
  PublicacionPartidosPanel,
  RespuestaPartidosPeriodoFbib,
  RespuestaPublicacionPartidos,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  publicacionInicial?: PublicacionPartidosPanel | null;
}

interface ResumenActualizacion {
  nuevos: number;
  modificados: number;
  noEncontrados: number;
  sinCambios: number;

  partidosNoEncontrados: string[];

  conflictos: string[];
}

type Operacion =
  | "guardar"
  | "actualizar"
  | "archivar"
  | null;

// ======================================================
// CONFIGURACIÓN
// ======================================================

const RUTA_API =
  "/api/panel/publicaciones/partidos";

const RUTA_PANEL =
  "/panel/publicaciones/partidos";

const CAMPOS_COMPARABLES: CampoModificadoPartido[] = [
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

const NOMBRES_ESTADO: Record<
  EstadoPublicacionPartidos,
  string
> = {
  borrador: "Borrador",
  finalizada: "Finalizada",
  archivada: "Archivada",
};

// ======================================================
// FECHAS
// ======================================================

function formatearFecha(
  fecha: string,
): string {
  const partes = fecha.split("-");

  if (partes.length !== 3) {
    return fecha;
  }

  const [anio, mes, dia] = partes;

  return `${dia}/${mes}/${anio}`;
}

// ======================================================
// NORMALIZACIÓN DE PARTIDOS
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

function ordenarCronologicamente(
  partidos: PartidoPublicacion[],
): PartidoPublicacion[] {
  return normalizarOrden(
    [...partidos].sort(
      (primero, segundo) => {
        const fechaPrimero =
          `${primero.fecha ?? "9999-12-31"}` +
          `T${primero.hora ?? "23:59"}`;

        const fechaSegundo =
          `${segundo.fecha ?? "9999-12-31"}` +
          `T${segundo.hora ?? "23:59"}`;

        return (
          fechaPrimero.localeCompare(fechaSegundo) ||
          primero.orden - segundo.orden
        );
      },
    ),
  );
}

function prepararPublicacion(
  publicacion: PublicacionPartidosPanel,
): PublicacionPartidosPanel {
  return {
    ...publicacion,

    partidos:
      normalizarOrden(
        [...publicacion.partidos].sort(
          (primero, segundo) =>
            primero.orden - segundo.orden,
        ),
      ),

    partidosPorImagen: 20,
  };
}

// ======================================================
// IDENTIFICADORES DE PARTIDOS
// ======================================================

function obtenerClavePartido(
  partido: PartidoPublicacion,
): string {
  if (partido.origen === "cba") {
    return `cba-${
      partido.idRegistro ??
      partido.id.replace(/^cba-/, "")
    }`;
  }

  const idFbib =
    partido.idPartidoFbib ??
    partido.partidoFbibId;

  if (idFbib) {
    return `fbib-${idFbib}`;
  }

  return `${partido.origen}-${partido.id}`;
}

// ======================================================
// DATOS ORIGINALES
// ======================================================

function obtenerDatosOriginales(
  partido:
    | PartidoPublicacion
    | PartidoPeriodoFbibPublicacion,
): DatosOriginalesPartidoPublicacion {
  return {
    fecha:
      partido.fecha ?? null,

    hora:
      partido.hora ?? null,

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
      partido.campo ?? "",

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
      partido.local ?? null,
  };
}

// ======================================================
// COMPARACIÓN DE VALORES
// ======================================================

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

// ======================================================
// CONVERTIR PARTIDO IMPORTADO
// ======================================================

function convertirPartidoImportado(
  partido: PartidoPeriodoFbibPublicacion,
  orden: number,
): PartidoPublicacion {
  const origen =
    partido.origen === "cba"
      ? "cba"
      : "fbib";

  const idFbib =
    origen === "fbib"
      ? (
          partido.idPartidoFbib ??
          partido.partidoFbibId ??
          null
        )
      : null;

  const idRegistro =
    partido.idRegistro ??
    (
      origen === "cba"
        ? partido.id ?? null
        : null
    );

  const identificador =
    origen === "cba"
      ? idRegistro ??
        partido.id ??
        crypto.randomUUID()
      : idFbib ??
        partido.id ??
        crypto.randomUUID();

  const estado =
    partido.estadoPartido ??
    "partido";

  const datos =
    obtenerDatosOriginales(partido);

  return {
    ...datos,

    id: `${origen}-${identificador}`,

    orden,

    visible: true,

    origen,
    estado,

    partidoFbibId: idFbib,

    idPartidoFbib: idFbib,

    idRegistro,

    equipoId:
      partido.equipoId || null,

    equipoFbibId:
      partido.equipoFbibId || null,

    rivalFbibId:
      partido.rivalFbibId,

    imagenEquipo:
      partido.imagenEquipo ??
      "/favicon.svg",

    logoRival:
      partido.logoRival,

    escudoEquipoLocal:
      partido.escudoEquipoLocal ?? null,

    escudoEquipoVisitante:
      partido.escudoEquipoVisitante ?? null,

    datosOriginales: datos,

    camposModificados: [],

    mostrarMarcaEstado:
      estado !== "partido",

    ultimaModificacion: null,
  };
}

// ======================================================
// COMBINAR PARTIDO GUARDADO CON PARTIDO ACTUALIZADO
// ======================================================

function combinarPartido(
  guardado: PartidoPublicacion,
  importado: PartidoPublicacion,
): {
  partido: PartidoPublicacion;

  modificado: boolean;

  conflictos: string[];
} {
  const datosGuardados =
    obtenerDatosOriginales(guardado);

  const datosAnteriores =
    guardado.datosOriginales ??
    datosGuardados;

  const datosImportados =
    obtenerDatosOriginales(importado);

  const datosFinales = {
    ...datosGuardados,
  };

  const nuevaReferencia = {
    ...datosImportados,
  };

  const cambios =
    new Set<CampoModificadoPartido>(
      guardado.camposModificados ?? [],
    );

  const conflictos: string[] = [];

  let modificado = false;

  for (const campo of CAMPOS_COMPARABLES) {
    const valorAnterior =
      datosAnteriores[campo];

    const valorGuardado =
      datosGuardados[campo];

    const valorImportado =
      datosImportados[campo];

    const editadoManualmente =
      !valoresIguales(
        valorGuardado,
        valorAnterior,
      );

    const cambioEnOrigen =
      !valoresIguales(
        valorAnterior,
        valorImportado,
      );

    /*
     * Si el origen no proporciona información,
     * conservamos los datos que ya tenemos.
     *
     * Especialmente útil para equipación,
     * nivel y dirección de la instalación.
     */

    if (
      valorImportado === null ||
      valorImportado === ""
    ) {
      Object.assign(
        nuevaReferencia,
        {
          [campo]: valorAnterior,
        },
      );

      continue;
    }

    /*
     * Si existe una edición manual y también
     * cambia el origen, mantenemos la edición
     * y notificamos el conflicto.
     */

    if (editadoManualmente) {
      if (
        cambioEnOrigen &&
        !valoresIguales(
          valorGuardado,
          valorImportado,
        )
      ) {
        conflictos.push(
          `${guardado.nombreEquipo}: ${NOMBRES_CAMPOS[campo]}`,
        );

        cambios.add(campo);

        modificado = true;
      }

      continue;
    }

    /*
     * Si no existe edición manual, utilizamos
     * el valor actualizado de FBIB o CBA.
     */

    if (
      !valoresIguales(
        valorGuardado,
        valorImportado,
      )
    ) {
      Object.assign(
        datosFinales,
        {
          [campo]: valorImportado,
        },
      );

      /*
       * Completar información que antes no
       * existía no se considera una modificación.
       */

      if (
        valorGuardado !== null &&
        valorGuardado !== ""
      ) {
        cambios.add(campo);

        modificado = true;
      }
    }
  }

  let estado = guardado.estado;

  let cambioEstado = false;

  /*
   * Una cancelación manual nunca se elimina
   * automáticamente durante una actualización.
   */

  if (estado !== "cancelado") {
    if (importado.estado === "aplazado") {
      cambioEstado =
        estado !== "aplazado";

      estado = "aplazado";
} else if (
  importado.estado === "cancelado"
) {
  cambioEstado = true;

  estado = "cancelado";

    } else if (
      estado === "aplazado" &&
      importado.estado === "partido"
    ) {
      estado = "modificado";

      cambioEstado = true;
    } else if (
      modificado &&
      estado === "partido"
    ) {
      estado = "modificado";
    }
  }

  const huboCambios =
    modificado || cambioEstado;

  // Mantener los escudos personalizados.

  const imagenEquipo =
    guardado.imagenEquipo ??
    importado.imagenEquipo ??
    "/favicon.svg";

  const logoRival =
    guardado.logoRival ??
    importado.logoRival ??
    null;

  // Recalcular posición visual de los escudos.

  const local =
    datosFinales.local;

  const escudoEquipoLocal =
    local === true
      ? imagenEquipo
      : local === false
        ? logoRival
        : null;

  const escudoEquipoVisitante =
    local === true
      ? logoRival
      : local === false
        ? imagenEquipo
        : null;

  return {
    partido: {
      ...guardado,

      ...datosFinales,

      estado,

      partidoFbibId:
        importado.partidoFbibId ??
        guardado.partidoFbibId,

      idPartidoFbib:
        importado.idPartidoFbib ??
        guardado.idPartidoFbib ??
        null,

      idRegistro:
        importado.idRegistro ??
        guardado.idRegistro ??
        null,

      equipoId:
        guardado.equipoId ??
        importado.equipoId ??
        null,

      equipoFbibId:
        guardado.equipoFbibId ??
        importado.equipoFbibId ??
        null,

      rivalFbibId:
        guardado.rivalFbibId ??
        importado.rivalFbibId,

      imagenEquipo,

      logoRival,

      escudoEquipoLocal,

      escudoEquipoVisitante,

      datosOriginales:
        nuevaReferencia,

      camposModificados:
        [...cambios],

      mostrarMarcaEstado:
        huboCambios
          ? true
          : guardado.mostrarMarcaEstado ??
            estado !== "partido",

      ultimaModificacion:
        huboCambios
          ? new Date().toISOString()
          : guardado.ultimaModificacion ??
            null,
    },

    modificado: huboCambios,

    conflictos,
  };
}

// ======================================================
// COMBINAR LISTADO COMPLETO
// ======================================================

function combinarPartidos(
  partidosGuardados: PartidoPublicacion[],
  partidosImportados: PartidoPeriodoFbibPublicacion[],
): {
  partidos: PartidoPublicacion[];

  resumen: ResumenActualizacion;
} {
  const importados =
    new Map<string, PartidoPublicacion>();

  partidosImportados.forEach(
    (partido, indice) => {
      const convertido =
        convertirPartidoImportado(
          partido,
          indice + 1,
        );

      importados.set(
        obtenerClavePartido(convertido),
        convertido,
      );
    },
  );

  const resumen: ResumenActualizacion = {
    nuevos: 0,

    modificados: 0,

    noEncontrados: 0,

    sinCambios: 0,

    partidosNoEncontrados: [],

    conflictos: [],
  };

  const resultado: PartidoPublicacion[] = [];

  for (const guardado of partidosGuardados) {
    if (guardado.estado === "descansa") {
      continue;
    }

    // Los partidos manuales se conservan.

    if (guardado.origen === "manual") {
      resultado.push(guardado);

      continue;
    }

    const clave =
      obtenerClavePartido(guardado);

    const importado =
      importados.get(clave);

    /*
     * No eliminar automáticamente partidos
     * que hayan desaparecido del origen.
     */

    if (!importado) {
      resultado.push(guardado);

      resumen.noEncontrados++;

      resumen.partidosNoEncontrados.push(
        guardado.id,
      );

      continue;
    }

    const combinado =
      combinarPartido(
        guardado,
        importado,
      );

    resultado.push(
      combinado.partido,
    );

    resumen.conflictos.push(
      ...combinado.conflictos,
    );

    if (combinado.modificado) {
      resumen.modificados++;
    } else {
      resumen.sinCambios++;
    }

    importados.delete(clave);
  }

  // Añadir nuevos partidos encontrados.

  for (const importado of importados.values()) {
    resultado.push(importado);

    resumen.nuevos++;
  }

  return {
    partidos:
      normalizarOrden(resultado),

    resumen,
  };
}

// ======================================================
// INDICADOR DE CARGA
// ======================================================

function IndicadorCarga() {
  return (
    <span
      className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current/30 border-t-current"
      aria-hidden="true"
    />
  );
}

// ======================================================
// EDITOR PRINCIPAL
// ======================================================

export default function GeneradorPartidosPublicacion({
  publicacionInicial = null,
}: Propiedades) {
  if (!publicacionInicial) {
    return (
      <section className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-8 text-center">
        <h2 className="text-xl font-bold text-on-surface">
          No se ha seleccionado ninguna publicación
        </h2>

        <p className="mt-2 text-sm text-on-surface-variant">
          Selecciona o crea un proyecto desde
          el historial de publicaciones.
        </p>

        <a
          href={RUTA_PANEL}
          className="mt-5 inline-flex rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
        >
          Volver al historial
        </a>
      </section>
    );
  }

  return (
    <EditorProyecto
      key={publicacionInicial.id}
      publicacionInicial={publicacionInicial}
    />
  );
}

// ======================================================
// GESTIÓN DEL PROYECTO
// ======================================================

function EditorProyecto({
  publicacionInicial,
}: {
  publicacionInicial: PublicacionPartidosPanel;
}) {
  const [
    proyecto,
    setProyecto,
  ] = useState(
    () => prepararPublicacion(
      publicacionInicial,
    ),
  );

  const [
    proyectoGuardado,
    setProyectoGuardado,
  ] = useState(
    () => prepararPublicacion(
      publicacionInicial,
    ),
  );

  const [
    operacion,
    setOperacion,
  ] = useState<Operacion>(null);

  const operacionRef =
    useRef<Operacion>(null);

  const [
    error,
    setError,
  ] = useState<string | null>(null);

  const [
    mensaje,
    setMensaje,
  ] = useState<string | null>(null);

  const [
    resumenActualizacion,
    setResumenActualizacion,
  ] = useState<ResumenActualizacion | null>(
    null,
  );

  const [
    mostrarConfiguracion,
    setMostrarConfiguracion,
  ] = useState(false);

  // ====================================================
  // DATOS DERIVADOS
  // ====================================================

  const ocupado =
    operacion !== null;

  const archivada =
    proyecto.estado === "archivada";

  const deshabilitado =
    ocupado || archivada;

  const datosModificados =
    JSON.stringify(proyecto) !==
    JSON.stringify(proyectoGuardado);

  const partidosVisibles =
    proyecto.partidos.filter(
      (partido) =>
        partido.visible &&
        partido.estado !== "descansa",
    );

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

  // ====================================================
  // AVISO DE CAMBIOS SIN GUARDAR
  // ====================================================

  useEffect(() => {
    if (!datosModificados) {
      return;
    }

    function comprobarSalida(
      evento: BeforeUnloadEvent,
    ) {
      evento.preventDefault();

      evento.returnValue = "";
    }

    window.addEventListener(
      "beforeunload",
      comprobarSalida,
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        comprobarSalida,
      );
    };
  }, [datosModificados]);

  // ====================================================
  // CONTROL DE OPERACIONES
  // ====================================================

  function iniciarOperacion(
    nuevaOperacion: Exclude<
      Operacion,
      null
    >,
  ): boolean {
    if (operacionRef.current !== null) {
      return false;
    }

    operacionRef.current =
      nuevaOperacion;

    setOperacion(nuevaOperacion);

    setError(null);

    setMensaje(null);

    return true;
  }

  function finalizarOperacion() {
    operacionRef.current = null;

    setOperacion(null);
  }

  // ====================================================
  // MODIFICAR CONFIGURACIÓN
  // ====================================================

  function actualizarProyecto<
    Campo extends keyof PublicacionPartidosPanel,
  >(
    campo: Campo,

    valor: PublicacionPartidosPanel[Campo],
  ) {
    if (deshabilitado) {
      return;
    }

    setProyecto((anterior) => ({
      ...anterior,

      [campo]: valor,
    }));

    setMensaje(null);

    setError(null);
  }

  function cambiarIdioma(
    idioma: IdiomaPublicacionPartidos,
  ) {
    if (deshabilitado) {
      return;
    }

    setProyecto((anterior) => {
      const tituloPredeterminado =
        anterior.titulo ===
          "PARTIDOS DE LA SEMANA" ||
        anterior.titulo ===
          "PARTITS DE LA SETMANA";

      return {
        ...anterior,

        idioma,

        titulo:
          tituloPredeterminado
            ? idioma === "ca"
              ? "PARTITS DE LA SETMANA"
              : "PARTIDOS DE LA SEMANA"
            : anterior.titulo,
      };
    });

    setMensaje(null);
  }

  // ====================================================
  // MODIFICAR LISTADO
  // ====================================================

  function actualizarPartidos(
    partidos: PartidoPublicacion[],
  ) {
    actualizarProyecto(
      "partidos",
      normalizarOrden(partidos),
    );
  }

  function ordenarPartidos() {
    actualizarPartidos(
      ordenarCronologicamente(
        proyecto.partidos,
      ),
    );
  }

  // ====================================================
  // ACTUALIZAR DESDE FBIB Y CBA
  // ====================================================

  async function actualizarDesdeOrigen() {
    if (
      archivada ||
      !iniciarOperacion("actualizar")
    ) {
      return;
    }

    try {
      setResumenActualizacion(null);

      const parametros =
        new URLSearchParams({
          fechaInicio:
            proyecto.fechaInicio,

          fechaFin:
            proyecto.fechaFin,
        });

      const respuesta = await fetch(
        `${RUTA_API}/cargar-fbib?${parametros.toString()}`,
        {
          method: "GET",

          credentials: "same-origin",

          cache: "no-store",

          headers: {
            Accept: "application/json",
          },
        },
      );

      const contenido =
        await respuesta.json() as RespuestaPartidosPeriodoFbib;

      if (
        !respuesta.ok ||
        !contenido.ok ||
        !contenido.data
      ) {
        throw new Error(
          contenido.error ??
            "No se han podido actualizar los partidos.",
        );
      }

      const resultado =
        combinarPartidos(
          proyecto.partidos,
          contenido.data.partidos,
        );

      setProyecto((anterior) => ({
        ...anterior,

        partidos:
          resultado.partidos,
      }));

      setResumenActualizacion(
        resultado.resumen,
      );

      if (
        resultado.resumen.nuevos === 0 &&
        resultado.resumen.modificados === 0 &&
        resultado.resumen.noEncontrados === 0
      ) {
        setMensaje(
          "Los partidos están actualizados.",
        );
      } else {
        setMensaje(
          "Importación completada. Revisa los cambios antes de guardar.",
        );
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se han podido actualizar los partidos.",
      );
    } finally {
      finalizarOperacion();
    }
  }

  // ====================================================
  // GUARDAR PUBLICACIÓN
  // ====================================================

  async function guardarPublicacion(
    estado: EstadoPublicacionPartidos,
  ) {
    if (
      archivada ||
      !iniciarOperacion("guardar")
    ) {
      return;
    }

    try {
      const datos = {
        ...proyecto,

        estado,

        partidos:
          normalizarOrden(
            proyecto.partidos,
          ),

        partidosPorImagen: 20,
      };

      const respuesta = await fetch(
        `${RUTA_API}/${encodeURIComponent(proyecto.id)}`,
        {
          method: "PATCH",

          credentials: "same-origin",

          headers: {
            Accept: "application/json",

            "Content-Type":
              "application/json",
          },

          body:
            JSON.stringify(datos),
        },
      );

      const contenido =
        await respuesta.json() as RespuestaPublicacionPartidos;

      if (
        !respuesta.ok ||
        !contenido.ok ||
        !contenido.data?.publicacion
      ) {
        const erroresCampos =
          contenido.errores
            ?.map(
              (error) =>
                error.mensaje,
            )
            .join("\n");

        throw new Error(
          erroresCampos ||
          contenido.error ||
          "No se ha podido guardar la publicación.",
        );
      }

      const publicacion =
        prepararPublicacion(
          contenido.data.publicacion,
        );

      setProyecto(publicacion);

      setProyectoGuardado(publicacion);

      setMensaje(
        estado === "finalizada"
          ? "La publicación se ha guardado y finalizado correctamente."
          : "Los cambios se han guardado correctamente.",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se ha podido guardar la publicación.",
      );
    } finally {
      finalizarOperacion();
    }
  }

  // ====================================================
  // ARCHIVAR PUBLICACIÓN
  // ====================================================

  async function archivarPublicacion() {
    if (
      ocupado ||
      archivada
    ) {
      return;
    }

    if (datosModificados) {
      setError(
        "Guarda los cambios antes de archivar la publicación.",
      );

      return;
    }

    const confirmado =
      window.confirm(
        `¿Quieres archivar "${proyecto.nombre}"?`,
      );

    if (
      !confirmado ||
      !iniciarOperacion("archivar")
    ) {
      return;
    }

    try {
      const respuesta = await fetch(
        `${RUTA_API}/${encodeURIComponent(proyecto.id)}`,
        {
          method: "DELETE",

          credentials: "same-origin",

          headers: {
            Accept: "application/json",
          },
        },
      );

      const contenido =
        await respuesta.json() as RespuestaPublicacionPartidos;

      if (
        !respuesta.ok ||
        !contenido.ok
      ) {
        throw new Error(
          contenido.error ??
            "No se ha podido archivar la publicación.",
        );
      }

      window.location.assign(
        RUTA_PANEL,
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se ha podido archivar la publicación.",
      );
    } finally {
      finalizarOperacion();
    }
  }

  // ====================================================
  // REABRIR PUBLICACIÓN ARCHIVADA
  // ====================================================

  async function reabrirPublicacion() {
    if (
      !archivada ||
      !iniciarOperacion("guardar")
    ) {
      return;
    }

    try {
      const respuesta = await fetch(
        `${RUTA_API}/${encodeURIComponent(proyecto.id)}`,
        {
          method: "PATCH",

          credentials: "same-origin",

          headers: {
            Accept: "application/json",

            "Content-Type":
              "application/json",
          },

          body: JSON.stringify({
            ...proyecto,

            estado: "borrador",
          }),
        },
      );

      const contenido =
        await respuesta.json() as RespuestaPublicacionPartidos;

      if (
        !respuesta.ok ||
        !contenido.ok ||
        !contenido.data?.publicacion
      ) {
        throw new Error(
          contenido.error ??
            "No se ha podido reabrir la publicación.",
        );
      }

      const publicacion =
        prepararPublicacion(
          contenido.data.publicacion,
        );

      setProyecto(publicacion);

      setProyectoGuardado(publicacion);

      setMensaje(
        "La publicación vuelve a estar disponible como borrador.",
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "No se ha podido reabrir la publicación.",
      );
    } finally {
      finalizarOperacion();
    }
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <div className="space-y-5">

      {/* ===============================================
          CABECERA DEL PROYECTO
      =============================================== */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-secondary-container px-3 py-1 text-xs font-semibold text-on-secondary-container">
                {NOMBRES_ESTADO[proyecto.estado]}
              </span>

              {datosModificados && (
                <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-600">
                  Cambios sin guardar
                </span>
              )}
            </div>

            <h1 className="mt-3 text-2xl font-bold text-on-surface">
              {proyecto.nombre}
            </h1>

            <p className="mt-1 text-sm text-on-surface-variant">
              {formatearFecha(proyecto.fechaInicio)}
              {" – "}
              {formatearFecha(proyecto.fechaFin)}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setMostrarConfiguracion(
                  (anterior) => !anterior,
                )
              }
              className="min-h-10 rounded-xl border border-outline-variant px-4 text-sm font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary"
            >
              Configuración
            </button>

            {!archivada && (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  void actualizarDesdeOrigen();
                }}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border border-primary px-4 text-sm font-bold text-primary transition hover:bg-primary-container disabled:opacity-40"
              >
                {operacion === "actualizar" ? (
                  <IndicadorCarga />
                ) : (
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M20 7v5h-5M4 17v-5h5" />

                    <path d="M6 8a7 7 0 0 1 12-2l2 6M18 16a7 7 0 0 1-12 2l-2-6" />
                  </svg>
                )}

                {operacion === "actualizar"
                  ? "Actualizando..."
                  : "Actualizar partidos"}
              </button>
            )}

            {!archivada ? (
              <button
                type="button"
                disabled={
                  ocupado ||
                  !datosModificados
                }
                onClick={() => {
                  void guardarPublicacion(
                    proyecto.estado,
                  );
                }}
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:opacity-40"
              >
                {operacion === "guardar" && (
                  <IndicadorCarga />
                )}

                Guardar cambios
              </button>
            ) : (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => {
                  void reabrirPublicacion();
                }}
                className="min-h-10 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary disabled:opacity-40"
              >
                Reabrir proyecto
              </button>
            )}
          </div>
        </div>

        {/* RESUMEN DE PARTIDOS */}

        <div className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-5">
          <div className="rounded-xl bg-surface-container-low p-3">
            <p className="text-2xl font-black text-primary">
              {partidosVisibles.length}
            </p>

            <p className="text-xs text-on-surface-variant">
              Partidos visibles
            </p>
          </div>

          <div className="rounded-xl bg-surface-container-low p-3">
            <p className="text-2xl font-black text-primary">
              {
                proyecto.partidos.filter(
                  (partido) =>
                    !partido.visible,
                ).length
              }
            </p>

            <p className="text-xs text-on-surface-variant">
              Ocultos
            </p>
          </div>

          <div className="rounded-xl bg-amber-500/5 p-3">
            <p className="text-2xl font-black text-amber-600">
              {totalModificados}
            </p>

            <p className="text-xs text-on-surface-variant">
              Modificados
            </p>
          </div>

          <div className="rounded-xl bg-red-500/5 p-3">
            <p className="text-2xl font-black text-red-600">
              {totalCancelados}
            </p>

            <p className="text-xs text-on-surface-variant">
              Cancelados
            </p>
          </div>

          <div className="rounded-xl bg-blue-500/5 p-3">
            <p className="text-2xl font-black text-blue-600">
              {totalAplazados}
            </p>

            <p className="text-xs text-on-surface-variant">
              Aplazados
            </p>
          </div>
        </div>
      </section>

      {/* ===============================================
          CONFIGURACIÓN GENERAL
      =============================================== */}

      {mostrarConfiguracion && (
        <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-5 shadow-sm">
          <h2 className="text-lg font-bold text-on-surface">
            Configuración del proyecto
          </h2>

          <div className="mt-4 grid gap-4 md:grid-cols-2">

            <label className="space-y-2">
              <span className="block text-sm font-semibold text-on-surface">
                Nombre del proyecto
              </span>

              <input
                type="text"
                value={proyecto.nombre}
                disabled={deshabilitado}
                maxLength={150}
                onChange={(evento) =>
                  actualizarProyecto(
                    "nombre",
                    evento.target.value,
                  )
                }
                className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-sm font-semibold text-on-surface">
                Título de la imagen
              </span>

              <input
                type="text"
                value={proyecto.titulo}
                disabled={deshabilitado}
                maxLength={150}
                onChange={(evento) =>
                  actualizarProyecto(
                    "titulo",
                    evento.target.value,
                  )
                }
                className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-primary"
              />
            </label>

            <label className="space-y-2">
              <span className="block text-sm font-semibold text-on-surface">
                Idioma
              </span>

              <select
                value={proyecto.idioma}
                disabled={deshabilitado}
                onChange={(evento) =>
                  cambiarIdioma(
                    evento.target.value as IdiomaPublicacionPartidos,
                  )
                }
                className="h-11 w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 text-sm text-on-surface outline-none focus:border-primary"
              >
                <option value="ca">
                  Català
                </option>

                <option value="es">
                  Castellano
                </option>
              </select>
            </label>

            <div className="space-y-2">
              <span className="block text-sm font-semibold text-on-surface">
                Periodo del proyecto
              </span>

              <div className="flex min-h-11 items-center rounded-xl bg-surface-container-low px-3 text-sm text-on-surface-variant">
                {formatearFecha(proyecto.fechaInicio)}
                {" – "}
                {formatearFecha(proyecto.fechaFin)}
              </div>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-surface-container-low p-3 text-xs leading-5 text-on-surface-variant">
            El tamaño de la imagen se calculará
            automáticamente según los partidos visibles.
            No es necesario seleccionar un número de
            partidos por imagen.
          </div>
        </section>
      )}

      {/* ===============================================
          MENSAJES
      =============================================== */}

      {error && (
        <div
          role="alert"
          className="whitespace-pre-line rounded-xl border border-error/30 bg-error-container p-4 text-sm text-on-error-container"
        >
          {error}
        </div>
      )}

      {mensaje && (
        <div
          role="status"
          className="rounded-xl border border-primary/20 bg-primary-container/40 p-4 text-sm text-on-surface"
        >
          {mensaje}
        </div>
      )}

      {/* ===============================================
          RESULTADO DE LA ACTUALIZACIÓN
      =============================================== */}

      {resumenActualizacion && (
        <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm">

          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-on-surface">
              Resultado de la actualización
            </h2>

            <button
              type="button"
              aria-label="Cerrar resumen"
              onClick={() =>
                setResumenActualizacion(null)
              }
              className="rounded-lg p-2 text-on-surface-variant hover:bg-surface-container-high"
            >
              ×
            </button>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">

            <div className="rounded-lg bg-surface-container-low p-3">
              <p className="text-xl font-bold text-primary">
                {resumenActualizacion.nuevos}
              </p>

              <p className="text-xs text-on-surface-variant">
                Nuevos partidos
              </p>
            </div>

            <div className="rounded-lg bg-amber-500/5 p-3">
              <p className="text-xl font-bold text-amber-600">
                {resumenActualizacion.modificados}
              </p>

              <p className="text-xs text-on-surface-variant">
                Modificados
              </p>
            </div>

            <div className="rounded-lg bg-red-500/5 p-3">
              <p className="text-xl font-bold text-red-600">
                {resumenActualizacion.noEncontrados}
              </p>

              <p className="text-xs text-on-surface-variant">
                No encontrados
              </p>
            </div>

            <div className="rounded-lg bg-surface-container-low p-3">
              <p className="text-xl font-bold text-on-surface">
                {resumenActualizacion.sinCambios}
              </p>

              <p className="text-xs text-on-surface-variant">
                Sin cambios de estado o datos existentes
              </p>
            </div>
          </div>

          {resumenActualizacion.noEncontrados > 0 && (
            <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

              <p className="text-sm font-bold text-on-surface">
                Partidos pendientes de revisar
              </p>

              <p className="mt-1 text-xs leading-5 text-on-surface-variant">
                Estos partidos ya no aparecen en la
                consulta del periodo seleccionado.
                Se han conservado para que puedas
                decidir si quieres cancelarlos,
                aplazarlos u ocultarlos.
              </p>

              <div className="mt-3 space-y-2">
                {proyecto.partidos
                  .filter(
                    (partido) =>
                      resumenActualizacion
                        .partidosNoEncontrados
                        .includes(partido.id),
                  )
                  .map((partido) => (
                    <div
                      key={partido.id}
                      className="rounded-lg bg-surface-container-lowest p-3 text-sm font-semibold text-on-surface"
                    >
                      {partido.nombreEquipo}
                      {" – "}
                      {partido.nombreRival}
                    </div>
                  ))}
              </div>
            </div>
          )}

          {resumenActualizacion.conflictos.length > 0 && (
            <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">

              <p className="text-sm font-bold text-on-surface">
                Cambios manuales conservados
              </p>

              <p className="mt-1 text-xs text-on-surface-variant">
                El origen ha actualizado datos que ya
                habías modificado manualmente.
                Revisa los siguientes campos:
              </p>

              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-on-surface-variant">
                {resumenActualizacion.conflictos.map(
                  (conflicto, indice) => (
                    <li key={`${conflicto}-${indice}`}>
                      {conflicto}
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* ===============================================
          EDITOR Y PREVISUALIZACIÓN
      =============================================== */}

      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">

        {/* EDITOR DE PARTIDOS */}

        <div className="min-w-0 space-y-3">

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-lg font-bold text-on-surface">
                Partidos del proyecto
              </h2>

              <p className="text-xs text-on-surface-variant">
                {proyecto.partidos.length} partidos
                {" · "}
                {partidosVisibles.length} visibles
              </p>
            </div>

            <button
              type="button"
              disabled={deshabilitado}
              onClick={ordenarPartidos}
              className="rounded-lg border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-40"
            >
              Ordenar por fecha
            </button>
          </div>

          <EditorPartidosPublicacion
            fechaInicio={proyecto.fechaInicio}
            fechaFin={proyecto.fechaFin}
            partidos={proyecto.partidos}
            partidosPorImagen={20}
            alCambiar={actualizarPartidos}
            deshabilitado={deshabilitado}
          />
        </div>

        {/* PREVISUALIZACIÓN */}

        <div className="min-w-0 xl:sticky xl:top-5">
          <PrevisualizacionPublicacionPartidos
            nombre={proyecto.nombre}
            titulo={proyecto.titulo}
            idioma={proyecto.idioma}
            partidos={partidosVisibles}
            partidosPorImagen={20}
            fondo={proyecto.fondo}
            deshabilitado={ocupado}
          />
        </div>
      </div>

      {/* ===============================================
          ACCIONES FINALES
      =============================================== */}

      <section className="rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">

          <a
            href={RUTA_PANEL}
            onClick={(evento) => {
              if (ocupado) {
                evento.preventDefault();

                return;
              }

              if (
                datosModificados &&
                !window.confirm(
                  "Tienes cambios sin guardar. ¿Quieres salir igualmente?",
                )
              ) {
                evento.preventDefault();
              }
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-outline-variant px-5 text-sm font-semibold text-on-surface-variant"
          >
            Volver al historial
          </a>

          {!archivada && (
            <div className="flex flex-col gap-2 sm:flex-row">

              <button
                type="button"
                disabled={
                  ocupado ||
                  datosModificados
                }
                onClick={() => {
                  void archivarPublicacion();
                }}
                className="min-h-11 rounded-xl border border-error/40 px-4 text-sm font-semibold text-error disabled:opacity-40"
              >
                {operacion === "archivar"
                  ? "Archivando..."
                  : "Archivar"}
              </button>

              <button
                type="button"
                disabled={
                  ocupado ||
                  (
                    !datosModificados &&
                    proyecto.estado === "borrador"
                  )
                }
                onClick={() => {
                  void guardarPublicacion(
                    "borrador",
                  );
                }}
                className="min-h-11 rounded-xl border border-primary px-5 text-sm font-bold text-primary disabled:opacity-40"
              >
                Guardar borrador
              </button>

              <button
                type="button"
                disabled={
                  ocupado ||
                  partidosVisibles.length === 0
                }
                onClick={() => {
                  void guardarPublicacion(
                    "finalizada",
                  );
                }}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary disabled:opacity-40"
              >
                {operacion === "guardar" && (
                  <IndicadorCarga />
                )}

                Guardar y finalizar
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
