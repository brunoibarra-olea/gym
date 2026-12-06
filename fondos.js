'use strict';
/* Fondos con fotos propias: se guardan solo en este teléfono (IndexedDB), nunca se suben. */
(() => {
  const capa = document.querySelector('#fondo'), input = document.querySelector('#fotos');
  let fotos = [], n = 0, url = '';

  const abrir = () => new Promise((ok, mal) => {
    const r = indexedDB.open('gym-fondos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('fotos', { autoIncrement: true });
    r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error);
  });
  const operar = async (modo, f) => {
    const db = await abrir();
    return new Promise((ok, mal) => {
      const t = db.transaction('fotos', modo), r = f(t.objectStore('fotos'));
      t.oncomplete = () => { db.close(); ok(r?.result); };
      t.onerror = t.onabort = () => { db.close(); mal(t.error); };
    });
  };

  function mostrar() {
    if (url) URL.revokeObjectURL(url);
    url = fotos.length ? URL.createObjectURL(fotos[n++ % fotos.length]) : '';
    capa.style.backgroundImage = url ? `linear-gradient(#0b0d12a6,#0b0d12d9),url("${url}")` : '';
  }
  async function cargar() {
    fotos = await operar('readonly', s => s.getAll()); mostrar();
  }

  // reduce cada foto para no llenar el almacenamiento
  async function achicar(archivo) {
    const img = new Image(), u = URL.createObjectURL(archivo);
    try {
      img.src = u; await img.decode();
      const k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      return await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82));
    } finally { URL.revokeObjectURL(u); }
  }

  input.addEventListener('change', async () => {
    const archivos = [...input.files]; input.value = '';
    try {
      for (const a of archivos) {
        const foto = await achicar(a);
        await operar('readwrite', s => s.add(foto));
      }
      await cargar();
    } catch { alert('No se pudo guardar alguna foto.'); }
  });

  document.addEventListener('click', async ev => {
    if (ev.target.closest('#elegir-fotos')) input.click();
    if (ev.target.closest('#quitar-fotos') && confirm('¿Quitar todas las fotos de fondo?')) {
      await operar('readwrite', s => s.clear()); await cargar();
    }
  });

  setInterval(() => { if (fotos.length > 1 && !document.hidden) mostrar(); }, 20000);
  cargar().catch(() => {});
})();
