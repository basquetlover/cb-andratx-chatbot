
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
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

  partidosPorImagen?: number;
  deshabilitado?: boolean;
}

interface DatosDiseno {
  titulo: string;
  idioma: IdiomaPublicacionPartidos;
  partidos: PartidoPublicacion[];
  fondo: string | null;
}

interface ResolucionExportacion {
  ancho: number;
  alto: number;
  escala: number;
  reducida: boolean;
}

interface ResultadoExportacion {
  archivo: Blob;
  ancho: number;
  alto: number;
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

const TIEMPO_MAXIMO_IMAGEN = 15000;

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
    ReactNode
  > = {
    descargar: (
      <>
        <path d="M12 3v12m-5-5 5 5 5-5" />
        <path d="M4 15v5h16v-5" />
      </>
    ),

    ampliar: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5M10.5 7.5v6M7.5 10.5h6" />
      </>
    ),

    reducir: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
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
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m9 9-3 3 3 3M15 9l3 3-3 3" />
      </>
    ),

    imagen: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <circle cx="8" cy="8" r="1.5" />
        <path d="m21 15-5-5L5 21" />
      </>
    ),

    alerta: (
      <>
        <circle cx="12" cy="12" r="9" />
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

function formatearNumero(
  numero: number,
): string {
  return numero.toLocaleString("es-ES");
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

  return nombre || "partidos-cb-andratx";
}

function esperar(
  milisegundos: number,
): Promise<void> {
  return new Promise((resolver) => {
    window.setTimeout(
      resolver,
      milisegundos,
    );
  });
}

function esperarRenderizado(): Promise<void> {
  return new Promise((resolver) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        resolver();
      });
    });
  });
}

// ======================================================
// CALCULAR RESOLUCIÓN
// ======================================================

function calcularResolucionExportacion(
  ancho: number,
  alto: number,
  calidad: CalidadExportacion,
): ResolucionExportacion {
  const escalaSolicitada =
    CALIDADES[calidad];

  const limiteAncho =
    DIMENSION_MAXIMA_CANVAS / ancho;

  const limiteAlto =
    DIMENSION_MAXIMA_CANVAS / alto;

  const limitePixeles = Math.sqrt(
    MAXIMO_PIXELES_CANVAS /
    (ancho * alto),
  );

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
// COMPROBAR CARGA DE UNA IMAGEN
// ======================================================

async function esperarImagen(
  imagen: HTMLImageElement,
  tiempoMaximo = TIEMPO_MAXIMO_IMAGEN,
): Promise<boolean> {
  if (!imagen.complete) {
    await new Promise<void>((resolver) => {
      let temporizador: number;

      function finalizar() {
        window.clearTimeout(temporizador);

        imagen.removeEventListener(
          "load",
          finalizar,
        );

        imagen.removeEventListener(
          "error",
          finalizar,
        );

        resolver();
      }

      temporizador = window.setTimeout(
        finalizar,
        tiempoMaximo,
      );

      imagen.addEventListener(
        "load",
        finalizar,
        { once: true },
      );

      imagen.addEventListener(
        "error",
        finalizar,
        { once: true },
      );

      if (imagen.complete) {
        finalizar();
      }
    });
  }

  if (
    !imagen.complete ||
    imagen.naturalWidth === 0
  ) {
    return false;
  }

  try {
    if (
      typeof imagen.decode === "function"
    ) {
      await imagen.decode();
    }

    return true;
  } catch {
    return false;
  }
}

// ======================================================
// ESPERAR TODAS LAS IMÁGENES DEL DISEÑO
// ======================================================

async function esperarImagenesDiseno(
  elemento: HTMLElement,
): Promise<void> {
  const limite =
    Date.now() +
    TIEMPO_MAXIMO_IMAGEN;

  let firmaAnterior = "";

  let comprobacionesEstables = 0;

  /*
   * El componente gráfico puede sustituir
   * un escudo que ha fallado por otra URL.
   *
   * Volvemos a consultar el DOM hasta que
   * las imágenes dejan de cambiar.
   */

  while (Date.now() < limite) {
    const imagenes = Array.from(
      elemento.querySelectorAll("img"),
    );

    const tiempoRestante = Math.max(
      1,
      limite - Date.now(),
    );

    const resultados = await Promise.all(
      imagenes.map((imagen) =>
        esperarImagen(
          imagen,
          tiempoRestante,
        ),
      ),
    );

    await esperarRenderizado();

    const imagenesActuales = Array.from(
      elemento.querySelectorAll("img"),
    );

    const firmaActual =
      imagenesActuales.map(
        (imagen) =>
          `${imagen.currentSrc || imagen.src}:${imagen.naturalWidth}`,
      ).join("|");

    const todasCargadas =
      resultados.every(Boolean) &&
      imagenesActuales.every(
        (imagen) =>
          imagen.complete &&
          imagen.naturalWidth > 0,
      );

    if (
      todasCargadas &&
      firmaActual === firmaAnterior
    ) {
      comprobacionesEstables++;
    } else {
      comprobacionesEstables = 0;
    }

    if (comprobacionesEstables >= 1) {
      return;
    }

    firmaAnterior = firmaActual;

    await esperar(100);
  }

  const pendientes = Array.from(
    elemento.querySelectorAll("img"),
  ).filter(
    (imagen) =>
      !imagen.complete ||
      imagen.naturalWidth === 0,
  );

  if (pendientes.length > 0) {
    throw new Error(
      `No han terminado de cargar ${pendientes.length} imágenes. Revisa los escudos y vuelve a intentarlo.`,
    );
  }
}

// ======================================================
// COMPROBAR ESCUDOS NO DISPONIBLES
// ======================================================

function obtenerPartidosSinEscudos(
  elemento: HTMLElement,
  partidos: PartidoPublicacion[],
): string[] {
  const tarjetas = Array.from(
    elemento.querySelectorAll("article"),
  );

  const problemas: string[] = [];

  /*
   * Cada tarjeta debe contener dos escudos.
   *
   * En el componente gráfico actual los
   * escudos tienen un alt que comienza
   * por "Escudo de".
   *
   * Si se muestra una inicial en lugar
   * del escudo, no existirá esa imagen.
   */

  tarjetas.forEach(
    (tarjeta, indice) => {
      const partido =
        partidos[indice];

      if (!partido) {
        return;
      }

      const escudos = Array.from(
        tarjeta.querySelectorAll<HTMLImageElement>(
          'img[alt^="Escudo de "]',
        ),
      );

      const escudosCargados =
        escudos.filter(
          (escudo) =>
            escudo.complete &&
            escudo.naturalWidth > 0,
        );

      if (escudosCargados.length < 2) {
        problemas.push(
          `${partido.nombreEquipo} – ${partido.nombreRival}`,
        );
      }
    },
  );

  return problemas;
}

// ======================================================
// CONVERTIR BLOB A BASE64
// ======================================================

function convertirBlobEnDataUrl(
  blob: Blob,
): Promise<string> {
  return new Promise(
    (resolver, rechazar) => {
      const lector =
        new FileReader();

      lector.onload = () => {
        if (
          typeof lector.result === "string"
        ) {
          resolver(lector.result);
        } else {
          rechazar(
            new Error(
              "No se ha podido convertir la imagen.",
            ),
          );
        }
      };

      lector.onerror = () => {
        rechazar(
          new Error(
            "No se ha podido leer el recurso gráfico.",
          ),
        );
      };

      lector.readAsDataURL(blob);
    },
  );
}

// ======================================================
// OBTENER IMAGEN MEDIANTE FETCH
// ======================================================

async function obtenerImagenBase64(
  origen: string,
): Promise<string> {
  if (
    origen.startsWith("data:image/")
  ) {
    return origen;
  }

  const url = new URL(
    origen,
    window.location.origin,
  );

  const mismoOrigen =
    url.origin ===
    window.location.origin;

  /*
   * Las imágenes del endpoint de FBIB
   * necesitan la sesión del administrador.
   *
   * Solo enviamos credenciales cuando
   * el recurso pertenece a nuestro dominio.
   */

  const respuesta = await fetch(
    url.href,
    {
      method: "GET",

      credentials: mismoOrigen
        ? "same-origin"
        : "omit",

      cache: "default",

      signal:
        AbortSignal.timeout(
          TIEMPO_MAXIMO_IMAGEN,
        ),
    },
  );

  if (!respuesta.ok) {
    throw new Error(
      `No se ha podido descargar una imagen (${respuesta.status}): ${url.pathname}`,
    );
  }

  const blob =
    await respuesta.blob();

  if (
    blob.size === 0 ||
    !blob.type.toLowerCase().startsWith("image/")
  ) {
    throw new Error(
      `El recurso recibido no es una imagen válida: ${url.pathname}`,
    );
  }

  return convertirBlobEnDataUrl(blob);
}

// ======================================================
// CONVERTIR IMAGEN YA CARGADA MEDIANTE CANVAS
// ======================================================

function convertirImagenMedianteCanvas(
  imagen: HTMLImageElement,
): string {
  if (
    !imagen.complete ||
    imagen.naturalWidth === 0 ||
    imagen.naturalHeight === 0
  ) {
    throw new Error(
      "La imagen todavía no está disponible.",
    );
  }

  const canvas =
    document.createElement("canvas");

  canvas.width =
    imagen.naturalWidth;

  canvas.height =
    imagen.naturalHeight;

  const contexto =
    canvas.getContext("2d");

  if (!contexto) {
    throw new Error(
      "No se ha podido preparar el lienzo.",
    );
  }

  contexto.drawImage(
    imagen,
    0,
    0,
  );

  /*
   * Si la imagen externa no permite
   * su exportación por CORS, toDataURL
   * lanzará un error.
   */

  const resultado =
    canvas.toDataURL("image/png");

  canvas.width = 0;
  canvas.height = 0;

  return resultado;
}

// ======================================================
// CREAR CONVERSOR CON CACHÉ TEMPORAL
// ======================================================

function crearConversorImagenes() {
  const cache = new Map<
    string,
    Promise<string>
  >();

  function convertir(
    origen: string,
    imagen?: HTMLImageElement,
  ): Promise<string> {
    if (
      origen.startsWith("data:image/")
    ) {
      return Promise.resolve(origen);
    }

    const url = new URL(
      origen,
      window.location.origin,
    ).href;

    const existente =
      cache.get(url);

    if (existente) {
      return existente;
    }

    const promesa = (async () => {
      try {
        return await obtenerImagenBase64(url);
      } catch (error) {
        /*
         * Si fetch falla, intentamos
         * reutilizar la imagen que ya
         * tiene cargada el navegador.
         */

        if (imagen) {
          try {
            return convertirImagenMedianteCanvas(
              imagen,
            );
          } catch {
            // Conservamos el error original.
          }
        }

        throw error;
      }
    })();

    cache.set(
      url,
      promesa,
    );

    return promesa;
  }

  return convertir;
}

// ======================================================
// CONVERTIR IMÁGENES DEL LIENZO A BASE64
// ======================================================

async function incrustarImagenes(
  original: HTMLElement,
  copia: HTMLElement,
  convertir: ReturnType<
    typeof crearConversorImagenes
  >,
): Promise<void> {
  const imagenesOriginales = Array.from(
    original.querySelectorAll("img"),
  );

  const imagenesCopia = Array.from(
    copia.querySelectorAll("img"),
  );

  await Promise.all(
    imagenesCopia.map(
      async (imagen, indice) => {
        const originalImagen =
          imagenesOriginales[indice];

        const origen =
          originalImagen?.currentSrc ||
          originalImagen?.src ||
          imagen.src;

        if (!origen) {
          throw new Error(
            "Se ha encontrado una imagen sin origen.",
          );
        }

        const imagenBase64 =
          await convertir(
            origen,
            originalImagen,
          );

        imagen.removeAttribute("srcset");
        imagen.removeAttribute("sizes");
        imagen.removeAttribute("crossorigin");

        imagen.loading = "eager";

        imagen.src = imagenBase64;

        const cargada =
          await esperarImagen(imagen);

        if (!cargada) {
          throw new Error(
            `No se ha podido incorporar ${imagen.alt || "una imagen"} al PNG.`,
          );
        }
      },
    ),
  );
}

// ======================================================
// EXTRAER URL DE FONDOS CSS
// ======================================================

function obtenerUrlsFondo(
  valor: string,
): {
  coincidencia: string;
  url: string;
}[] {
  const expresion =
    /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g;

  const resultados: {
    coincidencia: string;
    url: string;
  }[] = [];

  for (
    const coincidencia of valor.matchAll(expresion)
  ) {
    const url = (
      coincidencia[1] ??
      coincidencia[2] ??
      coincidencia[3] ??
      ""
    ).trim();

    if (url) {
      resultados.push({
        coincidencia: coincidencia[0],
        url,
      });
    }
  }

  return resultados;
}

// ======================================================
// INCRUSTAR FONDOS CSS
// ======================================================

async function incrustarFondos(
  original: HTMLElement,
  copia: HTMLElement,
  convertir: ReturnType<
    typeof crearConversorImagenes
  >,
): Promise<void> {
  const elementosOriginales = [
    original,

    ...Array.from(
      original.querySelectorAll("*"),
    ),
  ];

  const elementosCopia = [
    copia,

    ...Array.from(
      copia.querySelectorAll("*"),
    ),
  ];

  await Promise.all(
    elementosCopia.map(
      async (elemento, indice) => {
        if (
          !(elemento instanceof HTMLElement)
        ) {
          return;
        }

        const elementoOriginal =
          elementosOriginales[indice];

        if (!elementoOriginal) {
          return;
        }

        const fondo =
          window.getComputedStyle(
            elementoOriginal,
          ).backgroundImage;

        if (
          !fondo ||
          fondo === "none" ||
          !fondo.includes("url(")
        ) {
          return;
        }

        let fondoFinal = fondo;

        const recursos =
          obtenerUrlsFondo(fondo);

        for (const recurso of recursos) {
          const imagenBase64 =
            await convertir(recurso.url);

          fondoFinal =
            fondoFinal.replace(
              recurso.coincidencia,
              `url("${imagenBase64}")`,
            );
        }

        elemento.style.backgroundImage =
          fondoFinal;
      },
    ),
  );
}

// ======================================================
// CREAR COPIA INDEPENDIENTE PARA EXPORTAR
// ======================================================

function crearCopiaExportacion(
  elemento: HTMLElement,
  ancho: number,
  alto: number,
): {
  contenedor: HTMLDivElement;
  copia: HTMLElement;
} {
  const contenedor =
    document.createElement("div");

  Object.assign(
    contenedor.style,
    {
      position: "fixed",

      left: "-30000px",
      top: "0",

      width: `${ancho}px`,
      height: `${alto}px`,

      pointerEvents: "none",

      overflow: "hidden",
    },
  );

  contenedor.setAttribute(
    "aria-hidden",
    "true",
  );

  const copia =
    elemento.cloneNode(true) as HTMLElement;

  Object.assign(
    copia.style,
    {
      width: `${ancho}px`,
      minWidth: `${ancho}px`,
      height: `${alto}px`,

      margin: "0",
      padding: "0",

      transform: "none",

      border: "none",
      borderRadius: "0",

      boxShadow: "none",
    },
  );

  contenedor.appendChild(copia);

  document.body.appendChild(
    contenedor,
  );

  return {
    contenedor,
    copia,
  };
}

// ======================================================
// ESPERAR TIPOGRAFÍAS
// ======================================================

async function esperarFuentes(): Promise<void> {
  if (!("fonts" in document)) {
    return;
  }

  const cargadas = await Promise.race([
    document.fonts.ready.then(
      () => true,
    ),

    esperar(
      TIEMPO_MAXIMO_IMAGEN,
    ).then(
      () => false,
    ),
  ]);

  if (!cargadas) {
    throw new Error(
      "Las tipografías no han terminado de cargar.",
    );
  }
}

// ======================================================
// GENERAR PNG
// ======================================================

async function generarImagenPng(
  elemento: HTMLElement,
  ancho: number,
  alto: number,
  calidad: CalidadExportacion,
  partidos: PartidoPublicacion[],
  alCambiarProgreso: (
    mensaje: string,
  ) => void,
): Promise<ResultadoExportacion | null> {
  alCambiarProgreso(
    "Comprobando los escudos y recursos gráficos...",
  );

  await esperarImagenesDiseno(
    elemento,
  );

  await esperarRenderizado();

  // Comprobar si algún escudo ha terminado
  // mostrando la inicial del equipo.

  const partidosSinEscudos =
    obtenerPartidosSinEscudos(
      elemento,
      partidos,
    );

  if (partidosSinEscudos.length > 0) {
    const listado =
      partidosSinEscudos
        .slice(0, 10)
        .map(
          (partido) => `- ${partido}`,
        )
        .join("\n");

    const restantes =
      partidosSinEscudos.length - 10;

    const mensaje =
      `Hay ${partidosSinEscudos.length} partidos con algún escudo no disponible:\n\n` +
      listado +
      (
        restantes > 0
          ? `\n\nY ${restantes} partidos más.`
          : ""
      ) +
      "\n\n¿Quieres descargar igualmente la publicación?";

    if (!window.confirm(mensaje)) {
      return null;
    }
  }

  alCambiarProgreso(
    "Comprobando tipografías...",
  );

  await esperarFuentes();

  const resolucion =
    calcularResolucionExportacion(
      ancho,
      alto,
      calidad,
    );

  const {
    contenedor,
    copia,
  } = crearCopiaExportacion(
    elemento,
    ancho,
    alto,
  );

  let canvas:
    HTMLCanvasElement | null = null;

  try {
    const convertir =
      crearConversorImagenes();

    alCambiarProgreso(
      "Incorporando escudos a la imagen...",
    );

    await incrustarImagenes(
      elemento,
      copia,
      convertir,
    );

    alCambiarProgreso(
      "Incorporando fondos y decoraciones...",
    );

    await incrustarFondos(
      elemento,
      copia,
      convertir,
    );

    await esperarRenderizado();

    alCambiarProgreso(
      "Generando la publicación PNG...",
    );

    const { toCanvas } =
      await import("html-to-image");

    canvas = await toCanvas(
      copia,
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

        backgroundColor: "#10258b",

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
      canvas.width !== resolucion.ancho ||
      canvas.height !== resolucion.alto
    ) {
      throw new Error(
        "El navegador no ha podido generar las dimensiones solicitadas.",
      );
    }

    const lienzo = canvas;

    const archivo =
      await new Promise<Blob>(
        (resolver, rechazar) => {
          lienzo.toBlob(
            (blob) => {
              if (!blob) {
                rechazar(
                  new Error(
                    "No se ha podido crear el archivo PNG.",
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

      ancho: lienzo.width,

      alto: lienzo.height,
    };
  } finally {
    /*
     * Eliminamos la copia y liberamos
     * el canvas independientemente de
     * si la exportación ha funcionado.
     */

    contenedor.remove();

    if (canvas) {
      canvas.width = 0;
      canvas.height = 0;
    }
  }
}

// ======================================================
// DESCARGAR ARCHIVO
// ======================================================

function descargarArchivo(
  archivo: Blob,
  nombre: string,
): void {
  const url =
    URL.createObjectURL(archivo);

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

interface PropiedadesLienzo
  extends DatosDiseno {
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
    escalaAutomatica,
    setEscalaAutomatica,
  ] = useState(0.35);

  const [
    escalaManual,
    setEscalaManual,
  ] = useState(0.35);

  const [
    modoZoom,
    setModoZoom,
  ] = useState<ModoZoom>(
    "automatico",
  );

  const escala =
    modoZoom === "automatico"
      ? escalaAutomatica
      : escalaManual;

  // Calcular automáticamente la escala
  // según el espacio disponible.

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
  }, []);

  function ampliar() {
    setEscalaManual(
      limitarZoom(
        escala + INCREMENTO_ZOOM,
      ),
    );

    setModoZoom("manual");
  }

  function reducir() {
    setEscalaManual(
      limitarZoom(
        escala - INCREMENTO_ZOOM,
      ),
    );

    setModoZoom("manual");
  }

  function ajustar() {
    setModoZoom(
      "automatico",
    );
  }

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
          {formatearNumero(ANCHO_PUBLICACION)}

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
            : "max-h-[75dvh]"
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

            width: "max-content",

            minWidth: "100%",

            padding:
              MARGEN_PREVISUALIZACION / 2,

            display: "flex",

            justifyContent:
              "center",
          }}
        >
          <div
            style={{
              position: "relative",

              flexShrink: 0,

              width:
                ANCHO_PUBLICACION *
                escala,

              height:
                altura * escala,

              overflow: "hidden",

              backgroundColor:
                "#10258b",

              boxShadow:
                "0 5px 18px rgba(0,0,0,.18)",
            }}
          >
            <div
              style={{
                position: "absolute",

                top: 0,
                left: 0,

                width:
                  ANCHO_PUBLICACION,

                height: altura,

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
// MODAL DE PREVISUALIZACIÓN AMPLIADA
// ======================================================

function ModalPrevisualizacion({
  nombre,
  titulo,
  idioma,
  partidos,
  fondo,
  altura,
  exportando,
  descargaDeshabilitada,
  alCerrar,
  alDescargar,
}: PropiedadesLienzo & {
  nombre: string;

  exportando: boolean;

  descargaDeshabilitada: boolean;

  alCerrar: () => void;

  alDescargar: () => void;
}) {
  const dialogoRef =
    useRef<HTMLDialogElement>(null);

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
            {partidos.length}

            {" partidos · Una única imagen"}
          </p>
        </div>

        <div className="flex items-center gap-2">

          <button
            type="button"
            disabled={
              descargaDeshabilitada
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
  ] = useState<CalidadExportacion>(
    "normal",
  );

  const [
    pantallaCompleta,
    setPantallaCompleta,
  ] = useState(false);

  /*
   * Durante la exportación utilizamos
   * una copia de los datos del proyecto.
   *
   * Así evitamos que una modificación
   * del editor cambie el PNG mientras
   * se está generando.
   */

  const [
    datosExportacion,
    setDatosExportacion,
  ] = useState<DatosDiseno | null>(
    null,
  );

  // ====================================================
  // PARTIDOS VISIBLES
  // ====================================================

  const partidosVisibles =
    useMemo(
      () =>
        [...partidos]
          .filter(
            (partido) =>
              partido.visible &&
              partido.estado !== "descansa",
          )
          .sort(
            (primero, segundo) =>
              primero.orden -
              segundo.orden,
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
  // DATOS DEL LIENZO DE EXPORTACIÓN
  // ====================================================

  const disenoExportacion =
    datosExportacion ?? {
      titulo,
      idioma,
      partidos: partidosVisibles,
      fondo,
    };

  const alturaExportacion =
    calcularAlturaPublicacion(
      disenoExportacion.partidos.length,
    );

  // ====================================================
  // LIMPIAR MENSAJES
  // ====================================================

  useEffect(() => {
    if (
      exportandoRef.current
    ) {
      return;
    }

    setErrorExportacion(null);

    setMensajeExportacion(null);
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

    exportandoRef.current = true;

    setExportando(true);

    setErrorExportacion(null);

    setMensajeExportacion(null);

    setProgresoExportacion(
      "Preparando el diseño...",
    );

    /*
     * Guardamos una instantánea del
     * proyecto antes de exportar.
     */

    const instantanea: DatosDiseno = {
      titulo,

      idioma,

      fondo,

      partidos: structuredClone(
        partidosVisibles,
      ),
    };

    const nombreArchivo =
      `${normalizarNombreArchivo(nombre)}.png`;

    const calidadSeleccionada =
      calidad;

    const alto =
      calcularAlturaPublicacion(
        instantanea.partidos.length,
      );

    try {
      setDatosExportacion(
        instantanea,
      );

      await esperarRenderizado();

      const elemento =
        imagenExportacionRef.current;

      if (!elemento) {
        throw new Error(
          "No se ha podido preparar el lienzo de exportación.",
        );
      }

      const resultado =
        await generarImagenPng(
          elemento,

          ANCHO_PUBLICACION,

          alto,

          calidadSeleccionada,

          instantanea.partidos,

          setProgresoExportacion,
        );

      if (!resultado) {
        setMensajeExportacion(
          "Descarga cancelada para revisar los escudos.",
        );

        return;
      }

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
        "[PUBLICACIONES] Error durante la exportación:",
        error,
      );

      setErrorExportacion(
        error instanceof Error
          ? error.message
          : "No se ha podido generar la publicación PNG.",
      );
    } finally {
      exportandoRef.current = false;

      setExportando(false);

      setDatosExportacion(null);

      setProgresoExportacion(null);
    }
  }

  // ====================================================
  // INTERFAZ
  // ====================================================

  return (
    <section className="min-w-0 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-sm">

      {/* CABECERA */}

      <header className="border-b border-outline-variant/50 p-4 sm:p-5">

        <div className="flex items-start justify-between gap-3">

          <div>
            <h2 className="text-lg font-bold text-on-surface">
              Previsualización
            </h2>

            <p className="mt-1 text-xs text-on-surface-variant">
              El diseño se actualiza al modificar
              los partidos del proyecto.
            </p>
          </div>

          <button
            type="button"
            title="Ampliar previsualización"
            aria-label="Ampliar previsualización"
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

      {/* PREVISUALIZACIÓN */}

      <LienzoPrevisualizacion
        titulo={titulo}
        idioma={idioma}
        partidos={partidosVisibles}
        fondo={fondo}
        altura={altura}
      />

      {/* CONFIGURACIÓN DE EXPORTACIÓN */}

      <div className="space-y-4 border-t border-outline-variant/50 p-4 sm:p-5">

        <div>

          <h3 className="text-sm font-bold text-on-surface">
            Exportar publicación
          </h3>

          <p className="mt-1 text-xs text-on-surface-variant">
            Todos los partidos visibles se
            descargarán en una única imagen.
          </p>
        </div>

        {/* CALIDAD */}

        <fieldset disabled={exportando}>

          <legend className="mb-2 text-xs font-semibold text-on-surface">
            Resolución de exportación
          </legend>

          <div className="grid grid-cols-2 gap-2">

            {(
              [
                {
                  valor: "normal",

                  nombre: "Original",

                  descripcion:
                    "1080 px de ancho",
                },

                {
                  valor: "alta",

                  nombre: "Alta calidad",

                  descripcion:
                    "Hasta 2160 px de ancho",
                },
              ] as const
            ).map((opcion) => (
              <button
                key={opcion.valor}
                type="button"
                aria-pressed={
                  calidad === opcion.valor
                }
                onClick={() =>
                  setCalidad(
                    opcion.valor,
                  )
                }
                className={`rounded-xl border p-3 text-left transition ${
                  calidad === opcion.valor
                    ? "border-primary bg-primary-container/50"
                    : "border-outline-variant bg-surface-container-low"
                }`}
              >
                <div className="flex items-center justify-between gap-2">

                  <span className="text-sm font-bold text-on-surface">
                    {opcion.nombre}
                  </span>

                  {calidad === opcion.valor && (
                    <Icono
                      nombre="check"
                      clase="h-4 w-4 text-primary"
                    />
                  )}
                </div>

                <p className="mt-1 text-[11px] text-on-surface-variant">
                  {opcion.descripcion}
                </p>
              </button>
            ))}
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
                Número de archivos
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
                La resolución se ha ajustado para
                reducir el riesgo de superar los
                límites de memoria del navegador.
                Se mantendrá una única imagen.
              </p>
            </div>
          </div>
        )}

        {/* SIN PARTIDOS */}

        {cantidadPartidos === 0 && (
          <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 text-xs leading-5 text-on-surface-variant">
            Añade o muestra al menos un partido
            para descargar la publicación.
          </div>
        )}

        {/* ERROR */}

        {errorExportacion && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-error/30 bg-error-container p-3 text-on-error-container"
          >
            <Icono
              nombre="alerta"
              clase="mt-0.5 h-4 w-4 shrink-0"
            />

            <div className="min-w-0 flex-1">

              <p className="text-xs font-bold">
                Error de exportación
              </p>

              <p className="mt-1 break-words text-xs leading-5">
                {errorExportacion}
              </p>

              <button
                type="button"
                disabled={
                  descargaDeshabilitada
                }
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

        {/* RESULTADO */}

        {mensajeExportacion && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-primary/20 bg-primary-container/40 p-3"
          >
            <Icono
              nombre="imagen"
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

        {/* DESCARGAR */}

        <button
          type="button"
          disabled={
            descargaDeshabilitada
          }
          onClick={() => {
            void descargarPublicacion();
          }}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-on-primary transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {exportando ? (
            <IndicadorCarga />
          ) : (
            <Icono nombre="descargar" />
          )}

          {exportando
            ? "Generando PNG..."
            : "Descargar publicación PNG"}
        </button>

        <p className="text-center text-[10px] leading-4 text-on-surface-variant">
          El zoom de la previsualización no
          afecta a la calidad de descarga.
          Se comprobarán los recursos gráficos
          antes de generar la imagen.
        </p>
      </div>

      {/* LIENZO DE EXPORTACIÓN */}

      <div
        aria-hidden="true"
        className="pointer-events-none fixed left-[-30000px] top-0"
        style={{
          width:
            ANCHO_PUBLICACION,

          height:
            alturaExportacion,
        }}
      >
        <PaginaPublicacionPartidos
          ref={imagenExportacionRef}

          titulo={
            disenoExportacion.titulo
          }

          idioma={
            disenoExportacion.idioma
          }

          partidos={
            disenoExportacion.partidos
          }

          fondo={
            disenoExportacion.fondo
          }
        />
      </div>

      {/* PREVISUALIZACIÓN AMPLIADA */}

      {pantallaCompleta && (
        <ModalPrevisualizacion
          nombre={nombre}

          titulo={titulo}

          idioma={idioma}

          partidos={partidosVisibles}

          fondo={fondo}

          altura={altura}

          exportando={exportando}

          descargaDeshabilitada={
            descargaDeshabilitada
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
