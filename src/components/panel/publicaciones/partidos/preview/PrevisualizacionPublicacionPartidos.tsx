import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import PaginaPublicacionPartidos, {
  ANCHO_PUBLICACION,
  calcularDimensionesPublicacion,
} from "./PaginaPublicacionPartidos";
import type {
  ConfiguracionPromocionPublicacion,
  IdiomaPublicacionPartidos,
  PartidoPublicacion,
} from "@tipos/PublicacionPartidosPanel";

interface DatosDiseno {
  titulo: string;
  idioma: IdiomaPublicacionPartidos;
  partidos: PartidoPublicacion[];
  fondo: string | null;
  promocion?: ConfiguracionPromocionPublicacion | null;
}
interface Propiedades extends DatosDiseno {
  nombre: string;
  partidosPorImagen?: number;
  deshabilitado?: boolean;
}
type Calidad = "normal" | "alta";
type NombreIcono = "descargar" | "mas" | "menos" | "ampliar" | "cerrar" | "ajustar" | "alerta" | "check";
const TIEMPO_MAXIMO = 15000;
const MAXIMO_CANVAS = 16384;
const MAXIMO_PIXELES = 32000000;
const BOTON = "inline-flex min-h-9 items-center justify-center gap-2 rounded-xl border border-outline-variant px-3 py-2 text-xs font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-40";
const PRINCIPAL = "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:cursor-not-allowed disabled:opacity-40";

function Icono({ nombre, clase = "h-4 w-4" }: { nombre: NombreIcono; clase?: string }) {
  const trazados: Record<NombreIcono, ReactNode> = {
    descargar: <path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5" />,
    mas: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M10.5 7.5v6M7.5 10.5h6"/></>,
    menos: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5M7.5 10.5h6"/></>,
    ampliar: <path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5"/>,
    cerrar: <path d="m6 6 12 12M18 6 6 18"/>,
    ajustar: <><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m9 9-3 3 3 3M15 9l3 3-3 3"/></>,
    alerta: <><circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
  };
  return <svg className={clase} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{trazados[nombre]}</svg>;
}
function Cargando() {
  return <span aria-hidden="true" className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current"/>;
}
function esperar(ms: number): Promise<void> {
  return new Promise(resolve => window.setTimeout(resolve, ms));
}
function esperarRenderizado(): Promise<void> {
  return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}
function nombreArchivo(nombre: string) {
  return (nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "partidos-cb-andratx") + ".png";
}
function calcularResolucion(alto: number, calidad: Calidad) {
  const solicitada = calidad === "alta" ? 2 : 1;
  const escala = Math.min(solicitada, MAXIMO_CANVAS / ANCHO_PUBLICACION, MAXIMO_CANVAS / alto, Math.sqrt(MAXIMO_PIXELES / (ANCHO_PUBLICACION * alto)));
  return { ancho: Math.max(1, Math.floor(ANCHO_PUBLICACION * escala)), alto: Math.max(1, Math.floor(alto * escala)), reducida: escala < solicitada };
}
function formato(n: number) { return n.toLocaleString("es-ES"); }

// Esperar también las imágenes alternativas que React activa si falla un escudo o una miniatura.
async function esperarImagen(imagen: HTMLImageElement, tiempo = TIEMPO_MAXIMO): Promise<boolean> {
  if (!imagen.complete) {
    await new Promise<void>(resolve => {
      let timer: number;
      function terminar() {
        window.clearTimeout(timer);
        imagen.removeEventListener("load", terminar);
        imagen.removeEventListener("error", terminar);
        resolve();
      }
      timer = window.setTimeout(terminar, tiempo);
      imagen.addEventListener("load", terminar, { once: true });
      imagen.addEventListener("error", terminar, { once: true });
      if (imagen.complete) terminar();
    });
  }
  if (!imagen.complete || !imagen.naturalWidth) return false;
  if (typeof imagen.decode === "function") {
    return Promise.race([imagen.decode().then(() => true, () => false), esperar(tiempo).then(() => false)]);
  }
  return true;
}
async function esperarImagenes(elemento: HTMLElement) {
  const limite = Date.now() + TIEMPO_MAXIMO;
  let anterior = "";
  while (Date.now() < limite) {
    const imagenes = Array.from(elemento.querySelectorAll("img"));
    const resultados = await Promise.all(imagenes.map(img => esperarImagen(img, Math.max(1, limite - Date.now()))));
    await esperarRenderizado();
    const actuales = Array.from(elemento.querySelectorAll("img"));
    const firma = actuales.map(img => `${img.currentSrc || img.src}:${img.naturalWidth}`).join("|");
    if (firma === anterior && resultados.every(Boolean) && actuales.every(img => img.complete && img.naturalWidth > 0)) return;
    anterior = firma;
    await esperar(100);
  }
  const pendientes = Array.from(elemento.querySelectorAll("img")).filter(img => !img.complete || !img.naturalWidth);
  if (pendientes.length) throw new Error(`No han terminado de cargar ${pendientes.length} imágenes. Revisa los recursos gráficos y vuelve a intentarlo.`);
}
function partidosSinEscudos(elemento: HTMLElement, partidos: PartidoPublicacion[]) {
  return Array.from(elemento.querySelectorAll("article")).flatMap((tarjeta, i) => {
    const partido = partidos[i];
    const imagenes = Array.from(tarjeta.querySelectorAll<HTMLImageElement>('img[alt^="Escudo de "]'));
    return partido && imagenes.filter(img => img.complete && img.naturalWidth > 0).length < 2 ? [`${partido.nombreEquipo} – ${partido.nombreRival}`] : [];
  });
}
function blobADataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => typeof lector.result === "string" ? resolve(lector.result) : reject(new Error("No se ha podido leer la imagen."));
    lector.onerror = () => reject(new Error("No se ha podido leer el recurso gráfico."));
    lector.readAsDataURL(blob);
  });
}
function imagenACanvas(imagen: HTMLImageElement): string {
  if (!imagen.complete || !imagen.naturalWidth || !imagen.naturalHeight) throw new Error("Imagen no disponible.");
  const canvas = document.createElement("canvas");
  canvas.width = imagen.naturalWidth;
  canvas.height = imagen.naturalHeight;
  try {
    const contexto = canvas.getContext("2d");
    if (!contexto) throw new Error("No se ha podido crear el lienzo.");
    contexto.drawImage(imagen, 0, 0);
    return canvas.toDataURL("image/png");
  } finally { canvas.width = 0; canvas.height = 0; }
}
function crearConversorImagenes() {
  const cache = new Map<string, Promise<string>>();
  return function convertir(origen: string, imagen?: HTMLImageElement): Promise<string> {
    if (origen.startsWith("data:image/")) return Promise.resolve(origen);
    const url = new URL(origen, window.location.origin);
    const anterior = cache.get(url.href);
    if (anterior) return anterior;
    const promesa = (async () => {
      try {
        const respuesta = await fetch(url.href, { credentials: url.origin === window.location.origin ? "same-origin" : "omit", cache: "default", signal: AbortSignal.timeout(TIEMPO_MAXIMO) });
        if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
        const blob = await respuesta.blob();
        if (!blob.size || !blob.type.toLowerCase().startsWith("image/")) throw new Error("El recurso recibido no es una imagen.");
        return await blobADataUrl(blob);
      } catch {
        if (imagen) { try { return imagenACanvas(imagen); } catch { /* La imagen puede estar restringida por CORS. */ } }
        const promocional = imagen?.hasAttribute("data-imagen-promocional");
        throw new Error(promocional
          ? `No se puede incorporar la imagen promocional «${imagen?.alt || "sin título"}» al PNG. Es posible que su servidor no permita exportarla. Elige otra promoción o desactívala.`
          : `No se puede incorporar el recurso gráfico al PNG: ${imagen?.alt || url.pathname}.`);
      }
    })();
    cache.set(url.href, promesa);
    return promesa;
  };
}
async function incrustarImagenes(original: HTMLElement, copia: HTMLElement, convertir: ReturnType<typeof crearConversorImagenes>) {
  const imagenes = Array.from(original.querySelectorAll("img"));
  await Promise.all(Array.from(copia.querySelectorAll("img")).map(async (img, i) => {
    const origen = imagenes[i];
    const url = origen?.currentSrc || origen?.src || img.src;
    if (!url) throw new Error("Se ha encontrado una imagen sin origen.");
    const datos = await convertir(url, origen);
    img.removeAttribute("srcset"); img.removeAttribute("sizes"); img.removeAttribute("crossorigin");
    img.loading = "eager"; img.src = datos;
    if (!await esperarImagen(img)) throw new Error(`No se ha podido incorporar ${img.alt || "una imagen"} al PNG.`);
  }));
}
async function incrustarFondos(original: HTMLElement, copia: HTMLElement, convertir: ReturnType<typeof crearConversorImagenes>) {
  const originales = [original, ...Array.from(original.querySelectorAll("*"))];
  const copias = [copia, ...Array.from(copia.querySelectorAll("*"))];
  await Promise.all(copias.map(async (nodo, i) => {
    if (!(nodo instanceof HTMLElement) || !originales[i]) return;
    let fondo = getComputedStyle(originales[i]).backgroundImage;
    if (!fondo.includes("url(")) return;
    for (const coincidencia of Array.from(fondo.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)/g))) {
      const url = (coincidencia[1] ?? coincidencia[2] ?? coincidencia[3] ?? "").trim();
      if (url) fondo = fondo.replace(coincidencia[0], `url("${await convertir(url)}")`);
    }
    nodo.style.backgroundImage = fondo;
  }));
}

// La descarga utiliza una copia del mismo diseño, sin zoom ni controles del editor.
async function generarPNG(elemento: HTMLElement, diseno: DatosDiseno, calidad: Calidad, progreso: (texto: string) => void): Promise<{ archivo: Blob; ancho: number; alto: number } | null> {
  const alto = calcularDimensionesPublicacion(diseno.partidos.length, diseno.promocion).alto;
  const resolucion = calcularResolucion(alto, calidad);
  progreso("Comprobando escudos y recursos promocionales...");
  await esperarImagenes(elemento);
  const faltantes = partidosSinEscudos(elemento, diseno.partidos);
  if (faltantes.length && !window.confirm(`Hay ${faltantes.length} partidos con algún escudo no disponible:\n\n${faltantes.slice(0, 10).join("\n")}${faltantes.length > 10 ? `\nY ${faltantes.length - 10} más.` : ""}\n\n¿Quieres descargar igualmente la publicación?`)) return null;
  progreso("Comprobando tipografías...");
  if ("fonts" in document && !await Promise.race([document.fonts.ready.then(() => true), esperar(TIEMPO_MAXIMO).then(() => false)])) throw new Error("Las tipografías no han terminado de cargar.");
  const contenedor = document.createElement("div");
  contenedor.setAttribute("aria-hidden", "true");
  Object.assign(contenedor.style, { position: "fixed", left: "-30000px", top: "0", width: `${ANCHO_PUBLICACION}px`, height: `${alto}px`, pointerEvents: "none", overflow: "hidden" });
  const copia = elemento.cloneNode(true) as HTMLElement;
  Object.assign(copia.style, { width: `${ANCHO_PUBLICACION}px`, minWidth: `${ANCHO_PUBLICACION}px`, height: `${alto}px`, margin: "0", padding: "0", transform: "none", border: "none", borderRadius: "0", boxShadow: "none" });
  contenedor.appendChild(copia); document.body.appendChild(contenedor);
  let canvas: HTMLCanvasElement | null = null;
  try {
    const convertir = crearConversorImagenes();
    progreso("Incorporando escudos, publicidad y decoraciones...");
    await incrustarImagenes(elemento, copia, convertir);
    await incrustarFondos(elemento, copia, convertir);
    await esperarRenderizado();
    progreso("Generando la publicación PNG...");
    const { toCanvas } = await import("html-to-image");
    canvas = await toCanvas(copia, { width: ANCHO_PUBLICACION, height: alto, canvasWidth: resolucion.ancho, canvasHeight: resolucion.alto, pixelRatio: 1, cacheBust: false, skipAutoScale: true, backgroundColor: "#10258b", style: { transform: "none", transformOrigin: "top left", width: `${ANCHO_PUBLICACION}px`, height: `${alto}px`, minWidth: `${ANCHO_PUBLICACION}px`, margin: "0", padding: "0", border: "none", borderRadius: "0", boxShadow: "none" } });
    if (canvas.width !== resolucion.ancho || canvas.height !== resolucion.alto) throw new Error("El navegador no ha podido generar las dimensiones solicitadas.");
    const lienzo = canvas;
    const archivo = await new Promise<Blob>((resolve, reject) => lienzo.toBlob(blob => blob ? resolve(blob) : reject(new Error("No se ha podido crear el PNG.")), "image/png"));
    return { archivo, ancho: lienzo.width, alto: lienzo.height };
  } finally {
    contenedor.remove();
    if (canvas) { canvas.width = 0; canvas.height = 0; }
  }
}
function descargarArchivo(archivo: Blob, nombre: string) {
  const url = URL.createObjectURL(archivo);
  const enlace = document.createElement("a"); enlace.href = url; enlace.download = nombre;
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function Lienzo({ diseno, ampliado = false }: { diseno: DatosDiseno; ampliado?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [automatica, setAutomatica] = useState(0.35);
  const [manual, setManual] = useState<number | null>(null);
  const escala = manual ?? automatica;
  const alto = calcularDimensionesPublicacion(diseno.partidos.length, diseno.promocion).alto;
  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return;
    const actualizar = () => setAutomatica(Math.min(1, Math.max(0.01, (elemento.clientWidth - 24) / ANCHO_PUBLICACION)));
    actualizar();
    const observador = new ResizeObserver(actualizar); observador.observe(elemento);
    return () => observador.disconnect();
  }, []);
  return <div className="min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant/50 p-3">
      <div className="flex items-center gap-1">
        <button type="button" className={BOTON} aria-label="Reducir zoom" disabled={escala <= 0.1} onClick={() => setManual(Math.max(0.1, escala - 0.1))}><Icono nombre="menos"/></button>
        <span className="min-w-12 text-center text-xs font-bold tabular-nums">{Math.round(escala * 100)}%</span>
        <button type="button" className={BOTON} aria-label="Ampliar zoom" disabled={escala >= 1.5} onClick={() => setManual(Math.min(1.5, escala + 0.1))}><Icono nombre="mas"/></button>
        <button type="button" className={BOTON} aria-pressed={manual === null} onClick={() => setManual(null)}><Icono nombre="ajustar"/> Ajustar</button>
      </div>
      <span className="text-[11px] tabular-nums text-on-surface-variant">{formato(ANCHO_PUBLICACION)} × {formato(alto)} px</span>
    </div>
    <div ref={ref} className={`relative w-full overflow-auto bg-surface-container-high ${ampliado ? "max-h-[calc(100dvh-14rem)]" : "max-h-[75dvh]"}`} style={{ backgroundImage: "radial-gradient(rgba(128,128,128,.16) 1px, transparent 1px)", backgroundSize: "16px 16px", scrollbarGutter: "stable" }}>
      <div style={{ boxSizing: "border-box", width: "max-content", minWidth: "100%", padding: 12, display: "flex", justifyContent: "center" }}>
        <div style={{ position: "relative", flexShrink: 0, width: ANCHO_PUBLICACION * escala, height: alto * escala, overflow: "hidden", backgroundColor: "#10258b", boxShadow: "0 5px 18px rgba(0,0,0,.18)" }}>
          <div style={{ position: "absolute", top: 0, left: 0, width: ANCHO_PUBLICACION, height: alto, transform: `scale(${escala})`, transformOrigin: "top left" }}>
            <PaginaPublicacionPartidos {...diseno}/>
          </div>
        </div>
      </div>
    </div>
  </div>;
}
function Modal({ nombre, diseno, exportando, deshabilitado, alCerrar, alDescargar, estado }: { nombre: string; diseno: DatosDiseno; exportando: boolean; deshabilitado: boolean; alCerrar: () => void; alDescargar: () => void; estado: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialogo = ref.current;
    if (!dialogo) return;
    const anterior = document.body.style.overflow;
    if (!dialogo.open) dialogo.showModal();
    document.body.style.overflow = "hidden";
    return () => { if (dialogo.open) dialogo.close(); document.body.style.overflow = anterior; };
  }, []);
  return <dialog ref={ref} aria-label="Previsualización ampliada" onCancel={e => { e.preventDefault(); if (!exportando) alCerrar(); }} className="fixed inset-0 m-auto max-h-[96dvh] w-[calc(100%-1rem)] max-w-6xl overflow-auto rounded-2xl border border-outline-variant bg-surface-container-lowest p-0 text-on-surface shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm sm:w-[calc(100%-3rem)]">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant/50 p-4">
      <div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold">{nombre}</h2><p className="text-xs text-on-surface-variant">{diseno.partidos.length} partidos · Una única imagen</p></div>
      <button type="button" className={PRINCIPAL} disabled={deshabilitado} onClick={alDescargar}>{exportando ? <Cargando/> : <Icono nombre="descargar"/>} Descargar PNG</button>
      <button type="button" className={BOTON} disabled={exportando} onClick={alCerrar} aria-label="Cerrar previsualización"><Icono nombre="cerrar"/></button>
    </header>
    {estado && <div className="p-3">{estado}</div>}
    <Lienzo diseno={diseno} ampliado/>
  </dialog>;
}

export default function PrevisualizacionPublicacionPartidos({ nombre, titulo, idioma, partidos, fondo, promocion, deshabilitado = false }: Propiedades) {
  const exportacionRef = useRef<HTMLDivElement>(null);
  const bloqueo = useRef(false);
  const [exportando, setExportando] = useState(false);
  const [progreso, setProgreso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [calidad, setCalidad] = useState<Calidad>("normal");
  const [ampliado, setAmpliado] = useState(false);
  const [instantanea, setInstantanea] = useState<DatosDiseno | null>(null);
  const visibles = useMemo(() => [...partidos].filter(p => p.visible && p.estado !== "descansa").sort((a,b) => a.orden - b.orden), [partidos]);
  const diseno: DatosDiseno = { titulo, idioma, partidos: visibles, fondo, promocion: promocion ?? null };
  const dimensiones = calcularDimensionesPublicacion(visibles.length, promocion);
  const resolucion = calcularResolucion(dimensiones.alto, calidad);
  const descargaBloqueada = deshabilitado || exportando || !visibles.length;
  const disenoExportacion = instantanea ?? diseno;
  const altoExportacion = calcularDimensionesPublicacion(disenoExportacion.partidos.length, disenoExportacion.promocion).alto;
  useEffect(() => { if (!bloqueo.current) { setError(null); setMensaje(null); } }, [nombre, titulo, idioma, partidos, fondo, promocion, calidad]);

  async function descargar() {
    if (descargaBloqueada || bloqueo.current) return;
    bloqueo.current = true; setExportando(true); setError(null); setMensaje(null); setProgreso("Preparando el diseño...");
    try {
      // Congelamos también la publicidad: no se vuelve a sortear durante la exportación.
      const datos: DatosDiseno = structuredClone(diseno);
      const archivo = nombreArchivo(nombre);
      const calidadElegida = calidad;
      setInstantanea(datos);
      await esperarRenderizado();
      const elemento = exportacionRef.current;
      if (!elemento) throw new Error("No se ha podido preparar el lienzo de exportación.");
      const resultado = await generarPNG(elemento, datos, calidadElegida, setProgreso);
      if (!resultado) { setMensaje("Descarga cancelada para revisar los escudos."); return; }
      descargarArchivo(resultado.archivo, archivo);
      setMensaje(`Imagen generada: ${formato(resultado.ancho)} × ${formato(resultado.alto)} px.`);
    } catch (e) {
      console.error("[PUBLICACIONES] Error durante la exportación:", e);
      setError(e instanceof Error ? e.message : "No se ha podido generar el PNG.");
    } finally { bloqueo.current = false; setExportando(false); setInstantanea(null); setProgreso(null); }
  }
  const estado = error ? <div role="alert" className="rounded-xl bg-error-container p-3 text-xs text-on-error-container"><strong>Error de exportación</strong><p className="mt-1 break-words">{error}</p></div> : exportando ? <div role="status" className="flex items-center gap-2 rounded-xl bg-primary-container/40 p-3 text-xs"><Cargando/>{progreso || "Preparando imagen..."}</div> : mensaje ? <div role="status" className="rounded-xl bg-primary-container/40 p-3 text-xs">{mensaje}</div> : null;
  return <section className="min-w-0 overflow-hidden rounded-2xl border border-outline-variant/60 bg-surface-container-lowest shadow-sm">
    <header className="border-b border-outline-variant/50 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-bold text-on-surface">Previsualización</h2><p className="mt-1 text-xs text-on-surface-variant">El diseño se actualiza al modificar los partidos o la promoción.</p></div><button type="button" className={BOTON} onClick={() => setAmpliado(true)} aria-label="Ampliar previsualización"><Icono nombre="ampliar"/></button></div>
      <div className="mt-4 grid grid-cols-3 gap-2">{[{ valor: visibles.length, etiqueta: "Partidos" }, { valor: visibles.length ? 1 : 0, etiqueta: "Imagen" }, { valor: "PNG", etiqueta: "Formato" }].map(item => <div key={item.etiqueta} className="rounded-lg bg-surface-container-low p-3"><p className="text-xl font-black text-primary">{item.valor}</p><p className="text-[10px] text-on-surface-variant">{item.etiqueta}</p></div>)}</div>
      {dimensiones.mostrarPromocion && <p className="mt-3 text-xs text-on-surface-variant">Promoción incluida: <strong>{promocion?.seleccionada?.titulo}</strong> · {dimensiones.altoPromocion} px</p>}
      {!dimensiones.mostrarPromocion && promocion?.seleccionada && promocion.modo !== "ninguno" && <p className="mt-3 text-xs text-on-surface-variant">La promoción se conserva, pero no cabe en esta imagen.</p>}
    </header>
    <Lienzo diseno={diseno}/>
    <div className="space-y-4 border-t border-outline-variant/50 p-4 sm:p-5">
      <div><h3 className="text-sm font-bold">Exportar publicación</h3><p className="mt-1 text-xs text-on-surface-variant">Se descargará una única imagen con todos los partidos visibles y la publicidad que aparezca en el diseño.</p></div>
      <fieldset disabled={exportando}><legend className="mb-2 text-xs font-semibold">Resolución de exportación</legend><div className="grid grid-cols-2 gap-2">{([{ valor: "normal", titulo: "Original", descripcion: "1080 px de ancho" }, { valor: "alta", titulo: "Alta calidad", descripcion: "Hasta 2160 px de ancho" }] as const).map(opcion => <button key={opcion.valor} type="button" aria-pressed={calidad === opcion.valor} onClick={() => setCalidad(opcion.valor)} className={`rounded-xl border p-3 text-left ${calidad === opcion.valor ? "border-primary bg-primary-container/50" : "border-outline-variant bg-surface-container-low"}`}><div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{opcion.titulo}</span>{calidad === opcion.valor && <Icono nombre="check" clase="h-4 w-4 text-primary"/>}</div><p className="mt-1 text-[11px] text-on-surface-variant">{opcion.descripcion}</p></button>)}</div></fieldset>
      <dl className="space-y-2 rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 text-xs">{[{ etiqueta: "Archivo", valor: nombreArchivo(nombre) }, { etiqueta: "Dimensiones", valor: `${formato(resolucion.ancho)} × ${formato(resolucion.alto)} px` }, { etiqueta: "Formato", valor: "PNG" }, { etiqueta: "Publicidad", valor: dimensiones.mostrarPromocion ? "Incluida" : "No incluida" }].map(item => <div key={item.etiqueta} className="flex items-start justify-between gap-3"><dt className="text-on-surface-variant">{item.etiqueta}</dt><dd className="min-w-0 break-all text-right font-semibold">{item.valor}</dd></div>)}</dl>
      {resolucion.reducida && <div className="rounded-xl border border-amber-500/30 p-3 text-xs"><strong>Resolución adaptada</strong><p className="mt-1">La resolución se ha reducido para respetar los límites del lienzo del navegador. Se mantiene una única imagen.</p></div>}
      {!visibles.length && <p className="rounded-xl bg-surface-container-low p-3 text-xs">Añade o muestra al menos un partido para descargar la publicación.</p>}
      {estado}
      <button type="button" className={`${PRINCIPAL} w-full min-h-12`} disabled={descargaBloqueada} onClick={() => void descargar()}>{exportando ? <Cargando/> : <Icono nombre="descargar"/>}{exportando ? "Generando PNG..." : "Descargar publicación PNG"}</button>
      <p className="text-center text-[10px] text-on-surface-variant">El zoom no afecta a la calidad de descarga.</p>
    </div>
    <div aria-hidden="true" className="pointer-events-none fixed left-[-30000px] top-0" style={{ width: ANCHO_PUBLICACION, height: altoExportacion }}><PaginaPublicacionPartidos ref={exportacionRef} {...disenoExportacion}/></div>
    {ampliado && <Modal nombre={nombre} diseno={diseno} exportando={exportando} deshabilitado={descargaBloqueada} alCerrar={() => setAmpliado(false)} alDescargar={() => void descargar()} estado={estado}/>}
  </section>;
}
