
import {
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import type {
  EntrevistaPromocionPublicacion,
  EventoPromocionPublicacion,
  IdiomaPublicacionPartidos,
  PromocionPublicacion,
  RedesPromocionPublicacion,
  RedSocialPromocionPublicacion,
  WebPromocionPublicacion,
} from "@tipos/PublicacionPartidosPanel";

// ======================================================
// TIPOS
// ======================================================

interface Propiedades {
  promocion: PromocionPublicacion;

  idioma: IdiomaPublicacionPartidos;

  altura: number;
}

interface PropiedadesVariante {
  idioma: IdiomaPublicacionPartidos;

  altura: number;
}

type NombreIcono =
  | "calendario"
  | "ubicacion"
  | "youtube"
  | "web"
  | "flecha"
  | "baloncesto"
  | "mensaje"
  | "movil"
  | "clasificacion";

// ======================================================
// CONFIGURACIÓN
// ======================================================

export const ALTO_MINIMO_PROMOCION = 180;

export const ALTO_MAXIMO_PROMOCION = 360;

const COLORES = {
  azulOscuro: "#032a55",

  azulMedio: "#075b9c",

  azulClaro: "#0b87ca",

  amarillo: "#ffc801",

  blanco: "#ffffff",

  blancoSecundario: "#e1e4e7",
} as const;

const TIPOGRAFIAS = {
  titular:
    'Impact, "Barlow Condensed", "Arial Narrow", sans-serif',

  principal:
    '"Montserrat", Arial, Helvetica, sans-serif',
} as const;

const ICONOS_REDES = {
  instagram: "/iconos/redes/instagram.svg",

  facebook: "/iconos/redes/facebook.svg",

  youtube: "/iconos/redes/youtube.svg",

  tiktok: "/iconos/redes/tiktok.svg",

  x: "/iconos/redes/x-claro.svg",
} as const;

// ======================================================
// TEXTOS
// ======================================================

const TEXTOS = {
  ca: {
    esdeveniments:
      "ESDEVENIMENTS CBA",

    entrevistes:
      "ENTREVISTES CBA",

    xarxes:
      "XARXES SOCIALS",

    web:
      "WEB OFICIAL",

    mesInformacio:
      "Més informació a cbandratx.es",

    inscripcions:
      "Inscripcions a cbandratx.es",

    veureEntrevista:
      "Mira l'entrevista completa a cbandratx.es",

    seguir:
      "Segueix el nostre dia a dia",

    visitar:
      "Visita cbandratx.es",

    assistent:
      "ASSISTENT VIRTUAL",

    calendari:
      "CALENDARI",
  },

  es: {
    esdeveniments:
      "EVENTOS CBA",

    entrevistes:
      "ENTREVISTAS CBA",

    xarxes:
      "REDES SOCIALES",

    web:
      "WEB OFICIAL",

    mesInformacio:
      "Más información en cbandratx.es",

    inscripcions:
      "Inscripciones en cbandratx.es",

    veureEntrevista:
      "Mira la entrevista completa en cbandratx.es",

    seguir:
      "Sigue nuestro día a día",

    visitar:
      "Visita cbandratx.es",

    assistent:
      "ASISTENTE VIRTUAL",

    calendari:
      "CALENDARIO",
  },
} as const;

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

function limitarLineas(
  cantidad: number,
): CSSProperties {
  return {
    display: "-webkit-box",

    WebkitBoxOrient: "vertical",

    WebkitLineClamp: cantidad,

    overflow: "hidden",

    overflowWrap: "anywhere",
  };
}

function calcularTamanoTexto(
  texto: string,

  tamanoBase: number,

  tamanoMinimo: number,

  longitudReferencia: number,
): number {
  const longitud =
    normalizarTexto(texto).length;

  if (
    longitud <= longitudReferencia
  ) {
    return tamanoBase;
  }

  return Math.max(
    tamanoMinimo,

    Math.round(
      tamanoBase *
        Math.sqrt(
          longitudReferencia /
          longitud,
        ),
    ),
  );
}

function obtenerTamanoTitulo(
  titulo: string,

  altura: number,

  tieneImagen = false,
): number {
  const tamanoBase =
    altura >= 300
      ? 55
      : altura >= 240
        ? 45
        : 37;

  return calcularTamanoTexto(
    titulo,

    tamanoBase,

    altura >= 240
      ? 25
      : 21,

    tieneImagen
      ? 27
      : 40,
  );
}

// ======================================================
// ICONOS
// ======================================================

function Icono({
  nombre,

  tamano = 24,

  color = COLORES.blanco,
}: {
  nombre: NombreIcono;

  tamano?: number;

  color?: string;
}) {
  const trazados: Record<
    NombreIcono,
    ReactNode
  > = {
    calendario: (
      <>
        <rect
          x="3"
          y="5"
          width="18"
          height="16"
          rx="2"
        />

        <path d="M7 3v4M17 3v4M3 10h18" />

        <path d="M8 14h2M14 14h2M8 17h2" />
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

    youtube: (
      <>
        <rect
          x="2"
          y="5"
          width="20"
          height="14"
          rx="4"
        />

        <path
          d="m10 9 6 3-6 3Z"
          fill={color}
          stroke="none"
        />
      </>
    ),

    web: (
      <>
        <circle
          cx="12"
          cy="12"
          r="9"
        />

        <ellipse
          cx="12"
          cy="12"
          rx="4"
          ry="9"
        />

        <path d="M3 12h18M5 7h14M5 17h14" />
      </>
    ),

    flecha: (
      <path d="M4 12h15m-6-6 6 6-6 6" />
    ),

    baloncesto: (
      <>
        <circle
          cx="12"
          cy="12"
          r="9"
        />

        <path d="M3 12h18M12 3v18" />

        <path d="M6 5a10 10 0 0 1 0 14M18 5a10 10 0 0 0 0 14" />
      </>
    ),

    mensaje: (
      <>
        <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l1.5-4A8.5 8.5 0 1 1 21 11.5Z" />

        <path d="M8 10h8M8 14h5" />
      </>
    ),

    movil: (
      <>
        <rect
          x="6"
          y="2"
          width="12"
          height="20"
          rx="2"
        />

        <path d="M10 5h4M11 19h2" />
      </>
    ),

    clasificacion: (
      <>
        <rect
          x="3"
          y="13"
          width="5"
          height="8"
          rx="1"
        />

        <rect
          x="9.5"
          y="5"
          width="5"
          height="16"
          rx="1"
        />

        <rect
          x="16"
          y="10"
          width="5"
          height="11"
          rx="1"
        />
      </>
    ),
  };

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
        display: "block",

        width: tamano,

        height: tamano,

        flexShrink: 0,
      }}
    >
      {trazados[nombre]}
    </svg>
  );
}

// ======================================================
// IMAGEN CON ALTERNATIVA
// ======================================================

function ImagenPromocional({
  imagenes,

  alt,

  estilo,

  alternativa,
}: {
  imagenes: Array<string | null | undefined>;

  alt: string;

  estilo?: CSSProperties;

  alternativa?: ReactNode;
}) {
  const candidatas = [
    ...new Set(
      imagenes.filter(
        (
          imagen,
        ): imagen is string =>
          typeof imagen === "string" &&
          imagen.trim().length > 0,
      ),
    ),
  ];

  return (
    <ImagenPromocionalInterna
      key={candidatas.join("|")}
      imagenes={candidatas}
      alt={alt}
      estilo={estilo}
      alternativa={alternativa}
    />
  );
}

function ImagenPromocionalInterna({
  imagenes,

  alt,

  estilo,

  alternativa,
}: {
  imagenes: string[];

  alt: string;

  estilo?: CSSProperties;

  alternativa?: ReactNode;
}) {
  const [
    indice,
    setIndice,
  ] = useState(0);

  const imagen =
    imagenes[indice];

  if (!imagen) {
    return (
      <>
        {alternativa ?? null}
      </>
    );
  }

  return (
    <img
      key={imagen}
      src={imagen}
      alt={alt}
      loading="eager"
      draggable={false}
      data-imagen-promocional="true"
      onError={() => {
        setIndice(
          (anterior) =>
            anterior + 1,
        );
      }}
      style={{
        display: "block",

        width: "100%",

        height: "100%",

        objectFit: "cover",

        ...estilo,
      }}
    />
  );
}

// ======================================================
// DECORACIÓN GRÁFICA
// ======================================================

function DecoracionPromocional() {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",

        inset: 0,

        overflow: "hidden",

        pointerEvents: "none",
      }}
    >
      <div
        style={{
          position: "absolute",

          top: -100,

          right: -80,

          width: 400,

          height: 500,

          backgroundColor:
            "rgba(11,135,202,.15)",

          transform:
            "rotate(25deg)",
        }}
      />

      <div
        style={{
          position: "absolute",

          top: -100,

          right: 60,

          width: 180,

          height: 500,

          backgroundColor:
            "rgba(255,255,255,.025)",

          transform:
            "rotate(25deg)",
        }}
      />

      <div
        style={{
          position: "absolute",

          right: 0,

          bottom: 0,

          width: 170,

          height: 8,

          backgroundColor:
            COLORES.amarillo,

          clipPath:
            "polygon(10% 0, 100% 0, 100% 100%, 0 100%)",
        }}
      />
    </div>
  );
}

// ======================================================
// CONTENEDOR GENERAL
// ======================================================

function ContenedorPromocion({
  altura,

  tipo,

  children,
}: {
  altura: number;

  tipo: PromocionPublicacion["tipo"];

  children: ReactNode;
}) {
  return (
    <section
      data-promocion-publicacion="true"
      data-tipo-promocion={tipo}
      style={{
        position: "relative",

        isolation: "isolate",

        width: "100%",

        height: altura,

        minHeight: altura,

        boxSizing: "border-box",

        flexShrink: 0,

        overflow: "hidden",

        borderRadius: 13,

        border:
          "2px solid rgba(255,200,1,.65)",

        background:
          "linear-gradient(115deg, #032a55 0%, #064d91 100%)",

        color:
          COLORES.blanco,

        fontFamily:
          TIPOGRAFIAS.principal,

        boxShadow:
          "0 3px 8px rgba(0,0,0,.18)",
      }}
    >
      <DecoracionPromocional />

      {children}
    </section>
  );
}

// ======================================================
// ETIQUETA SUPERIOR
// ======================================================

function EtiquetaPromocion({
  texto,

  icono,
}: {
  texto: string;

  icono?: NombreIcono;
}) {
  return (
    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: 8,

        minWidth: 0,

        color:
          COLORES.amarillo,

        fontSize: 15,

        fontWeight: 900,

        letterSpacing: 1.4,

        lineHeight: 1.15,

        textTransform:
          "uppercase",
      }}
    >
      {icono && (
        <Icono
          nombre={icono}
          tamano={20}
          color={COLORES.amarillo}
        />
      )}

      <span
        style={{
          ...limitarLineas(1),
        }}
      >
        {texto}
      </span>
    </div>
  );
}

// ======================================================
// TÍTULO PROMOCIONAL
// ======================================================

function TituloPromocion({
  titulo,

  altura,

  tieneImagen = false,

  estilo,
}: {
  titulo: string;

  altura: number;

  tieneImagen?: boolean;

  estilo?: CSSProperties;
}) {
  return (
    <div
      style={{
        minWidth: 0,

        color:
          COLORES.blanco,

        fontFamily:
          TIPOGRAFIAS.titular,

        fontSize:
          obtenerTamanoTitulo(
            titulo,
            altura,
            tieneImagen,
          ),

        fontWeight: 900,

        lineHeight: 1.02,

        letterSpacing: 0.3,

        textTransform:
          "uppercase",

        ...limitarLineas(2),

        ...estilo,
      }}
    >
      {titulo}
    </div>
  );
}

// ======================================================
// TEXTO DE ACCIÓN
// ======================================================

function TextoAccion({
  texto,

  compacto = false,
}: {
  texto: string;

  compacto?: boolean;
}) {
  return (
    <div
      style={{
        display: "flex",

        alignItems: "center",

        gap: 7,

        minWidth: 0,

        color:
          COLORES.amarillo,

        fontSize:
          compacto ? 15 : 18,

        fontWeight: 800,

        lineHeight: 1.2,
      }}
    >
      <span
        style={{
          ...limitarLineas(1),
        }}
      >
        {texto}
      </span>

      <Icono
        nombre="flecha"
        tamano={compacto ? 19 : 23}
        color={COLORES.amarillo}
      />
    </div>
  );
}

// ======================================================
// DATO COMPLEMENTARIO
// ======================================================

function DatoPromocion({
  texto,

  icono,
}: {
  texto: string;

  icono: NombreIcono;
}) {
  return (
    <div
      style={{
        display: "flex",

        alignItems: "center",

        minWidth: 0,

        gap: 7,

        color:
          COLORES.blanco,

        fontSize: 17,

        fontWeight: 700,

        lineHeight: 1.1,
      }}
    >
      <Icono
        nombre={icono}
        color={COLORES.amarillo}
        tamano={19}
      />

      <span
        style={{
          ...limitarLineas(1),
        }}
      >
        {texto}
      </span>
    </div>
  );
}

// ======================================================
// IMAGEN ALTERNATIVA PARA EVENTOS
// ======================================================

function AlternativaEvento() {
  return (
    <div
      style={{
        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        width: "100%",

        height: "100%",

        background:
          "linear-gradient(145deg, #0b87ca, #032a55)",
      }}
    >
      <Icono
        nombre="calendario"
        tamano={100}
        color={COLORES.amarillo}
      />
    </div>
  );
}

// ======================================================
// VARIANTE 1 — EVENTOS DEL CLUB
// ======================================================

function PromocionEvento({
  promocion,

  idioma,

  altura,
}: PropiedadesVariante & {
  promocion: EventoPromocionPublicacion;
}) {
  const textos =
    TEXTOS[idioma];

  const compacta =
    altura < 240;

  const mostrarDescripcion =
    altura >= 300;

  const ubicacion =
    normalizarTexto(
      promocion.datosEvento.ubicacion,
    );

  const periodo =
    normalizarTexto(
      promocion.subtitulo,
    );

  return (
    <ContenedorPromocion
      altura={altura}
      tipo="evento"
    >
      <div
        style={{
          position: "relative",

          zIndex: 1,

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1.35fr) minmax(0,1fr)",

          height: "100%",
        }}
      >
        {/* INFORMACIÓN DEL EVENTO */}

        <div
          style={{
            minWidth: 0,

            minHeight: 0,

            padding:
              compacta
                ? "12px 24px"
                : "20px 30px",

            boxSizing: "border-box",

            display: "flex",

            flexDirection:
              "column",

            justifyContent:
              "center",

            gap:
              compacta ? 6 : 11,

            overflow: "hidden",
          }}
        >
          <EtiquetaPromocion
            texto={textos.esdeveniments}
            icono="calendario"
          />

          <TituloPromocion
            titulo={promocion.titulo}
            altura={altura}
            tieneImagen
          />

          {periodo && (
            <DatoPromocion
              texto={periodo}
              icono="calendario"
            />
          )}

          {!compacta && ubicacion && (
            <DatoPromocion
              texto={ubicacion}
              icono="ubicacion"
            />
          )}

          {mostrarDescripcion &&
            promocion.descripcion && (
              <div
                style={{
                  color:
                    COLORES.blancoSecundario,

                  fontSize: 17,

                  lineHeight: 1.2,

                  fontWeight: 600,

                  ...limitarLineas(2),
                }}
              >
                {promocion.descripcion}
              </div>
            )}

          <TextoAccion
            texto={
              promocion.textoAccion ||
              textos.mesInformacio
            }
            compacto={compacta}
          />
        </div>

        {/* IMAGEN DEL EVENTO */}

        <div
          style={{
            position: "relative",

            minWidth: 0,

            minHeight: 0,

            height: "100%",

            overflow: "hidden",

            backgroundColor:
              COLORES.azulOscuro,

            borderLeft:
              "2px solid rgba(255,200,1,.55)",
          }}
        >
          <ImagenPromocional
            imagenes={[
              promocion.imagen,
            ]}
            alt={promocion.titulo}
            estilo={{
              objectFit: "contain",

              objectPosition: "center",
            }}
            alternativa={
              <AlternativaEvento />
            }
          />
        </div>
      </div>
    </ContenedorPromocion>
  );
}

// ======================================================
// IMAGEN ALTERNATIVA PARA ENTREVISTAS
// ======================================================

function AlternativaEntrevista() {
  return (
    <div
      style={{
        width: "100%",

        height: "100%",

        display: "flex",

        alignItems: "center",

        justifyContent: "center",

        background:
          "linear-gradient(145deg, #0b87ca, #032a55)",
      }}
    >
      <Icono
        nombre="youtube"
        tamano={100}
        color={COLORES.amarillo}
      />
    </div>
  );
}

// ======================================================
// VARIANTE 2 — ENTREVISTAS
// ======================================================

function PromocionEntrevista({
  promocion,

  idioma,

  altura,
}: PropiedadesVariante & {
  promocion: EntrevistaPromocionPublicacion;
}) {
  const textos =
    TEXTOS[idioma];

  const compacta =
    altura < 240;

  return (
    <ContenedorPromocion
      altura={altura}
      tipo="entrevista"
    >
      <div
        style={{
          position: "relative",

          zIndex: 1,

          height: "100%",

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1fr) minmax(0,1.2fr)",
        }}
      >
        {/* MINIATURA */}

        <div
          style={{
            position: "relative",

            height: "100%",

            minWidth: 0,

            overflow: "hidden",
          }}
        >
          <ImagenPromocional
            imagenes={[
              promocion.imagen,

              promocion.datosEntrevista
                .miniaturaAlternativa,
            ]}
            alt={promocion.titulo}
            estilo={{
              objectFit: "cover",

              objectPosition: "center",
            }}
            alternativa={
              <AlternativaEntrevista />
            }
          />

          <div
            aria-hidden="true"
            style={{
              position: "absolute",

              inset: 0,

              background:
                "linear-gradient(90deg, rgba(0,0,0,.06), rgba(0,0,0,.2))",
            }}
          />

          {/* ICONO DE REPRODUCCIÓN */}

          <div
            aria-hidden="true"
            style={{
              position: "absolute",

              top: "50%",

              left: "50%",

              transform:
                "translate(-50%, -50%)",

              width:
                compacta ? 62 : 82,

              height:
                compacta ? 62 : 82,

              borderRadius:
                "50%",

              backgroundColor:
                "rgba(3,42,85,.86)",

              border:
                "3px solid #ffffff",

              display: "flex",

              alignItems:
                "center",

              justifyContent:
                "center",
            }}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill={COLORES.blanco}
              style={{
                width:
                  compacta ? 28 : 36,

                height:
                  compacta ? 28 : 36,

                marginLeft: 4,
              }}
            >
              <path d="M8 4v16l13-8Z" />
            </svg>
          </div>
        </div>

        {/* INFORMACIÓN DE LA ENTREVISTA */}

        <div
          style={{
            minWidth: 0,

            minHeight: 0,

            boxSizing: "border-box",

            padding:
              compacta
                ? "14px 24px"
                : "24px 30px",

            display: "flex",

            flexDirection: "column",

            justifyContent: "center",

            gap:
              compacta ? 10 : 16,

            overflow: "hidden",
          }}
        >
          <EtiquetaPromocion
            texto={textos.entrevistes}
            icono="youtube"
          />

          <TituloPromocion
            titulo={promocion.titulo}
            altura={altura}
            tieneImagen
          />

          {altura >= 300 &&
            promocion.descripcion && (
              <div
                style={{
                  color:
                    COLORES.blancoSecundario,

                  fontSize: 18,

                  fontWeight: 600,

                  lineHeight: 1.2,

                  ...limitarLineas(2),
                }}
              >
                {promocion.descripcion}
              </div>
            )}

          <TextoAccion
            texto={textos.veureEntrevista}
            compacto={compacta}
          />
        </div>
      </div>
    </ContenedorPromocion>
  );
}

// ======================================================
// ICONO DE RED SOCIAL
// ======================================================

function IconoRedSocial({
  red,
  tamano,
}: {
  red: RedSocialPromocionPublicacion;
  tamano: number;
}) {
  return (
    <div
      style={{
        width: tamano,
        height: tamano,
        flexShrink: 0,

        borderRadius: tamano * 0.2,

        backgroundColor: "#ffffff",

        display: "flex",

        alignItems: "center",
        justifyContent: "center",

        boxSizing: "border-box",

        padding: Math.round(tamano * 0.19),
      }}
    >
      <ImagenPromocional
        imagenes={[
          ICONOS_REDES[red.tipo],
          red.icono,
        ]}
        alt={red.nombre}
        estilo={{
          objectFit: "contain",
        }}
        alternativa={
          <span
            style={{
              color: COLORES.azulOscuro,

              fontSize: tamano * 0.45,

              fontWeight: 900,
            }}
          >
            {red.nombre
              .charAt(0)
              .toUpperCase()}
          </span>
        }
      />
    </div>
  );
}

// ======================================================
// OBTENER USUARIO DE RED SOCIAL
// ======================================================

function obtenerUsuarioRed(
  red: RedSocialPromocionPublicacion,
): string {
  const usuario =
    normalizarTexto(
      red.usuario,
    );

  if (usuario) {
    return usuario;
  }

  return red.nombre;
}

function obtenerUsuarioPrincipal(
  redes: RedSocialPromocionPublicacion[],
): string {
  const instagram =
    redes.find(
      (red) =>
        red.tipo === "instagram",
    );

  const redConUsuario =
    redes.find(
      (red) =>
        Boolean(
          normalizarTexto(red.usuario),
        ),
    );

  const usuario =
    normalizarTexto(
      instagram?.usuario,
    ) ||

    normalizarTexto(
      redConUsuario?.usuario,
    );

  if (!usuario) {
    return "C.B. Andratx";
  }

  return usuario.startsWith("@")
    ? usuario
    : `@${usuario}`;
}

// ======================================================
// VARIANTE 3 — REDES SOCIALES
// ======================================================

function PromocionRedes({
  promocion,

  idioma,

  altura,
}: PropiedadesVariante & {
  promocion: RedesPromocionPublicacion;
}) {
  const textos =
    TEXTOS[idioma];

  const redes =
    promocion.datosRedes.redes
      .slice(0, 5);

  const compacta =
    altura < 240;

  const usuarioPrincipal =
    obtenerUsuarioPrincipal(
      redes,
    );

  const tamanoIcono =
    altura >= 300
      ? 76
      : altura >= 240
        ? 62
        : 48;

  return (
    <ContenedorPromocion
      altura={altura}
      tipo="redes"
    >
      <div
        style={{
          position: "relative",

          zIndex: 1,

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1fr) minmax(0,1.15fr)",

          height: "100%",
        }}
      >
        {/* TEXTO PRINCIPAL */}

        <div
          style={{
            display: "flex",

            flexDirection:
              "column",

            justifyContent:
              "center",

            minWidth: 0,

            minHeight: 0,

            padding:
              compacta
                ? "12px 24px"
                : "20px 30px",

            boxSizing: "border-box",

            gap:
              compacta ? 8 : 13,
          }}
        >
          <EtiquetaPromocion
            texto={textos.xarxes}
          />

          <TituloPromocion
            titulo={promocion.titulo}
            altura={altura}
            tieneImagen
          />

          {!compacta &&
            promocion.descripcion && (
              <div
                style={{
                  color:
                    COLORES.blancoSecundario,

                  fontSize: 18,

                  fontWeight: 600,

                  lineHeight: 1.2,

                  ...limitarLineas(2),
                }}
              >
                {promocion.descripcion}
              </div>
            )}

          <TextoAccion
            texto={textos.seguir}
            compacto={compacta}
          />
        </div>

        {/* ICONOS Y USUARIO */}

        <div
          style={{
            minWidth: 0,

            minHeight: 0,

            boxSizing: "border-box",

            display: "flex",

            flexDirection: "column",

            alignItems: "center",

            justifyContent: "center",

            padding:
              compacta
                ? "12px 18px"
                : "20px 24px",

            gap:
              compacta ? 10 : 15,
          }}
        >
          <div
            style={{
              display: "flex",

              justifyContent:
                "center",

              alignItems:
                "flex-start",

              gap:
                compacta ? 11 : 13,

              width: "100%",
            }}
          >
            {redes.map(
              (red) => (
                <div
                  key={red.tipo}
                  style={{
                    display: "flex",

                    flexDirection:
                      "column",

                    alignItems:
                      "center",

                    minWidth: 0,

                    maxWidth: 90,

                    gap: 6,
                  }}
                >
                  <IconoRedSocial
                    red={red}
                    tamano={tamanoIcono}
                  />

                  {!compacta && (
                    <span
                      style={{
                        fontSize: 11,

                        fontWeight: 700,

                        color:
                          COLORES.blancoSecundario,

                        textAlign:
                          "center",

                        ...limitarLineas(1),
                      }}
                    >
                      {obtenerUsuarioRed(red)}
                    </span>
                  )}
                </div>
              ),
            )}
          </div>

          <div
            style={{
              color:
                COLORES.amarillo,

              fontFamily:
                TIPOGRAFIAS.principal,

              fontSize:
                calcularTamanoTexto(
                  usuarioPrincipal,

                  compacta ? 29 : 38,

                  20,

                  22,
                ),

              fontWeight: 900,

              lineHeight: 1.15,

              textAlign: "center",

              ...limitarLineas(1),
            }}
          >
            {usuarioPrincipal}
          </div>

          {!compacta && (
            <div
              style={{
                color:
                  COLORES.blanco,

                fontSize: 16,

                fontWeight: 700,

                lineHeight: 1.2,
              }}
            >
              cbandratx.es/redes
            </div>
          )}
        </div>
      </div>
    </ContenedorPromocion>
  );
}

// ======================================================
// ICONO SEGÚN FUNCIÓN DE LA WEB
// ======================================================

function obtenerIconoFuncionalidad(
  funcionalidad: string,
): NombreIcono {
  const texto =
    funcionalidad
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

  if (
    texto.includes("calendari") ||
    texto.includes("evento") ||
    texto.includes("esdeveniment")
  ) {
    return "calendario";
  }

  if (
    texto.includes("classific") ||
    texto.includes("clasific")
  ) {
    return "clasificacion";
  }

  if (
    texto.includes("assist") ||
    texto.includes("asist") ||
    texto.includes("virtual")
  ) {
    return "mensaje";
  }

  if (
    texto.includes("partit") ||
    texto.includes("partido")
  ) {
    return "baloncesto";
  }

  return "web";
}

// ======================================================
// FUNCIONALIDAD DE LA WEB
// ======================================================

function FuncionalidadWeb({
  texto,

  compacta,
}: {
  texto: string;

  compacta: boolean;
}) {
  return (
    <div
      style={{
        minWidth: 0,

        display: "flex",

        alignItems: "center",

        gap: 8,

        color:
          COLORES.blanco,

        backgroundColor:
          "rgba(255,255,255,.08)",

        border:
          "1px solid rgba(255,255,255,.15)",

        borderRadius: 8,

        boxSizing: "border-box",

        padding:
          compacta
            ? "7px 10px"
            : "11px 13px",
      }}
    >
      <Icono
        nombre={
          obtenerIconoFuncionalidad(
            texto,
          )
        }
        tamano={
          compacta ? 19 : 25
        }
        color={
          COLORES.amarillo
        }
      />

      <span
        style={{
          color:
            COLORES.blanco,

          fontSize:
            compacta ? 14 : 16,

          fontWeight: 700,

          lineHeight: 1.15,

          ...limitarLineas(1),
        }}
      >
        {texto}
      </span>
    </div>
  );
}

// ======================================================
// VARIANTE 4 — PÁGINA WEB
// ======================================================

function PromocionWeb({
  promocion,

  idioma,

  altura,
}: PropiedadesVariante & {
  promocion: WebPromocionPublicacion;
}) {
  const textos =
    TEXTOS[idioma];

  const compacta =
    altura < 240;

  const seccion =
    promocion.datosWeb.seccionId;

  const etiqueta =
    seccion === "asistente-virtual"
      ? textos.assistent
      : seccion === "calendario"
        ? textos.calendari
        : textos.web;

  const icono: NombreIcono =
    seccion === "asistente-virtual"
      ? "mensaje"
      : seccion === "calendario"
        ? "calendario"
        : "web";

  const funcionalidades =
    promocion.datosWeb.funcionalidades
      .slice(
        0,
        compacta ? 4 : 6,
      );

  return (
    <ContenedorPromocion
      altura={altura}
      tipo="web"
    >
      <div
        style={{
          position: "relative",

          zIndex: 1,

          display: "grid",

          gridTemplateColumns:
            "minmax(0,1.15fr) minmax(0,1fr)",

          height: "100%",
        }}
      >
        {/* INFORMACIÓN DE LA WEB */}

        <div
          style={{
            minWidth: 0,

            minHeight: 0,

            padding:
              compacta
                ? "12px 24px"
                : "20px 30px",

            display: "flex",

            flexDirection:
              "column",

            justifyContent:
              "center",

            boxSizing:
              "border-box",

            gap:
              compacta ? 8 : 12,
          }}
        >
          <EtiquetaPromocion
            texto={etiqueta}
            icono={icono}
          />

          <TituloPromocion
            titulo={promocion.titulo}
            altura={altura}
            tieneImagen
          />

          {!compacta &&
            promocion.descripcion && (
              <div
                style={{
                  fontSize: 17,

                  lineHeight: 1.2,

                  fontWeight: 600,

                  color:
                    COLORES.blancoSecundario,

                  ...limitarLineas(2),
                }}
              >
                {promocion.descripcion}
              </div>
            )}

          <TextoAccion
            texto={
              promocion.textoAccion ||
              textos.visitar
            }
            compacto={compacta}
          />
        </div>

        {/* FUNCIONALIDADES */}

        <div
          style={{
            display: "flex",

            flexDirection:
              "column",

            justifyContent:
              "center",

            minWidth: 0,

            minHeight: 0,

            padding:
              compacta
                ? "12px 20px"
                : "20px 26px",

            gap:
              compacta ? 10 : 15,

            boxSizing:
              "border-box",
          }}
        >
          <div
            style={{
              color:
                COLORES.amarillo,

              fontFamily:
                TIPOGRAFIAS.principal,

              fontSize:
                compacta ? 34 : 43,

              fontWeight: 900,

              lineHeight: 1.05,

              textAlign: "center",
            }}
          >
            cbandratx.es
          </div>

          <div
            style={{
              display: "grid",

              gridTemplateColumns:
                "repeat(2,minmax(0,1fr))",

              gap: 7,
            }}
          >
            {funcionalidades.map(
              (funcionalidad, indice) => (
                <FuncionalidadWeb
                  key={`${funcionalidad}-${indice}`}
                  texto={funcionalidad}
                  compacta={compacta}
                />
              ),
            )}
          </div>
        </div>
      </div>
    </ContenedorPromocion>
  );
}

// ======================================================
// COMPONENTE PRINCIPAL
// ======================================================

export default function TarjetaPromocionPublicacion({
  promocion,

  idioma,

  altura,
}: Propiedades) {
  /*
   * No mostramos publicidad cuando
   * no existe suficiente espacio.
   */

  if (
    !promocion ||
    !Number.isFinite(altura) ||
    altura < ALTO_MINIMO_PROMOCION
  ) {
    return null;
  }

  /*
   * Limitamos el tamaño máximo para
   * que la publicidad no adquiera
   * más protagonismo que los partidos.
   */

  const alturaFinal =
    Math.min(
      ALTO_MAXIMO_PROMOCION,

      Math.floor(altura),
    );

  const idiomaFinal =
    idioma === "es"
      ? "es"
      : "ca";

  // ====================================================
  // SELECCIONAR VARIANTE
  // ====================================================

  switch (promocion.tipo) {
    case "evento":
      return (
        <PromocionEvento
          promocion={promocion}
          idioma={idiomaFinal}
          altura={alturaFinal}
        />
      );

    case "entrevista":
      return (
        <PromocionEntrevista
          promocion={promocion}
          idioma={idiomaFinal}
          altura={alturaFinal}
        />
      );

    case "redes":
      return (
        <PromocionRedes
          promocion={promocion}
          idioma={idiomaFinal}
          altura={alturaFinal}
        />
      );

    case "web":
      return (
        <PromocionWeb
          promocion={promocion}
          idioma={idiomaFinal}
          altura={alturaFinal}
        />
      );

    default:
      return null;
  }
}
