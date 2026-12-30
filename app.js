"use strict";
{
/* ---------- Plan del reto ---------- */
const SEMANAS = 52, BASE_MAX = 50;
let base = 1;                                // cantidad inicial de cada persona: 1 €, 2 €, 5 €…
const metaDe = b => b * 1378;                // b × (1 + 2 + … + 52)
const plan = (orden, b = base) => {
  let alto = b * 53, bajo = 0;
  return Array.from({ length: SEMANAS }, (_, i) =>
    (orden === "alterno" ? i % 2 === 0 : i % 5 === 0) ? (alto -= b) : (bajo += b));
};
// Si eliges un importe distinto al propuesto, se intercambia con la semana que lo tenía.
// Así cada importe se usa una sola vez y el total no cambia.
const repartir = (orden, ingresos) => {
  const p = plan(orden);
  [...ingresos].sort((a, b) => a.semana - b.semana).forEach(i => {
    const donde = p.indexOf(i.importe);
    if (donde >= 0) [p[i.semana - 1], p[donde]] = [p[donde], p[i.semana - 1]];
  });
  return p;
};
const viernes = n => new Date(2027, 0, 1 + 7 * (n - 1));

/* ---------- Utilidades ---------- */
const $ = id => document.getElementById(id);
const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const deIso = s => { const [a, m, d] = s.split("-").map(Number); return new Date(a, m - 1, d); };
const num = v => new Intl.NumberFormat("es-ES", { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2, useGrouping: "always" }).format(v);
const eur = v => num(v) + " €";
const redondea = v => Math.round(v * 100) / 100;
const fechaLarga = d => d.toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long" });
const fechaCorta = d => d.toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
const mayus = s => s[0].toUpperCase() + s.slice(1);

/* ---------- Almacenamiento: Supabase o demo ---------- */
const { SUPABASE_URL: URL_BD, SUPABASE_KEY: CLAVE } = window.CONFIG;
const DEMO = !URL_BD || !CLAVE;
const hoy = () => DEMO ? new Date(2027, 4, 14) : new Date();
const bd = DEMO ? null : window.supabase.createClient(URL_BD, CLAVE);
let usuario = null;

const comprobar = ({ data, error }) => { if (error) throw error; return data; };
const almacen = DEMO ? {
  base: null,
  async cargar() {
    if (!this.base) return { base: null, orden: "escalonado", nombre: "", ingresos: [] };
    const p = plan("escalonado", this.base), retraso = { 4: 1, 9: 3, 15: 2 };
    return { base: this.base, orden: "escalonado", nombre: "", ingresos: p.slice(0, 19).map((importe, i) => {
      const d = viernes(i + 1); d.setDate(d.getDate() + (retraso[i + 1] || 0));
      return { semana: i + 1, importe, fecha: iso(d) };
    }) };
  },
  async guardar() {}, async borrar() {}, async guardarPerfil(cambio) { if (cambio.base) this.base = cambio.base; }
} : {
  async cargar() {
    const [ing, aju] = await Promise.all([
      bd.from("ingresos").select("semana,importe,fecha"),
      bd.from("ajustes").select("base,orden,nombre").maybeSingle()
    ]);
    return {
      ingresos: comprobar(ing).map(f => ({ semana: Number(f.semana), importe: Number(f.importe), fecha: String(f.fecha) })),
      orden: comprobar(aju)?.orden || "escalonado",
      nombre: aju.data?.nombre || "",
      base: aju.data?.base || null
    };
  },
  async guardar(i) { comprobar(await bd.from("ingresos").upsert({ ...i, user_id: usuario.id }, { onConflict: "user_id,semana" })); },
  async borrar(semana) { comprobar(await bd.from("ingresos").delete().eq("semana", semana)); },
  async guardarPerfil(cambio) { comprobar(await bd.from("ajustes").upsert({ user_id: usuario.id, ...cambio })); }
};

/* ---------- Estado ---------- */
let nombre = "", ingresos = [], orden = "escalonado", importes = plan(orden);
let lista = "hechos", verTodo = false, editando = null, confirmando = false;

const de = semana => ingresos.find(i => i.semana === semana);
const suma = filas => redondea(filas.reduce((t, i) => t + i.importe, 0));
const pendientes = () => importes.map((importe, i) => ({ semana: i + 1, importe })).filter(p => !de(p.semana));
const libres = (salvo = 0) => plan("alterno").filter(v => v === salvo || !ingresos.some(i => i.importe === v)).sort((a, b) => a - b);
const conAcumulado = () => {
  let t = 0;
  return [...ingresos].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.semana - b.semana)
    .map(i => ({ ...i, acumulado: (t = redondea(t + i.importe)) }));
};

/* ---------- Paisaje: una casa por semana ---------- */
const FILAS = [10, 10, 9, 8, 7, 5, 3];
const sitios = [];
FILAS.forEach((cuantas, f) => {
  for (let c = 0; c < cuantas; c++) {
    const col = f % 2 ? cuantas - 1 - c : c;   // el camino sube en zigzag
    sitios.push({ f, x: 200 - cuantas * 19 + col * 38 + (f % 2 ? 3 : -3), y: 320 - f * 36 });
  }
});
const alto = n => 28 + importes[n - 1] / (SEMANAS * base) * 18;

function dibujarPueblo() {
  const casas = sitios.map((s, i) => {
    const n = i + 1, h = alto(n), t = s.y - h, w = 34, v = n * 7 % 5;
    const tejado = v < 3
      ? `<path class="tejado" d="M${s.x - 2} ${t + 1}l5-8h${w - 6}l5 8z"/>`
      : `<rect class="tejado" x="${s.x}" y="${t - 2}" width="${w}" height="3"/>`;
    const huecos = v % 2
      ? `<rect class="hueco" x="${s.x + 6}" y="${t + 7}" width="6" height="9" rx="3"/><rect class="hueco" x="${s.x + 16}" y="${t + 7}" width="6" height="9" rx="3"/>`
      : `<rect class="hueco" x="${s.x + 9}" y="${t + 6}" width="9" height="10" rx="1"/>`;
    return { f: s.f, svg: `<g class="casa" data-semana="${n}"><circle class="halo" cx="${s.x + 14}" cy="${t + 11}" r="26" fill="url(#luzCasa)"/>
      <rect class="pared" x="${s.x}" y="${t}" width="${w}" height="${h}"/><rect class="sombra" x="${s.x + w - 8}" y="${t}" width="8" height="${h}"/>${tejado}${huecos}</g>` };
  }).sort((a, b) => b.f - a.f).map(c => c.svg).join("");
  $("pueblo").innerHTML = `<defs><radialGradient id="luzCasa"><stop offset="0" stop-color="#ffc45e" stop-opacity=".6"/><stop offset="1" stop-color="#ffc45e" stop-opacity="0"/></radialGradient></defs>
    <path fill="var(--lejos)" d="M-1400 330V250L-900 190-620 226-380 128-250 176-170 96-138 100-128 128-116 104-60 170 60 230H340L470 150 560 178 700 110 860 196 1100 160 1800 240V330z"/>
    <path fill="var(--monte)" d="M-190 330C-60 312-30 250 30 196S130 70 200 58s120 84 170 142 100 118 220 130z"/>
    <path fill="var(--monte2)" d="M200 58c70 0 120 84 170 142s100 118 220 130H330C300 220 250 110 200 58z"/>
    <g id="iglesia" class="casa"><circle class="halo" cx="200" cy="46" r="48" fill="url(#luzCasa)"/>
      <rect class="pared" x="178" y="42" width="44" height="34"/><rect class="sombra" x="212" y="42" width="10" height="34"/>
      <path fill="var(--cupula)" d="M184 42a16 18 0 0 1 32 0z"/><rect class="pared" x="224" y="16" width="14" height="60"/><rect class="sombra" x="233" y="16" width="5" height="60"/>
      <path fill="var(--cupula)" d="M223 16l8-10 8 10z"/><rect class="hueco" x="227" y="24" width="5" height="10" rx="2.5"/><rect class="hueco" x="195" y="54" width="10" height="22" rx="5"/></g>
    ${casas}<g id="marca"></g>`;
}
function pintarPueblo(siguiente) {
  document.querySelectorAll("[data-semana]").forEach(g => g.classList.toggle("hecha", !!de(+g.dataset.semana)));
  $("iglesia").classList.toggle("hecha", ingresos.length === SEMANAS);
  if (!siguiente) { $("marca").innerHTML = ""; return; }
  const s = sitios[siguiente.semana - 1], y = s.y - alto(siguiente.semana) - 12, x = Math.max(32, Math.min(368, s.x + 15));
  $("marca").innerHTML = `<path d="M${s.x + 9} ${y - 3}h12l-6 8z"/><rect x="${x - 28}" y="${y - 25}" width="56" height="23" rx="11.5"/><text x="${x}" y="${y - 9}">${eur(siguiente.importe)}</text>`;
}

/* ---------- Luz ambiental ---------- */
const luzGuardada = () => { try { return localStorage.getItem("luz") || "auto"; } catch { return "auto"; } };
function ponerLuz(eleccion) {
  let luz = eleccion;
  if (luz === "auto") {
    // Sol aproximado para la costa mediterránea (38,5° N, longitud 0)
    const a = new Date(), dia = (a - new Date(a.getFullYear(), 0, 1)) / 864e5;
    const mitad = (12 + 2.7 * Math.cos(2 * Math.PI * (dia - 171) / 365)) / 2;
    const h = a.getHours() + a.getMinutes() / 60, medio = 12 - a.getTimezoneOffset() / 60;
    const sale = medio - mitad, pone = medio + mitad;
    luz = h < sale - .75 || h > pone + .75 ? "noche" : h < sale + 1 ? "alba" : h > pone - 1 ? "ocaso" : "dia";
  }
  document.documentElement.dataset.luz = luz;
  document.querySelector("meta[name=theme-color]").content = { dia: "#8fc6dd", alba: "#a9bfdc", ocaso: "#3d3a63", noche: "#071a24" }[luz];
}

/* ---------- Pantalla ---------- */
function pintar() {
  importes = repartir(orden, ingresos); dibujarPueblo();
  const META = metaDe(base), total = suma(ingresos), pend = pendientes(), sig = pend[0], hoyIso = iso(hoy());
  const atrasados = pend.filter(p => iso(viernes(p.semana)) < hoyIso);
  $("saludo").textContent = nombre ? `${nombre}, llevas ahorrado` : "Llevas ahorrado";
  $("acumulado").textContent = num(total);
  $("objetivo").textContent = total >= META ? `Objetivo de ${eur(META)} cumplido` : `de ${eur(META)}`;
  $("estado").textContent = !pend.length ? "Reto completado" : atrasados.length ? `${atrasados.length} ${atrasados.length === 1 ? "atrasado" : "atrasados"}` : "Al día";
  $("estado").classList.toggle("tarde", atrasados.length > 0);

  if (sig) {
    const d = viernes(sig.semana), f = iso(d);
    const cuando = f === hoyIso ? "Hoy toca" : f < hoyIso ? "Pendiente del viernes" : "Próximo viernes";
    $("proximo").innerHTML = `<span>${cuando}</span><span>Semana ${sig.semana}</span><b>${d.toLocaleDateString("es-ES", { day: "numeric", month: "long" })}</b><b>${eur(sig.importe)}</b>
      <button class="principal" data-registrar="${sig.semana}">Registrar ingreso</button>`;
  } else $("proximo").innerHTML = `<b>Los 52 ingresos están hechos</b>`;

  const pct = Math.min(100, total / META * 100);
  $("relleno").style.width = pct + "%";
  $("relleno").parentElement.setAttribute("aria-valuenow", Math.floor(pct));
  $("porcentaje").textContent = Math.floor(pct) + " %";
  const mes = hoyIso.slice(0, 7);
  $("datos").innerHTML = [["Ingresos", `${ingresos.length} de ${SEMANAS}`], ["Te faltan", eur(Math.max(0, redondea(META - total)))],
    ["Este mes", eur(suma(ingresos.filter(i => i.fecha.startsWith(mes))))]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");

  const debido = importes.reduce((t, v, i) => t + (iso(viernes(i + 1)) < hoyIso ? v : 0), 0), dif = redondea(total - debido);
  $("ritmo").textContent = dif === 0 ? "Vas justo con el plan." : dif > 0 ? `Vas ${eur(dif)} por delante del plan.` : `Vas ${eur(-dif)} por detrás del plan.`;
  pintarLista(); pintarGrafica(); pintarPueblo(sig);
}

function pintarLista() {
  document.querySelectorAll("[data-lista]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lista === lista));
  $("lista").hidden = lista !== "hechos"; $("quedan").hidden = lista === "hechos";
  if (lista !== "hechos") {
    const l = libres(), sig = pendientes()[0];
    $("quedan").innerHTML = `<p>${l.length ? `Te quedan ${l.length} importes. Toca uno para registrarlo.` : "No queda ninguno pendiente."}</p><div>${l.map(v => `<button data-importe="${v}"${sig?.importe === v ? ' class="toca"' : ""}>${eur(v)}</button>`).join("")}</div>`;
    $("verTodos").hidden = true; return;
  }
  const filas = conAcumulado().reverse();
  const visibles = verTodo ? filas : filas.slice(0, 5);
  $("lista").innerHTML = visibles.map(i => {
    const d = deIso(i.fecha);
    return `<li><button data-registrar="${i.semana}"><b>${mayus(fechaCorta(d))}</b><b>${eur(i.importe)}</b><span>Semana ${i.semana}</span><span>Acumulado ${eur(i.acumulado)}</span></button></li>`;
  }).join("") || `<li><p>Aún no hay ingresos. El primero es el 1 de enero.</p></li>`;
  $("verTodos").hidden = filas.length <= 5;
  $("verTodos").textContent = verTodo ? "Ver menos" : `Ver los ${filas.length}`;
}

function pintarGrafica() {
  const svg = $("grafica"), W = svg.clientWidth, H = 184;
  if (!W) return;
  const META = metaDe(base), suelo = H - 24, ini = new Date(2027, 0, 1), fin = new Date(2027, 11, 31);
  const filas = conAcumulado(), tope = Math.max(META, suma(ingresos));
  const x = d => Math.max(0, Math.min(1, (d - ini) / (fin - ini))) * W, y = v => suelo - v / tope * (suelo - 20);
  const escalera = pts => pts.map(([a, b]) => `H${a.toFixed(1)}V${b.toFixed(1)}`).join("");
  let t = 0;
  const pPlan = importes.map((v, i) => [x(viernes(i + 1)), y(t += v)]);
  const pReal = filas.map(i => [x(deIso(i.fecha)), y(i.acumulado)]);
  const fx = Math.max(x(hoy()), pReal.at(-1)?.[0] || 0), trazo = `M0 ${suelo}${escalera(pReal)}H${fx.toFixed(1)}`;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.innerHTML = `<line class="guia" x2="${W}" y1="${y(META)}" y2="${y(META)}"/><text x="0" y="${y(META) - 6}">${eur(META)}</text>
    <line class="guia" x2="${W}" y1="${suelo}" y2="${suelo}"/>
    <path class="p" d="M0 ${suelo}${escalera(pPlan)}"/>
    ${pReal.length ? `<path class="a" d="${trazo}V${suelo}z"/><path class="r" d="${trazo}"/><circle cx="${fx}" cy="${pReal.at(-1)[1]}" r="5"/>` : ""}
    ${[["Ene", 0], ["Abr", 3], ["Jul", 6], ["Oct", 9]].map(([m, k]) => `<text x="${x(new Date(2027, k, 1))}" y="${H - 4}">${m}</text>`).join("")}`;
}

let relojAviso;
function avisar(texto) {
  $("aviso").textContent = texto; $("aviso").classList.add("ver");
  clearTimeout(relojAviso); relojAviso = setTimeout(() => $("aviso").classList.remove("ver"), 3000);
}
const explicar = e => {
  if (!navigator.onLine || /fetch/i.test(e.message || "")) return "No hay conexión con la base de datos. Revisa internet o si el proyecto de Supabase está en pausa.";
  if (e.code === "42501" || ["42P01", "42703", "PGRST204"].includes(e.code) || e.code === "PGRST205") return "Falta ejecutar supabase/esquema.sql en tu proyecto de Supabase.";
  if (e.code === "P0001") return e.message;
  if (e.code === "23505") return "Ese importe ya está registrado en otra semana. Recarga la página.";
  return "Error: " + (e.message || "desconocido");
};

/* ---------- Registrar, editar y borrar ---------- */
function abrirIngreso(semana, elegido) {
  const ya = de(semana);
  editando = semana; confirmando = false;
  $("tituloIngreso").textContent = ya ? "Editar ingreso" : "Registrar ingreso";
  $("subtituloIngreso").textContent = `Semana ${semana}, ${fechaLarga(viernes(semana))}`;
  $("fecha").max = iso(hoy());
  $("fecha").value = ya ? ya.fecha : iso(hoy());
  const propuesto = importes[semana - 1];
  $("importe").innerHTML = libres(ya?.importe).map(v => `<option value="${v}">${eur(v)}${v === propuesto ? (ya ? " (registrado)" : " (propuesto)") : ""}</option>`).join("");
  $("importe").value = elegido || propuesto;
  $("errorIngreso").textContent = "";
  $("borrar").hidden = !ya; $("borrar").textContent = "Borrar ingreso";
  $("hojaIngreso").showModal();
}
async function conBoton(boton, error, tarea) {
  boton.disabled = true; $(error).textContent = "";
  try { await tarea(); } catch (e) { $(error).textContent = explicar(e); } finally { boton.disabled = false; }
}
$("formIngreso").addEventListener("submit", ev => {
  ev.preventDefault();
  const nuevo = { semana: editando, fecha: $("fecha").value, importe: Number($("importe").value) };
  conBoton($("guardar"), "errorIngreso", async () => {
    await almacen.guardar(nuevo);
    ingresos = [...ingresos.filter(i => i.semana !== nuevo.semana), nuevo];
    $("hojaIngreso").close(); pintar(); avisar(`Guardado. Llevas ${eur(suma(ingresos))}`);
  });
});
$("borrar").addEventListener("click", () => {
  if (!confirmando) { confirmando = true; $("borrar").textContent = "Pulsa otra vez para borrarlo"; return; }
  conBoton($("borrar"), "errorIngreso", async () => {
    await almacen.borrar(editando);
    ingresos = ingresos.filter(i => i.semana !== editando);
    $("hojaIngreso").close(); pintar(); avisar("Ingreso borrado");
  });
});

/* ---------- Ajustes ---------- */
$("abrirAjustes").addEventListener("click", () => {
  document.querySelector(`[name=orden][value=${orden}]`).checked = true;
  $("luz").value = luzGuardada(); $("errorAjustes").textContent = "";
  document.querySelectorAll("[data-ejemplo]").forEach(s => {
    const p = plan(s.dataset.ejemplo);
    s.textContent = `${p.slice(0, 6).map(num).join(", ")}… Diciembre: ${eur(p.slice(48).reduce((a, b) => a + b))}`;
  });
  $("resumenReto").textContent = `Empiezas con ${eur(base)} y ahorras ${eur(metaDe(base))}`;
  const fijo = !DEMO && ingresos.length > 0;
  $("cambiarReto").disabled = fijo;
  $("notaReto").textContent = fijo ? "Para cambiarla tendrías que borrar antes los ingresos registrados." : "Puedes cambiarla hasta que registres el primer ingreso.";
  $("nombre").value = nombre;
  $("correoPerfil").textContent = DEMO ? "Perfil de ejemplo" : usuario.email;
  $("formClave").hidden = true; $("claveNueva").value = ""; $("errorClave").textContent = "";
  $("exportar").hidden = $("salir").hidden = $("abrirClave").hidden = DEMO;
  $("hojaAjustes").showModal();
});
$("ordenes").addEventListener("change", async ev => {
  const nuevo = ev.target.value;
  try {
    await almacen.guardarPerfil({ orden: nuevo });
    orden = nuevo; pintar();
  } catch (e) { $("errorAjustes").textContent = explicar(e); document.querySelector(`[name=orden][value=${orden}]`).checked = true; }
});
$("nombre").addEventListener("change", async () => {
  const nuevo = $("nombre").value.trim();
  try { await almacen.guardarPerfil({ nombre: nuevo }); nombre = nuevo; pintar(); $("errorAjustes").textContent = ""; }
  catch (e) { $("errorAjustes").textContent = explicar(e); }
});
$("abrirClave").addEventListener("click", () => { $("abrirClave").hidden = true; $("formClave").hidden = false; $("claveNueva").focus(); });
$("formClave").addEventListener("submit", ev => {
  ev.preventDefault();
  conBoton(ev.target.querySelector("button"), "errorClave", async () => {
    const { error } = await bd.auth.updateUser({ password: $("claveNueva").value });
    if (error?.code === "same_password") { $("errorClave").textContent = "Es la misma contraseña que ya tienes."; return; }
    if (error?.code === "weak_password") { $("errorClave").textContent = "Es demasiado débil. Prueba con una más larga."; return; }
    if (error) throw error;
    $("hojaAjustes").close(); avisar("Contraseña cambiada");
  });
});
$("luz").addEventListener("change", ev => { try { localStorage.setItem("luz", ev.target.value); } catch {} ponerLuz(ev.target.value); });
$("exportar").addEventListener("click", () => {
  const texto = "\ufefffecha;semana;importe;acumulado\n" + conAcumulado().map(i => [i.fecha, i.semana, String(i.importe).replace(".", ","), String(i.acumulado).replace(".", ",")].join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([texto], { type: "text/csv" })); a.download = "reto-ahorro.csv"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("salir").addEventListener("click", async () => { $("hojaAjustes").close(); await bd.auth.signOut({ scope: "local" }); });

/* ---------- Cantidad inicial ---------- */
let elegida = 1;
function pintarReto() {
  const maximo = elegida * SEMANAS;
  $("cantidad").textContent = num(elegida);
  $("menos").disabled = elegida <= 1; $("mas").disabled = elegida >= BASE_MAX;
  document.querySelectorAll("[data-base]").forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.base) === elegida));
  $("totalReto").textContent = eur(metaDe(elegida));
  $("explicacion").textContent = `Cada viernes eliges un importe distinto: ${[1, 2, 3].map(k => num(k * elegida)).join(", ")}… hasta ${eur(maximo)}.`;
  $("mediaReto").textContent = eur(Math.round(metaDe(elegida) / 12));
  $("maximoReto").textContent = eur(maximo);
}
function abrirReto(primera) {
  elegida = primera ? 1 : base;
  $("volverReto").hidden = primera; $("errorReto").textContent = "";
  pintarReto(); mostrar("reto"); scrollTo(0, 0);
}
$("menos").addEventListener("click", () => { elegida--; pintarReto(); });
$("mas").addEventListener("click", () => { elegida++; pintarReto(); });
$("volverReto").addEventListener("click", () => { mostrar("app"); pintar(); });
$("cambiarReto").addEventListener("click", () => { $("hojaAjustes").close(); abrirReto(false); });
$("empezar").addEventListener("click", () => conBoton($("empezar"), "errorReto", async () => {
  await almacen.guardarPerfil({ base: elegida });
  await cargar();
}));

/* ---------- Eventos generales ---------- */
document.addEventListener("click", ev => {
  const r = ev.target.closest("[data-registrar],[data-semana]");
  if (r) return abrirIngreso(Number(r.dataset.registrar || r.dataset.semana));
  const b = ev.target.closest("[data-base]");
  if (b) { elegida = Number(b.dataset.base); return pintarReto(); }
  const v = ev.target.closest("[data-importe]");
  if (v) return abrirIngreso(pendientes()[0].semana, Number(v.dataset.importe));
  const l = ev.target.closest("[data-lista]");
  if (l) { lista = l.dataset.lista; verTodo = false; return pintarLista(); }
  const c = ev.target.closest("[data-cerrar]");
  if (c) return c.closest("dialog").close();
  if (ev.target.tagName === "DIALOG") ev.target.close();
});
$("verTodos").addEventListener("click", () => { verTodo = !verTodo; pintarLista(); });
$("reintentar").addEventListener("click", () => cargar());
new ResizeObserver(() => { if (!$("app").hidden) pintarGrafica(); }).observe($("grafica"));

/* ---------- Sesión y arranque ---------- */
const mostrar = cual => ["app", "entrada", "reto", "fallo"].forEach(id => { $(id).hidden = id !== cual; });
async function cargar() {
  const quien = usuario?.id;
  try {
    const datos = await almacen.cargar();
    if (usuario?.id !== quien) return;   // ha entrado otra persona mientras cargaba
    nombre = datos.nombre;
    ingresos = datos.ingresos; orden = datos.orden;
    if (!datos.base) return abrirReto(true);
    base = datos.base;
    mostrar("app"); pintar();
  } catch (e) { if (usuario?.id !== quien) return; $("textoFallo").textContent = explicar(e); mostrar("fallo"); }
}
$("formEntrada").addEventListener("submit", ev => {
  ev.preventDefault();
  conBoton(ev.submitter || ev.target.querySelector("button"), "errorEntrada", async () => {
    const { error } = await bd.auth.signInWithPassword({ email: $("correo").value.trim(), password: $("clave").value });
    if (error?.code === "invalid_credentials") { $("errorEntrada").textContent = "El correo o la contraseña no coinciden."; return; }
    if (error) throw error;
    $("clave").value = "";
  });
});

ponerLuz(luzGuardada());
setInterval(() => ponerLuz(luzGuardada()), 6e5);
dibujarPueblo();
if (DEMO) { $("avisoDemo").hidden = false; cargar(); }
else {
  bd.auth.onAuthStateChange((_, sesion) => {
    const antes = usuario?.id; usuario = sesion?.user || null;
    if (usuario?.id !== antes) { ingresos = []; nombre = ""; lista = "hechos"; verTodo = false; $("aviso").classList.remove("ver");
      document.querySelectorAll("dialog[open]").forEach(d => d.close()); }
    if (!usuario) { $("formEntrada").reset(); mostrar("entrada"); }
    else if (usuario.id !== antes) setTimeout(cargar);   // fuera del callback, como pide supabase-js
  });
  // Al volver a la app, trae lo registrado desde otro dispositivo
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && usuario && $("reto").hidden && !document.querySelector("dialog[open]")) cargar();
  });
}
}
