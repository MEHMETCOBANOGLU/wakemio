// Ana sayfadaki 3D açılış. Sabit görsel her zaman vardır; three.js yalnızca uygun cihazda, sayfa yüklendikten sonra iner.
const $ = (id) => document.getElementById(id);
const file = (name) => new URL(name, import.meta.url).href;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // cihazda "Hareketi Azalt" açık
const saver = navigator.connection && navigator.connection.saveData;

async function go() {
  try {
    const { start } = await import('./hero.js');
    await start({
      canvas: $('room-canvas'), box: $('room'), text: document.querySelector('.hero-text'), still: $('room-still'),
      room: file('room.webp'), depth: file('room-depth.webp'),
      // Blender'daki kamera; near/far derinlik haritasının sınırları
      view: {camera: [2.45, -7.25, 3.2], target: [-0.13, 0.15, 0.62], lens: 74, width: 1400, height: 1225, near: 6.7328, far: 9.5951, head: [-0.45, 0.44, 1.36], headRotation: [6, 0, 10]}
    });
  } catch (error) { console.warn('3D sahne açılamadı, sabit görsel kalıyor.', error); }
}
if (!calm && !saver && window.WebGLRenderingContext) {
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
}
