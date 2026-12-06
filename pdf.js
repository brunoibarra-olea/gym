'use strict';
/* Resumen de un entrenamiento en PDF (A4), generado en el teléfono sin librerías. */

// líneas = [texto, tamaño, negrita, espacio previo]
function crearPDF(lineas) {
  // las fuentes básicas de PDF usan Windows-1252
  const limpiar = t => String(t).replace(/→/g, '->').replace(/↑/g, '')
    .replace(/–/g, '\x96').replace(/—/g, '\x97').replace(/[^\x20-\x7e\x96\x97\xa0-\xff]/g, '?')
    .replace(/[\()]/g, '\$&');

  const paginas = [[]];
  let y = 790;
  for (const [texto, tam = 11, negrita = false, antes = 0] of lineas) {
    // corta las líneas largas por palabras
    const max = Math.floor(495 / (tam * 0.55)), partes = [''];
    for (const p of String(texto).split(' ')) {
      const ult = partes[partes.length - 1];
      if (ult && (ult + ' ' + p).length > max) partes.push(p);
      else partes[partes.length - 1] = ult ? ult + ' ' + p : p;
    }
    y -= antes;
    // que el título de un ejercicio no quede solo al final de la página
    if (negrita && y < 90) { paginas.push([]); y = 790; }
    for (const parte of partes) {
      if (y < 50) { paginas.push([]); y = 790; }
      paginas[paginas.length - 1].push(`BT /F${negrita ? 2 : 1} ${tam} Tf 50 ${y} Td (${limpiar(parte)}) Tj ET`);
      y -= Math.round(tam * 1.5);
    }
  }

  const fuente = n => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`;
  const objetos = ['<< /Type /Catalog /Pages 2 0 R >>', '', fuente('Helvetica'), fuente('Helvetica-Bold')];
  const hijos = paginas.map(p => {
    const contenido = p.join('\n'), n = objetos.length + 1;
    objetos.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${n + 1} 0 R >>`,
      `<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
    return `${n} 0 R`;
  });
  objetos[1] = `<< /Type /Pages /Kids [${hijos.join(' ')}] /Count ${hijos.length} >>`;

  let pdf = '%PDF-1.4\n';
  const pos = objetos.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n` +
    pos.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('') +
    `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(pdf, c => c.charCodeAt(0));
}

function compartirPDF(s) {
  const hechos = s.ejercicios.map(e => ({ ...e, series: e.series.filter(x => x.ok) })).filter(e => e.series.length);
  const dia = new Date(s.inicio);
  const num = x => Number(x) || 0;
  const volumen = hechos.flatMap(e => e.series).reduce((t, x) => t + num(x.kg) * num(x.reps), 0);
  const lineas = [
    [s.dia, 20, true],
    [`${dia.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Semana ${s.semana + 1}`],
    [`${hechos.reduce((t, e) => t + e.series.length, 0)} series · Volumen total: ${Math.round(volumen).toLocaleString('es-CL')} kg`]
  ];
  for (const e of hechos) {
    lineas.push([e.nombre, 13, true, 12]);
    e.series.forEach((x, i) => lineas.push([`Serie ${i + 1}:  ${String(x.kg || '–').replace('.', ',')} kg × ${x.reps || '–'} reps`]));
  }
  if (s.cardio) lineas.push([`Cardio: ${s.cardioOk ? 'hecho' : 'no marcado'}`, 11, false, 12]);

  const f = new File([crearPDF(lineas)], `entreno-${dia.toLocaleDateString('sv')}.pdf`, { type: 'application/pdf' });
  if (navigator.canShare?.({ files: [f] })) { navigator.share({ files: [f] }).catch(() => {}); return; }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
