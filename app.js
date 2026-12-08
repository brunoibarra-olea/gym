'use strict';
const $ = s => document.querySelector(s);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem('gym.' + k)) ?? d; } catch { return d; } };
const save = (k, v) => {
  try { localStorage.setItem('gym.' + k, JSON.stringify(v)); }
  catch { alert('No se pudo guardar en el teléfono. Exporta un respaldo.'); }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

let rutina = load('rutina', null);
let historial = load('historial', []);
let actual = load('actual', null);   // sesión en curso
let semana = load('semana', 0);
let atajo = load('atajo', false);   // usar el temporizador del iPhone mediante Atajos
let vista = actual && rutina ? 'sesion' : 'inicio';

const clave = e => `${e.nombre}|${e.reps.join('-')}`;
const nSeries = (e, w) => w < 3 ? e.series[w] : Math.ceil(e.series[0] / 2);
const ultima = k => historial.find(s => s.ejercicios.some(e => e.clave === k && e.series.some(x => x.ok)));
const fecha = t => new Date(t).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' });
const texto = s => s.filter(x => x.ok).map(x => `${x.kg || '–'} kg × ${x.reps || '–'}`).join(' · ');

function meta(e, w) {
  const sem = rutina.semanas[w];
  let rir = e.pesado ? sem.pesado : sem.resto;
  if (e.sinFallo && w < 3) rir = 'RIR 2–3, nunca al fallo';
  if (e.fallo && w === 1) rir = 'AL FALLO';
  return rir;
}

function empezar(i) {
  const d = rutina.dias[i];
  actual = {
    inicio: Date.now(), semana, dia: d.nombre, cardio: d.cardio, cardioOk: false,
    ejercicios: d.ejercicios.map(e => ({
      ...e, clave: clave(e), meta: meta(e, semana),
      series: Array.from({ length: nSeries(e, semana) }, () => ({ kg: '', reps: '', ok: false }))
    }))
  };
  save('actual', actual); vista = 'sesion'; render(); scrollTo(0, 0);
}

function tarjeta(e, i) {
  const s = ultima(e.clave);
  const prev = s?.ejercicios.find(x => x.clave === e.clave && x.series.some(y => y.ok));
  const hechas = prev?.series.filter(x => x.ok) ?? [];
  // doble progresión: tope del rango en todas las series (se ignoran las descargas)
  const subir = actual.semana < 3 && s && s.semana < 3 && hechas.length === prev.series.length &&
    hechas.every(x => Number(x.reps) >= e.reps[1]);
  return `<section class="card ${e.series.every(x => x.ok) ? 'lista' : ''}">
    <h2>${e.bloque ? `<span class="tag">${esc(e.bloque)}</span>` : ''}${esc(e.nombre)}</h2>
    <p class="mut">${e.series.length} × ${e.reps[0]}–${e.reps[1]} · ${esc(e.meta)}${e.nota ? ' · ' + esc(e.nota) : ''}</p>
    <p class="mut">${s ? `Última vez (${fecha(s.inicio)}): ${esc(texto(prev.series))}` : 'Sin registros previos'}</p>
    ${subir ? '<p class="up">↑ Completaste el tope: sube el peso</p>' : ''}
    ${e.series.map((x, j) => `<div class="row ${x.ok ? 'done' : ''}">
      <span class="mut">${j + 1}</span>
      <input inputmode="decimal" data-e="${i}" data-s="${j}" data-f="kg" value="${esc(x.kg)}" placeholder="${esc(hechas[j]?.kg || 'kg')}" aria-label="Kilos serie ${j + 1}">
      <input inputmode="numeric" data-e="${i}" data-s="${j}" data-f="reps" value="${esc(x.reps)}" placeholder="${esc(hechas[j]?.reps || 'reps')}" aria-label="Repeticiones serie ${j + 1}">
      <button data-a="ok" data-e="${i}" data-s="${j}" aria-label="Marcar serie ${j + 1}">✓</button>
    </div>`).join('')}
  </section>`;
}

function progreso() {
  const t = actual.ejercicios.flatMap(e => e.series), n = t.filter(x => x.ok).length;
  return `<div class="barra"><span class="mut">${n} de ${t.length} series</span><div><i style="width:${100 * n / t.length}%"></i></div></div>`;
}

// tarjeta grande de la pantalla de inicio
const opcion = (accion, titulo, detalle) =>
  `<button class="opcion" data-a="${accion}"><b>${titulo}</b><span class="mut">${detalle}</span></button>`;

// barra superior: flecha para volver y una etiqueta a la derecha
const volver = (etiqueta, destino) => `<nav class="top"><button class="volver" data-a="${destino}" aria-label="Volver">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6"/></svg></button>
  <span class="chip">${etiqueta}</span></nav>`;

// A1 y A2 seguidos van juntos dentro de un mismo recuadro de biserie
function tarjetas() {
  const es = actual.ejercicios;
  return es.map((e, i) => {
    const abre = e.bloque?.endsWith('1') && es[i + 1]?.bloque?.endsWith('2');
    const cierra = e.bloque?.endsWith('2') && es[i - 1]?.bloque?.endsWith('1');
    return (abre ? '<div class="biserie"><p class="rotulo">Biserie · alterna A1 y A2</p>' : '') +
      tarjeta(e, i) + (cierra ? '</div>' : '');
  }).join('');
}

const vistas = {
  inicio: () => `<p class="sobre">${fecha(Date.now())}</p><h1>Gym</h1>
    <div class="stats"><div><b>${historial.filter(s => Date.now() - s.inicio < 7 * 864e5).length}</b><span>últimos 7 días</span></div>
      <div><b>${historial.length}</b><span>entrenamientos</span></div></div>
    ${actual && rutina ? '<button class="wide pri" data-a="seguir">Continuar entrenamiento</button>' : ''}
    ${opcion('entrenos', 'Entrenamientos', rutina ? esc(rutina.nombre) : 'Sin rutina cargada')}
    ${opcion('config', 'Configuración', 'Rutina, fondos y respaldo')}
    <button class="salir" data-a="salir">Salir</button>`,

  salir: () => `<div class="adios"><h1>Hasta la próxima</h1>
    <p class="mut">Tus datos quedaron guardados${actual ? ', incluido el entrenamiento en curso' : ''}.</p>
    <p class="mut">Para cerrar la app, desliza hacia arriba desde el borde inferior de la pantalla y quítala del selector de apps.</p>
    <button class="wide pri" data-a="inicio">Volver al inicio</button></div>`,

  entrenos: () => volver(rutina ? esc(rutina.nombre) : 'Sin rutina', 'inicio') + '<h1>Entrenos</h1>' + (!rutina
    ? `<p class="mut">Primero carga tu rutina.</p><button class="wide pri" data-a="config">Ir a configuración</button>`
    : `<div class="semanas">${rutina.semanas.map((s, i) =>
          `<button data-a="semana" data-i="${i}" class="${i === semana ? 'on' : ''}" aria-pressed="${i === semana}">Sem ${i + 1}</button>`).join('')}</div>
       <p class="mut">${esc(rutina.semanas[semana].nombre)} · Pesados ${esc(rutina.semanas[semana].pesado)}</p>
       ${actual ? '<button class="wide pri" data-a="seguir">Continuar entrenamiento</button>' : ''}
       ${rutina.dias.map((d, i) => {
          const u = historial.find(s => s.dia === d.nombre);
          const tipo = d.nombre.split('·').pop().trim();
          return `<button class="dia" data-a="dia" data-i="${i}"><i>${i + 1}</i><span><b>${esc(tipo)}</b><span class="mut">${d.ejercicios.length} ejercicios · ${u ? 'último ' + fecha(u.inicio) : 'sin registros'}</span></span></button>`;
       }).join('')}
       <button class="wide" data-a="historial">Historial</button>`),

  config: () => `${volver('Ajustes', 'inicio')}<h1>Configuración</h1>
    <button class="dia" data-a="importar"><span><b>Cargar</b><span class="mut">Subir una rutina o restaurar un respaldo</span></span></button>
    ${rutina ? '<button class="dia" data-a="exportar"><span><b>Respaldar</b><span class="mut">Guardar rutina e historial en un archivo</span></span></button>' : ''}
    <button class="dia" data-a="atajo" aria-pressed="${atajo}"><span><b>Temporizador del iPhone: ${atajo ? 'sí' : 'no'}</b><span class="mut">Usa el atajo "Descanso" para que avise aunque estés en otra app</span></span></button>
    ${atajo ? '<button class="wide" data-a="probar-atajo">Probar atajo (10 segundos)</button>' : ''}
    <button class="dia" id="elegir-fotos"><span><b>Agregar fondos</b><span class="mut">Fotos de tu galería, solo en este teléfono</span></span></button>
    <button class="dia" id="quitar-fotos"><span><b>Quitar fondos</b><span class="mut">Borra las fotos de fondo</span></span></button>`,

  sesion: () => `${volver(`Semana ${actual.semana + 1}`, 'entrenos')}
    <h1>${esc(actual.dia)}</h1>
    <p class="mut">${esc(rutina.semanas[actual.semana].nombre)} · Haz 2–3 series de aproximación antes de empezar.</p>
    ${progreso()}
    ${tarjetas()}
    ${actual.cardio ? `<label class="card cardio"><input type="checkbox" id="cardio" ${actual.cardioOk ? 'checked' : ''}> <span>${esc(actual.cardio)}</span></label>` : ''}
    <button class="wide pri" data-a="terminar">Terminar entrenamiento</button>
    <button class="wide" data-a="descartar">Descartar</button>`,

  historial: () => `${volver(`${historial.length} guardados`, 'entrenos')}<h1>Historial</h1>` + (historial.map((s, i) =>
    `<section class="card"><h2>${esc(s.dia)}</h2><p class="mut">${fecha(s.inicio)} · Semana ${s.semana + 1}${s.cardioOk ? ' · cardio ✓' : ''}</p>
     ${s.ejercicios.filter(e => e.series.some(x => x.ok)).map(e => `<p>${esc(e.nombre)}<br><span class="mut">${esc(texto(e.series))}</span></p>`).join('')}
     <button data-a="pdf" data-i="${i}">Enviar PDF</button> <button data-a="borrar" data-i="${i}">Borrar</button></section>`).join('') || '<p class="mut">Todavía no hay entrenamientos.</p>')
};
const render = () => { $('#app').innerHTML = vistas[vista](); };

/* Temporizador: se calcula con la hora de término, así sigue bien si se bloquea el teléfono */
let fin = load('fin', 0), audio, avisado = false;
function descansar(seg) { fin = Date.now() + seg * 1000; avisado = false; save('fin', fin); tick(); }
function parar() { fin = 0; save('fin', 0); tick(); }
function tick() {
  const el = $('#timer');
  el.hidden = !fin;
  if (!fin) return;
  const r = Math.max(0, Math.ceil((fin - Date.now()) / 1000));
  $('#time').textContent = r ? `${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}` : '¡Dale!';
  el.classList.toggle('fin', !r);
  if (!r && !avisado) { avisado = true; pitar(); }
}
function pitar() {
  if (!audio) return;
  const o = audio.createOscillator();
  o.frequency.value = 880; o.connect(audio.destination);
  o.start(); o.stop(audio.currentTime + 0.5);
}
setInterval(tick, 250);

// el atajo "Descanso" inicia el temporizador del iPhone con los segundos que recibe
let abrirURL = u => { location.href = u; };
const temporizadorIOS = seg => abrirURL(`shortcuts://run-shortcut?name=Descanso&input=text&text=${seg}`);

function marcar(i, j) {
  const e = actual.ejercicios[i], x = e.series[j];
  let seg = 0;
  x.ok = !x.ok;
  if (x.ok) {
    // si no se escribió nada, se usa el valor de la última vez (el que aparece en gris)
    for (const f of ['kg', 'reps']) {
      const inp = $(`input[data-e="${i}"][data-s="${j}"][data-f="${f}"]`);
      if (!x[f] && inp.placeholder !== f) x[f] = inp.placeholder;
    }
    // superserie: de A1 se pasa directo a A2 si a A2 le queda esa serie
    const pareja = actual.ejercicios[i + 1];
    const directo = e.bloque === 'A1' && pareja?.series[j] && !pareja.series[j].ok;
    if (directo) parar(); else { seg = e.descanso || 80; descansar(seg); }
  }
  save('actual', actual); render();
  // tras la última serie del entrenamiento no hace falta descansar
  if (atajo && seg && actual.ejercicios.some(ej => ej.series.some(s => !s.ok))) temporizadorIOS(seg);
}

function exportar() {
  const data = JSON.stringify({ tipo: 'respaldo', rutina, historial }, null, 1);
  const f = new File([data], `gym-respaldo-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  if (navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

const rutinaValida = r => r && Array.isArray(r.semanas) && r.semanas.length === 4 && Array.isArray(r.dias) &&
  r.dias.every(d => Array.isArray(d.ejercicios) && d.ejercicios.every(e => Array.isArray(e.series) && Array.isArray(e.reps)));

$('#file').addEventListener('change', async ev => {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (d.tipo === 'rutina' && rutinaValida(d)) { rutina = d; }
    else if (d.tipo === 'respaldo' && rutinaValida(d.rutina) && Array.isArray(d.historial)) {
      if (historial.length && !confirm('Esto reemplaza tu historial actual. ¿Continuar?')) return;
      rutina = d.rutina; historial = d.historial; save('historial', historial);
    } else throw new Error();
    save('rutina', rutina); render(); alert('Archivo cargado.');
  } catch { alert('Ese archivo no es una rutina ni un respaldo válido.'); }
});

const acciones = {
  importar: () => $('#file').click(),
  exportar,
  atajo: () => { atajo = !atajo; save('atajo', atajo); render(); },
  'probar-atajo': () => temporizadorIOS(10),
  semana: b => { semana = Number(b.dataset.i); save('semana', semana); render(); },
  inicio: () => { vista = 'inicio'; render(); },
  salir: () => {
    // iOS no deja que una app instalada se cierre sola: se guarda todo y se muestra la despedida
    parar(); vista = 'salir'; render(); scrollTo(0, 0);
    try { window.close(); } catch {}
  },
  historial: () => { vista = 'historial'; render(); scrollTo(0, 0); },
  entrenos: () => { vista = 'entrenos'; render(); scrollTo(0, 0); },
  config: () => { vista = 'config'; render(); scrollTo(0, 0); },
  seguir: () => { vista = 'sesion'; render(); },
  dia: b => {
    if (actual && !confirm('Hay un entrenamiento en curso. ¿Descartarlo y empezar otro?')) return;
    empezar(Number(b.dataset.i));
  },
  ok: b => marcar(Number(b.dataset.e), Number(b.dataset.s)),
  terminar: () => {
    const hay = actual.ejercicios.some(e => e.series.some(x => x.ok));
    if (!hay) return alert('Marca al menos una serie con ✓ antes de terminar.');
    if (!confirm('¿Terminar y guardar el entrenamiento?')) return;
    historial.unshift(actual); save('historial', historial);
    actual = null; save('actual', null); parar(); vista = 'historial'; render(); scrollTo(0, 0);
  },
  descartar: () => {
    if (!confirm('¿Descartar este entrenamiento?')) return;
    actual = null; save('actual', null); parar(); vista = 'entrenos'; render();
  },
  pdf: b => compartirPDF(historial[Number(b.dataset.i)]),
  borrar: b => {
    if (!confirm('¿Borrar este entrenamiento?')) return;
    historial.splice(Number(b.dataset.i), 1); save('historial', historial); render();
  },
  't-menos': () => descansar(Math.max(0, (fin - Date.now()) / 1000 - 15)),
  't-mas': () => descansar(Math.max(0, (fin - Date.now()) / 1000) + 15),
  't-fin': parar
};
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]');
  if (!b) return;
  // iOS solo permite sonido si el audio se activa con un toque
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) { audio ??= new AC(); audio.resume(); }
  acciones[b.dataset.a](b);
});
function soloNumeros(v, campo) {
  if (campo === 'reps') return v.replace(/\D/g, '').slice(0, 3);
  const [ent, ...dec] = v.replace(/[^\d.,]/g, '').split(/[.,]/);
  const coma = v.match(/[.,]/)?.[0];
  return ent.slice(0, 4) + (coma ? coma + dec.join('').slice(0, 2) : '');
}
document.addEventListener('input', ev => {
  const d = ev.target.dataset;
  if (d.f) {
    const v = soloNumeros(ev.target.value, d.f);
    if (v !== ev.target.value) ev.target.value = v;
    actual.ejercicios[d.e].series[d.s][d.f] = v.replace(',', '.'); save('actual', actual);
  }
});
document.addEventListener('change', ev => {
  if (ev.target.id === 'cardio') { actual.cardioOk = ev.target.checked; save('actual', actual); }
});

navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
render(); tick();
