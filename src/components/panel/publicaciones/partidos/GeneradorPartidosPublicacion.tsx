import { useEffect, useRef, useState } from "react";
import EditorPartidosPublicacion from "./editor/EditorPartidosPublicacion";
import PrevisualizacionPublicacionPartidos from "./preview/PrevisualizacionPublicacionPartidos";
import { calcularDimensionesPublicacion } from "./preview/PaginaPublicacionPartidos";
import { CONFIGURACION_PROMOCION_PREDETERMINADA } from "@tipos/PublicacionPartidosPanel";
import type {
  ConfiguracionPromocionPublicacion,
  PromocionPublicacion,
  PromocionesDisponiblesPublicacion,
  RespuestaPromocionesPublicacion,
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

interface Propiedades {
  publicacionInicial?: PublicacionPartidosPanel | null;
}

type Operacion = "guardar" | "actualizar" | "archivar";
interface ResumenActualizacion {
  nuevos: number;
  modificados: number;
  datosActualizados: number;
  escudosActualizados: number;
  sinCambios: number;
  noEncontrados: string[];
  conflictos: string[];
}

const API = "/api/panel/publicaciones/partidos";
const PANEL = "/panel/publicaciones/partidos";
const ESCUDO = "/favicon.svg";
const ENDPOINT_ESCUDO = `${API}/escudo-fbib`;
const FONDO = "/img/partidosSemana/fondo.png";
const CAMPOS: CampoModificadoPartido[] = [
  "fecha", "hora", "campo", "pabellon", "municipio", "direccion",
  "localidad", "codigoPostal", "equipacion", "nombreEquipo", "nombreRival",
  "categoria", "competicion", "nivel", "grupo", "jornada", "local",
];
const IMPORTANTES = new Set<CampoModificadoPartido>([
  "fecha", "hora", "campo", "pabellon", "municipio", "direccion",
  "localidad", "codigoPostal", "equipacion", "local",
]);
const ESTADOS: Record<EstadoPublicacionPartidos, string> = {
  borrador: "Borrador", finalizada: "Finalizada", archivada: "Archivada",
};
const BOTON = "min-h-10 rounded-xl border border-outline-variant px-4 py-2 text-sm font-semibold text-on-surface-variant transition hover:border-primary hover:text-primary disabled:opacity-40";
const PRINCIPAL = "min-h-10 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-40";
const PANEL_CLASE = "rounded-2xl border border-outline-variant/60 bg-surface-container-lowest p-4 shadow-sm sm:p-5";
const INPUT = "w-full rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-sm text-on-surface outline-none focus:border-primary disabled:opacity-50";

function texto(valor: unknown): string | null {
  return typeof valor === "string" || typeof valor === "number" ? String(valor).trim() || null : null;
}
// Comparar datos por su contenido, no por diferencias de presentación.
function normalizarComparacion(valor: unknown): string | boolean | null {
  if (typeof valor === "boolean") return valor;
  if (typeof valor !== "string" && typeof valor !== "number") return null;
  return String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().trim().replace(/\s+/g, " ") || null;
}
function igual(a: unknown, b: unknown): boolean {
  return normalizarComparacion(a) === normalizarComparacion(b);
}
function normalizarHoraComparacion(valor: string | null): string | null {
  const hora = texto(valor);
  const partes = hora?.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  return partes ? `${partes[1].padStart(2, "0")}:${partes[2]}` : hora;
}
function localidadComparacion(datos: DatosOriginalesPartidoPublicacion): string | null {
  return (texto(datos.localidad) ?? texto(datos.municipio))?.replace(/^\d{5}\s+/, "").trim() || null;
}
function instalacionComparacion(datos: DatosOriginalesPartidoPublicacion, localidadAlternativa: string | null = null): string | null {
  const nombre = texto(datos.pabellon) ?? texto(datos.campo);
  if (!nombre) return null;
  const partes = nombre.split("·").map(p => p.trim()).filter(Boolean);
  const localidad = localidadComparacion(datos) ?? localidadAlternativa;
  if (localidad && partes.length > 1 && igual(partes[partes.length - 1].replace(/^\d{5}\s+/, ""), localidad)) partes.pop();
  return partes.join(" · ");
}
function valorComparable(datos: DatosOriginalesPartidoPublicacion, campo: CampoModificadoPartido, localidadAlternativa: string | null = null) {
  if (campo === "campo" || campo === "pabellon") return instalacionComparacion(datos, localidadAlternativa);
  if (campo === "localidad" || campo === "municipio") return localidadComparacion(datos);
  if (campo === "hora") return normalizarHoraComparacion(datos.hora);
  return datos[campo];
}
function aplicarDato(datos: DatosOriginalesPartidoPublicacion, campo: CampoModificadoPartido, origen: DatosOriginalesPartidoPublicacion) {
  if (campo === "campo") {
    const instalacion = instalacionComparacion(origen) ?? "";
    datos.campo = instalacion;
    datos.pabellon = instalacion || null;
  } else if (campo === "localidad") {
    const localidad = localidadComparacion(origen);
    datos.localidad = localidad;
    datos.municipio = localidad;
  } else {
    Object.assign(datos, { [campo]: origen[campo] });
  }
}
function fechaVisible(fecha: string): string {
  return fecha.split("-").reverse().join("/");
}
function analizarUrl(valor: string): URL | null {
  try { return new URL(valor, "https://cbandratx.es"); } catch { return null; }
}
function idValido(valor: unknown): string | null {
  const id = texto(valor);
  return id && /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
}
function urlEscudo(id: unknown): string | null {
  const valido = idValido(id);
  return valido ? `${ENDPOINT_ESCUDO}?${new URLSearchParams({ equipoFbibId: valido })}` : null;
}
function esAutomatico(logo: string): boolean {
  const url = analizarUrl(logo);
  return !!url && (url.pathname === ENDPOINT_ESCUDO || url.hostname === "fbib.es" || url.hostname.endsWith(".fbib.es"));
}
function esUrlImagen(logo: string): boolean {
  return /^(https?:\/\/|data:image\/)/i.test(logo) || (logo.startsWith("/") && !logo.startsWith("//"));
}
function idDesdeLogo(logo: string | null): string | null {
  const url = logo ? analizarUrl(logo) : null;
  if (url?.pathname !== ENDPOINT_ESCUDO) return null;
  return idValido(url.searchParams.get("equipoFbibId") || url.searchParams.get("idEquipo"));
}
function normalizarLogo(logo: string | null, id: string | null): string | null {
  if (logo && esUrlImagen(logo) && !esAutomatico(logo)) return logo;
  return urlEscudo(id || idDesdeLogo(logo)) || (logo && esUrlImagen(logo) ? logo : null);
}
function actualizarEscudosPartido(partido: PartidoPublicacion): PartidoPublicacion {
  const local = partido.local !== false;
  const guardado = partido.logoRival || (local ? partido.escudoEquipoVisitante : partido.escudoEquipoLocal) || null;
  const rivalFbibId = idValido(partido.rivalFbibId) || idDesdeLogo(guardado);
  const logoRival = normalizarLogo(guardado, rivalFbibId);
  return { ...partido, rivalFbibId, imagenEquipo: ESCUDO, logoRival,
    escudoEquipoLocal: local ? ESCUDO : logoRival,
    escudoEquipoVisitante: local ? logoRival : ESCUDO };
}
function normalizarOrden(partidos: PartidoPublicacion[]): PartidoPublicacion[] {
  return partidos.filter(p => p.estado !== "descansa").map((p, i) => ({ ...p, orden: i + 1 }));
}
function preparar(publicacion: PublicacionPartidosPanel, reparar = true): PublicacionPartidosPanel {
  const partidos = normalizarOrden([...publicacion.partidos].sort((a,b) => a.orden - b.orden));
  return { ...publicacion, partidos: reparar ? partidos.map(actualizarEscudosPartido) : partidos,
    fondo: reparar && (!publicacion.fondo || publicacion.fondo === "/img/fondo.png") ? FONDO : publicacion.fondo,
    partidosPorImagen: 20 };
}
function clave(p: PartidoPublicacion): string {
  if (p.origen === "cba") return `cba-${p.idRegistro ?? p.id.replace(/^cba-/, "")}`;
  const id = p.idPartidoFbib ?? p.partidoFbibId;
  return id ? `fbib-${id}` : `${p.origen}-${p.id}`;
}
function referencia(p: PartidoPublicacion | PartidoPeriodoFbibPublicacion): DatosOriginalesPartidoPublicacion {
  return {
    fecha: p.fecha ?? null, hora: p.hora ?? null,
    nombreEquipo: p.nombreEquipo, nombreRival: p.nombreRival,
    categoria: p.categoria ?? null, competicion: p.competicion ?? null,
    nivel: p.nivel ?? null, grupo: p.grupo ?? null, jornada: p.jornada ?? null,
    campo: p.campo ?? "", pabellon: p.pabellon ?? null, municipio: p.municipio ?? null,
    direccion: p.direccion ?? null, localidad: p.localidad ?? null,
    codigoPostal: p.codigoPostal ?? null, equipacion: p.equipacion ?? null, local: p.local ?? null,
  };
}
function importar(p: PartidoPeriodoFbibPublicacion, orden: number): PartidoPublicacion {
  const origen = p.origen === "cba" ? "cba" : "fbib";
  const idFbib = origen === "fbib" ? p.idPartidoFbib ?? p.partidoFbibId ?? null : null;
  const idRegistro = p.idRegistro ?? (origen === "cba" ? p.id ?? null : null);
  const id = (origen === "cba" ? idRegistro : idFbib) ?? p.id ?? crypto.randomUUID();
  const estado = p.estadoPartido ?? "partido";
  const datos = referencia(p);
  return actualizarEscudosPartido({ ...datos, id: `${origen}-${id}`, orden, visible: true, origen, estado,
    partidoFbibId: idFbib, idPartidoFbib: idFbib, idRegistro,
    equipoId: p.equipoId || null, equipoFbibId: p.equipoFbibId || null,
    rivalFbibId: p.rivalFbibId, imagenEquipo: ESCUDO, logoRival: p.logoRival,
    escudoEquipoLocal: p.escudoEquipoLocal ?? null, escudoEquipoVisitante: p.escudoEquipoVisitante ?? null,
    datosOriginales: datos, camposModificados: [], mostrarMarcaEstado: estado !== "partido", ultimaModificacion: null });
}
function combinar(guardados: PartidoPublicacion[], recibidos: PartidoPeriodoFbibPublicacion[]) {
  const importados = new Map(recibidos.map((p,i) => { const nuevo = importar(p,i+1); return [clave(nuevo), nuevo] as const; }));
  const resumen: ResumenActualizacion = { nuevos: 0, modificados: 0, datosActualizados: 0, escudosActualizados: 0, sinCambios: 0, noEncontrados: [], conflictos: [] };
  const partidos: PartidoPublicacion[] = [];
  for (const guardado of guardados) {
    if (guardado.estado === "descansa") continue;
    if (guardado.origen === "manual") { partidos.push(actualizarEscudosPartido(guardado)); continue; }
    const nuevo = importados.get(clave(guardado));
    if (!nuevo) { partidos.push(actualizarEscudosPartido(guardado)); resumen.noEncontrados.push(guardado.id); continue; }
    importados.delete(clave(guardado));
    const actual = referencia(guardado);
    const anterior = guardado.datosOriginales ?? actual;
    const origen = referencia(nuevo);
    const finales = { ...actual };
    const nuevaReferencia = { ...anterior };
    const cambios = new Set(guardado.camposModificados ?? []);
    let importante = false, actualizado = false, conflicto = false;
    // Los alias de una misma instalación o población se comparan una sola vez.
    // Conservamos los valores visibles cuando solo cambia su formato.
    for (const campo of CAMPOS) {
      if (campo === "pabellon" || campo === "municipio") continue;
      const localidadOrigen = localidadComparacion(origen);
      const localidadAnterior = localidadComparacion(anterior);
      const valor = valorComparable(origen, campo, localidadAnterior);
      const valorActual = valorComparable(actual, campo, localidadOrigen);
      const valorAnterior = valorComparable(anterior, campo, localidadOrigen);
      if (normalizarComparacion(valor) === null) continue;

      const coincideActual = igual(valorActual, valor);
      const coincideAnterior = igual(valorAnterior, valor);
      // Actualizar la referencia solo si la fuente ha cambiado de verdad.
      if (!coincideAnterior) aplicarDato(nuevaReferencia, campo, origen);
      if (coincideActual) continue;

      // Una edición manual no se sobrescribe al sincronizar.
      if (!igual(valorActual, valorAnterior)) {
        if (!coincideAnterior) {
          resumen.conflictos.push(`${guardado.nombreEquipo}: ${campo}`);
          conflicto = true;
        }
        continue;
      }

      aplicarDato(finales, campo, origen);
      actualizado = true;
      // Completar información que antes no existía no es una modificación.
      if (normalizarComparacion(valorActual) !== null && IMPORTANTES.has(campo)) {
        cambios.add(campo);
        importante = true;
      }
    }
    let estado = guardado.estado;
    if (estado !== "cancelado") {
      if (nuevo.estado === "cancelado") estado = "cancelado";
      else if (nuevo.estado === "aplazado") estado = "aplazado";
      else if (importante && estado === "partido") estado = "modificado";
    }
    const cambioEstado = estado !== guardado.estado;
    const modificado = importante || cambioEstado;
    const personalizado = guardado.logoRival && esUrlImagen(guardado.logoRival) && !esAutomatico(guardado.logoRival);
    const rivalEditado = !igual(actual.nombreRival, anterior.nombreRival);
    const rivalFbibId = rivalEditado ? guardado.rivalFbibId : nuevo.rivalFbibId ?? guardado.rivalFbibId;
    const logoRival = personalizado || rivalEditado ? guardado.logoRival : nuevo.logoRival ?? guardado.logoRival;
    const final = actualizarEscudosPartido({ ...guardado, ...finales, estado, rivalFbibId, logoRival,
      escudoEquipoLocal: null, escudoEquipoVisitante: null,
      partidoFbibId: nuevo.partidoFbibId ?? guardado.partidoFbibId,
      idPartidoFbib: nuevo.idPartidoFbib ?? guardado.idPartidoFbib ?? null,
      idRegistro: nuevo.idRegistro ?? guardado.idRegistro ?? null,
      equipoId: guardado.equipoId ?? nuevo.equipoId ?? null,
      equipoFbibId: guardado.equipoFbibId ?? nuevo.equipoFbibId ?? null,
      datosOriginales: nuevaReferencia, camposModificados: [...cambios],
      mostrarMarcaEstado: cambioEstado ? true : guardado.mostrarMarcaEstado ?? (estado !== "partido"),
      ultimaModificacion: modificado ? new Date().toISOString() : guardado.ultimaModificacion ?? null });
    const escudoActualizado = guardado.logoRival !== final.logoRival || guardado.imagenEquipo !== final.imagenEquipo;
    if (modificado) resumen.modificados++;
    if (actualizado) resumen.datosActualizados++;
    if (escudoActualizado) resumen.escudosActualizados++;
    if (!modificado && !actualizado && !escudoActualizado && !conflicto) resumen.sinCambios++;
    partidos.push(final);
  }
  resumen.nuevos = importados.size;
  partidos.push(...importados.values());
  return { partidos: normalizarOrden(partidos), resumen };
}
function Contador({ nombre, cantidad }: { nombre: string; cantidad: number }) {
  return <div className="rounded-xl bg-surface-container-low p-3"><p className="text-xl font-black text-primary">{cantidad}</p><p className="text-xs text-on-surface-variant">{nombre}</p></div>;
}

export default function GeneradorPartidosPublicacion({ publicacionInicial = null }: Propiedades) {
  if (!publicacionInicial || !Array.isArray(publicacionInicial.partidos)) {
    return <section className={PANEL_CLASE}><h2 className="text-xl font-bold">No se ha podido cargar el proyecto</h2><p className="mt-2 text-sm">La publicación no existe o no contiene un listado válido de partidos.</p><a className={`${BOTON} mt-4 inline-flex`} href={PANEL}>Volver al historial</a></section>;
  }
  return <EditorProyecto key={publicacionInicial.id} publicacionInicial={publicacionInicial} />;
}

const ETIQUETAS_PROMOCION = {
  evento: "Eventos del club",
  entrevista: "Entrevistas",
  redes: "Redes sociales",
  web: "Página web",
} as const;

function elegirPromocion(datos: PromocionesDisponiblesPublicacion, excluir?: string): PromocionPublicacion | null {
  const grupos: PromocionPublicacion[][] = datos.eventos.length
    ? [datos.eventos]
    : [datos.entrevistas, datos.redes, datos.web];
  const disponibles = grupos.filter(g => g.length > 0);
  const alternativas = disponibles.map(g => g.filter(p => p.id !== excluir)).filter(g => g.length > 0);
  const candidatos = alternativas.length ? alternativas : disponibles;
  const grupo = candidatos[Math.floor(Math.random() * candidatos.length)] ?? [];
  return grupo[Math.floor(Math.random() * grupo.length)] ?? null;
}

function SelectorPromocion({ configuracion, datos, cargando, error, admite, deshabilitado, alCambiar, alRecargar }: {
  configuracion: ConfiguracionPromocionPublicacion;
  datos: PromocionesDisponiblesPublicacion | null;
  cargando: boolean;
  error: string | null;
  admite: boolean;
  deshabilitado: boolean;
  alCambiar: (valor: ConfiguracionPromocionPublicacion) => void;
  alRecargar: () => void;
}) {
  const seleccion = configuracion.seleccionada;
  const grupos = datos ? [datos.eventos, datos.entrevistas, datos.redes, datos.web] : [];
  const opciones: PromocionPublicacion[] = grupos.flat();
  const guardadaNoDisponible = seleccion && !opciones.some(p => p.id === seleccion.id);
  function aplicar(p: PromocionPublicacion | null, modo: "auto" | "manual") {
    if (modo === "manual" && !p) return;
    alCambiar({ modo, seleccionada: p, fechaSeleccion: p ? new Date().toISOString() : null });
  }
  return <section className={PANEL_CLASE}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-base font-bold">Contenido promocional</h2>
      <span className="text-xs font-semibold text-on-surface-variant">{admite ? "Espacio disponible" : "Sin espacio suficiente"}</span>
    </div>
    {!admite && <p className="mt-2 text-sm text-on-surface-variant">La promoción no aparece en la imagen actual. La selección se conserva si reduces el número de partidos visibles.</p>}
    <label className="mt-3 block space-y-1">
      <span className="text-xs font-semibold">Modo de selección</span>
      <select className={INPUT} value={configuracion.modo} disabled={deshabilitado} onChange={e => {
        const modo = e.target.value;
        if (modo === "ninguno") alCambiar({ modo, seleccionada: null, fechaSeleccion: null });
        else if (modo === "auto") aplicar(datos ? elegirPromocion(datos) : null, "auto");
        else if (modo === "manual") aplicar(seleccion ?? opciones[0] ?? null, "manual");
      }}>
        <option value="auto">Automática</option>
        <option value="manual" disabled={!seleccion && !opciones.length}>Manual</option>
        <option value="ninguno">Sin publicidad</option>
      </select>
    </label>
    {configuracion.modo !== "ninguno" && <>
      <label className="mt-3 block space-y-1">
        <span className="text-xs font-semibold">Contenido seleccionado</span>
        <select className={INPUT} value={seleccion?.id ?? ""} disabled={deshabilitado || !opciones.length} onChange={e => {
          const elegida = opciones.find(p => p.id === e.target.value);
          if (elegida) aplicar(elegida, "manual");
        }}>
          <option value="" disabled>Seleccionar contenido</option>
          {guardadaNoDisponible && <option value={seleccion.id}>{seleccion.titulo} (guardada)</option>}
          {grupos.map(grupo => grupo.length > 0 && <optgroup key={grupo[0].tipo} label={ETIQUETAS_PROMOCION[grupo[0].tipo]}>
            {grupo.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </optgroup>)}
        </select>
      </label>
      {seleccion && <div className="mt-3 rounded-xl bg-surface-container-low p-3">
        <p className="text-xs font-semibold text-primary">{ETIQUETAS_PROMOCION[seleccion.tipo]}</p>
        <p className="mt-1 text-sm font-bold">{seleccion.titulo}</p>
        {seleccion.subtitulo && <p className="text-xs text-on-surface-variant">{seleccion.subtitulo}</p>}
      </div>}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className={BOTON} disabled={deshabilitado || !datos || !opciones.length} onClick={() => {
          if (!datos) return;
          if (configuracion.modo === "manual" && seleccion) {
            const alternativas = opciones.filter(p => p.tipo === seleccion.tipo && p.id !== seleccion.id);
            if (alternativas.length) aplicar(alternativas[Math.floor(Math.random() * alternativas.length)], "manual");
            else aplicar(elegirPromocion(datos, seleccion.id), "auto");
          } else aplicar(elegirPromocion(datos, seleccion?.id), "auto");
        }}>Cambiar aleatoriamente</button>
        <button type="button" className={BOTON} disabled={deshabilitado || cargando || !admite} onClick={alRecargar}>{cargando ? "Cargando..." : "Actualizar contenidos"}</button>
      </div>
    </>}
    {error && <p role="alert" className="mt-2 text-xs text-error">{error}</p>}
    {datos?.avisos?.map(aviso => <p key={aviso} className="mt-2 text-xs text-on-surface-variant">{aviso}</p>)}
  </section>;
}

function EditorProyecto({ publicacionInicial }: { publicacionInicial: PublicacionPartidosPanel }) {
  const [proyecto, setProyecto] = useState(() => preparar(publicacionInicial));
  const [guardado, setGuardado] = useState(() => preparar(publicacionInicial, false));
  const [operacion, setOperacion] = useState<Operacion | null>(null);
  const bloqueo = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [resumen, setResumen] = useState<ResumenActualizacion | null>(null);
  const [configuracion, setConfiguracion] = useState(false);
  const archivada = proyecto.estado === "archivada";
  const ocupado = operacion !== null;
  const deshabilitado = ocupado || archivada;
  const modificado = JSON.stringify(proyecto) !== JSON.stringify(guardado);
  const visibles = proyecto.partidos.filter(p => p.visible && p.estado !== "descansa");
  const promocion = proyecto.promocion ?? CONFIGURACION_PROMOCION_PREDETERMINADA;
  const dimensiones = calcularDimensionesPublicacion(visibles.length, promocion);
  const [contenidos, setContenidos] = useState<{ idioma: IdiomaPublicacionPartidos; datos: PromocionesDisponiblesPublicacion } | null>(null);
  const [cargandoPromociones, setCargandoPromociones] = useState(false);
  const [errorPromociones, setErrorPromociones] = useState<string | null>(null);
  const [recargaPromociones, setRecargaPromociones] = useState(0);
  const datosPromociones = contenidos?.idioma === proyecto.idioma ? contenidos.datos : null;

  // Consultar una vez por idioma, o cuando el usuario solicite actualizar.
  useEffect(() => {
    if (archivada || !dimensiones.admitePromocion) return;
    const controlador = new AbortController();
    const idioma = proyecto.idioma;
    setCargandoPromociones(true);
    setErrorPromociones(null);
    void (async () => {
      try {
        const respuesta = await fetch(`${API}/promociones?${new URLSearchParams({ idioma })}`, {
          credentials: "same-origin", cache: "no-store", signal: controlador.signal,
        });
        const contenido = await respuesta.json() as RespuestaPromocionesPublicacion;
        if (!respuesta.ok || !contenido.ok || !contenido.data) throw new Error(contenido.error ?? "No se han podido cargar las promociones.");
        if (!controlador.signal.aborted) setContenidos({ idioma, datos: contenido.data });
      } catch (e) {
        if (!controlador.signal.aborted) setErrorPromociones(e instanceof Error ? e.message : "No se han podido cargar las promociones.");
      } finally {
        if (!controlador.signal.aborted) setCargandoPromociones(false);
      }
    })();
    return () => { controlador.abort(); setCargandoPromociones(false); };
  }, [proyecto.idioma, archivada, dimensiones.admitePromocion, recargaPromociones]);

  // Elegir solo cuando todavía no existe selección; nunca al volver a renderizar.
  useEffect(() => {
    if (deshabilitado || bloqueo.current || !dimensiones.admitePromocion || !datosPromociones || promocion.modo !== "auto" || promocion.seleccionada) return;
    const elegida = elegirPromocion(datosPromociones);
    if (!elegida) return;
    const fechaSeleccion = new Date().toISOString();
    setProyecto(p => {
      const anterior = p.promocion ?? CONFIGURACION_PROMOCION_PREDETERMINADA;
      if (p.idioma !== proyecto.idioma || anterior.modo !== "auto" || anterior.seleccionada) return p;
      return { ...p, promocion: { modo: "auto", seleccionada: elegida, fechaSeleccion } };
    });
  }, [deshabilitado, dimensiones.admitePromocion, datosPromociones, promocion.modo, promocion.seleccionada, proyecto.idioma]);


  useEffect(() => {
    if (!modificado || archivada) return;
    const salida = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", salida);
    return () => window.removeEventListener("beforeunload", salida);
  }, [modificado, archivada]);

  function actualizar<K extends keyof PublicacionPartidosPanel>(campo: K, valor: PublicacionPartidosPanel[K]) {
    if (deshabilitado || bloqueo.current) return;
    setProyecto(p => ({ ...p, [campo]: valor })); setMensaje(null); setError(null);
  }
  function cambiarIdioma(idioma: IdiomaPublicacionPartidos) {
    if (deshabilitado || bloqueo.current) return;
    setProyecto(p => ({ ...p, idioma, titulo: !p.titulo.trim() || /^(PARTIDOS DE LA SEMANA|PARTITS DE LA SETMANA)$/i.test(p.titulo.trim()) ? (idioma === "ca" ? "PARTITS DE LA SETMANA" : "PARTIDOS DE LA SEMANA") : p.titulo }));
  }
  function actualizarPartidos(partidos: PartidoPublicacion[]) {
    actualizar("partidos", normalizarOrden(partidos.map(actualizarEscudosPartido)));
  }
  function recuperarEscudos() {
    if (deshabilitado) return;
    const partidos = proyecto.partidos.map(actualizarEscudosPartido);
    const cantidad = partidos.filter((p,i) => p.logoRival !== proyecto.partidos[i].logoRival).length;
    actualizar("partidos", partidos);
    setMensaje(cantidad ? `Se han corregido ${cantidad} referencias de escudos. Guarda los cambios.` : "Las referencias ya están normalizadas. Actualiza los partidos si faltan escudos.");
  }
  async function ejecutar(tipo: Operacion, tarea: () => Promise<void>) {
    if (bloqueo.current) return;
    bloqueo.current = true; setOperacion(tipo); setError(null); setMensaje(null);
    try { await tarea(); } catch (e) { setError(e instanceof Error ? e.message : "No se ha podido completar la operación."); }
    finally { bloqueo.current = false; setOperacion(null); }
  }
  async function actualizarDesdeOrigen() {
    if (archivada) return;
    await ejecutar("actualizar", async () => {
      setResumen(null);
      const parametros = new URLSearchParams({ fechaInicio: proyecto.fechaInicio, fechaFin: proyecto.fechaFin });
      const respuesta = await fetch(`${API}/cargar-fbib?${parametros}`, { credentials: "same-origin", cache: "no-store" });
      const contenido = await respuesta.json() as RespuestaPartidosPeriodoFbib;
      if (!respuesta.ok || !contenido.ok || !Array.isArray(contenido.data?.partidos)) throw new Error(contenido.error ?? "No se han podido importar los partidos.");
      const resultado = combinar(proyecto.partidos, contenido.data.partidos);
      setProyecto(p => ({ ...p, partidos: resultado.partidos })); setResumen(resultado.resumen);
      setMensaje("Actualización completada. Revisa los datos y guarda los cambios.");
    });
  }
  async function guardar(estado: EstadoPublicacionPartidos) {
    if (archivada && estado !== "borrador") return;
    await ejecutar("guardar", async () => {
      const respuesta = await fetch(`${API}/${encodeURIComponent(proyecto.id)}`, {
        method: "PATCH", credentials: "same-origin", headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ ...proyecto, estado, partidos: normalizarOrden(proyecto.partidos.map(actualizarEscudosPartido)), partidosPorImagen: 20 }),
      });
      const contenido = await respuesta.json() as RespuestaPublicacionPartidos;
      if (!respuesta.ok || !contenido.ok || !contenido.data?.publicacion) throw new Error(contenido.errores?.map(e => e.mensaje).join("\n") || contenido.error || "No se ha podido guardar la publicación.");
      const publicacion = contenido.data.publicacion;
      if (!Array.isArray(publicacion.partidos)) throw new Error("El servidor ha devuelto un listado de partidos no válido.");
      setProyecto(preparar(publicacion)); setGuardado(preparar(publicacion, false));
      setMensaje("Publicación guardada correctamente.");
    });
  }
  async function archivar() {
    if (deshabilitado || modificado || !window.confirm(`¿Quieres archivar «${proyecto.nombre}»?`)) return;
    await ejecutar("archivar", async () => {
      const respuesta = await fetch(`${API}/${encodeURIComponent(proyecto.id)}`, { method: "DELETE", credentials: "same-origin" });
      const contenido = await respuesta.json() as RespuestaPublicacionPartidos;
      if (!respuesta.ok || !contenido.ok) throw new Error(contenido.error ?? "No se ha podido archivar.");
      window.location.assign(PANEL);
    });
  }

  return <div className="space-y-5">
    <section className={PANEL_CLASE}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-semibold text-primary">{ESTADOS[proyecto.estado]} {modificado && !archivada ? " · Cambios sin guardar" : ""}</p><h1 className="mt-2 text-2xl font-bold text-on-surface">{proyecto.nombre}</h1><p className="text-sm text-on-surface-variant">{fechaVisible(proyecto.fechaInicio)} – {fechaVisible(proyecto.fechaFin)}</p></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BOTON} onClick={() => setConfiguracion(v => !v)}>Configuración</button>
          {!archivada ? <><button type="button" className={BOTON} disabled={ocupado} onClick={() => void actualizarDesdeOrigen()}>{operacion === "actualizar" ? "Actualizando..." : "Actualizar partidos"}</button><button type="button" className={BOTON} disabled={ocupado} onClick={recuperarEscudos}>Recuperar escudos</button><button type="button" className={PRINCIPAL} disabled={ocupado || !modificado} onClick={() => void guardar(proyecto.estado)}>{operacion === "guardar" ? "Guardando..." : "Guardar cambios"}</button></> : <button type="button" className={PRINCIPAL} disabled={ocupado} onClick={() => void guardar("borrador")}>Reabrir proyecto</button>}
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Contador nombre="Partidos visibles" cantidad={visibles.length} /><Contador nombre="Ocultos" cantidad={proyecto.partidos.filter(p => !p.visible).length} /><Contador nombre="Modificados" cantidad={visibles.filter(p => p.estado === "modificado").length} /><Contador nombre="Cancelados" cantidad={visibles.filter(p => p.estado === "cancelado").length} /><Contador nombre="Aplazados" cantidad={visibles.filter(p => p.estado === "aplazado").length} /><Contador nombre="Sin referencia de escudo" cantidad={visibles.filter(p => !p.logoRival).length} />
      </div>
    </section>
    {configuracion && <section className={PANEL_CLASE}><h2 className="mb-4 text-lg font-bold">Configuración del proyecto</h2><div className="grid gap-4 md:grid-cols-2">
      <label className="space-y-2"><span className="block text-sm font-semibold">Nombre del proyecto</span><input className={INPUT} value={proyecto.nombre} maxLength={150} disabled={deshabilitado} onChange={e => actualizar("nombre", e.target.value)} /></label>
      <label className="space-y-2"><span className="block text-sm font-semibold">Título de la imagen</span><input className={INPUT} value={proyecto.titulo} maxLength={150} disabled={deshabilitado} onChange={e => actualizar("titulo", e.target.value)} /></label>
      <label className="space-y-2"><span className="block text-sm font-semibold">Idioma</span><select className={INPUT} value={proyecto.idioma} disabled={deshabilitado} onChange={e => cambiarIdioma(e.target.value as IdiomaPublicacionPartidos)}><option value="ca">Català</option><option value="es">Castellano</option></select></label>
      <div><p className="text-sm font-semibold">Periodo</p><p className="mt-2 text-sm">{fechaVisible(proyecto.fechaInicio)} – {fechaVisible(proyecto.fechaFin)}</p></div>
    </div></section>}
    {error && <div role="alert" className="whitespace-pre-line rounded-xl bg-error-container p-4 text-sm text-on-error-container">{error}</div>}
    {mensaje && <div role="status" className="rounded-xl bg-primary-container p-4 text-sm text-on-primary-container">{mensaje}</div>}
    {resumen && <section className={PANEL_CLASE}><div className="flex items-center justify-between"><h2 className="font-bold">Resultado de la actualización</h2><button className={BOTON} type="button" onClick={() => setResumen(null)}>Cerrar</button></div><div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
      <Contador nombre="Nuevos" cantidad={resumen.nuevos} /><Contador nombre="Modificados" cantidad={resumen.modificados} /><Contador nombre="Datos actualizados" cantidad={resumen.datosActualizados} /><Contador nombre="Escudos actualizados" cantidad={resumen.escudosActualizados} /><Contador nombre="No encontrados" cantidad={resumen.noEncontrados.length} /><Contador nombre="Sin cambios" cantidad={resumen.sinCambios} />
    </div>{resumen.noEncontrados.length > 0 && <div className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm"><strong>Partidos no encontrados (se conservan)</strong><ul className="mt-2 list-disc pl-5">{proyecto.partidos.filter(p => resumen.noEncontrados.includes(p.id)).map(p => <li key={p.id}>{p.nombreEquipo} – {p.nombreRival}</li>)}</ul></div>}{resumen.conflictos.length > 0 && <div className="mt-4 rounded-xl bg-amber-500/10 p-3 text-sm"><strong>Cambios manuales conservados</strong><ul className="mt-2 list-disc pl-5">{resumen.conflictos.map((c,i) => <li key={i}>{c}</li>)}</ul></div>}</section>}
    <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)]">
      <div className="min-w-0 space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Partidos del proyecto</h2><button type="button" className={BOTON} disabled={deshabilitado} onClick={() => actualizarPartidos([...proyecto.partidos].sort((a,b) => `${a.fecha ?? "9999-12-31"}T${a.hora ?? "23:59"}`.localeCompare(`${b.fecha ?? "9999-12-31"}T${b.hora ?? "23:59"}`) || a.orden-b.orden))}>Ordenar por fecha</button></div>
        <EditorPartidosPublicacion fechaInicio={proyecto.fechaInicio} fechaFin={proyecto.fechaFin} partidos={proyecto.partidos} partidosPorImagen={20} alCambiar={actualizarPartidos} deshabilitado={deshabilitado} />
      </div>
      <div className="min-w-0 space-y-3 xl:sticky xl:top-5">
        <SelectorPromocion configuracion={promocion} datos={datosPromociones} cargando={cargandoPromociones} error={errorPromociones} admite={dimensiones.admitePromocion} deshabilitado={deshabilitado} alCambiar={valor => actualizar("promocion", valor)} alRecargar={() => setRecargaPromociones(n => n + 1)} />
        <PrevisualizacionPublicacionPartidos {...{ promocion }} nombre={proyecto.nombre} titulo={proyecto.titulo} idioma={proyecto.idioma} partidos={visibles} fondo={proyecto.fondo} partidosPorImagen={20} deshabilitado={ocupado} /></div>
    </div>
    <section className={PANEL_CLASE}><div className="flex flex-wrap items-center justify-between gap-3">
      <a className={BOTON} href={PANEL} onClick={e => { if (ocupado || (!archivada && modificado && !window.confirm("Tienes cambios sin guardar. ¿Quieres salir igualmente?"))) e.preventDefault(); }}>Volver al historial</a>
      {!archivada && <div className="flex flex-wrap gap-2"><button className={BOTON} type="button" disabled={ocupado || modificado} onClick={() => void archivar()}>Archivar</button><button className={BOTON} type="button" disabled={ocupado || (!modificado && proyecto.estado === "borrador")} onClick={() => void guardar("borrador")}>Guardar borrador</button><button className={PRINCIPAL} type="button" disabled={ocupado || !visibles.length} onClick={() => void guardar("finalizada")}>Guardar y finalizar</button></div>}
    </div></section>
  </div>;
}
