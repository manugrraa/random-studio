// El recorrido de capturas.mjs por todas las pantallas del móvil (y del PC si la ventana es ancha), con comprobaciones por el camino.
export default async ({ js, foto, movil }) => {
  const di = (n, v) => console.log("   ", n, JSON.stringify(v));
  await foto("00 pin");
  await js(`P.escribe(document.querySelector('input[type=password]'),'123456');await P.w(100);P.txt('Abrir').click();await P.w(2500)`);
  await foto("01 inicio");
  if (!movil) {
    for (const n of ["Movimientos", "Balance", "Suscripciones", "Metas", "Informes", "Cuentas", "Ajustes"]) { await js(`[...document.querySelectorAll('.rc-lado button')].find(b=>b.innerText.includes('${n}')).click();await P.w(300)`); await foto("PC " + n); }
    await js(`document.querySelector('.rc-mas').click()`); await foto("PC apuntar"); return;
  }
  const abajo = (n) => js(`[...document.querySelectorAll('.rc-abajo button')].find(b=>b.innerText.trim()==='${n}').click();await P.w(300)`), cerrar = () => js(`document.querySelector('[aria-label=Cerrar]').click();await P.w(200)`);
  const mas = (n) => js(`[...document.querySelectorAll('.rc-abajo button')].find(b=>b.innerText.trim()==='Más').click();await P.w(250);[...document.querySelectorAll('.rc-ventana button')].find(b=>b.innerText.startsWith('${n}')).click();await P.w(350)`);
  await js(`document.querySelector('.rc-cuerpo').scrollTop=640`); await foto("02 inicio medio"); await js(`document.querySelector('.rc-cuerpo').scrollTop=9999`); await foto("03 inicio final");
  // apuntar 4,50 de comida: cada .click() es un toque
  await js(`document.querySelector('.rc-apuntar').click()`); await foto("04 apuntar vacio");
  di("apuntar 4,50 €", await js(`const n0=(await P.leer()).movs.length;const t=(x)=>[...document.querySelectorAll('.rc-teclas button')].find(b=>b.innerText.trim()===x||b.getAttribute('aria-label')===x).click();let toques=1;for(const k of ['4','Coma','5']){t(k);toques++}await P.w(80);[...document.querySelectorAll('.rc-cats button')].find(b=>b.innerText.includes('Comer')).click();toques++;await P.w(80);window.__foto=1;return {toques:toques+1,boton:document.querySelector('.rc-pie').innerText.replace(/\\n/g,' | '),pieVisible:document.querySelector('.rc-pie').getBoundingClientRect().bottom<=innerHeight+1,cabeSinBajar:document.querySelector('.rc-ventana').scrollHeight-document.querySelector('.rc-ventana').clientHeight}`));
  await foto("05 apuntar listo");
  await js(`document.querySelector('.rc-pie button:last-child').click();await P.w(300)`); await foto("06 apuntado deshacer");
  di("guardado y deshecho", await js(`await P.w(1500);const a=(await P.leer()).movs.filter(m=>m.importe===-4.5&&m.categoria==='comida');P.txt('Deshacer').click();await P.w(1800);const b=(await P.leer()).movs.filter(m=>m.importe===-4.5&&m.categoria==='comida');return [a.length,a[0]&&a[0].concepto,b.length]`));
  di("repetir uno de siempre", await js(`document.querySelector('.rc-apuntar').click();await P.w(300);document.querySelector('.rc-tira .rc-pastilla').click();await P.w(100);const x=document.querySelector('.rc-pie').innerText.replace(/\\n/g,' | ');document.querySelector('.rc-pie button:last-child').click();await P.w(1500);return x`));
  await js(`document.querySelector('.rc-apuntar').click();await P.w(200);[...document.querySelectorAll('.rc-ventana button')].find(b=>b.innerText==='Ingreso').click()`); await foto("07 apuntar ingreso");
  await js(`P.txt('Más datos').click()`); await foto("08 mas datos"); await cerrar();
  await abajo("Movs"); await foto("09 movimientos");
  await js(`P.escribe(document.querySelector('input[type=search]'),'mercadona')`); await foto("10 buscar"); await js(`P.txt('Quitar').click();await P.w(200);[...document.querySelectorAll('.rc-contenido section button')].find(b=>b.innerText.includes('Amigo')).click()`); await foto("11 ficha");
  di("cambiar categoria de un toque", await js(`[...document.querySelectorAll('.rc-cats button')].find(b=>!b.classList.contains('on')&&b.innerText.includes('Comer')||!b.classList.contains('on')).click();await P.w(1500);return document.querySelector('.rc-ventana')?'sigue abierta':'cerrada'`));
  await abajo("Suscrip."); await foto("12 suscripciones"); await js(`document.querySelector('.rc-cuerpo').scrollTop=520`); await foto("13 suscripciones abajo");
  await js(`document.querySelector('.rc-cuerpo').scrollTop=0;[...document.querySelectorAll('.rc-contenido button')].find(b=>b.innerText.includes('Netflix')).click()`); await foto("14 suscripcion"); await cerrar();
  await js(`[...document.querySelectorAll('.rc-abajo button')].find(b=>b.innerText.trim()==='Más').click()`); await foto("15 mas"); await cerrar();
  for (const [n, f] of [["Balance", "16 balance"], ["Metas", "17 metas"], ["Informes", "18 informes"], ["Cuentas", "19 cuentas"], ["Ajustes", "20 ajustes"]]) { await mas(n); await foto(f); }
  await mas("Metas"); await js(`P.txt('Cambiar').click()`); await foto("21 topes"); await cerrar(); await js(`P.txt('+ Apartar').click()`); await foto("22 apartar"); await cerrar();
};
