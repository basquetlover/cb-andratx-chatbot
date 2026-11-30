
import {
  forwardRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type {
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

  // Compatibilidad temporal con la previsualización.

  partidosPorImagen?: number;

  paginaActual?: number;

  totalPaginas?: number;
}

interface PropiedadesIcono {
  tamano?: number;

  color?: string;
}

// ======================================================
// DIMENSIONES DEL DISEÑO
// ======================================================

export const ANCHO_PUBLICACION = 1080;

const ALTO_CABECERA = 310;

const ALTO_PIE = 150;

const ALTO_PARTIDO = 136;

const SEPARACION_PARTIDOS = 12;

const MARGEN_HORIZONTAL = 32;

const MARGEN_SUPERIOR_PARTIDOS = 12;

const MARGEN_INFERIOR_PARTIDOS = 20;

const ALTO_CONTENIDO_VACIO = 160;

// ======================================================
// RECURSOS GRÁFICOS
// ======================================================

const RUTA_IMAGENES =
  "/img/partidosSemana";

const IMAGENES = {
  fondo:
    `${RUTA_IMAGENES}/fondo.png`,

  cabecera:
    `${RUTA_IMAGENES}/cabecera.png`,

  pie:
    `${RUTA_IMAGENES}/pie.png`,

  pintadaAmarilla:
    `${RUTA_IMAGENES}/pintada-amarilla.png`,

  cancelado:
    `${RUTA_IMAGENES}/cancelado.png`,

  modificado:
    `${RUTA_IMAGENES}/modificado.png`,

  aplazado:
    `${RUTA_IMAGENES}/aplazado.png`,

  escudoClub:
    "/favicon.svg",
} as const;

// ======================================================
// COLORES CORPORATIVOS
// ======================================================

const COLORES = {
  azulOscuro: "#032a55",

  azulFondo: "#063b83",

  azulPrincipal: "#0b87ca",

  amarillo: "#ffc801",

  amarilloClaro: "#ffdb28",

  blanco: "#ffffff",

  grisClaro: "#e1e4e7",

  grisTexto: "#556477",

  rojo: "#d91e2d",

  naranja: "#d46b00",

  azulAplazado: "#0b87ca",
} as const;

// ======================================================
// TIPOGRAFÍAS
// ======================================================

const TIPOGRAFIAS = {
  titular:
    '"Barlow Condensed", Impact, "Arial Narrow", sans-serif',

  principal:
    '"Barlow Condensed", "Arial Narrow", Arial, sans-serif',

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

    informacionWeb:
      "Tota la informació a",

    sinPartidos:
      "No hi ha partits per mostrar",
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

    informacionWeb:
      "Toda la información en",

    sinPartidos:
      "No hay partidos para mostrar",
  },
} as const;

// ======================================================
// CALCULAR ALTURA TOTAL
// ======================================================

export function calcularAlturaPublicacion(
  cantidadPartidos: number,
): number {
  const cantidad = Math.max(
    0,
    Math.floor(cantidadPartidos),
  );

  const altoContenido =
    cantidad > 0
      ? (
          cantidad * ALTO_PARTIDO
        ) +
        (
          Math.max(0, cantidad - 1) *
          SEPARACION_PARTIDOS
        )
      : ALTO_CONTENIDO_VACIO;

  return (
    ALTO_CABECERA +

    MARGEN_SUPERIOR_PARTIDOS +

    altoContenido +

    MARGEN_INFERIOR_PARTIDOS +

    ALTO_PIE
  );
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

  if (
    longitud <= longitudReferencia
  ) {
    return tamanoInicial;
  }

  return Math.max(
    tamanoMinimo,

    Math.round(
      tamanoInicial *
        (
          longitudReferencia /
          longitud
        ),
    ),
  );
}

// ======================================================
// FORMATEAR FECHA
// ======================================================

function formatearFecha(
  fecha: string | null,

  idioma: IdiomaPublicacionPartidos,
): string {
  if (!fecha) {
    return TEXTOS[idioma].fechaPendiente;
  }

  const valor = new Date(
    `${fecha}T12:00:00Z`,
  );

  if (Number.isNaN(valor.getTime())) {
    return TEXTOS[idioma].fechaPendiente;
  }

  const diaSemana =
    new Intl.DateTimeFormat(
      idioma === "ca"
        ? "ca-ES"
        : "es-ES",

      {
        weekday: "short",

        timeZone: "Europe/Madrid",
      },
    )
      .format(valor)
      .replace(/\.$/, "");

  const [, mes, dia] =
    fecha.split("-");

  return `${diaSemana} ${dia}/${mes}`;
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
// OBTENER CATEGORÍA
// ======================================================

function obtenerCategoria(
  partido: PartidoPublicacion,
): string {
  return (
    normalizarTexto(partido.categoria) ||

    normalizarTexto(partido.nombreEquipo) ||

    "—"
  );
}

function obtenerNivel(
  partido: PartidoPublicacion,
): string {
  const nivel =
    normalizarTexto(partido.nivel);

  const grupo =
    normalizarTexto(partido.grupo);

  if (nivel && grupo) {
    if (
      nivel.toLowerCase() ===
      grupo.toLowerCase()
    ) {
      return nivel;
    }

    return `${nivel} · ${grupo}`;
  }

  return nivel || grupo;
}

// ======================================================
// OBTENER INSTALACIÓN Y DIRECCIÓN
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

  const localidad =
    normalizarTexto(partido.localidad) ||
    normalizarTexto(partido.municipio);

  const codigoPostal =
    normalizarTexto(partido.codigoPostal);

  const localidadCompleta = [
    codigoPostal,

    localidad,
  ]
    .filter(Boolean)
    .join(" ");

  const instalacion =
    normalizarTexto(
      partido.pabellon ||
      partido.campo,
    ).toLowerCase();

  return [
    direccion,

    localidadCompleta,
  ]
    .filter((elemento) => {
      if (!elemento) {
        return false;
      }

      return !instalacion.includes(
        elemento.toLowerCase(),
      );
    })
    .join(", ");
}

// ======================================================
// CONTROL DE CAMPOS MODIFICADOS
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
      partido.camposModificados?.includes(
        campo,
      ) ?? false,
  );
}

function colorCampo(
  partido: PartidoPublicacion,

  colorPredeterminado: string,

  ...campos: CampoModificadoPartido[]
): string {
  return campoModificado(
    partido,
    ...campos,
  )
    ? COLORES.naranja
    : colorPredeterminado;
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
      crossOrigin="anonymous"
      draggable={false}
      onError={() =>
        setError(true)
      }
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
// ICONOS DEL DISEÑO
// ======================================================

function IconoCalendario({
  tamano = 20,

  color = COLORES.azulOscuro,
}: PropiedadesIcono) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        width: tamano,

        height: tamano,

        flexShrink: 0,
      }}
    >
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
}

function IconoReloj({
  tamano = 20,

  color = COLORES.azulOscuro,
}: PropiedadesIcono) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        width: tamano,

        height: tamano,

        flexShrink: 0,
      }}
    >
      <circle
        cx="12"
        cy="12"
        r="9"
      />

      <path d="M12 7v5l3 2" />
    </svg>
  );
}

function IconoUbicacion({
  tamano = 20,

  color = COLORES.azulOscuro,
}: PropiedadesIcono) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        width: tamano,

        height: tamano,

        flexShrink: 0,
      }}
    >
      <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" />

      <circle
        cx="12"
        cy="10"
        r="2.5"
      />
    </svg>
  );
}

function IconoCamiseta({
  tamano = 20,

  color = COLORES.azulOscuro,
}: PropiedadesIcono) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{
        width: tamano,

        height: tamano,

        flexShrink: 0,
      }}
    >
      <path d="m8 3-5 3-2 6 5 2v7h12v-7l5-2-2-6-5-3a4 4 0 0 1-8 0Z" />
    </svg>
  );
}

// ======================================================
// CAPA 1 — FONDO GENERAL
// ======================================================

function FondoPublicacion({
  fondo,
}: {
  fondo: string | null;
}) {
  const imagenFondo =
    fondo &&
    fondo !== "/img/fondo.png"
      ? fondo
      : IMAGENES.fondo;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",

        inset: 0,

        zIndex: 0,

        backgroundColor:
          COLORES.azulFondo,

        /*
         * La textura se repite verticalmente
         * para evitar deformarla cuando
         * aumenta la cantidad de partidos.
         */

        backgroundImage:
          `url("${imagenFondo}")`,

        backgroundPosition:
          "center top",

        backgroundSize:
          `${ANCHO_PUBLICACION}px auto`,

        backgroundRepeat:
          "repeat-y",
      }}
    />
  );
}

// ======================================================
// CAPAS 2, 3, 4 Y 5 — CABECERA
// ======================================================

function CabeceraPublicacion({
  titulo,

  idioma,
}: {
  titulo: string;

  idioma: IdiomaPublicacionPartidos;
}) {
  const textos =
    TEXTOS[idioma];

  const tituloNormalizado =
    titulo.trim().toUpperCase();

  const esTituloPredeterminado =
    !tituloNormalizado ||

    tituloNormalizado ===
      "PARTIDOS DE LA SEMANA" ||

    tituloNormalizado ===
      "PARTITS DE LA SETMANA";

  const lineaPrincipal =
    esTituloPredeterminado
      ? textos.tituloPrincipal
      : tituloNormalizado;

  const lineaSecundaria =
    esTituloPredeterminado
      ? textos.tituloSecundario
      : "";

  return (
    <header
      style={{
        position: "relative",

        width: ANCHO_PUBLICACION,

        height: ALTO_CABECERA,

        overflow: "hidden",

        flexShrink: 0,
      }}
    >

      {/* DECORACIÓN SUPERIOR */}

      <CapaImagen
        src={IMAGENES.cabecera}
        estilo={{
          position: "absolute",

          top: 0,

          left: 0,

          width: "100%",

          height: "100%",

          objectFit: "contain",

          objectPosition: "center top",

          zIndex: 1,
        }}
      />

      {/* ESCUDO OFICIAL */}

      <CapaImagen
        src={IMAGENES.escudoClub}
        alt="Club Bàsquet Andratx"
        estilo={{
          position: "absolute",

          top: 40,

          left: 36,

          width: 152,

          height: 152,

          objectFit: "contain",

          zIndex: 3,

          filter:
            "drop-shadow(0 3px 3px rgba(0,0,0,.18))",
        }}
      />

      {/* TÍTULO */}

      <div
        style={{
          position: "absolute",

          left: 205,

          top: 34,

          width: 680,

          height: 190,

          zIndex: 4,

          display: "flex",

          flexDirection: "column",

          justifyContent: "center",

          alignItems: "flex-start",

          transform: "rotate(-3deg)",

          fontFamily:
            TIPOGRAFIAS.titular,

          fontStyle: "italic",

          fontWeight: 900,

          textTransform: "uppercase",
        }}
      >

        <div
          style={{
            color: COLORES.blanco,

            fontSize:
              calcularTamanoTexto(
                lineaPrincipal,

                105,

                35,

                9,
              ),

            lineHeight: 0.94,

            letterSpacing: -1.5,

            textShadow:
              "0 3px 2px rgba(0,0,0,.10)",

            ...estiloTextoLimitado(
              lineaSecundaria ? 1 : 3,
            ),
          }}
        >
          {lineaPrincipal}
        </div>

        {lineaSecundaria && (
          <div
            style={{
              marginTop: 5,

              color:
                COLORES.amarillo,

              fontSize: 63,

              lineHeight: 1,

              letterSpacing: -1,

              whiteSpace: "nowrap",
            }}
          >
            {lineaSecundaria}
          </div>
        )}
      </div>

      {/* PINTADA AMARILLA */}

      <div
        style={{
          position: "absolute",

          left: 198,

          top: 218,

          width: 680,

          height: 82,

          zIndex: 5,

          transform:
            "rotate(-2deg)",
        }}
      >
        <CapaImagen
          src={
            IMAGENES.pintadaAmarilla
          }
          estilo={{
            position: "absolute",

            inset: 0,

            width: "100%",

            height: "100%",

            objectFit: "fill",
          }}
        />

        <div
          style={{
            position: "absolute",

            inset: 0,

            display: "flex",

            justifyContent: "center",

            alignItems: "center",

            color:
              COLORES.azulOscuro,

            fontFamily:
              TIPOGRAFIAS.titular,

            fontSize: 35,

            fontWeight: 900,

            fontStyle: "italic",

            letterSpacing: 0.4,

            whiteSpace: "nowrap",
          }}
        >
          CLUB BÀSQUET ANDRATX
        </div>
      </div>
    </header>
  );
}

// ======================================================
// ESCUDO DE UN EQUIPO
// ======================================================

function EscudoEquipo({
  url,

  nombre,
}: {
  url: string | null | undefined;

  nombre: string;
}) {
  const [
    errorImagen,

    setErrorImagen,
  ] = useState(false);

  return (
    <div
      style={{
        width: 66,

        height: 66,

        flexShrink: 0,

        display: "flex",

        justifyContent: "center",

        alignItems: "center",
      }}
    >
      {url && !errorImagen ? (
        <img
          src={url}
          alt=""
          crossOrigin="anonymous"
          draggable={false}
          onError={() =>
            setErrorImagen(true)
          }
          style={{
            display: "block",

            width: "100%",

            height: "100%",

            objectFit: "contain",
          }}
        />
      ) : (
        <div
          style={{
            width: 53,

            height: 53,

            borderRadius: 12,

            backgroundColor:
              "#edf1f5",

            color:
              COLORES.azulOscuro,

            display: "flex",

            justifyContent: "center",

            alignItems: "center",

            fontSize: 29,

            fontWeight: 900,
          }}
        >
          {
            nombre
              .trim()
              .charAt(0)
              .toUpperCase() || "?"
          }
        </div>
      )}
    </div>
  );
}

// ======================================================
// BLOQUE DE UN EQUIPO
// ======================================================

function EquipoPartido({
  nombre,

  escudo,

  modificado = false,
}: {
  nombre: string;

  escudo: string | null | undefined;

  modificado?: boolean;
}) {
  return (
    <div
      style={{
        minWidth: 0,

        height: "100%",

        display: "flex",

        flexDirection: "column",

        alignItems: "center",

        justifyContent: "center",

        gap: 5,

        padding: "7px 4px",

        boxSizing: "border-box",

        textAlign: "center",
      }}
    >
      <EscudoEquipo
        key={escudo ?? nombre}
        nombre={nombre}
        url={escudo}
      />

      <div
        style={{
          minWidth: 0,

          width: "100%",

          color:
            modificado
              ? COLORES.naranja
              : COLORES.azulOscuro,

          fontSize:
            calcularTamanoTexto(
              nombre,

              19,

              13,

              20,
            ),

          fontFamily:
            TIPOGRAFIAS.principal,

          fontWeight: 900,

          lineHeight: 1.05,

          textTransform: "uppercase",

          ...estiloTextoLimitado(3),
        }}
      >
        {nombre || "—"}
      </div>
    </div>
  );
}

// ======================================================
// BLOQUE AMARILLO — CATEGORÍA
// ======================================================

function CategoriaPartido({
  partido,
}: {
  partido: PartidoPublicacion;
}) {
  const categoria =
    obtenerCategoria(partido);

  const nivel =
    obtenerNivel(partido);

  const competicion =
    normalizarTexto(
      partido.competicion,
    );

  const mostrarCompeticion =
    competicion &&
    competicion.toLowerCase() !==
      nivel.toLowerCase() &&
    competicion.toLowerCase() !==
      categoria.toLowerCase();

  return (
    <div
      style={{
        position: "relative",

        minWidth: 0,

        height: "100%",

        padding: "12px 18px",

        boxSizing: "border-box",

        backgroundColor:
          COLORES.amarillo,

        display: "flex",

        flexDirection: "column",

        justifyContent: "center",

        alignItems: "flex-start",

        overflow: "hidden",
      }}
    >

      {/* DETALLE DECORATIVO */}

      <div
        aria-hidden="true"
        style={{
          position: "absolute",

          top: 0,

          right: -15,

          width: 52,

          height: "100%",

          backgroundColor:
            "rgba(255,255,255,.10)",

          transform:
            "skewX(-16deg)",
        }}
      />

      <div
        style={{
          position: "relative",

          color:
            colorCampo(
              partido,

              COLORES.azulOscuro,

              "categoria",
            ),

          fontFamily:
            TIPOGRAFIAS.titular,

          fontSize:
            calcularTamanoTexto(
              categoria,

              34,

              19,

              17,
            ),

          fontWeight: 900,

          fontStyle: "italic",

          lineHeight: 0.98,

          textTransform: "uppercase",

          ...estiloTextoLimitado(3),
        }}
      >
        {categoria}
      </div>

      {nivel && (
        <div
          style={{
            position: "relative",

            marginTop: 6,

            color:
              colorCampo(
                partido,

                COLORES.azulOscuro,

                "nivel",

                "grupo",
              ),

            fontFamily:
              TIPOGRAFIAS.principal,

            fontSize: 19,

            fontWeight: 800,

            lineHeight: 1.05,

            textTransform: "uppercase",

            ...estiloTextoLimitado(1),
          }}
        >
          {nivel}
        </div>
      )}

      {mostrarCompeticion && (
        <div
          style={{
            position: "relative",

            marginTop: 5,

            color:
              colorCampo(
                partido,

                COLORES.azulOscuro,

                "competicion",
              ),

            opacity: 0.85,

            fontSize: 13,

            fontWeight: 700,

            lineHeight: 1,

            ...estiloTextoLimitado(2),
          }}
        >
          {competicion}
        </div>
      )}
    </div>
  );
}

// ======================================================
// FILA DE INFORMACIÓN
// ======================================================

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
        display: "flex",

        minWidth: 0,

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
// BLOQUE DERECHO — HORARIO Y UBICACIÓN
// ======================================================

function InformacionPartido({
  partido,

  idioma,
}: {
  partido: PartidoPublicacion;

  idioma: IdiomaPublicacionPartidos;
}) {
  const instalacion =
    obtenerInstalacion(
      partido,

      idioma,
    );

  const direccion =
    obtenerDireccion(partido);

  const colorFecha =
    colorCampo(
      partido,

      COLORES.azulOscuro,

      "fecha",
    );

  const colorHora =
    colorCampo(
      partido,

      COLORES.azulOscuro,

      "hora",
    );

  const colorEquipacion =
    colorCampo(
      partido,

      COLORES.azulOscuro,

      "equipacion",
    );

  const colorInstalacion =
    colorCampo(
      partido,

      COLORES.azulOscuro,

      "campo",

      "pabellon",

      "municipio",

      "localidad",
    );

  const colorDireccion =
    colorCampo(
      partido,

      COLORES.grisTexto,

      "direccion",

      "codigoPostal",

      "localidad",
    );

  return (
    <div
      style={{
        position: "relative",

        minWidth: 0,

        height: "100%",

        padding: "12px 15px",

        boxSizing: "border-box",

        borderLeft:
          "2px solid #e8edf2",

        backgroundColor:
          COLORES.blanco,

        display: "flex",

        flexDirection: "column",

        justifyContent: "center",

        gap: 7,

        overflow: "hidden",
      }}
    >

      {/* FECHA Y EQUIPACIÓN */}

      <div
        style={{
          display: "flex",

          alignItems: "center",

          justifyContent:
            "space-between",

          gap: 5,
        }}
      >
        <DatoPartido
          icono={
            <IconoCalendario
              tamano={19}
              color={colorFecha}
            />
          }
        >
          <span
            style={{
              color: colorFecha,

              fontFamily:
                TIPOGRAFIAS.principal,

              fontSize: 21,

              fontWeight: 900,

              lineHeight: 1,

              textTransform: "uppercase",

              ...estiloTextoLimitado(1),
            }}
          >
            {formatearFecha(
              partido.fecha,

              idioma,
            )}
          </span>
        </DatoPartido>

        {partido.equipacion && (
          <DatoPartido
            icono={
              <IconoCamiseta
                tamano={19}
                color={colorEquipacion}
              />
            }
          >
            <span
              style={{
                color:
                  colorEquipacion,

                fontSize: 19,

                fontWeight: 900,

                lineHeight: 1,

                ...estiloTextoLimitado(1),
              }}
            >
              {partido.equipacion}
            </span>
          </DatoPartido>
        )}
      </div>

      {/* HORA */}

      <DatoPartido
        icono={
          <IconoReloj
            tamano={19}
            color={colorHora}
          />
        }
      >
        <span
          style={{
            color: colorHora,

            fontFamily:
              TIPOGRAFIAS.principal,

            fontSize: 24,

            fontWeight: 900,

            lineHeight: 1,
          }}
        >
          {formatearHora(
            partido.hora,

            idioma,
          )}
        </span>
      </DatoPartido>

      {/* INSTALACIÓN */}

      <DatoPartido
        icono={
          <IconoUbicacion
            tamano={19}
            color={colorInstalacion}
          />
        }
        estilo={{
          alignItems: "flex-start",

          minHeight: 0,
        }}
      >
        <div
          style={{
            minWidth: 0,

            flex: 1,
          }}
        >
          <div
            style={{
              color:
                colorInstalacion,

              fontFamily:
                TIPOGRAFIAS.principal,

              fontSize:
                calcularTamanoTexto(
                  instalacion,

                  17,

                  13,

                  30,
                ),

              fontWeight: 800,

              lineHeight: 1.05,

              ...estiloTextoLimitado(2),
            }}
          >
            {instalacion}
          </div>

          {direccion && (
            <div
              style={{
                marginTop: 3,

                color:
                  colorDireccion,

                fontFamily:
                  TIPOGRAFIAS.secundaria,

                fontSize: 11,

                fontWeight: 600,

                lineHeight: 1.1,

                ...estiloTextoLimitado(2),
              }}
            >
              {direccion}
            </div>
          )}
        </div>
      </DatoPartido>
    </div>
  );
}

// ======================================================
// CAPAS 7, 8 Y 9 — SELLOS
// ======================================================

function SelloEstado({
  partido,

  idioma,
}: {
  partido: PartidoPublicacion;

  idioma: IdiomaPublicacionPartidos;
}) {
  const estado =
    partido.estado;

  if (
    estado === "partido" ||

    estado === "descansa" ||

    partido.mostrarMarcaEstado === false
  ) {
    return null;
  }

  const configuracion = {
    cancelado: {
      imagen:
        IMAGENES.cancelado,

      color:
        COLORES.rojo,

      texto:
        TEXTOS[idioma].cancelado,
    },

    modificado: {
      imagen:
        IMAGENES.modificado,

      color:
        COLORES.naranja,

      texto:
        TEXTOS[idioma].modificado,
    },

    aplazado: {
      imagen:
        IMAGENES.aplazado,

      color:
        COLORES.azulAplazado,

      texto:
        TEXTOS[idioma].aplazado,
    },
  }[estado];

  /*
   * Los recursos gráficos originales
   * contienen el texto en castellano.
   *
   * En catalán utilizamos una marca
   * construida mediante CSS para
   * respetar el idioma seleccionado.
   */

  return (
    <div
      aria-label={configuracion.texto}
      style={{
        position: "absolute",

        left: 245,

        top: "50%",

        width: 350,

        height: 105,

        transform:
          "translateY(-50%)",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        zIndex: 10,

        pointerEvents: "none",
      }}
    >
      {idioma === "es" ? (
        <CapaImagen
          src={configuracion.imagen}
          alt={configuracion.texto}
          estilo={{
            width: "100%",

            height: "100%",

            objectFit: "contain",
          }}
        />
      ) : (
        <div
          style={{
            padding: "9px 20px",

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

            fontSize: 37,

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
// CAPA 6 — TARJETA COMPLETA DE PARTIDO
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

  const escudoClub =
    partido.imagenEquipo ??
    IMAGENES.escudoClub;

  const escudoRival =
    partido.logoRival;

  const escudoLocal =
    esLocal
      ? escudoClub
      : escudoRival;

  const escudoVisitante =
    esLocal
      ? escudoRival
      : escudoClub;

  const localModificado =
    campoModificado(
      partido,

      esLocal
        ? "nombreEquipo"
        : "nombreRival",

      "local",
    );

  const visitanteModificado =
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

        display: "grid",

        gridTemplateColumns:
          "212px minmax(0,1fr) 300px",

        width: "100%",

        height: ALTO_PARTIDO,

        flexShrink: 0,

        borderRadius: 13,

        backgroundColor:
          COLORES.blanco,

        boxShadow:
          "0 3px 8px rgba(0,0,0,.13)",

        overflow: "hidden",

        boxSizing: "border-box",
      }}
    >

      {/* BLOQUE IZQUIERDO */}

      <CategoriaPartido
        partido={partido}
      />

      {/* ENFRENTAMIENTO */}

      <div
        style={{
          position: "relative",

          minWidth: 0,

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1fr) 40px minmax(0,1fr)",

          alignItems: "center",

          padding: "0 10px",

          boxSizing: "border-box",
        }}
      >
        <EquipoPartido
          nombre={nombreLocal}
          escudo={escudoLocal}
          modificado={localModificado}
        />

        <div
          style={{
            display: "flex",

            alignItems: "center",

            justifyContent: "center",

            color:
              COLORES.azulOscuro,

            fontFamily:
              TIPOGRAFIAS.titular,

            fontSize: 28,

            fontStyle: "italic",

            fontWeight: 900,

            lineHeight: 1,
          }}
        >
          VS
        </div>

        <EquipoPartido
          nombre={nombreVisitante}
          escudo={escudoVisitante}
          modificado={
            visitanteModificado
          }
        />
      </div>

      {/* BLOQUE DERECHO */}

      <InformacionPartido
        partido={partido}
        idioma={idioma}
      />

      {/* SELLO SUPERPUESTO */}

      <SelloEstado
        partido={partido}
        idioma={idioma}
      />
    </article>
  );
}

// ======================================================
// CAPAS 10 Y 11 — PIE DE LA PUBLICACIÓN
// ======================================================

function PiePublicacion({
  idioma,
}: {
  idioma: IdiomaPublicacionPartidos;
}) {
  return (
    <footer
      style={{
        position: "relative",

        width: ANCHO_PUBLICACION,

        height: ALTO_PIE,

        flexShrink: 0,

        overflow: "hidden",
      }}
    >

      {/* DECORACIÓN INFERIOR */}

      <CapaImagen
        src={IMAGENES.pie}
        estilo={{
          position: "absolute",

          inset: 0,

          width: "100%",

          height: "100%",

          objectFit: "contain",

          objectPosition: "center bottom",

          zIndex: 1,
        }}
      />

      {/* TEXTOS DEL PIE */}

      <div
        style={{
          position: "relative",

          zIndex: 2,

          height: "100%",

          boxSizing: "border-box",

          padding: "6px 32px 24px",

          display: "flex",

          flexDirection: "column",

          alignItems: "center",

          justifyContent: "center",
        }}
      >

        {/* MENSAJE CENTRAL */}

        <div
          style={{
            color:
              COLORES.amarillo,

            fontFamily:
              TIPOGRAFIAS.manuscrita,

            fontSize: 40,

            fontStyle: "italic",

            fontWeight: 700,

            lineHeight: 1.1,

            transform:
              "rotate(-2deg)",
          }}
        >
          {TEXTOS[idioma].mensajePie}
        </div>

        {/* WEB DEL CLUB */}

        <div
          style={{
            marginTop: 8,

            color: COLORES.blanco,

            fontFamily:
              TIPOGRAFIAS.secundaria,

            fontSize: 18,

            fontWeight: 600,

            lineHeight: 1.1,
          }}
        >
          {TEXTOS[idioma].informacionWeb}
          {" "}

          <span
            style={{
              color:
                COLORES.amarillo,

              fontWeight: 900,
            }}
          >
            cbandratx.es
          </span>
        </div>

        {/* HASHTAGS */}

        <div
          style={{
            display: "flex",

            justifyContent:
              "space-between",

            alignItems: "center",

            width: "100%",

            marginTop: 17,

            gap: 20,

            color:
              COLORES.amarillo,

            fontFamily:
              TIPOGRAFIAS.manuscrita,

            fontSize: 22,

            fontWeight: 700,

            fontStyle: "italic",

            lineHeight: 1,
          }}
        >
          <span>
            #sentimentblaugroc
          </span>

          <span>
            #fentbasquetdesde1985
          </span>
        </div>
      </div>
    </footer>
  );
}

// ======================================================
// DISEÑO SIN PARTIDOS
// ======================================================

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

        border:
          "2px dashed rgba(255,255,255,.35)",

        borderRadius: 14,

        boxSizing: "border-box",

        color:
          COLORES.blanco,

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
      },

      referencia,
    ) {
      const partidosVisibles =
        [...partidos]
          .filter(
            (partido) =>
              partido.visible &&
              partido.estado !== "descansa",
          )
          .sort(
            (primero, segundo) =>
              primero.orden - segundo.orden,
          );

      const altura =
        calcularAlturaPublicacion(
          partidosVisibles.length,
        );

      return (
        <div
          ref={referencia}
          data-publicacion-partidos="true"
          data-ancho={ANCHO_PUBLICACION}
          data-altura={altura}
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

            overflow: "hidden",

            margin: 0,

            padding: 0,

            backgroundColor:
              COLORES.azulFondo,

            fontFamily:
              TIPOGRAFIAS.principal,

            fontWeight: 600,

            color:
              COLORES.azulOscuro,

            textAlign: "left",

            direction: "ltr",
          }}
        >

          {/* CAPA 1: FONDO */}

          <FondoPublicacion
            key={fondo ?? "predeterminado"}
            fondo={fondo}
          />

          {/* CONTENIDO PRINCIPAL */}

          <div
            style={{
              position: "relative",

              zIndex: 1,

              display: "flex",

              flexDirection: "column",

              width: "100%",

              height: "100%",
            }}
          >

            {/* CAPAS 2 A 5: CABECERA */}

            <CabeceraPublicacion
              titulo={titulo}
              idioma={idioma}
            />

            {/* CAPAS 6 A 9: PARTIDOS */}

            <main
              style={{
                position: "relative",

                boxSizing: "border-box",

                display: "flex",

                flexDirection: "column",

                width: "100%",

                paddingTop:
                  MARGEN_SUPERIOR_PARTIDOS,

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
            </main>

            {/* CAPAS 10 Y 11: PIE */}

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
