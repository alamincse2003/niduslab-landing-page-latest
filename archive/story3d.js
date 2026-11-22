/* ==========================================================================
   NidusLab — "What we build" scroll story (Three.js 0.160, ES module)
   --------------------------------------------------------------------------
   Inspired by scroll-driven product stories: one hero object stays pinned
   while the page scrolls through chapters.

     • A 3D laptop (hinged lid opens as the section arrives)
     • Its screen cross-fades per chapter: Web → Mobile → AI → Data
       (screens are painted on <canvas>, no image files needed)
     • Each chapter, tech "ingredients" fly in around it: labelled tiles
       (</>, API, LLM, KPI…) and glossy shapes (cubes, phones, crystals, rings)

   Everything is driven by the scroll position of #build (CSS sticky pin);
   js/main.js switches the HTML text / big word / theme for the same chapters.

   Performance: pixel ratio ≤ 1.5, lighter set on phones, loop paused when the
   section is off-screen or the tab is hidden. Reduced motion: no idle spin /
   bob — objects only follow the user's own scrolling.
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const MAX_PIXEL_RATIO = 1.5;
const CHAPTERS = 4;
const FOV = 32;
const CAM_DIST = 12;

const CHAPTER_DATA = [
  { accent: '#5d2ede', light: '#7c4dff', tiles: ['</>', 'HTML', 'CSS', 'JS', 'API', 'SEO'], shape: 'cube' },
  { accent: '#1d4ed8', light: '#3b82f6', tiles: ['iOS', 'Android', 'UX', 'Push', '★ 4.9', 'Offline'], shape: 'phone' },
  { accent: '#be185d', light: '#ec4899', tiles: ['AI', 'LLM', 'RAG', 'Agent', 'NLP', '24/7'], shape: 'crystal' },
  { accent: '#0f766e', light: '#14b8a6', tiles: ['SQL', 'KPI', '+45%', 'ETL', 'BI', 'ROI'], shape: 'ring' },
];

// Laptop pose per chapter (yaw, pitch) — it turns to "present" each screen
const POSES = [
  { yaw: -0.5, pitch: 0.16 },
  { yaw: 0.45, pitch: 0.1 },
  { yaw: -0.36, pitch: 0.2 },
  { yaw: 0.3, pitch: 0.08 },
];

const FONT = "'Inter Tight', Inter, 'Segoe UI', Arial, sans-serif";

/* --------------------------------------------------------------------------
   BOOT
   -------------------------------------------------------------------------- */
const canvas = document.getElementById('storyCanvas');
const section = document.getElementById('build');

if (canvas && section) {
  try {
    initStory();
  } catch (err) {
    console.warn('[story3d] WebGL unavailable, using CSS fallback.', err);
    section.classList.add('no-webgl');
  }
}

function initStory() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const sticky = canvas.parentElement;
  let isMobile = window.innerWidth < 768;

  /* ---------- Renderer / scene / camera ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(4, 6, 5);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xe9e3ff, 0.5));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 1.4, CAM_DIST);
  camera.lookAt(0, 0.3, 0);

  // rig (layout + parallax) → laptop (pose) / field (flying objects)
  const rig = new THREE.Group();
  scene.add(rig);

  const laptop = createLaptop();
  rig.add(laptop.group);

  const shadow = createContactShadow();
  shadow.position.y = -0.98;
  rig.add(shadow);

  const field = new THREE.Group();
  rig.add(field);
  let items = buildField(field, isMobile);

  /* ---------- Layout ---------- */
  let width = 1;
  let height = 1;

  function layout() {
    width = Math.max(1, sticky.clientWidth);
    height = Math.max(1, sticky.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    const visibleH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_DIST;
    const visibleW = visibleH * camera.aspect;
    if (width >= 992) {
      rig.position.set(visibleW * 0.18, -0.12, 0);
      rig.scale.setScalar(0.94);
    } else if (width >= 768) {
      rig.position.set(0, 0.5, 0);
      rig.scale.setScalar(0.85);
    } else {
      rig.position.set(0, 0.75, 0);
      rig.scale.setScalar(Math.min(0.72, visibleW / 6.2));
    }
    dirty = true;
  }

  /* ---------- Scroll state ---------- */
  function readScroll() {
    const rect = section.getBoundingClientRect();
    const total = section.offsetHeight - window.innerHeight;
    const p = total > 0 ? THREE.MathUtils.clamp(-rect.top / total, 0, 1) : 0;
    // 0 when the section top enters at the bottom of the screen → 1 when pinned
    const approach = THREE.MathUtils.clamp(1 - rect.top / window.innerHeight, 0, 1);
    return { p, approach };
  }

  let pSmooth = readScroll().p;
  let approachSmooth = readScroll().approach;

  /* ---------- Pointer parallax ---------- */
  const parallax = new THREE.Vector2();
  const parallaxTarget = new THREE.Vector2();
  if (finePointer && !reduceMotion) {
    window.addEventListener('pointermove', (e) => {
      parallaxTarget.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
  }

  /* ---------- Frame ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  let rafId = 0;
  let running = false;
  let inView = false;
  let dirty = true;
  let lastP = -1;

  function frame() {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    const { p, approach } = readScroll();
    pSmooth += (p - pSmooth) * (reduceMotion ? 1 : 0.12);
    approachSmooth += (approach - approachSmooth) * (reduceMotion ? 1 : 0.12);
    parallax.lerp(parallaxTarget, 0.05);

    const changed = Math.abs(pSmooth - lastP) > 1e-4 || dirty || !reduceMotion;
    if (!changed) return;
    lastP = pSmooth;
    dirty = false;

    // --- Laptop: lid opens on arrival, then turns to present each chapter
    const openT = smoothstep(0.25, 1, approachSmooth);
    laptop.pivot.rotation.x = THREE.MathUtils.lerp(Math.PI / 2, -0.24, easeOutBack(openT));

    const cf = THREE.MathUtils.clamp(pSmooth * CHAPTERS - 0.5, 0, CHAPTERS - 1);
    const a = Math.floor(cf);
    const b = Math.min(a + 1, CHAPTERS - 1);
    const f = smoothstep(0.3, 0.7, cf - a);
    const yaw = THREE.MathUtils.lerp(POSES[a].yaw, POSES[b].yaw, f);
    const pitch = THREE.MathUtils.lerp(POSES[a].pitch, POSES[b].pitch, f);
    const arrivalSpin = (1 - approachSmooth) * 1.4;

    laptop.group.rotation.set(pitch, yaw + arrivalSpin, 0);
    laptop.group.position.y = reduceMotion ? 0 : Math.sin(elapsed * 1.3) * 0.06;
    laptop.group.scale.setScalar(0.75 + 0.25 * smoothstep(0, 0.8, approachSmooth));
    rig.rotation.set(parallax.y * 0.05, parallax.x * 0.12, 0);

    // Screen cross-fade between the two neighbouring chapters
    laptop.setScreens(a, b, f);

    // --- Flying "ingredients"
    const chapterPos = pSmooth * CHAPTERS;
    items.forEach((it) => {
      const t = chapterPos - it.chapter;                      // 0…1 while its chapter is active
      const appear = smoothstep(-0.3, 0.15, t) * (1 - smoothstep(0.85, 1.3, t));
      if (appear < 0.005) { it.mesh.visible = false; return; }
      it.mesh.visible = true;

      const out = 1 - appear;                                 // fly in from / out to far away
      it.mesh.position.set(
        it.home.x + it.dir.x * out * 6,
        it.home.y + it.dir.y * out * 3 + (0.5 - t) * 0.9,     // parallax drift while scrolling
        it.home.z + it.dir.z * out * 4
      );
      if (!reduceMotion) it.mesh.position.y += Math.sin(elapsed * it.speed + it.phase) * 0.08;
      it.mesh.scale.setScalar(it.size * appear);

      if (it.tile) {
        it.mesh.quaternion.copy(camera.quaternion);           // tiles always face the viewer
      } else if (!reduceMotion) {
        it.mesh.rotation.x += dt * it.spin.x;
        it.mesh.rotation.y += dt * it.spin.y;
      }
    });

    renderer.render(scene, camera);
  }

  function start() {
    if (running || !inView || document.hidden) return;
    running = true;
    clock.getDelta();
    rafId = requestAnimationFrame(frame);
  }

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
  }

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) { dirty = true; start(); } else stop();
  }, { rootMargin: '10% 0px' }).observe(section);

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  /* ---------- Resize ---------- */
  let resizeQueued = false;
  window.addEventListener('resize', () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      const nowMobile = window.innerWidth < 768;
      if (nowMobile !== isMobile) {
        isMobile = nowMobile;
        items.forEach((it) => field.remove(it.mesh));
        items = buildField(field, isMobile);
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
      layout();
    });
  });

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    section.classList.add('no-webgl');
  });

  // Repaint canvas textures once the web font is ready
  document.fonts?.ready.then(() => { laptop.repaint(); items.forEach((it) => it.repaint?.()); dirty = true; });

  layout();
  canvas.classList.add('is-ready');
  section.classList.remove('no-webgl');
  frame();            // first frame immediately (also renders while not yet in view)
  if (!inView) stop();
}

/* ==========================================================================
   LAPTOP
   ========================================================================== */
function createLaptop() {
  const group = new THREE.Group();
  const W = 3.4;
  const D = 2.3;
  const BASE_H = 0.14;
  const LID_H = 2.2;
  const LID_T = 0.08;

  const alu = new THREE.MeshPhysicalMaterial({
    color: '#e4e0ef', roughness: 0.32, metalness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.3,
  });

  // Base + keyboard deck
  const base = new THREE.Mesh(new RoundedBoxGeometry(W, BASE_H, D, 4, 0.05), alu);
  base.position.y = BASE_H / 2;
  group.add(base);

  const deckCanvas = makeCanvas(1024, 700);
  const deckTex = canvasTexture(deckCanvas);
  const deck = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.2, D - 0.2),
    new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.55, metalness: 0.15 })
  );
  deck.rotation.x = -Math.PI / 2;
  deck.position.y = BASE_H + 0.002;
  group.add(deck);

  // Lid hinged at the back edge
  const pivot = new THREE.Group();
  pivot.position.set(0, BASE_H, -D / 2 + 0.04);
  group.add(pivot);

  const lid = new THREE.Mesh(new RoundedBoxGeometry(W, LID_H, LID_T, 4, 0.04), alu);
  lid.position.y = LID_H / 2;
  pivot.add(lid);

  const bezel = new THREE.Mesh(
    new THREE.PlaneGeometry(W - 0.1, LID_H - 0.1),
    new THREE.MeshStandardMaterial({ color: '#0d0b16', roughness: 0.25, metalness: 0.1 })
  );
  bezel.position.set(0, LID_H / 2, LID_T / 2 + 0.001);
  pivot.add(bezel);

  // Two stacked screens for cross-fading
  const screenGeo = new THREE.PlaneGeometry(W - 0.3, (W - 0.3) * 0.625);
  const screenA = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ toneMapped: false }));
  const screenB = new THREE.Mesh(screenGeo, new THREE.MeshBasicMaterial({ toneMapped: false, transparent: true, opacity: 0 }));
  screenA.position.set(0, LID_H / 2 + 0.02, LID_T / 2 + 0.003);
  screenB.position.set(0, LID_H / 2 + 0.02, LID_T / 2 + 0.005);
  pivot.add(screenA, screenB);

  // Logo on the back of the lid
  const logoCanvas = makeCanvas(256, 256);
  const logoTex = canvasTexture(logoCanvas);
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: logoTex, transparent: true, toneMapped: false }));
  logo.position.set(0, LID_H / 2, -LID_T / 2 - 0.002);
  logo.rotation.y = Math.PI;
  pivot.add(logo);

  // Chapter screens
  const screenCanvases = CHAPTER_DATA.map(() => makeCanvas(1024, 640));
  const screenTex = screenCanvases.map(canvasTexture);

  function repaint() {
    drawKeyboard(deckCanvas);
    drawLogo(logoCanvas);
    [drawWebScreen, drawMobileScreen, drawAIScreen, drawDataScreen].forEach((draw, i) => draw(screenCanvases[i]));
    [deckTex, logoTex, ...screenTex].forEach((t) => { t.needsUpdate = true; });
  }
  repaint();

  let lastA = -1;
  let lastB = -1;
  function setScreens(a, b, mix) {
    if (a !== lastA) { screenA.material.map = screenTex[a]; screenA.material.needsUpdate = true; lastA = a; }
    if (b !== lastB) { screenB.material.map = screenTex[b]; screenB.material.needsUpdate = true; lastB = b; }
    screenB.material.opacity = a === b ? 0 : mix;
  }
  setScreens(0, 0, 0);

  // Wrap it so turns / tilts pivot around the open laptop's visual centre
  const holder = new THREE.Group();
  group.position.set(0, -0.85, 0.35);
  holder.add(group);

  return { group: holder, pivot, setScreens, repaint };
}

/* ==========================================================================
   FLYING "INGREDIENTS"
   ========================================================================== */
function buildField(field, mobile) {
  const items = [];
  const tilesPer = mobile ? 4 : 6;
  const shapesPer = mobile ? 3 : 5;
  const rand = mulberry32(7);

  CHAPTER_DATA.forEach((ch, c) => {
    const n = tilesPer + shapesPer;
    for (let k = 0; k < n; k++) {
      const isTile = k < tilesPer;
      // Spread around the laptop on a wide, shallow ellipse; avoid the front-centre
      const angle = (k / n) * Math.PI * 2 + c * 0.7 + (rand() - 0.5) * 0.4;
      let x = Math.cos(angle) * (3.1 + rand() * 0.9);
      if (x < 0) x *= 0.72;                    // keep the left side clear for the text
      const home = new THREE.Vector3(
        x,
        -0.6 + rand() * 2.6,
        Math.sin(angle) * (1.6 + rand() * 0.8) - 0.3
      );
      const dir = home.clone().setY(home.y * 0.6).normalize();

      let mesh;
      let repaint = null;
      if (isTile) {
        const cnv = makeCanvas(256, 256);
        const tex = canvasTexture(cnv);
        const label = ch.tiles[k % ch.tiles.length];
        repaint = () => { drawTile(cnv, label, ch.accent); tex.needsUpdate = true; };
        repaint();
        mesh = new THREE.Mesh(
          new THREE.PlaneGeometry(0.8, 0.8),
          new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false })
        );
      } else {
        mesh = new THREE.Mesh(shapeGeometry(ch.shape, k), new THREE.MeshPhysicalMaterial({
          color: k % 2 ? ch.light : '#d9ceff',
          roughness: 0.22,
          metalness: 0.1,
          clearcoat: 1,
          clearcoatRoughness: 0.1,
        }));
        mesh.rotation.set(rand() * 3, rand() * 3, rand() * 3);
      }
      mesh.visible = false;
      field.add(mesh);

      items.push({
        mesh,
        repaint,
        tile: isTile,
        chapter: c,
        home,
        dir,
        size: isTile ? 0.85 + rand() * 0.35 : 0.8 + rand() * 0.5,
        speed: 0.8 + rand() * 0.8,
        phase: rand() * Math.PI * 2,
        spin: new THREE.Vector2(0.3 + rand() * 0.6, 0.4 + rand() * 0.8),
      });
    }
  });
  return items;
}

function shapeGeometry(kind, k) {
  switch (kind) {
    case 'phone': return new RoundedBoxGeometry(0.36, 0.72, 0.06, 3, 0.05);
    case 'crystal': return new THREE.IcosahedronGeometry(0.3, 0);
    case 'ring': return k % 2 ? new THREE.TorusGeometry(0.26, 0.09, 16, 48) : new THREE.CylinderGeometry(0.12, 0.12, 0.6, 24);
    default: return new RoundedBoxGeometry(0.46, 0.46, 0.46, 3, 0.07);
  }
}

/* ==========================================================================
   CANVAS PAINTERS (screens, keyboard, logo, tiles)
   ========================================================================== */
function drawWebScreen(cnv) {
  const ctx = cnv.getContext('2d');
  const W = cnv.width;
  const H = cnv.height;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  // Browser bar
  ctx.fillStyle = '#f1edf9';
  ctx.fillRect(0, 0, W, 58);
  ['#ff6159', '#ffbd2e', '#28c941'].forEach((c, i) => dot(ctx, 34 + i * 26, 29, 8, c));
  ctx.fillStyle = '#ffffff';
  rr(ctx, 130, 14, 420, 30, 15); ctx.fill();
  text(ctx, 'niduslab.com', 150, 35, '500 17px', '#6b6f7b');
  // Nav
  rr(ctx, 40, 86, 34, 34, 8); ctx.fillStyle = '#5d2ede'; ctx.fill();
  ['Services', 'Products', 'Work', 'Contact'].forEach((t, i) => text(ctx, t, 560 + i * 110, 110, '600 17px', '#1a1a26'));
  // Hero
  text(ctx, 'Launch', 40, 220, '800 64px', '#0b0b14');
  text(ctx, 'faster.', 40, 290, '800 64px', '#5d2ede');
  bars(ctx, 40, 320, [380, 330, 260], 12, '#d9d6e3', 24);
  rr(ctx, 40, 408, 190, 52, 26); ctx.fillStyle = '#5d2ede'; ctx.fill();
  text(ctx, 'Get started →', 66, 441, '700 19px', '#ffffff');
  // Visual block
  const g = ctx.createLinearGradient(560, 160, 980, 470);
  g.addColorStop(0, '#8b5bfa'); g.addColorStop(1, '#5d2ede');
  rr(ctx, 560, 160, 420, 300, 22); ctx.fillStyle = g; ctx.fill();
  rr(ctx, 600, 200, 200, 120, 14); ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fill();
  bars(ctx, 620, 230, [150, 110, 130], 10, '#c4b5fd', 22);
  rr(ctx, 820, 330, 130, 100, 14); ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fill();
  // Cards
  for (let i = 0; i < 3; i++) {
    rr(ctx, 40 + i * 320, 500, 296, 110, 16); ctx.fillStyle = '#f6f3fd'; ctx.fill();
    rr(ctx, 60 + i * 320, 520, 40, 40, 10); ctx.fillStyle = '#e4dafe'; ctx.fill();
    bars(ctx, 116 + i * 320, 530, [150, 110], 10, '#d9d6e3', 20);
  }
}

function drawMobileScreen(cnv) {
  const ctx = cnv.getContext('2d');
  const W = cnv.width;
  const H = cnv.height;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#eef4ff'); g.addColorStop(1, '#dbe7ff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'App builder', 40, 62, '800 34px', '#0b0b14');
  text(ctx, 'iOS · Android', 40, 96, '600 18px', '#1d4ed8');

  [[300, '#1d4ed8'], [600, '#5d2ede']].forEach(([x, accent], n) => {
    const y = 60;
    rr(ctx, x, y, 250, 540, 38); ctx.fillStyle = '#0d0b16'; ctx.fill();
    rr(ctx, x + 12, y + 12, 226, 516, 28); ctx.fillStyle = '#ffffff'; ctx.fill();
    rr(ctx, x + 95, y + 22, 60, 14, 7); ctx.fillStyle = '#0d0b16'; ctx.fill();
    rr(ctx, x + 12, y + 50, 226, 110, 0); ctx.fillStyle = accent; ctx.fill();
    text(ctx, n ? 'Orders' : 'Hello, Sam', x + 30, y + 100, '800 24px', '#ffffff');
    text(ctx, n ? '128 today' : '3 new matches', x + 30, y + 132, '500 16px', 'rgba(255,255,255,0.85)');
    for (let r = 0; r < 4; r++) {
      const ry = y + 180 + r * 72;
      rr(ctx, x + 28, ry, 194, 58, 14); ctx.fillStyle = '#f3f5fb'; ctx.fill();
      dot(ctx, x + 56, ry + 29, 15, r % 2 ? '#c7d7fe' : '#e4dafe');
      bars(ctx, x + 82, ry + 20, [110, 70], 8, '#d5d9e6', 16);
    }
    rr(ctx, x + 12, y + 478, 226, 50, 0); ctx.fillStyle = '#f7f7fb'; ctx.fill();
    for (let t = 0; t < 4; t++) dot(ctx, x + 50 + t * 50, y + 503, 7, t === 0 ? accent : '#c9cbd3');
  });
  // Notification bubble
  rr(ctx, 520, 440, 300, 64, 18); ctx.fillStyle = 'rgba(255,255,255,0.96)'; ctx.fill();
  dot(ctx, 552, 472, 14, '#1d4ed8');
  text(ctx, 'New order received', 576, 468, '700 16px', '#0b0b14');
  text(ctx, 'Just now', 576, 490, '500 14px', '#6b6f7b');
}

function drawAIScreen(cnv) {
  const ctx = cnv.getContext('2d');
  const W = cnv.width;
  const H = cnv.height;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  // Sidebar
  ctx.fillStyle = '#fdf0f7';
  ctx.fillRect(0, 0, 230, H);
  text(ctx, 'Chats', 30, 56, '800 24px', '#0b0b14');
  ['Support', 'Sales', 'Ops reports', 'Invoices'].forEach((t, i) => {
    rr(ctx, 20, 84 + i * 56, 190, 44, 12); ctx.fillStyle = i === 0 ? '#ffffff' : 'transparent'; ctx.fill();
    text(ctx, t, 40, 112 + i * 56, '600 17px', i === 0 ? '#be185d' : '#5b5f6b');
  });
  // Header
  text(ctx, 'NidusLab AI Agent', 260, 56, '800 26px', '#0b0b14');
  dot(ctx, 500, 48, 7, '#22c55e');
  text(ctx, 'online', 514, 55, '600 16px', '#16a34a');
  ctx.fillStyle = '#f0eef5';
  ctx.fillRect(250, 80, W - 250, 2);
  // User bubble
  rr(ctx, 560, 110, 420, 64, 22); ctx.fillStyle = '#f1f0f5'; ctx.fill();
  text(ctx, "Summarise today's support tickets", 584, 150, '600 18px', '#1a1a26');
  // AI bubble
  const g = ctx.createLinearGradient(260, 200, 760, 380);
  g.addColorStop(0, '#be185d'); g.addColorStop(1, '#8b5bfa');
  rr(ctx, 260, 200, 520, 190, 24); ctx.fillStyle = g; ctx.fill();
  text(ctx, '128 tickets today', 290, 246, '800 24px', '#ffffff');
  text(ctx, '✓ 92% resolved automatically', 290, 290, '600 18px', '#ffffff');
  text(ctx, '✓ 6 urgent, assigned to your team', 290, 324, '600 18px', '#ffffff');
  text(ctx, '✓ Avg. reply time: 41 seconds', 290, 358, '600 18px', '#ffffff');
  // Second user bubble + typing
  rr(ctx, 640, 414, 340, 56, 22); ctx.fillStyle = '#f1f0f5'; ctx.fill();
  text(ctx, 'Draft replies for the urgent ones', 662, 449, '600 17px', '#1a1a26');
  rr(ctx, 260, 490, 110, 46, 23); ctx.fillStyle = '#fdf0f7'; ctx.fill();
  [0, 1, 2].forEach((i) => dot(ctx, 292 + i * 22, 513, 6, '#be185d'));
  // Input
  rr(ctx, 260, 566, 720, 54, 27); ctx.fillStyle = '#f6f5f9'; ctx.fill();
  text(ctx, 'Ask the agent anything…', 290, 600, '500 18px', '#9ca0ac');
  dot(ctx, 950, 593, 18, '#be185d');
}

function drawDataScreen(cnv) {
  const ctx = cnv.getContext('2d');
  const W = cnv.width;
  const H = cnv.height;
  ctx.fillStyle = '#f6fbfa';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'Growth dashboard', 40, 62, '800 32px', '#0b0b14');
  rr(ctx, 820, 34, 160, 40, 20); ctx.fillStyle = '#ccfbf1'; ctx.fill();
  text(ctx, '● Live', 860, 61, '700 18px', '#0f766e');
  // KPI tiles
  [['Revenue', '+45%', '#0f766e'], ['Active users', '50K', '#5d2ede'], ['Ops cost', '−52%', '#be185d']].forEach(([l, v, c], i) => {
    rr(ctx, 40 + i * 320, 100, 296, 120, 18); ctx.fillStyle = '#ffffff'; ctx.fill();
    text(ctx, l, 64 + i * 320, 140, '600 18px', '#6b6f7b');
    text(ctx, v, 64 + i * 320, 196, '800 46px', c);
  });
  // Bar chart
  rr(ctx, 40, 246, 460, 360, 18); ctx.fillStyle = '#ffffff'; ctx.fill();
  text(ctx, 'Monthly orders', 64, 286, '700 18px', '#1a1a26');
  [120, 150, 140, 190, 210, 250, 290].forEach((h, i) => {
    rr(ctx, 70 + i * 60, 580 - h, 36, h, 8);
    ctx.fillStyle = i === 6 ? '#0f766e' : '#99e6d8';
    ctx.fill();
  });
  // Line chart
  rr(ctx, 524, 246, 456, 360, 18); ctx.fillStyle = '#ffffff'; ctx.fill();
  text(ctx, 'Conversion rate', 548, 286, '700 18px', '#1a1a26');
  const pts = [[560, 540], [620, 520], [680, 530], [740, 470], [800, 450], [860, 390], [930, 330]];
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineTo(930, 580); ctx.lineTo(560, 580); ctx.closePath();
  ctx.fillStyle = 'rgba(20, 184, 166, 0.15)';
  ctx.fill();
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.strokeStyle = '#0f766e';
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  dot(ctx, 930, 330, 11, '#0f766e');
  dot(ctx, 930, 330, 5, '#ffffff');
}

function drawKeyboard(cnv) {
  const ctx = cnv.getContext('2d');
  const W = cnv.width;
  const H = cnv.height;
  ctx.fillStyle = '#d9d5e6';
  ctx.fillRect(0, 0, W, H);
  // Keys
  const rows = 5;
  const cols = 13;
  const kx = 60;
  const ky = 50;
  const kw = (W - kx * 2) / cols;
  const kh = 56;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      rr(ctx, kx + c * kw + 4, ky + r * (kh + 8), kw - 8, kh, 9);
      ctx.fillStyle = '#2a2440';
      ctx.fill();
    }
  }
  // Space bar row
  rr(ctx, kx + kw * 4 + 4, ky + rows * (kh + 8), kw * 5 - 8, kh, 9);
  ctx.fillStyle = '#2a2440';
  ctx.fill();
  // Trackpad
  rr(ctx, W / 2 - 170, H - 240, 340, 200, 18);
  ctx.fillStyle = '#cdc8dc';
  ctx.fill();
}

function drawLogo(cnv) {
  const ctx = cnv.getContext('2d');
  const S = cnv.width;
  ctx.clearRect(0, 0, S, S);
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#8b5bfa'); g.addColorStop(1, '#5d2ede');
  rr(ctx, 28, 28, S - 56, S - 56, 46); ctx.fillStyle = g; ctx.fill();
  ctx.textAlign = 'center';
  text(ctx, 'NL', S / 2, S / 2 + 34, '800 100px', '#ffffff');
  ctx.textAlign = 'left';
}

function drawTile(cnv, label, accent) {
  const ctx = cnv.getContext('2d');
  const S = cnv.width;
  ctx.clearRect(0, 0, S, S);
  ctx.shadowColor = 'rgba(60, 30, 140, 0.25)';
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  rr(ctx, 24, 24, S - 48, S - 48, 44);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6;
  ctx.strokeStyle = accent;
  ctx.stroke();
  ctx.textAlign = 'center';
  const size = label.length > 5 ? 44 : label.length > 3 ? 56 : 72;
  text(ctx, label, S / 2, S / 2 + size * 0.36, `800 ${size}px`, accent);
  ctx.textAlign = 'left';
}

/* ---------- Canvas helpers ---------- */
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function canvasTexture(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function dot(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function text(ctx, str, x, y, weightSize, color) {
  ctx.font = `${weightSize} ${FONT}`;
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function bars(ctx, x, y, widths, h, color, gap) {
  ctx.fillStyle = color;
  widths.forEach((w, i) => { rr(ctx, x, y + i * gap, w, h, h / 2); ctx.fill(); });
}

/** Soft violet contact shadow under the laptop. */
function createContactShadow() {
  const c = makeCanvas(256, 256);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(60, 30, 140, 0.32)');
  g.addColorStop(0.5, 'rgba(60, 30, 140, 0.1)');
  g.addColorStop(1, 'rgba(60, 30, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 4),
    new THREE.MeshBasicMaterial({ map: canvasTexture(c), transparent: true, depthWrite: false, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ---------- Math ---------- */
function smoothstep(a, b, x) {
  const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutBack(t) {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}

/** Small deterministic PRNG so the layout is the same on every visit. */
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
