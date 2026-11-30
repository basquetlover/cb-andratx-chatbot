
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import PaginaPublicacionPartidos, {
  ANCHO_PUBLICACION,
  calcularAlturaPublicacion,
} from "./PaginaPublicacionPartidos";

import type {
  IdiomaPublicacionPartidos,
  PartidoPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  nombre: string;

  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  partidos: PartidoPublicacion[];

  fondo: string | null;

  // Compatibilidad con el controlador principal.

  partidosPorImagen?: number;

  deshabilitado?: boolean;
}

type CalidadExportacion =
  | "normal"
  | "alta";

type ModoZoom =
  | "automatico"
  | "manual";

type NombreIcono =
  | "descargar"
  | "ampliar"
  | "reducir"
  | "pantalla-completa"
  | "cerrar"
  | "ajustar"
  | "imagen"
  | "alerta"
  | "check";

// ======================================================
// CONFIGURACIÓN
// ======================================================

const ZOOM_MINIMO = 0.1;

const ZOOM_MAXIMO = 1.5;

const INCREMENTO_ZOOM = 0.1;

const MARGEN_PREVISUALIZACION = 24;

const TIEMPO_MAXIMO_IMAGEN = 12000;

// Límites preventivos para la exportación en canvas.
// Pueden variar según el dispositivo y navegador.

const DIMENSION_MAXIMA_CANVAS = 16384;

const MAXIMO_PIXELES_CANVAS = 32000000;

const CALIDADES: Record<
  CalidadExportacion,
  number
> = {
  normal: 1,

  alta: 2,
};

// ======================================================
// ICONOS
// ======================================================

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
    descargar: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />

        <path d="M4 15v5h16v-5" />
      </>
    ),

    ampliar: (
      <>
        <circle
          cx="10.5"
          cy="10.5"
          r="6.5"
        />

        <path d="m16 16 5 5M10.5 7.5v6M7.5 10.5h6" />
      </>
    ),

    reducir: (
      <>
        <circle
          cx="10.5"
          cy="10.5"
          r="6.5"
        />

        <path d="m16 16 5 5M7.5 10.5h6" />
      </>
    ),

    "pantalla-completa": (
      <path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" />
    ),

    cerrar: (
      <path d="m6 6 12 12M18 6 6 18" />
    ),

    ajustar: (
      <>
        <rect
          x="3"
          y="5"
          width="18"
          height="14"
          rx="2"
        />

        <path d="m9 9-3 3 3 3M15 9l3 3-3 3" />
      </>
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

        <circle
          cx="8"
          cy="8"
          r="1.5"
        />

        <path d="m21 15-5-5L5 21" />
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
// INDICADOR DE CARGA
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
// UTILIDADES
// ======================================================

function limitarZoom(
  escala: number,
): number {
  return Math.min(
    ZOOM_MAXIMO,

    Math.max(
      ZOOM_MINIMO,

      escala,
    ),
  );
}

function normalizarNombreArchivo(
  valor: string,
): string {
  const nombre = valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return (
    nombre ||
    "partidos-cb-andratx"
  );
}

function formatearNumero(
  numero: number,
): string {
  return numero.toLocaleString(
    "es-ES",
  );
}

// ======================================================
// CALCULAR RESOLUCIÓN DE EXPORTACIÓN
// ======================================================

function calcularResolucionExportacion(
  ancho: number,

  alto: number,

  calidad: CalidadExportacion,
): {
  escala: number;

  ancho: number;

  alto: number;

  reducida: boolean;
} {
  const escalaSolicitada =
    CALIDADES[calidad];

  const limiteAncho =
    DIMENSION_MAXIMA_CANVAS / ancho;

  const limiteAlto =
    DIMENSION_MAXIMA_CANVAS / alto;

  const limitePixeles =
    Math.sqrt(
      MAXIMO_PIXELES_CANVAS /
      (ancho * alto),
    );

  /*
   * En publicaciones muy largas reducimos
   * la resolución cuando es necesario.
   *
   * Nunca dividimos la imagen en páginas.
   */

  const escala = Math.min(
    escalaSolicitada,

    limiteAncho,

    limiteAlto,

    limitePixeles,
  );

  return {
    escala,

    ancho: Math.max(
      1,

      Math.floor(ancho * escala),
    ),

    alto: Math.max(
      1,

      Math.floor(alto * escala),
    ),

    reducida:
      escala < escalaSolicitada,
  };
}

// ======================================================
// ESPERAR CARGA DE IMÁGENES
// ======================================================

async function esperarImagen(
  imagen: HTMLImageElement,
): Promise<void> {
  if (imagen.complete) {
    return;
  }

  await new Promise<void>(
    (resolver) => {
      let temporizador: number;

      const finalizar = () => {
        window.clearTimeout(
          temporizador,
        );

        imagen.removeEventListener(
          "load",

          finalizar,
        );

        imagen.removeEventListener(
          "error",

          finalizar,
        );

        resolver();
      };

      temporizador =
        window.setTimeout(
          finalizar,

          TIEMPO_MAXIMO_IMAGEN,
        );

      imagen.addEventListener(
        "load",

        finalizar,

        {
          once: true,
        },
      );

      imagen.addEventListener(
        "error",

        finalizar,

        {
          once: true,
        },
      );

      // Evitar esperar si termina de cargar
      // mientras se registran los eventos.

      if (imagen.complete) {
        finalizar();
      }
    },
  );
}

async function esperarImagenes(
  elemento: HTMLElement,
): Promise<void> {
  const imagenes =
    Array.from(
      elemento.querySelectorAll("img"),
    );

  await Promise.all(
    imagenes.map(
      esperarImagen,
    ),
  );

  /*
   * decode() ayuda a asegurar que las
   * imágenes estén listas para renderizar.
   */

  await Promise.allSettled(
    imagenes
      .filter(
        (imagen) =>
          imagen.complete &&
          imagen.naturalWidth > 0 &&
          typeof imagen.decode === "function",
      )
      .map(
        (imagen) =>
          imagen.decode(),
      ),
  );
}

// ======================================================
// ESPERAR FUENTES TIPOGRÁFICAS
// ======================================================

async function esperarFuentes(): Promise<void> {
  if (!("fonts" in document)) {
    return;
  }

  await document.fonts.ready;
}

// ======================================================
// ESPERAR RENDERIZADO
// ======================================================

async function esperarRenderizado(): Promise<void> {
  await new Promise<void>(
    (resolver) => {
      window.requestAnimationFrame(
        () => {
          window.requestAnimationFrame(
            () => resolver(),
          );
        },
      );
    },
  );
}

// ======================================================
// DESCARGAR ARCHIVO PNG
// ======================================================

function descargarArchivo(
  archivo: Blob,

  nombre: string,
): void {
  const url =
    URL.createObjectURL(
      archivo,
    );

  const enlace =
    document.createElement("a");

  enlace.href = url;

  enlace.download = nombre;

  document.body.appendChild(
    enlace,
  );

  enlace.click();

  enlace.remove();

  window.setTimeout(
    () => {
      URL.revokeObjectURL(url);
    },

    10000,
  );
}

// ======================================================
// GENERAR PNG
// ======================================================

async function generarImagenPng(
  elemento: HTMLElement,

  ancho: number,

  alto: number,

  calidad: CalidadExportacion,

  alCambiarProgreso: (
    mensaje: string,
  ) => void,
): Promise<{
  archivo: Blob;

  ancho: number;

  alto: number;

  reducida: boolean;
}> {
  alCambiarProgreso(
    "Preparando recursos gráficos...",
  );

  await esperarImagenes(
    elemento,
  );

  alCambiarProgreso(
    "Preparando tipografías...",
  );

  await esperarFuentes();

  await esperarRenderizado();

  const resolucion =
    calcularResolucionExportacion(
      ancho,

      alto,

      calidad,
    );

  alCambiarProgreso(
    "Generando imagen PNG...",
  );

  const {
    toCanvas,
  } = await import("html-to-image");

  const canvas = await toCanvas(
    elemento,

    {
      width: ancho,

      height: alto,

      canvasWidth:
        resolucion.ancho,

      canvasHeight:
        resolucion.alto,

      pixelRatio: 1,

      cacheBust: false,

      skipAutoScale: true,

      backgroundColor: "#063b83",

      style: {
        transform: "none",

        transformOrigin:
          "top left",

        width: `${ancho}px`,

        height: `${alto}px`,

        minWidth: `${ancho}px`,

        margin: "0",

        padding: "0",

        border: "none",

        borderRadius: "0",

        boxShadow: "none",
      },
    },
  );

  if (
    canvas.width !==
      resolucion.ancho ||

    canvas.height !==
      resolucion.alto
  ) {
    throw new Error(
      "El navegador no ha podido generar la resolución solicitada.",
    );
  }

  const archivo =
    await new Promise<Blob>(
      (resolver, rechazar) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              rechazar(
                new Error(
                  "No se ha podido convertir la imagen a PNG.",
                ),
              );

              return;
            }

            resolver(blob);
          },

          "image/png",
        );
      },
    );

  return {
    archivo,

    ancho: canvas.width,

    alto: canvas.height,

    reducida:
      resolucion.reducida,
  };
}

// ======================================================
// CONTROLES DE ZOOM
// ======================================================

function ControlesZoom({
  escala,

  modoZoom,

  alAmpliar,

  alReducir,

  alAjustar,
}: {
  escala: number;

  modoZoom: ModoZoom;

  alAmpliar: () => void;

  alReducir: () => void;

  alAjustar: () => void;
}) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-outline-variant/60 bg-surface-container-lowest p-1">

      <button
        type="button"
        title="Reducir zoom"
        aria-label="Reducir zoom"
        disabled={
          escala <= ZOOM_MINIMO
        }
        onClick={alReducir}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-30"
      >
        <Icono
          nombre="reducir"
          clase="h-4 w-4"
        />
      </button>

      <span className="min-w-12 text-center text-xs font-bold tabular-nums text-on-surface">
        {Math.round(escala * 100)}%
      </span>

      <button
        type="button"
        title="Ampliar zoom"
        aria-label="Ampliar zoom"
        disabled={
          escala >= ZOOM_MAXIMO
        }
        onClick={alAmpliar}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-30"
      >
        <Icono
          nombre="ampliar"
          clase="h-4 w-4"
        />
      </button>

      <span className="mx-1 h-5 w-px bg-outline-variant/60" />

      <button
        type="button"
        title="Ajustar al ancho disponible"
        aria-label="Ajustar al ancho disponible"
        aria-pressed={
          modoZoom === "automatico"
        }
        onClick={alAjustar}
        className={`flex h-8 items-center gap-1.5 rounded-lg px-2 text-[11px] font-semibold transition ${
          modoZoom === "automatico"
            ? "bg-primary-container text-on-primary-container"
            : "text-on-surface-variant hover:bg-surface-container-high"
        }`}
      >
        <Icono
          nombre="ajustar"
          clase="h-4 w-4"
        />

        Ajustar
      </button>
    </div>
  );
}

// ======================================================
// LIENZO DE PREVISUALIZACIÓN
// ======================================================

interface PropiedadesLienzo {
  titulo: string;

  idioma: IdiomaPublicacionPartidos;

  partidos: PartidoPublicacion[];

  fondo: string | null;

  altura: number;

  pantallaCompleta?: boolean;
}

function LienzoPrevisualizacion({
  titulo,

  idioma,

  partidos,

  fondo,

  altura,

  pantallaCompleta = false,
}: PropiedadesLienzo) {
  const contenedorRef =
    useRef<HTMLDivElement>(null);

  const [
    escala,

    setEscala,
  ] = useState(0.35);

  const [
    escalaAutomatica,

    setEscalaAutomatica,
  ] = useState(0.35);

  const [
    modoZoom,

    setModoZoom,
  ] = useState<ModoZoom>("automatico");

  // ====================================================
  // AJUSTAR AL ANCHO DISPONIBLE
  // ====================================================

  useEffect(() => {
    const contenedor =
      contenedorRef.current;

    if (!contenedor) {
      return;
    }

    function actualizarEscala() {
      if (!contenedor) {
        return;
      }

      const anchoDisponible =
        Math.max(
          1,

          contenedor.clientWidth -
          MARGEN_PREVISUALIZACION,
        );

      const nuevaEscala =
        Math.min(
          1,

          Math.max(
            0.01,

            anchoDisponible /
            ANCHO_PUBLICACION,
          ),
        );

      setEscalaAutomatica(
        nuevaEscala,
      );

      if (
        modoZoom === "automatico"
      ) {
        setEscala(
          nuevaEscala,
        );
      }
    }

    actualizarEscala();

    const observador =
      new ResizeObserver(
        actualizarEscala,
      );

    observador.observe(
      contenedor,
    );

    return () => {
      observador.disconnect();
    };
  }, [modoZoom]);

  // ====================================================
  // CAMBIAR ZOOM
  // ====================================================

  function ampliar() {
    setModoZoom("manual");

    setEscala((anterior) =>
      limitarZoom(
        anterior + INCREMENTO_ZOOM,
      ),
    );
  }

  function reducir() {
    setModoZoom("manual");

    setEscala((anterior) =>
      limitarZoom(
        anterior - INCREMENTO_ZOOM,
      ),
    );
  }

  function ajustar() {
    setModoZoom("automatico");

    setEscala(
      escalaAutomatica,
    );
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <div className="min-w-0">

      {/* CONTROLES */}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 bg-surface-container-lowest p-3">

        <ControlesZoom
          escala={escala}

          modoZoom={modoZoom}

          alAmpliar={ampliar}

          alReducir={reducir}

          alAjustar={ajustar}
        />

        <span className="text-[11px] tabular-nums text-on-surface-variant">
          {ANCHO_PUBLICACION}
          {" × "}
          {formatearNumero(altura)}
          {" px"}
        </span>
      </div>

      {/* LIENZO */}

      <div
        ref={contenedorRef}
        className={`relative w-full overflow-auto bg-surface-container-high ${
          pantallaCompleta
            ? "max-h-[calc(100dvh-12rem)]"
            : "max-h-[70dvh]"
        }`}
        style={{
          backgroundImage:
            "radial-gradient(rgba(128,128,128,.16) 1px, transparent 1px)",

          backgroundSize:
            "16px 16px",

          scrollbarGutter:
            "stable",
        }}
      >
        <div
          style={{
            boxSizing: "border-box",

            width:
              "max-content",

            minWidth:
              "100%",

            padding:
              MARGEN_PREVISUALIZACION / 2,

            display:
              "flex",

            justifyContent:
              "center",
          }}
        >
          <div
            style={{
              position:
                "relative",

              flexShrink: 0,

              width:
                ANCHO_PUBLICACION * escala,

              height:
                altura * escala,

              overflow:
                "hidden",

              backgroundColor:
                "#063b83",

              boxShadow:
                "0 5px 18px rgba(0,0,0,.18)",
            }}
          >
            <div
              style={{
                position:
                  "absolute",

                top: 0,

                left: 0,

                width:
                  ANCHO_PUBLICACION,

                height:
                  altura,

                transform:
                  `scale(${escala})`,

                transformOrigin:
                  "top left",
              }}
            >
              <PaginaPublicacionPartidos
                titulo={titulo}

                idioma={idioma}

                partidos={partidos}

                fondo={fondo}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ======================================================
// MODAL DE PANTALLA COMPLETA
// ======================================================

function ModalPrevisualizacion({
  nombre,

  titulo,

  idioma,

  partidos,

  fondo,

  altura,

  exportando,

  alCerrar,

  alDescargar,
}: PropiedadesLienzo & {
  nombre: string;

  exportando: boolean;

  alCerrar: () => void;

  alDescargar: () => void;
}) {
  const dialogoRef =
    useRef<HTMLDialogElement>(
      null,
    );

  useEffect(() => {
    const dialogo =
      dialogoRef.current;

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
      ref={dialogoRef}
      aria-label="Previsualización ampliada"
      onCancel={(evento) => {
        evento.preventDefault();

        if (!exportando) {
          alCerrar();
        }
      }}
      className="fixed inset-0 m-auto max-h-[96dvh] w-[calc(100%-1rem)] max-w-6xl overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:w-[calc(100%-3rem)]"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 p-4 sm:p-5">

        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold text-on-surface">
            {nombre}
          </h2>

          <p className="mt-1 text-xs text-on-surface-variant">
            {partidos.length} partidos
            {" · "}
            Una única imagen
          </p>
        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            disabled={
              exportando ||
              partidos.length === 0
            }
            onClick={alDescargar}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-bold text-on-primary disabled:opacity-40"
          >
            {exportando ? (
              <IndicadorCarga clase="h-4 w-4" />
            ) : (
              <Icono
                nombre="descargar"
                clase="h-4 w-4"
              />
            )}

            Descargar PNG
          </button>

          <button
            type="button"
            disabled={exportando}
            onClick={alCerrar}
            aria-label="Cerrar previsualización"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant text-on-surface-variant transition hover:bg-surface-container-high disabled:opacity-40"
          >
            <Icono nombre="cerrar" />
          </button>
        </div>
      </header>

      <LienzoPrevisualizacion
        titulo={titulo}

        idioma={idioma}

        partidos={partidos}

        fondo={fondo}

        altura={altura}

        pantallaCompleta
      />
    </dialog>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function PrevisualizacionPublicacionPartidos({
  nombre,

  titulo,

  idioma,

  partidos,

  fondo,

  deshabilitado = false,
}: Propiedades) {
  // ====================================================
  // REFERENCIAS
  // ====================================================

  const imagenExportacionRef =
    useRef<HTMLDivElement>(null);

  const exportandoRef =
    useRef(false);

  // ====================================================
  // ESTADOS
  // ====================================================

  const [
    exportando,

    setExportando,
  ] = useState(false);

  const [
    progresoExportacion,

    setProgresoExportacion,
  ] = useState<string | null>(null);

  const [
    errorExportacion,

    setErrorExportacion,
  ] = useState<string | null>(null);

  const [
    mensajeExportacion,

    setMensajeExportacion,
  ] = useState<string | null>(null);

  const [
    calidad,

    setCalidad,
  ] = useState<CalidadExportacion>("normal");

  const [
    pantallaCompleta,

    setPantallaCompleta,
  ] = useState(false);

  // ====================================================
  // PARTIDOS VISIBLES
  // ====================================================

  const partidosVisibles = useMemo(
    () =>
      [...partidos]
        .filter(
          (partido) =>
            partido.visible &&
            partido.estado !== "descansa",
        )
        .sort(
          (primero, segundo) =>
            primero.orden - segundo.orden,
        ),

    [partidos],
  );

  const cantidadPartidos =
    partidosVisibles.length;

  const altura =
    calcularAlturaPublicacion(
      cantidadPartidos,
    );

  const resolucion =
    calcularResolucionExportacion(
      ANCHO_PUBLICACION,

      altura,

      calidad,
    );

  const descargaDeshabilitada =
    deshabilitado ||
    exportando ||
    cantidadPartidos === 0;

  // ====================================================
  // LIMPIAR MENSAJES AL MODIFICAR EL DISEÑO
  // ====================================================

  useEffect(() => {
    setMensajeExportacion(null);

    setErrorExportacion(null);
  }, [
    nombre,

    titulo,

    idioma,

    partidos,

    fondo,

    calidad,
  ]);

  // ====================================================
  // EXPORTAR PUBLICACIÓN
  // ====================================================

  async function descargarPublicacion() {
    if (
      deshabilitado ||

      exportandoRef.current ||

      cantidadPartidos === 0
    ) {
      return;
    }

    const elemento =
      imagenExportacionRef.current;

    if (!elemento) {
      setErrorExportacion(
        "No se ha podido preparar el diseño para exportarlo.",
      );

      return;
    }

    exportandoRef.current = true;

    setExportando(true);

    setErrorExportacion(null);

    setMensajeExportacion(null);

    try {
      const resultado =
        await generarImagenPng(
          elemento,

          ANCHO_PUBLICACION,

          altura,

          calidad,

          setProgresoExportacion,
        );

      const nombreArchivo =
        `${normalizarNombreArchivo(nombre)}.png`;

      setProgresoExportacion(
        "Preparando descarga...",
      );

      descargarArchivo(
        resultado.archivo,

        nombreArchivo,
      );

      setMensajeExportacion(
        `Imagen generada: ${formatearNumero(resultado.ancho)} × ${formatearNumero(resultado.alto)} px.`,
      );
    } catch (error) {
      console.error(
        "[PUBLICACIONES] Error exportando PNG:",

        error,
      );

      setErrorExportacion(
        error instanceof Error
          ? error.message
          : "No se ha podido generar la imagen. Comprueba los recursos gráficos y vuelve a intentarlo.",
      );
    } finally {
      exportandoRef.current = false;

      setExportando(false);

      setProgresoExportacion(null);
    }
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-sm">

      {/* ===============================================
          CABECERA
      =============================================== */}

      <header className="border-b border-outline-variant/50 p-4 sm:p-5">

        <div className="flex items-start justify-between gap-3">

          <div>
            <h2 className="text-lg font-bold text-on-surface">
              Previsualización
            </h2>

            <p className="mt-1 text-xs text-on-surface-variant">
              El diseño se actualiza automáticamente
              al modificar los partidos.
            </p>
          </div>

          <button
            type="button"
            title="Abrir previsualización ampliada"
            aria-label="Abrir previsualización ampliada"
            onClick={() =>
              setPantallaCompleta(true)
            }
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-outline-variant text-on-surface-variant transition hover:border-primary hover:text-primary"
          >
            <Icono
              nombre="pantalla-completa"
              clase="h-4 w-4"
            />
          </button>
        </div>

        {/* RESUMEN */}

        <div className="mt-4 grid grid-cols-3 gap-2">

          <div className="rounded-lg bg-surface-container-low p-3">

            <p className="text-xl font-black text-primary">
              {cantidadPartidos}
            </p>

            <p className="mt-0.5 text-[10px] text-on-surface-variant">
              Partidos
            </p>
          </div>

          <div className="rounded-lg bg-surface-container-low p-3">

            <p className="text-xl font-black text-primary">
              {cantidadPartidos > 0 ? 1 : 0}
            </p>

            <p className="mt-0.5 text-[10px] text-on-surface-variant">
              Imagen
            </p>
          </div>

          <div className="rounded-lg bg-surface-container-low p-3">

            <p className="text-lg font-black text-primary">
              PNG
            </p>

            <p className="mt-0.5 text-[10px] text-on-surface-variant">
              Formato
            </p>
          </div>
        </div>
      </header>

      {/* ===============================================
          LIENZO DE PREVISUALIZACIÓN
      =============================================== */}

      <LienzoPrevisualizacion
        titulo={titulo}

        idioma={idioma}

        partidos={partidosVisibles}

        fondo={fondo}

        altura={altura}
      />

      {/* ===============================================
          CONFIGURACIÓN DE EXPORTACIÓN
      =============================================== */}

      <div className="space-y-4 border-t border-outline-variant/50 p-4 sm:p-5">

        <div>
          <h3 className="text-sm font-bold text-on-surface">
            Exportar publicación
          </h3>

          <p className="mt-1 text-xs text-on-surface-variant">
            Se descargarán todos los partidos visibles
            en una única imagen.
          </p>
        </div>

        {/* CALIDAD */}

        <fieldset disabled={exportando}>

          <legend className="mb-2 text-xs font-semibold text-on-surface">
            Resolución de exportación
          </legend>

          <div className="grid grid-cols-2 gap-2">

            <button
              type="button"
              aria-pressed={
                calidad === "normal"
              }
              onClick={() =>
                setCalidad("normal")
              }
              className={`rounded-xl border p-3 text-left transition ${
                calidad === "normal"
                  ? "border-primary bg-primary-container/50"
                  : "border-outline-variant bg-surface-container-low"
              }`}
            >
              <div className="flex items-center justify-between gap-2">

                <span className="text-sm font-bold text-on-surface">
                  Original
                </span>

                {calidad === "normal" && (
                  <Icono
                    nombre="check"
                    clase="h-4 w-4 text-primary"
                  />
                )}
              </div>

              <p className="mt-1 text-[11px] text-on-surface-variant">
                1080 px de ancho*
              </p>
            </button>

            <button
              type="button"
              aria-pressed={
                calidad === "alta"
              }
              onClick={() =>
                setCalidad("alta")
              }
              className={`rounded-xl border p-3 text-left transition ${
                calidad === "alta"
                  ? "border-primary bg-primary-container/50"
                  : "border-outline-variant bg-surface-container-low"
              }`}
            >
              <div className="flex items-center justify-between gap-2">

                <span className="text-sm font-bold text-on-surface">
                  Alta calidad
                </span>

                {calidad === "alta" && (
                  <Icono
                    nombre="check"
                    clase="h-4 w-4 text-primary"
                  />
                )}
              </div>

              <p className="mt-1 text-[11px] text-on-surface-variant">
                Hasta 2160 px de ancho
              </p>
            </button>
          </div>
        </fieldset>

        {/* INFORMACIÓN DEL ARCHIVO */}

        <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3">

          <dl className="space-y-2.5 text-xs">

            <div className="flex items-start justify-between gap-3">

              <dt className="text-on-surface-variant">
                Archivo
              </dt>

              <dd className="min-w-0 break-all text-right font-semibold text-on-surface">
                {normalizarNombreArchivo(nombre)}.png
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">

              <dt className="text-on-surface-variant">
                Dimensiones
              </dt>

              <dd className="font-bold tabular-nums text-on-surface">
                {formatearNumero(resolucion.ancho)}
                {" × "}
                {formatearNumero(resolucion.alto)}
                {" px"}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">

              <dt className="text-on-surface-variant">
                Formato
              </dt>

              <dd className="font-semibold text-on-surface">
                PNG
              </dd>
            </div>

            <div className="flex items-center justify-between gap-3">

              <dt className="text-on-surface-variant">
                Número de imágenes
              </dt>

              <dd className="font-bold text-primary">
                {cantidadPartidos > 0 ? 1 : 0}
              </dd>
            </div>
          </dl>
        </div>

        {/* AVISO DE RESOLUCIÓN */}

        {resolucion.reducida && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/5 p-3">

            <Icono
              nombre="alerta"
              clase="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            />

            <div>
              <p className="text-xs font-bold text-on-surface">
                Resolución adaptada
              </p>

              <p className="mt-1 text-[11px] leading-5 text-on-surface-variant">
                La publicación contiene muchos partidos.
                Se ha ajustado la resolución prevista
                para reducir el riesgo de superar los
                límites de exportación del navegador.
                Se conservará una única imagen.
              </p>
            </div>
          </div>
        )}

        {/* SIN PARTIDOS */}

        {cantidadPartidos === 0 && (
          <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 text-xs leading-5 text-on-surface-variant">
            Añade o muestra al menos un partido
            para poder descargar la publicación.
          </div>
        )}

        {/* ERROR DE EXPORTACIÓN */}

        {errorExportacion && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-container p-3 text-on-error-container"
          >
            <Icono
              nombre="alerta"
              clase="mt-0.5 h-4 w-4 shrink-0"
            />

            <div className="flex-1">

              <p className="text-xs font-bold">
                Error de exportación
              </p>

              <p className="mt-1 text-xs leading-5">
                {errorExportacion}
              </p>

              <button
                type="button"
                disabled={descargaDeshabilitada}
                onClick={() => {
                  void descargarPublicacion();
                }}
                className="mt-2 text-xs font-bold underline disabled:opacity-40"
              >
                Volver a intentar
              </button>
            </div>
          </div>
        )}

        {/* EXPORTACIÓN COMPLETADA */}

        {mensajeExportacion && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary-container/40 p-3"
          >
            <Icono
              nombre="check"
              clase="mt-0.5 h-4 w-4 shrink-0 text-primary"
            />

            <p className="text-xs font-semibold text-on-surface">
              {mensajeExportacion}
            </p>
          </div>
        )}

        {/* PROGRESO */}

        {exportando && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-xl border border-primary/20 bg-primary-container/40 p-4"
          >
            <IndicadorCarga clase="h-6 w-6 shrink-0 text-primary" />

            <div>

              <p className="text-sm font-bold text-on-surface">
                Generando publicación
              </p>

              <p className="mt-1 text-xs text-on-surface-variant">
                {progresoExportacion ||
                  "Preparando imagen..."}
              </p>
            </div>
          </div>
        )}

        {/* BOTÓN PRINCIPAL */}

        <button
          type="button"
          disabled={descargaDeshabilitada}
          onClick={() => {
            void descargarPublicacion();
          }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {exportando ? (
            <IndicadorCarga clase="h-5 w-5" />
          ) : (
            <Icono nombre="descargar" />
          )}

          {exportando
            ? "Generando PNG..."
            : "Descargar publicación PNG"}
        </button>

        <p className="text-center text-[10px] leading-4 text-on-surface-variant">
          *La resolución puede ajustarse en
          publicaciones especialmente largas.
          El zoom de la previsualización no
          afecta a la calidad de descarga.
        </p>
      </div>

      {/* ===============================================
          LIENZO REAL PARA EXPORTACIÓN

          Se mantiene fuera de la pantalla, pero
          completamente renderizado.

          No utilizar display: none ni visibility:
          hidden, porque impedirían su exportación.
      =============================================== */}

      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-[-30000px] top-0"
        style={{
          width:
            ANCHO_PUBLICACION,

          height:
            altura,
        }}
      >
        <PaginaPublicacionPartidos
          ref={imagenExportacionRef}

          titulo={titulo}

          idioma={idioma}

          partidos={partidosVisibles}

          fondo={fondo}
        />
      </div>

      {/* ===============================================
          PANTALLA COMPLETA
      =============================================== */}

      {pantallaCompleta && (
        <ModalPrevisualizacion
          nombre={nombre}

          titulo={titulo}

          idioma={idioma}

          partidos={partidosVisibles}

          fondo={fondo}

          altura={altura}

          exportando={
            exportando ||
            deshabilitado
          }

          alCerrar={() =>
            setPantallaCompleta(false)
          }

          alDescargar={() => {
            void descargarPublicacion();
          }}
        />
      )}
    </section>
  );
}
