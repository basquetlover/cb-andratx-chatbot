
import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import TarjetaPromocionPublicacion, {
  ALTO_MINIMO_PROMOCION,
  ALTO_MAXIMO_PROMOCION,
} from "./TarjetaPromocionPublicacion";

import type {
  ConfiguracionPromocionPublicacion,
  DimensionesPublicacionPartidos,
  CampoModificadoPartido,
  IdiomaPublicacionPartidos,
  PartidoPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  titulo: string;
  idioma: IdiomaPublicacionPartidos;
  partidos: PartidoPublicacion[];
  fondo: string | null;
  promocion?: ConfiguracionPromocionPublicacion | null;

  partidosPorImagen?: number;
  paginaActual?: number;
  totalPaginas?: number;
}

interface PropiedadesIcono {
  tamano?: number;
  color?: string;
}

// ======================================================
// DIMENSIONES GENERALES
// ======================================================

export const ANCHO_PUBLICACION = 1080;

export const ALTO_MINIMO_PUBLICACION = 1350;

// La decoración conserva sus dimensiones originales. Solo reservamos
// la altura del título y el escudo, más el margen de seguridad.
const ALTO_CABECERA_DECORATIVA = 274;
const ALTO_CABECERA = 188;
const ALTO_PIE = 132;

const ALTO_PARTIDO = 122;
const SEPARACION_PARTIDOS = 10;

const MARGEN_HORIZONTAL = 16;
const MARGEN_SUPERIOR_PARTIDOS = 24;
const MARGEN_INFERIOR_PARTIDOS = 24;

const ALTO_CONTENIDO_VACIO = 180;

const ANCHO_CATEGORIA = 188;
const ANCHO_INFORMACION = 360;

const TAMANO_ESCUDOS = 78;

// ======================================================
// RECURSOS GRÁFICOS
// ======================================================

const RUTA_IMAGENES = "/img/partidosSemana";

const IMAGENES = {
  fondo: `${RUTA_IMAGENES}/fondo.png`,

  cabecera: `${RUTA_IMAGENES}/cabecera.png`,

  cancelado: `${RUTA_IMAGENES}/cancelado.png`,

  modificado: `${RUTA_IMAGENES}/modificado.png`,

  aplazado: `${RUTA_IMAGENES}/aplazado.png`,

  escudoClub: "/favicon.svg",
} as const;

const ENDPOINT_ESCUDO =
  "/api/panel/publicaciones/partidos/escudo-fbib";

// ======================================================
// COLORES
// ======================================================

const COLORES = {
  azulOscuro: "#032a55",

  azulTexto: "#0f2953",

  azulFondo: "#0d2f96",

  amarillo: "#ffc801",

  amarilloClaro: "#ffdb45",

  blanco: "#ffffff",

  grisTexto: "#405066",

  grisClaro: "#e4e8ef",

  rojo: "#cf172b",

  naranja: "#cf6500",

  azulAplazado: "#0b79c8",
} as const;

// ======================================================
// TIPOGRAFÍAS
// ======================================================

const TIPOGRAFIAS = {
  titular:
    'Impact, "Barlow Condensed", "Arial Narrow", sans-serif',

  categoria:
    '"Barlow Condensed", Impact, "Arial Narrow", sans-serif',

  principal:
    '"Montserrat", Arial, Helvetica, sans-serif',

  secundaria:
    'Arial, Helvetica, sans-serif',

  manuscrita:
    '"Kalam", "Segoe Print", "Comic Sans MS", cursive',
} as const;

// ======================================================
// TRADUCCIONES
// ======================================================

const TEXTOS = {
  ca: {
    tituloPrincipal: "PARTITS",

    tituloSecundario: "DE LA SETMANA",

    cancelado: "CANCEL·LAT",

    modificado: "MODIFICAT",

    aplazado: "APLAÇAT",

    fechaPendiente: "Data pendent",

    horaPendiente: "Hora pendent",

    ubicacionPendiente: "Lloc pendent",

    mensajePie: "Us hi esperam!",

    informacionWeb: "Tota la informació a",

    fuenteDatos: "Dades segons la",

    sinPartidos: "No hi ha partits per mostrar",

    dias: [
      "DG",
      "DL",
      "DT",
      "DC",
      "DJ",
      "DV",
      "DS",
    ],
  },

  es: {
    tituloPrincipal: "PARTIDOS",

    tituloSecundario: "DE LA SEMANA",

    cancelado: "CANCELADO",

    modificado: "MODIFICADO",

    aplazado: "APLAZADO",

    fechaPendiente: "Fecha pendiente",

    horaPendiente: "Hora pendiente",

    ubicacionPendiente: "Lugar pendiente",

    mensajePie: "¡Os esperamos!",

    informacionWeb: "Toda la información en",

    fuenteDatos: "Datos según la",

    sinPartidos: "No hay partidos para mostrar",

    dias: [
      "DOM",
      "LUN",
      "MAR",
      "MIÉ",
      "JUE",
      "VIE",
      "SÁB",
    ],
  },
} as const;

// ======================================================
// CALCULAR ALTURA DE LA PUBLICACIÓN
// ======================================================

export function calcularDimensionesPublicacion(
  cantidadPartidos: number,
  promocion?: ConfiguracionPromocionPublicacion | null,
): DimensionesPublicacionPartidos {
  const cantidad = Number.isFinite(cantidadPartidos)
    ? Math.max(0, Math.floor(cantidadPartidos))
    : 0;

  const altoPartidos = cantidad > 0
    ? cantidad * ALTO_PARTIDO + (cantidad - 1) * SEPARACION_PARTIDOS
    : ALTO_CONTENIDO_VACIO;

  const altoCabecera = ALTO_CABECERA + MARGEN_SUPERIOR_PARTIDOS;
  const altoBase = altoCabecera + altoPartidos + MARGEN_INFERIOR_PARTIDOS + ALTO_PIE;
  const alto = Math.max(ALTO_MINIMO_PUBLICACION, altoBase);

  // La separación entre la última tarjeta y la promoción también consume espacio.
  const espacioDisponiblePromocion = Math.max(0, alto - altoBase - SEPARACION_PARTIDOS);
  const admitePromocion = cantidad > 0 && espacioDisponiblePromocion >= ALTO_MINIMO_PROMOCION;
  const mostrarPromocion = admitePromocion &&
    (promocion?.modo === "auto" || promocion?.modo === "manual") &&
    Boolean(promocion.seleccionada);

  return {
    ancho: ANCHO_PUBLICACION,
    alto,
    altoMinimo: ALTO_MINIMO_PUBLICACION,
    altoCabecera,
    altoPartidos,
    altoPie: ALTO_PIE,
    espacioDisponiblePromocion,
    altoPromocion: mostrarPromocion
      ? Math.min(ALTO_MAXIMO_PROMOCION, espacioDisponiblePromocion)
      : 0,
    admitePromocion,
    mostrarPromocion,
  };
}

// Mantener la firma existente para la previsualización y la descarga.
export function calcularAlturaPublicacion(cantidadPartidos: number): number {
  return calcularDimensionesPublicacion(cantidadPartidos).alto;
}

// ======================================================
// UTILIDADES DE TEXTO
// ======================================================

function normalizarTexto(
  valor: string | null | undefined,
): string {
  return (valor ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function compararTexto(
  valor: string | null | undefined,
): string {
  return normalizarTexto(valor)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function estiloTextoLimitado(
  lineas: number,
): CSSProperties {
  return {
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: lineas,
    overflow: "hidden",
    overflowWrap: "anywhere",
  };
}

function calcularTamanoTexto(
  texto: string,
  tamanoInicial: number,
  tamanoMinimo: number,
  longitudReferencia: number,
): number {
  const longitud =
    normalizarTexto(texto).length;

  if (longitud <= longitudReferencia) {
    return tamanoInicial;
  }

  return Math.max(
    tamanoMinimo,

    Math.round(
      tamanoInicial *
      Math.sqrt(longitudReferencia / longitud),
    ),
  );
}

// ======================================================
// TRADUCIR CATEGORÍAS
// ======================================================

function traducirCategoria(
  valor: string,
  idioma: IdiomaPublicacionPartidos,
): string {
  if (idioma === "es") {
    return valor
      .replace(/\bFemení\b/gi, "Femenino")
      .replace(/\bMasculí\b/gi, "Masculino")
      .replace(/\bMixt\b/gi, "Mixto")
      .replace(/\bIniciació\b/gi, "Iniciación")
      .replace(/\bCadet\b/gi, "Cadete")
      .replace(/\bJúnior\b/gi, "Júnior")
      .replace(/\bSènior\b/gi, "Sénior")
      .replace(/\bVeterans\b/gi, "Veteranos")
      .replace(/\bNivell\b/gi, "Nivel");
  }

  return valor
    .replace(/\bFemenino\b/gi, "Femení")
    .replace(/\bFemenina\b/gi, "Femení")
    .replace(/\bMasculino\b/gi, "Masculí")
    .replace(/\bMasculina\b/gi, "Masculí")
    .replace(/\bMixto\b/gi, "Mixt")
    .replace(/\bIniciación\b/gi, "Iniciació")
    .replace(/\bCadete\b/gi, "Cadet")
    .replace(/\bSénior\b/gi, "Sènior")
    .replace(/\bVeteranos\b/gi, "Veterans")
    .replace(/\bNivel\b/gi, "Nivell");
}

// ======================================================
// FORMATEAR FECHA Y HORA
// ======================================================

function formatearFecha(
  fecha: string | null,
  idioma: IdiomaPublicacionPartidos,
): string {
  if (
    !fecha ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fecha)
  ) {
    return TEXTOS[idioma].fechaPendiente;
  }

  const valor = new Date(
    `${fecha}T12:00:00Z`,
  );

  if (Number.isNaN(valor.getTime())) {
    return TEXTOS[idioma].fechaPendiente;
  }

  const diaSemana =
    TEXTOS[idioma].dias[valor.getUTCDay()];

  const [anyo, mes, dia] = fecha.split("-");

  return `${diaSemana} ${dia}/${mes}/${anyo}`;
}

function formatearHora(
  hora: string | null,
  idioma: IdiomaPublicacionPartidos,
): string {
  return hora
    ? `${hora.slice(0, 5)} h`
    : TEXTOS[idioma].horaPendiente;
}

// ======================================================
// CATEGORÍA, NIVEL Y GRUPO
// ======================================================

function obtenerCategoria(
  partido: PartidoPublicacion,
  idioma: IdiomaPublicacionPartidos,
): string {
  const categoria =
    normalizarTexto(partido.categoria);

  const nombreEquipo =
    normalizarTexto(partido.nombreEquipo);

  const categoriaEsCompeticion =
    /\b(lliga|liga|copa|competicio|competicion)\b/i
      .test(compararTexto(categoria));

  let resultado = categoria;

  /*
   * Compatibilidad con proyectos antiguos
   * que todavía tienen guardada la competición
   * en el campo categoría.
   */

  if (!resultado || categoriaEsCompeticion) {
    const coincidencia = nombreEquipo.match(
      /(?:iniciació|iniciación|escoleta|premini|mini|infantil|cadete|cadet|júnior|junior|sènior|sénior|senior|\+40)(?:\s+(?:femení|femenino|femenina|masculí|masculino|masculina|fem\.?|masc\.?|mixt|mixto))?(?:\s+[A-Z]\b)?/i,
    );

    resultado =
      coincidencia?.[0] ||
      categoria ||
      nombreEquipo ||
      "—";
  }

  return traducirCategoria(
    resultado,
    idioma,
  );
}

function obtenerNivel(
  partido: PartidoPublicacion,
  idioma: IdiomaPublicacionPartidos,
): string {
  const nivel =
    normalizarTexto(partido.nivel);

  if (!nivel) {
    return "";
  }

  if (/^[A-Z]$/i.test(nivel)) {
    return idioma === "ca"
      ? `Nivell ${nivel.toUpperCase()}`
      : `Nivel ${nivel.toUpperCase()}`;
  }

  return traducirCategoria(
    nivel,
    idioma,
  );
}

function obtenerGrupo(
  partido: PartidoPublicacion,
  idioma: IdiomaPublicacionPartidos,
): string {
  const grupo =
    normalizarTexto(partido.grupo);

  if (!grupo) {
    return "";
  }

  const coincidencia = grupo.match(
    /^(?:g\.?|grup|grupo)\s*([a-z0-9]+)$/i,
  );

  if (coincidencia) {
    return idioma === "ca"
      ? `Grup ${coincidencia[1].toUpperCase()}`
      : `Grupo ${coincidencia[1].toUpperCase()}`;
  }

  if (/^[A-Z0-9]+$/i.test(grupo)) {
    return idioma === "ca"
      ? `Grup ${grupo}`
      : `Grupo ${grupo}`;
  }

  return grupo;
}

// ======================================================
// INSTALACIÓN Y DIRECCIÓN
// ======================================================

function obtenerInstalacion(
  partido: PartidoPublicacion,
  idioma: IdiomaPublicacionPartidos,
): string {
  return (
    normalizarTexto(partido.pabellon) ||
    normalizarTexto(partido.campo) ||
    normalizarTexto(partido.localidad) ||
    normalizarTexto(partido.municipio) ||
    TEXTOS[idioma].ubicacionPendiente
  );
}

function obtenerDireccion(
  partido: PartidoPublicacion,
): string {
  const direccion =
    normalizarTexto(partido.direccion);

  const codigoPostal =
    normalizarTexto(partido.codigoPostal);

  const localidadOriginal =
    normalizarTexto(partido.localidad) ||
    normalizarTexto(partido.municipio);

  const localidad =
    localidadOriginal
      .replace(/^\d{5}\s*/, "")
      .trim();

  const instalacion = compararTexto(
    partido.pabellon || partido.campo,
  );

  const partes: string[] = [];

  if (
    direccion &&
    !instalacion.includes(compararTexto(direccion))
  ) {
    partes.push(direccion);
  }

  const direccionNormalizada =
    compararTexto(direccion);

  const incluirCodigoPostal =
    codigoPostal &&
    !direccionNormalizada.includes(codigoPostal);

  const incluirLocalidad =
    localidad &&
    !direccionNormalizada.includes(
      compararTexto(localidad),
    ) &&
    !instalacion.includes(
      compararTexto(localidad),
    );

  const localidadCompleta = [
    incluirCodigoPostal ? codigoPostal : "",

    incluirLocalidad ? localidad : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (localidadCompleta) {
    partes.push(localidadCompleta);
  }

  return partes.join(", ");
}

// ======================================================
// CAMPOS MODIFICADOS
// ======================================================

function campoModificado(
  partido: PartidoPublicacion,
  ...campos: CampoModificadoPartido[]
): boolean {
  if (
    partido.estado !== "modificado" ||
    partido.mostrarMarcaEstado === false
  ) {
    return false;
  }

  return campos.some(
    (campo) =>
      partido.camposModificados?.includes(campo) ??
      false,
  );
}

function colorCampo(
  partido: PartidoPublicacion,
  colorPredeterminado: string,
  ...campos: CampoModificadoPartido[]
): string {
  return campoModificado(partido, ...campos)
    ? COLORES.naranja
    : colorPredeterminado;
}

// ======================================================
// NORMALIZAR ESCUDOS
// ======================================================

function crearUrlEscudoFbib(
  rivalFbibId: string | null | undefined,
): string | null {
  const identificador =
    normalizarTexto(rivalFbibId);

  if (
    !identificador ||
    !/^[A-Za-z0-9_-]+$/.test(identificador)
  ) {
    return null;
  }

  return (
    `${ENDPOINT_ESCUDO}?` +
    new URLSearchParams({
      equipoFbibId: identificador,
    }).toString()
  );
}

function normalizarUrlEscudo(
  valor: string | null | undefined,
): string | null {
  const url = normalizarTexto(valor);

  if (!url) {
    return null;
  }

  /*
   * Compatibilidad con URLs guardadas
   * antes de corregir el endpoint.
   */

  if (url.includes(ENDPOINT_ESCUDO)) {
    try {
      const analizada = new URL(
        url,
        "https://cbandratx.es",
      );

      const identificador =
        analizada.searchParams.get("equipoFbibId") ||
        analizada.searchParams.get("idEquipo");

      return crearUrlEscudoFbib(identificador);
    } catch {
      return null;
    }
  }

  if (url.startsWith("http://")) {
    return url.replace(
      /^http:\/\//,
      "https://",
    );
  }

  if (
    url.startsWith("https://") ||
    url.startsWith("data:image/") ||
    (url.startsWith("/") && !url.startsWith("//"))
  ) {
    return url;
  }

  return null;
}

function obtenerEscudosRival(
  partido: PartidoPublicacion,
): string[] {
  const escudoAlternativo =
    partido.local === false
      ? partido.escudoEquipoLocal
      : partido.escudoEquipoVisitante;

  const candidatos = [
    normalizarUrlEscudo(
      partido.logoRival,
    ),

    normalizarUrlEscudo(
      escudoAlternativo,
    ),

    crearUrlEscudoFbib(
      partido.rivalFbibId,
    ),
  ].filter(
    (url): url is string =>
      Boolean(url),
  );

  return [...new Set(candidatos)];
}

// ======================================================
// CAPA DE IMAGEN
// ======================================================

function CapaImagen({
  src,
  estilo,
  alt = "",
}: {
  src: string;
  estilo?: CSSProperties;
  alt?: string;
}) {
  const [error, setError] =
    useState(false);

  if (error) {
    return null;
  }

  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      loading="eager"
      onError={() => setError(true)}
      style={{
        display: "block",
        pointerEvents: "none",
        userSelect: "none",
        ...estilo,
      }}
    />
  );
}

// ======================================================
// ICONOS
// ======================================================

function IconoBase({
  tamano = 20,
  color = COLORES.azulOscuro,
  children,
}: PropiedadesIcono & {
  children: ReactNode;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        width: tamano,
        height: tamano,
        flexShrink: 0,
        display: "block",
      }}
    >
      {children}
    </svg>
  );
}

function IconoCalendario(
  propiedades: PropiedadesIcono,
) {
  return (
    <IconoBase {...propiedades}>
      <rect
        x="3"
        y="5"
        width="18"
        height="16"
        rx="2"
      />

      <path d="M16 3v4M8 3v4M3 10h18" />

      <path d="M8 14h2M14 14h2" />
    </IconoBase>
  );
}

function IconoReloj(
  propiedades: PropiedadesIcono,
) {
  return (
    <IconoBase {...propiedades}>
      <circle cx="12" cy="12" r="9" />

      <path d="M12 7v5l3 2" />
    </IconoBase>
  );
}

function IconoUbicacion(
  propiedades: PropiedadesIcono,
) {
  return (
    <IconoBase {...propiedades}>
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />

      <circle cx="12" cy="10" r="2.5" />
    </IconoBase>
  );
}

// ======================================================
// FONDO GENERAL
// ======================================================

function FondoPublicacion({
  fondo,
  altura,
}: {
  fondo: string | null;
  altura: number;
}) {
  const imagenFondo =
    fondo &&
    fondo !== "/img/fondo.png"
      ? fondo
      : IMAGENES.fondo;

  /*
   * El fondo original tiene aproximadamente
   * una proporción de 935 × 1683.
   *
   * En publicaciones largas utilizamos
   * bloques invertidos verticalmente para
   * reducir los cortes de la textura.
   */

  const altoBloque = 1944;

  const cantidadBloques = Math.max(
    1,
    Math.ceil(altura / altoBloque),
  );

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        inset: 0,
        zIndex: 0,
        overflow: "hidden",
        backgroundColor: COLORES.azulFondo,
      }}
    >
      {Array.from({
        length: cantidadBloques,
      }).map((_, indice) => (
        <div
          key={indice}
          style={{
            position: "absolute",

            top: indice * altoBloque,

            left: 0,

            width: ANCHO_PUBLICACION,

            height: altoBloque,

            backgroundImage:
              `url("${imagenFondo}")`,

            backgroundSize:
              "100% 100%",

            backgroundPosition:
              "center",

            backgroundRepeat:
              "no-repeat",

            transform:
              indice % 2 === 1
                ? "scaleY(-1)"
                : "none",
          }}
        />
      ))}

      <div
        style={{
          position: "absolute",

          inset: 0,

          background:
            "linear-gradient(180deg, rgba(2,18,70,0.03) 0%, rgba(2,18,70,0.1) 50%, rgba(2,18,70,0.18) 100%)",
        }}
      />
    </div>
  );
}

// ======================================================
// CABECERA
// ======================================================

function CabeceraPublicacion({ titulo, idioma }: { titulo: string; idioma: IdiomaPublicacionPartidos }) {
  const textos = TEXTOS[idioma];
  const personalizado = normalizarTexto(titulo).toUpperCase();
  const normal = !personalizado || ["PARTIDOS DE LA SEMANA", "PARTITS DE LA SETMANA"].includes(personalizado);
  return (
    <header style={{ position: "absolute", top: 0, left: 0, width: ANCHO_PUBLICACION, height: ALTO_CABECERA_DECORATIVA, overflow: "hidden", zIndex: 0, pointerEvents: "none" }}>
      <CapaImagen src={IMAGENES.cabecera} estilo={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center top", zIndex: 1 }} />
      <div style={{ position: "absolute", top: 18, left: 24, width: 156, height: 156, zIndex: 4, filter: "drop-shadow(0 3px 6px rgba(0,0,0,.22))" }}>
        <EscudoEquipo urls={[IMAGENES.escudoClub]} nombre="Club Bàsquet Andratx" tamano={156} />
      </div>
      <div style={{ position: "absolute", top: 18, left: 260, width: 520, height: 160, zIndex: 5, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", transform: "rotate(-2deg)", fontFamily: TIPOGRAFIAS.titular, fontStyle: "italic", fontWeight: 900, textTransform: "uppercase" }}>
        <div style={{ width: "100%", color: COLORES.blanco, fontSize: normal ? (idioma === "es" ? 88 : 94) : calcularTamanoTexto(personalizado, 80, 34, 12), lineHeight: .96, letterSpacing: .3, textShadow: "0 3px 3px rgba(0,0,0,.18)", ...estiloTextoLimitado(normal ? 1 : 3) }}>{normal ? textos.tituloPrincipal : personalizado}</div>
        {normal && <div style={{ width: "100%", marginTop: 6, color: COLORES.amarillo, fontSize: 56, lineHeight: 1.01, whiteSpace: "nowrap", textShadow: "0 2px 2px rgba(0,0,0,.1)" }}>{textos.tituloSecundario}</div>}
      </div>
    </header>
  );
}

// ======================================================
// ESCUDOS Y ALTERNATIVA GRÁFICA
// ======================================================

const TIEMPO_MAXIMO_ESCUDO = 4000;

function obtenerInicialClub(nombre: string): string {
  const limpio = normalizarTexto(nombre);

  // Evitar que todos los clubes con el prefijo CB tengan la misma inicial.
  const sinPrefijo = limpio.replace(
    /^(?:club\s+(?:de\s+)?(?:b[aàá]squet|baloncesto)|(?:c\s*\.?\s*b\.?|b\s*\.?\s*c\.?))[\s.:–—-]+/iu,
    "",
  ).trim();

  return ((sinPrefijo || limpio).match(/\p{L}/u)?.[0] ?? "?")
    .toLocaleUpperCase("es");
}

function EscudoEquipo({
  urls,
  nombre,
  tamano = TAMANO_ESCUDOS,
}: {
  urls: string[];
  nombre: string;
  tamano?: number;
}) {
  const [estado, setEstado] = useState({ indice: 0, cargada: false });
  const imagenRef = useRef<HTMLImageElement>(null);

  const indice = estado.indice;
  const url = urls[indice] ?? null;
  const cargada = Boolean(url) && estado.cargada;
  const inicial = obtenerInicialClub(nombre);
  const tamanoAlternativo = Math.round(tamano * 64 / TAMANO_ESCUDOS);

  // Si una imagen tarda demasiado, probar la siguiente URL. Si no queda
  // ninguna, conservar la inicial. Con un máximo de tres URLs, el límite
  // habitual es de 12 segundos, inferior al de la exportación del cartel.
  useEffect(() => {
    if (!url || cargada) return;

    function comprobarImagen() {
      const imagen = imagenRef.current;
      setEstado(actual => {
        if (actual.indice !== indice || actual.cargada) return actual;
        if (imagen?.complete && imagen.naturalWidth > 0 && imagen.naturalHeight > 0) {
          return { indice, cargada: true };
        }
        return { indice: indice + 1, cargada: false };
      });
    }

    // También cubre imágenes que ya terminaron de cargar desde la caché.
    if (imagenRef.current?.complete) {
      comprobarImagen();
      return;
    }

    const temporizador = window.setTimeout(comprobarImagen, TIEMPO_MAXIMO_ESCUDO);
    return () => window.clearTimeout(temporizador);
  }, [url, indice, cargada]);

  return (
    <div
      data-escudo-equipo="true"
      style={{
        position: "relative",
        width: tamano,
        height: tamano,
        flexShrink: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      {/* La inicial aparece desde el primer momento, incluso durante la carga. */}
      <div
        role="img"
        aria-label={`Inicial de ${nombre}`}
        aria-hidden={cargada}
        data-escudo-alternativo="true"
        style={{
          width: tamanoAlternativo,
          height: tamanoAlternativo,
          borderRadius: Math.round(tamanoAlternativo * 9 / 64),
          backgroundColor: "#edf0f4",
          color: COLORES.azulOscuro,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: TIPOGRAFIAS.principal,
          fontSize: Math.round(tamano * 30 / TAMANO_ESCUDOS),
          fontWeight: 900,
          lineHeight: 1,
          visibility: cargada ? "hidden" : "visible",
        }}
      >
        {inicial}
      </div>

      {url && (
        <img
          key={url}
          ref={imagenRef}
          src={url}
          alt={`Escudo de ${nombre}`}
          aria-hidden={!cargada}
          loading="eager"
          draggable={false}
          onLoad={evento => {
            const imagen = evento.currentTarget;
            const valida = imagen.naturalWidth > 0 && imagen.naturalHeight > 0;
            setEstado(actual => actual.indice !== indice
              ? actual
              : valida
                ? { indice, cargada: true }
                : { indice: indice + 1, cargada: false });
          }}
          onError={evento => {
            // Ocultar inmediatamente el elemento roto, sin esperar al render.
            evento.currentTarget.style.visibility = "hidden";
            setEstado(actual => actual.indice === indice
              ? { indice: indice + 1, cargada: false }
              : actual);
          }}
          style={{
            position: "absolute",
            inset: 0,
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "contain",
            // No mostrar ni el icono roto ni el texto alt durante la carga.
            visibility: cargada ? "visible" : "hidden",
          }}
        />
      )}
    </div>
  );
}

// ======================================================
// EQUIPO DENTRO DE LA TARJETA
// ======================================================

function EquipoPartido({
  nombre,
  escudos,
  modificado = false,
}: {
  nombre: string;
  escudos: string[];
  modificado?: boolean;
}) {
  const nombreEquipo =
    normalizarTexto(nombre) || "—";

  return (
    <div
      style={{
        minWidth: 0,

        width: "100%",

        height: "100%",

        padding: "8px 4px 6px",

        boxSizing: "border-box",

        display: "flex",

        flexDirection: "column",

        alignItems: "center",

        justifyContent: "center",

        gap: 4,

        textAlign: "center",
      }}
    >
      <EscudoEquipo
        key={escudos.join("|")}
        urls={escudos}
        nombre={nombreEquipo}
      />

      <div
        style={{
          width: "100%",

          minWidth: 0,

          minHeight: 24,

          display: "flex",

          justifyContent: "center",

          alignItems: "center",
        }}
      >
        <span
          style={{
            color: modificado
              ? COLORES.naranja
              : COLORES.azulTexto,

            fontFamily:
              TIPOGRAFIAS.principal,

            fontSize:
              calcularTamanoTexto(
                nombreEquipo,
                15,
                11,
                24,
              ),

            fontWeight: 900,

            lineHeight: 1.06,

            textTransform: "uppercase",

            letterSpacing: 0.1,

            ...estiloTextoLimitado(2),
          }}
        >
          {nombreEquipo}
        </span>
      </div>
    </div>
  );
}

// ======================================================
// BLOQUE AMARILLO DE CATEGORÍA
// ======================================================

function CategoriaPartido({ partido, idioma }: { partido: PartidoPublicacion; idioma: IdiomaPublicacionPartidos }) {
  const categoria = obtenerCategoria(partido, idioma);
  const nivel = obtenerNivel(partido, idioma);
  const grupo = obtenerGrupo(partido, idioma);
  const secundario = nivel || normalizarTexto(partido.competicion);
  return (
    <div style={{ position: "relative", width: "100%", height: "100%", minWidth: 0, padding: "11px 14px", boxSizing: "border-box", overflow: "hidden", backgroundColor: COLORES.amarillo, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start" }}>
      <div aria-hidden="true" style={{ position: "absolute", top: 0, bottom: 0, right: -24, width: 52, backgroundColor: "rgba(255,255,255,.14)", transform: "skewX(-18deg)" }} />
      <div style={{ position: "relative", zIndex: 1, width: "100%", color: colorCampo(partido, COLORES.azulOscuro, "categoria"), fontFamily: TIPOGRAFIAS.categoria, fontSize: calcularTamanoTexto(categoria, 28, 18, 16), fontWeight: 900, lineHeight: .96, textTransform: "uppercase", ...estiloTextoLimitado(3) }}>{categoria}</div>
      {secundario && <div style={{ position: "relative", zIndex: 1, marginTop: 6, color: colorCampo(partido, COLORES.azulOscuro, nivel ? "nivel" : "competicion"), fontFamily: TIPOGRAFIAS.principal, fontSize: calcularTamanoTexto(secundario, 13, 10, 18), fontWeight: 800, lineHeight: 1.08, ...estiloTextoLimitado(1) }}>{secundario}</div>}
      {grupo && compararTexto(grupo) !== compararTexto(secundario) && <div style={{ position: "relative", zIndex: 1, marginTop: 2, color: colorCampo(partido, COLORES.azulOscuro, "grupo"), fontFamily: TIPOGRAFIAS.principal, fontSize: 11, fontWeight: 700, lineHeight: 1.05, ...estiloTextoLimitado(1) }}>{grupo}</div>}
    </div>
  );
}

function DatoPartido({
  icono,
  children,
  estilo,
}: {
  icono?: ReactNode;
  children: ReactNode;
  estilo?: CSSProperties;
}) {
  return (
    <div
      style={{
        minWidth: 0,

        display: "flex",

        alignItems: "center",

        gap: 7,

        ...estilo,
      }}
    >
      {icono}

      {children}
    </div>
  );
}

// ======================================================
// BLOQUE DERECHO DE INFORMACIÓN
// ======================================================

function InformacionPartido({ partido, idioma }: { partido: PartidoPublicacion; idioma: IdiomaPublicacionPartidos }) {
  const fecha = formatearFecha(partido.fecha, idioma);
  const hora = formatearHora(partido.hora, idioma);
  const instalacion = obtenerInstalacion(partido, idioma);
  const direccion = obtenerDireccion(partido);
  const equipacion = normalizarTexto(partido.equipacion);
  const cFecha = colorCampo(partido, COLORES.azulTexto, "fecha");
  const cHora = colorCampo(partido, COLORES.azulTexto, "hora");
  // El nombre de la instalación y la dirección se resaltan por separado.
  // Si no conocemos la instalación, la localidad ocupa su lugar.
  const tieneInstalacion = Boolean(
    normalizarTexto(partido.pabellon) || normalizarTexto(partido.campo),
  );
  const cLugar = tieneInstalacion
    ? colorCampo(partido, COLORES.azulTexto, "campo", "pabellon")
    : colorCampo(partido, COLORES.azulTexto, "municipio", "localidad");
  const cDir = colorCampo(partido, COLORES.grisTexto, "direccion", "codigoPostal", "localidad", "municipio");
  return (
    <div style={{ position: "relative", minWidth: 0, height: "100%", padding: "10px 14px", boxSizing: "border-box", borderLeft: `1px solid ${COLORES.grisClaro}`, backgroundColor: COLORES.blanco, display: "flex", flexDirection: "column", justifyContent: "center", gap: 5, overflow: "hidden" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0 }}>
        <DatoPartido icono={<IconoCalendario tamano={17} color={cFecha} />}><span style={{ color: cFecha, fontFamily: TIPOGRAFIAS.principal, fontSize: calcularTamanoTexto(fecha, 15, 12, 15), fontWeight: 900, lineHeight: 1, whiteSpace: "nowrap" }}>{fecha}</span></DatoPartido>
        {equipacion && <span style={{ display: "inline-flex", alignItems: "center", minHeight: 22, padding: "2px 8px", borderRadius: 999, backgroundColor: "#eef2f8", color: colorCampo(partido, COLORES.azulTexto, "equipacion"), fontSize: 12, fontWeight: 900, lineHeight: 1, whiteSpace: "nowrap" }}>{equipacion}</span>}
      </div>
      <DatoPartido icono={<IconoReloj tamano={17} color={cHora} />}><span style={{ color: cHora, fontFamily: TIPOGRAFIAS.principal, fontSize: calcularTamanoTexto(hora, 23, 16, 10), fontWeight: 900, lineHeight: 1.03, letterSpacing: -.2 }}>{hora}</span></DatoPartido>
      <DatoPartido icono={<IconoUbicacion tamano={17} color={cLugar} />} estilo={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ color: cLugar, fontFamily: TIPOGRAFIAS.secundaria, fontSize: calcularTamanoTexto(instalacion, 13, 10, 30), fontWeight: 800, lineHeight: 1.08, textTransform: "uppercase", ...estiloTextoLimitado(2) }}>{instalacion}</div>
          {direccion && <div style={{ marginTop: 3, color: cDir, fontFamily: TIPOGRAFIAS.secundaria, fontSize: calcularTamanoTexto(direccion, 10, 9, 45), fontWeight: 700, lineHeight: 1.08, ...estiloTextoLimitado(2) }}>{direccion}</div>}
        </div>
      </DatoPartido>
    </div>
  );
}

function SelloEstado({
  partido,
  idioma,
}: {
  partido: PartidoPublicacion;
  idioma: IdiomaPublicacionPartidos;
}) {
  const [errorImagen, setErrorImagen] =
    useState(false);

  const estado = partido.estado;

  if (
    estado === "partido" ||
    estado === "descansa" ||
    partido.mostrarMarcaEstado === false
  ) {
    return null;
  }

  const configuracion = {
    cancelado: {
      imagen: IMAGENES.cancelado,
      color: COLORES.rojo,
      texto: TEXTOS[idioma].cancelado,
    },

    modificado: {
      imagen: IMAGENES.modificado,
      color: COLORES.naranja,
      texto: TEXTOS[idioma].modificado,
    },

    aplazado: {
      imagen: IMAGENES.aplazado,
      color: COLORES.azulAplazado,
      texto: TEXTOS[idioma].aplazado,
    },
  }[estado];


  return (
    <div
      aria-label={configuracion.texto}
      style={{
        position: "absolute",

        left:
          ANCHO_CATEGORIA +
          (
            ANCHO_PUBLICACION -
            MARGEN_HORIZONTAL * 2 -
            ANCHO_CATEGORIA -
            ANCHO_INFORMACION
          ) / 2,

        top: "50%",

        width: 314,

        height: 102,

        transform:
          "translate(-50%, -50%)",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        pointerEvents: "none",

        zIndex: 10,
      }}
    >
      {idioma === "es" && !errorImagen ? (
        <img
          src={configuracion.imagen}
          alt={configuracion.texto}
          draggable={false}
          loading="eager"
          onError={() =>
            setErrorImagen(true)
          }
          style={{
            width: "100%",

            height: "100%",

            objectFit: "contain",

            display: "block",
          }}
        />
      ) : (
        <div
          style={{
            padding: "9px 18px",

            border:
              `5px solid ${configuracion.color}`,

            borderRadius: 6,

            backgroundColor:
              "rgba(255,255,255,.94)",

            color:
              configuracion.color,

            fontFamily:
              TIPOGRAFIAS.titular,

            fontWeight: 900,

            fontSize: 34,

            lineHeight: 1,

            letterSpacing: 1,

            transform:
              "rotate(-12deg)",

            whiteSpace: "nowrap",

            boxShadow:
              `inset 0 0 0 2px ${configuracion.color}`,
          }}
        >
          {configuracion.texto}
        </div>
      )}
    </div>
  );
}

// ======================================================
// TARJETA COMPLETA DE PARTIDO
// ======================================================

function TarjetaPartido({
  partido,
  idioma,
}: {
  partido: PartidoPublicacion;
  idioma: IdiomaPublicacionPartidos;
}) {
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

  const escudosClub = [
    IMAGENES.escudoClub,
  ];

  const escudosRival =
    obtenerEscudosRival(partido);

  const escudosLocal =
    esLocal
      ? escudosClub
      : escudosRival;

  const escudosVisitante =
    esLocal
      ? escudosRival
      : escudosClub;

  const nombreLocalModificado =
    campoModificado(
      partido,
      esLocal
        ? "nombreEquipo"
        : "nombreRival",
      "local",
    );

  const nombreVisitanteModificado =
    campoModificado(
      partido,
      esLocal
        ? "nombreRival"
        : "nombreEquipo",
      "local",
    );

  return (
    <article
      style={{
        position: "relative",

        width: "100%",

        height: ALTO_PARTIDO,

        display: "grid",

        gridTemplateColumns:
          `${ANCHO_CATEGORIA}px minmax(0, 1fr) ${ANCHO_INFORMACION}px`,

        flexShrink: 0,

        borderRadius: 13,

        boxSizing: "border-box",

        backgroundColor:
          COLORES.blanco,

        boxShadow:
          "0 3px 7px rgba(0,0,0,.16)",

        overflow: "hidden",
      }}
    >
      {/* CATEGORÍA */}

      <CategoriaPartido
        partido={partido}
        idioma={idioma}
      />

      {/* ENFRENTAMIENTO */}

      <div
        style={{
          position: "relative",

          width: "100%",

          height: "100%",

          minWidth: 0,

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1fr) 42px minmax(0,1fr)",

          alignItems: "center",

          padding: "0 8px",

          boxSizing: "border-box",
        }}
      >
        <EquipoPartido
          nombre={nombreLocal}
          escudos={escudosLocal}
          modificado={
            nombreLocalModificado
          }
        />

        {/* VS */}

        <div
          style={{
            width: "100%",

            height: "100%",

            display: "flex",

            alignItems: "center",

            justifyContent: "center",

            color:
              COLORES.azulOscuro,

            fontFamily:
              TIPOGRAFIAS.titular,

            fontSize: 30,

            fontWeight: 900,

            fontStyle: "italic",

            lineHeight: 1,

            letterSpacing: -0.6,
          }}
        >
          VS
        </div>

        <EquipoPartido
          nombre={nombreVisitante}
          escudos={escudosVisitante}
          modificado={
            nombreVisitanteModificado
          }
        />
      </div>

      {/* INFORMACIÓN */}

      <InformacionPartido
        partido={partido}
        idioma={idioma}
      />

      {/* SELLO */}

      <SelloEstado
        key={`${partido.id}-${partido.estado}-${idioma}`}
        partido={partido}
        idioma={idioma}
      />
    </article>
  );
}

// ======================================================
// DECORACIÓN INFERIOR
// ======================================================

function PiePublicacion({ idioma }: { idioma: IdiomaPublicacionPartidos }) {
  const textos = TEXTOS[idioma];
  const estiloHashtag: CSSProperties = {
    position: "absolute", bottom: 16, zIndex: 2,
    color: COLORES.amarillo, fontFamily: TIPOGRAFIAS.principal,
    fontSize: 22, fontWeight: 800, fontStyle: "normal",
    lineHeight: 1.15, letterSpacing: .15,
    textShadow: "0 2px 3px rgba(0,0,0,.65)", whiteSpace: "nowrap",
  };
  return (
    <footer style={{ position: "relative", width: ANCHO_PUBLICACION, height: ALTO_PIE, flexShrink: 0, overflow: "hidden", backgroundColor: "transparent" }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(3,25,86,.32) 0%, rgba(3,25,86,.85) 45%, rgba(3,25,86,.93) 100%)", zIndex: 1 }} />
      <div style={{ position: "absolute", top: 4, left: 0, width: "100%", zIndex: 2, color: COLORES.amarillo, fontFamily: TIPOGRAFIAS.manuscrita, fontSize: 44, fontWeight: 800, fontStyle: "italic", lineHeight: 1.1, textAlign: "center", textShadow: "0 2px 4px rgba(0,0,0,.35)", transform: "rotate(-2deg)", whiteSpace: "nowrap" }}>{textos.mensajePie}</div>
      <div style={{ position: "absolute", top: 76, left: 0, width: "100%", zIndex: 2, color: COLORES.blanco, fontFamily: TIPOGRAFIAS.principal, fontSize: 18, fontWeight: 700, textAlign: "center", lineHeight: 1.2, textShadow: "0 1px 3px rgba(0,0,0,.5)" }}>{textos.informacionWeb}{" "}<span style={{ color: COLORES.amarillo, fontWeight: 900 }}>cbandratx.es</span></div>
      <div style={{ position: "absolute", top: 100, left: 0, width: "100%", height: 22, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, color: COLORES.grisClaro, fontFamily: TIPOGRAFIAS.principal, fontSize: 14, fontWeight: 500, lineHeight: 1.2, textShadow: "0 1px 3px rgba(0,0,0,.5)", whiteSpace: "nowrap" }}>
        <span>{textos.fuenteDatos}</span>
        <CapaImagen src="/img/logo-fbib-footer.svg" estilo={{ width: 35, height: 20, flexShrink: 0, objectFit: "contain" }} />
        <span></span>
      </div>
      <div style={{ ...estiloHashtag, left: 22 }}>#sentimentblaugroc</div>
      <div style={{ ...estiloHashtag, right: 22, textAlign: "right" }}>#fentbasquetdesde1985</div>
    </footer>
  );
}

function ContenidoVacio({
  idioma,
}: {
  idioma: IdiomaPublicacionPartidos;
}) {
  return (
    <div
      style={{
        width: "100%",

        height:
          ALTO_CONTENIDO_VACIO,

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        boxSizing: "border-box",

        borderRadius: 13,

        border:
          "2px dashed rgba(255,255,255,.35)",

        color:
          COLORES.blanco,

        fontFamily:
          TIPOGRAFIAS.principal,

        fontSize: 28,

        fontWeight: 700,

        textAlign: "center",
      }}
    >
      {TEXTOS[idioma].sinPartidos}
    </div>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

const PaginaPublicacionPartidos =
  forwardRef<HTMLDivElement, Propiedades>(
    function PaginaPublicacionPartidos(
      {
        titulo,
        idioma,
        partidos,
        fondo,
        promocion,
      },
      referencia,
    ) {
      const partidosVisibles =
        [...(Array.isArray(partidos) ? partidos : [])]
          .filter(
            (partido) =>
              partido.visible &&
              partido.estado !== "descansa",
          )
          .sort(
            (primero, segundo) =>
              primero.orden -
              segundo.orden,
          );

      const dimensiones = calcularDimensionesPublicacion(
        partidosVisibles.length,
        promocion,
      );
      const altura = dimensiones.alto;
      const promocionSeleccionada = promocion?.seleccionada ?? null;

      return (
        <div
          ref={referencia}
          data-publicacion-partidos="true"
          data-ancho={ANCHO_PUBLICACION}
          data-altura={altura}
          data-admite-promocion={dimensiones.admitePromocion}
          data-mostrar-promocion={dimensiones.mostrarPromocion}
          data-total-partidos={
            partidosVisibles.length
          }
          style={{
            position: "relative",

            isolation: "isolate",

            width:
              ANCHO_PUBLICACION,

            minWidth:
              ANCHO_PUBLICACION,

            height: altura,

            boxSizing: "border-box",

            margin: 0,

            padding: 0,

            overflow: "hidden",

            backgroundColor:
              COLORES.azulFondo,

            color:
              COLORES.azulOscuro,

            fontFamily:
              TIPOGRAFIAS.principal,

            fontWeight: 600,

            textAlign: "left",

            direction: "ltr",
          }}
        >
          {/* FONDO GENERAL */}

          <FondoPublicacion
            fondo={fondo}
            altura={altura}
          />

          {/* CONTENIDO */}

          <div
            style={{
              position: "relative",

              zIndex: 1,

              width: "100%",

              height: "100%",

              display: "flex",

              flexDirection: "column",
            }}
          >
            {/* CABECERA */}

            <CabeceraPublicacion
              titulo={titulo}
              idioma={idioma}
            />

            {/* PARTIDOS */}

            <main
              style={{
                position: "relative",

                display: "flex",

                flexDirection: "column",

                width: "100%",

                boxSizing: "border-box",

                zIndex: 1,

                paddingTop:
                  dimensiones.altoCabecera,

                paddingBottom:
                  MARGEN_INFERIOR_PARTIDOS,

                paddingLeft:
                  MARGEN_HORIZONTAL,

                paddingRight:
                  MARGEN_HORIZONTAL,

                gap:
                  SEPARACION_PARTIDOS,

                flexShrink: 0,
              }}
            >
              {partidosVisibles.length > 0 ? (
                partidosVisibles.map(
                  (partido) => (
                    <TarjetaPartido
                      key={partido.id}
                      partido={partido}
                      idioma={idioma}
                    />
                  ),
                )
              ) : (
                <ContenidoVacio
                  idioma={idioma}
                />
              )}
              {dimensiones.mostrarPromocion && promocionSeleccionada && (
                <TarjetaPromocionPublicacion
                  promocion={promocionSeleccionada}
                  idioma={idioma}
                  altura={dimensiones.altoPromocion}
                />
              )}
            </main>

            {/* Absorbe el espacio restante y mantiene el pie abajo. */}
            <div aria-hidden="true" style={{ flex: "1 0 0px" }} />

            {/* PIE */}

            <PiePublicacion
              idioma={idioma}
            />
          </div>
        </div>
      );
    },
  );

PaginaPublicacionPartidos.displayName =
  "PaginaPublicacionPartidos";

export default PaginaPublicacionPartidos;
