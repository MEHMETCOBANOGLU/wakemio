// WakeMio açılış sahnesi (kaynak). Sitede çalışan dosya: hero.js
// Derleme: npx esbuild hero.src.js --bundle --minify --format=esm --outfile=hero.js   (three 0.188 gerekir)
//
// Oda, Blender'daki yatak sahnesinin görüntüsü + gerçek derinlik haritasıdır. Izgara, Blender'daki
// kameranın aynısından bakılarak dünya koordinatlarına geri açılır; kamera kıpırdayınca derinlik doğru görünür.
import {
  WebGLRenderer, Scene, PerspectiveCamera, PlaneGeometry, BufferGeometry, BufferAttribute,
  ShaderMaterial, Mesh, Points, Group, TextureLoader, Vector3, Euler, AdditiveBlending, NoColorSpace, LinearFilter
} from 'three';

export async function start({ canvas, box, text, still, room, depth, view }) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0, 0);

  const load = (url, premultiply) => new TextureLoader().loadAsync(url).then((t) => {
    t.colorSpace = NoColorSpace; t.generateMipmaps = false; t.minFilter = t.magFilter = LinearFilter;
    t.premultiplyAlpha = premultiply;
    return t;
  });
  const [colorMap, depthMap] = await Promise.all([load(room, true), load(depth, false)]);

  const scene = new Scene();
  const target = new Vector3(...view.target);
  const home = new Vector3(...view.camera).sub(target);
  const tanH = 18 / view.lens, tanV = tanH * view.height / view.width;
  const camera = new PerspectiveCamera(2 * Math.atan(tanV) * 180 / Math.PI, view.width / view.height, 0.5, 60);
  camera.up.set(0, 0, 1);
  const place = (yaw, pitch) => {
    const r = home.length(), a = Math.atan2(home.y, home.x) + yaw, e = Math.asin(home.z / r) + pitch;
    camera.position.set(Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)).multiplyScalar(r).add(target);
    camera.lookAt(target);
  };
  place(0, 0);
  camera.updateMatrixWorld();

  // Oda (küçük ekranda daha seyrek ızgara yeter)
  const grid = innerWidth < 900 ? 340 : 560;
  const mesh = new Mesh(new PlaneGeometry(1, 1, grid, Math.round(grid * view.height / view.width)), new ShaderMaterial({
    transparent: true, premultipliedAlpha: true,
    uniforms: { map: { value: colorMap }, dmap: { value: depthMap }, range: { value: [view.near, view.far] }, tn: { value: [tanH, tanV] } },
    vertexShader: `
      uniform sampler2D dmap; uniform vec2 range, tn; varying vec2 vUv;
      void main() {
        vUv = uv;
        float z = mix(range.x, range.y, texture2D(dmap, uv).r);
        gl_Position = projectionMatrix * modelViewMatrix * vec4((uv * 2. - 1.) * tn * z, -z, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D map; varying vec2 vUv;
      void main() { gl_FragColor = texture2D(map, vUv); if (gl_FragColor.a < .02) discard; }`
  }));
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(camera.matrixWorld);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // yıldızlar (0) → oda (1) → ses dalgaları (2)
  scene.add(mesh);

  // Kulaklıktan yayılan ses: yalnızca uyanan kişinin iki yanında
  const time = { value: 0 };
  const head = new Group();
  head.position.set(...view.head);
  head.rotation.copy(new Euler(...view.headRotation.map((d) => d * Math.PI / 180), 'ZYX'));
  const size = 0.62;
  for (const side of [-1, 1]) {
    const wave = new Mesh(new PlaneGeometry(size, size), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2,
      uniforms: { time, side: { value: side }, size: { value: size } },
      vertexShader: `varying vec2 p; uniform float size; void main() { p = (uv - .5) * size; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `
        varying vec2 p; uniform float time, side;
        void main() {
          vec2 q = vec2(p.x * side, p.y);
          float r = length(q), a = abs(atan(q.y, q.x));
          float ring = 0.;
          for (int i = 0; i < 3; i++) {
            float t = fract(time * .38 + float(i) / 3.);
            float d = abs(r - mix(.05, .27, t));
            float fade = smoothstep(0., .16, t) * pow(1. - t, 1.3);
            ring += (1. - smoothstep(.0035, .0085, d) + .22 * exp(-d * 60.)) * fade;
          }
          ring *= 1. - smoothstep(.70, .86, a);
          gl_FragColor = vec4(vec3(.50, .84, 1.) * 1.25, ring);
        }`
    }));
    wave.position.set(side * 0.205, -0.01, -0.012);
    wave.rotation.x = Math.PI / 2;
    wave.renderOrder = 2;
    head.add(wave);
  }
  scene.add(head);

  // Yıldızlar: odanın arkasında, farklı uzaklıklarda
  const N = 340, pos = new Float32Array(N * 3), seed = new Float32Array(N);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    const z = 10 + rnd() * 16;
    const v = new Vector3((rnd() * 2 - 1) * tanH * z * 3.4, (rnd() * 2 - 1) * tanV * z * 1.9, -z).applyMatrix4(mesh.matrix);
    pos.set([v.x, v.y, v.z], i * 3); seed[i] = rnd();
  }
  const starGeo = new BufferGeometry();
  starGeo.setAttribute('position', new BufferAttribute(pos, 3));
  starGeo.setAttribute('seed', new BufferAttribute(seed, 1));
  const px = { value: 1 }, shown = { value: 0 }, clear = { value: [0, 0, 0, 0] };
  const stars = new Points(starGeo, new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time, px, shown, clear },
    vertexShader: `
      attribute float seed; uniform float time, px, shown; uniform vec4 clear; varying float a;
      void main() {
        a = shown * (.25 + .6 * seed * seed) * (.8 + .2 * sin(time * (.5 + seed) + seed * 60.));
        gl_PointSize = px * (1.6 + 3.2 * pow(seed, 6.));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        vec2 n = gl_Position.xy / gl_Position.w; // yazının üstüne yıldız düşmesin
        if (n.x > clear.x && n.x < clear.z && n.y > clear.y && n.y < clear.w) a = 0.;
      }`,
    fragmentShader: `varying float a; void main() { float d = length(gl_PointCoord - .5); gl_FragColor = vec4(.85, .92, 1., a * (1. - smoothstep(.2, .5, d))); }`
  }));
  stars.frustumCulled = false;
  scene.add(stars);

  // Kamera, odanın sayfadaki kutusuna (sabit görselle aynı yere) oturur; tuval bütün açılış bölümünü kaplar.
  const fit = () => {
    const c = canvas.parentElement.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (!c.width || !b.width) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(c.width, c.height, false);
    px.value = ratio;
    const t = text.getBoundingClientRect(), pad = 14;
    clear.value = [(t.left - pad - c.left) / c.width * 2 - 1, 1 - (t.bottom + pad - c.top) / c.height * 2, (t.right + pad - c.left) / c.width * 2 - 1, 1 - (t.top - pad - c.top) / c.height * 2];
    camera.setViewOffset(b.width, b.height, c.left - b.left, c.top - b.top, c.width, c.height);
  };
  fit();

  const want = { x: 0, y: 0 }, now = { x: 0, y: 0 };
  let clock = 0, last = 0, raf = 0, visible = true;
  const draw = () => {
    time.value = clock;
    shown.value = Math.min(1, clock / 1.5);
    const ease = Math.min(1, clock / 3), idle = ease * ease * (3 - 2 * ease);
    place((Math.sin(clock * 0.32) * 0.035 + now.x * 0.062) * idle, (Math.sin(clock * 0.21) * 0.010 + now.y * 0.03) * idle);
    renderer.render(scene, camera);
  };
  const frame = (t) => {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; clock += dt;
    const k = 1 - Math.exp(-dt * 3.5);
    now.x += (want.x - now.x) * k; now.y += (want.y - now.y) * k;
    draw();
    raf = requestAnimationFrame(frame);
  };
  const sync = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (visible && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };

  new ResizeObserver(() => { fit(); draw(); }).observe(canvas.parentElement);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener('visibilitychange', sync);
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    want.x = -(e.clientX / innerWidth * 2 - 1); want.y = e.clientY / innerHeight * 2 - 1;
  }, { passive: true });
  canvas.addEventListener('webglcontextlost', () => { cancelAnimationFrame(raf); canvas.hidden = true; still.style.opacity = 1; });

  draw();
  still.style.opacity = 0;
  sync();
}
