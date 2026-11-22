/* ==========================================================================
   NidusLab — Hero 3D model (Three.js 0.160, ES module)
   --------------------------------------------------------------------------
   "Nidus" means nest. The model tells the company story at a glance:
     • a glossy woven NEST (NidusLab, the platform)
     • a violet AI-core EGG resting inside it
     • 8 PRODUCT ORBS orbiting the nest, each linked to the core and labelled
       (labels are real HTML in #heroStage, projected onto the orbs)

   Interaction
     • drag (mouse / touch-horizontal) to rotate, with inertia
     • hover or tap an orb / label → it grows and explains itself
     • click → jumps to that product in the Products section
     • idle → labels cycle automatically so visitors learn without effort

   Performance rules
     • pixel ratio capped at 1.5, lighter geometry below 768px
     • render loop paused when the hero is off-screen or the tab is hidden
     • prefers-reduced-motion → no auto-motion, renders only on interaction
   ========================================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* --------------------------------------------------------------------------
   CONFIG
   -------------------------------------------------------------------------- */
const MOBILE_BP = 768;
const MAX_PIXEL_RATIO = 1.5;
const TAU = Math.PI * 2;

const NEST = {
  desktop: { strands: 34, tubular: 96, radial: 7 },
  mobile: { strands: 22, tubular: 60, radial: 5 },
};
const NEST_R = 1.6;              // bowl radius
const NEST_Y_SCALE = 0.62;       // flattens the sphere into a bowl
const NEST_Y_OFFSET = 0.32;
const ORBIT_R = 2.55;            // product orbit radius
const ORB_R = 0.2;
const FIT_RADIUS = 3.05;         // what must fit in the stage (orbit + labels)
const FOV = 34;
const SHOWCASE_MS = 2600;        // idle label cycling
const SCROLL_TURN = 0.0035;      // model rotation (radians) per pixel scrolled

const STRAND_COLORS = ['#5d2ede', '#6d3cf0', '#7c4dff', '#8b5bfa', '#a78bfa', '#c4b5fd', '#ddd3ff'];

/* --------------------------------------------------------------------------
   BOOT
   -------------------------------------------------------------------------- */
const canvas = document.getElementById('heroCanvas');
const stage = document.getElementById('heroStage');
const hero = canvas ? canvas.closest('.hero') : null;

if (canvas && stage && hero) {
  try {
    initHero();
  } catch (err) {
    console.warn('[hero3d] WebGL unavailable, using static fallback.', err);
    hero.classList.add('no-webgl');
  }
}

function initHero() {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  let isMobile = window.innerWidth < MOBILE_BP;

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

  const key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(3, 5, 4);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xe9e3ff, 0.55));

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  // root (scroll) → drag (user rotation) → tilt (pointer parallax) → content
  const root = new THREE.Group();
  const drag = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(drag);
  drag.add(tilt);
  scene.add(root);

  /* ---------- Nest + AI chip ---------- */
  const nestMaterial = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.05,
    clearcoat: 1,
    clearcoatRoughness: 0.16,
  });
  const nestSpin = new THREE.Group();
  tilt.add(nestSpin);
  let nestMesh = null;

  const bowlBottom = -NEST_R * NEST_Y_SCALE + NEST_Y_OFFSET;
  // The chip stands in the nest, leaning back slightly towards the camera
  const CHIP_Y = bowlBottom + 0.98;
  const core = createChip();
  core.position.y = CHIP_Y;
  core.rotation.x = -0.22;
  tilt.add(core);

  const coreRings = createCoreRings();
  coreRings.position.set(0, CHIP_Y, 0);
  tilt.add(coreRings);

  const shadow = createContactShadow();
  shadow.position.y = bowlBottom - 0.42;
  root.add(shadow);

  /* ---------- Product orbit ---------- */
  const labelEls = [...stage.querySelectorAll('.orbit-label[data-orbit]:not([data-orbit="core"])')];
  const coreLabel = stage.querySelector('.orbit-label--core');
  const hint = stage.querySelector('.stage-hint');

  const orbitSys = new THREE.Group();          // tilted orbital plane
  orbitSys.rotation.set(0.38, 0, -0.1);
  tilt.add(orbitSys);
  const orbitSpin = new THREE.Group();
  orbitSys.add(orbitSpin);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(ORBIT_R, 0.007, 6, 200),
    new THREE.MeshBasicMaterial({ color: '#b89bfb', transparent: true, opacity: 0.55 })
  );
  ring.rotation.x = Math.PI / 2;
  orbitSys.add(ring);

  const orbGeometry = new THREE.SphereGeometry(ORB_R, 40, 28);
  const orbs = labelEls.map((label, i) => {
    const color = getComputedStyle(label).getPropertyValue('--pc-3d').trim() || '#8b5bfa';
    const mesh = new THREE.Mesh(orbGeometry, new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.22,
      metalness: 0.05,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
      emissive: new THREE.Color(color),
      emissiveIntensity: 0.12,
    }));
    const angle = (i / labelEls.length) * TAU;
    mesh.userData = { index: i, angle, color: new THREE.Color(color), scale: 1, bob: Math.random() * TAU };
    orbitSpin.add(mesh);
    return mesh;
  });

  // Links: each orb → the AI core (vertex-coloured so the active one lights up)
  const linkPos = new Float32Array(orbs.length * 6);
  const linkCol = new Float32Array(orbs.length * 6);
  const linkGeometry = new THREE.BufferGeometry();
  linkGeometry.setAttribute('position', new THREE.BufferAttribute(linkPos, 3).setUsage(THREE.DynamicDrawUsage));
  linkGeometry.setAttribute('color', new THREE.BufferAttribute(linkCol, 3).setUsage(THREE.DynamicDrawUsage));
  const links = new THREE.LineSegments(linkGeometry, new THREE.LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  links.frustumCulled = false;
  tilt.add(links);
  const linkIdle = new THREE.Color('#d6c9ff');

  /* ---------- Build nest for the current breakpoint ---------- */
  function buildNest() {
    if (nestMesh) {
      nestSpin.remove(nestMesh);
      nestMesh.geometry.dispose();
    }
    nestMesh = new THREE.Mesh(createNestGeometry(isMobile ? NEST.mobile : NEST.desktop), nestMaterial);
    nestSpin.add(nestMesh);
  }

  /* ---------- Layout: camera distance so the whole model always fits ---------- */
  let width = 1;
  let height = 1;
  let labelHalf = [];               // cached half-widths so labels stay inside the stage

  function layout() {
    width = Math.max(1, stage.clientWidth);
    height = Math.max(1, stage.clientHeight);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const dist = FIT_RADIUS / (halfTan * Math.min(1, camera.aspect));
    camera.position.set(0, dist * 0.4, dist * 0.94);
    camera.lookAt(0, -0.15, 0);
    camera.updateProjectionMatrix();
    labelHalf = labelEls.map((l) => l.offsetWidth / 2);
    requestRender();
  }

  /* ---------- Pointer: parallax, hover, drag ---------- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const parallax = new THREE.Vector2();
  const parallaxTarget = new THREE.Vector2();

  let hovered = -1;          // orb under the pointer
  let labelHover = -1;       // label under the pointer
  let showcase = -1;         // idle auto-highlight
  let lastInteraction = -Infinity;

  let dragging = false;
  let dragMoved = false;
  let dragStart = { x: 0, y: 0 };
  let lastPos = { x: 0, y: 0 };
  let velY = 0;
  let velX = 0;

  const activeIndex = () => (labelHover >= 0 ? labelHover : hovered >= 0 ? hovered : showcase);

  function pickOrb(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(orbs, false)[0];
    return hit ? hit.object.userData.index : -1;
  }

  function markInteraction() {
    lastInteraction = performance.now();
    showcase = -1;
    requestRender();
  }

  if (finePointer && !reduceMotion) {
    window.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      parallaxTarget.set(
        THREE.MathUtils.clamp(((e.clientX - (r.left + r.width / 2)) / r.width) * 2, -1, 1),
        THREE.MathUtils.clamp(((e.clientY - (r.top + r.height / 2)) / r.height) * 2, -1, 1)
      );
    }, { passive: true });
  }

  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      const dx = e.clientX - lastPos.x;
      const dy = e.clientY - lastPos.y;
      lastPos = { x: e.clientX, y: e.clientY };
      if (!dragMoved && Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y) > 5) {
        dragMoved = true;
        canvas.classList.add('is-dragging');
        hint?.classList.add('is-used');
      }
      if (dragMoved) {
        velY = dx * 0.006;
        velX = dy * 0.004;
        drag.rotation.y += velY;
        drag.rotation.x = THREE.MathUtils.clamp(drag.rotation.x + velX, -0.45, 0.45);
        markInteraction();
      }
      return;
    }
    if (e.pointerType === 'mouse') {
      const idx = pickOrb(e.clientX, e.clientY);
      if (idx !== hovered) {
        hovered = idx;
        canvas.classList.toggle('is-pointing', idx >= 0);
        markInteraction();
      }
    }
  });

  canvas.addEventListener('pointerleave', () => {
    if (hovered !== -1) { hovered = -1; canvas.classList.remove('is-pointing'); requestRender(); }
  });

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    dragMoved = false;
    dragStart = { x: e.clientX, y: e.clientY };
    lastPos = { ...dragStart };
    velY = 0;
    velX = 0;
    if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId);
    markInteraction();
  });

  const endDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    canvas.classList.remove('is-dragging');
    if (!dragMoved && e.type === 'pointerup') {
      // A tap / click: open the orb under the pointer
      const idx = pickOrb(e.clientX, e.clientY);
      if (idx >= 0) {
        if (e.pointerType !== 'mouse' && activeIndex() !== idx) {
          hovered = idx;              // first tap on touch: explain
          markInteraction();
        } else {
          labelEls[idx].click();      // second tap / mouse click: go
        }
      }
    }
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  labelEls.forEach((label, i) => {
    label.addEventListener('pointerenter', () => { labelHover = i; markInteraction(); });
    label.addEventListener('pointerleave', () => { labelHover = -1; requestRender(); });
    label.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('nidus:product', { detail: { key: label.dataset.product } }));
    });
  });

  /* ---------- Per-frame helpers ---------- */
  const v = new THREE.Vector3();
  const vCam = new THREE.Vector3();
  const coreWorld = new THREE.Vector3();
  const tiltInv = new THREE.Matrix4();
  const labelState = labelEls.map(() => ({ opacity: 0 }));

  function projectToStage(worldVec) {
    v.copy(worldVec).project(camera);
    return { x: (v.x + 1) * 0.5 * width, y: (1 - v.y) * 0.5 * height };
  }

  function updateOrbsAndLabels(time, intro) {
    const active = activeIndex();
    scene.updateMatrixWorld();
    core.getWorldPosition(coreWorld);
    const coreViewZ = vCam.copy(coreWorld).applyMatrix4(camera.matrixWorldInverse).z;
    tiltInv.copy(tilt.matrixWorld).invert();

    orbs.forEach((orb, i) => {
      const d = orb.userData;
      // Fly out from the core during the intro, then bob gently
      const t = THREE.MathUtils.clamp((intro - 0.25 - i * 0.06) / 0.5, 0, 1);
      const reach = easeOutCubic(t);
      const r = ORBIT_R * reach;
      const bob = reduceMotion ? 0 : Math.sin(time * 1.4 + d.bob) * 0.06;
      orb.position.set(Math.cos(d.angle) * r, bob, Math.sin(d.angle) * r);

      d.scale += ((i === active ? 1.55 : 1) * reach - d.scale) * (reduceMotion ? 1 : 0.15);
      orb.scale.setScalar(Math.max(d.scale, 0.001));
      orb.material.emissiveIntensity = i === active ? 0.35 : 0.12;

      // Link line in tilt-local space: orb → AI chip
      orb.getWorldPosition(v);
      const viewZ = vCam.copy(v).applyMatrix4(camera.matrixWorldInverse).z;
      const local = v.clone().applyMatrix4(tiltInv);
      const coreLocal = coreWorld.clone().applyMatrix4(tiltInv);
      linkPos.set([local.x, local.y, local.z, coreLocal.x, coreLocal.y, coreLocal.z], i * 6);
      const c = i === active ? d.color : linkIdle;
      linkCol.set([c.r, c.g, c.b, c.r, c.g, c.b], i * 6);

      // Label: follow the orb, dim when it passes behind the nest
      const isBack = viewZ < coreViewZ - 0.35;
      const target = reach < 0.6 ? 0 : (isBack && i !== active ? 0.45 : 1);
      const st = labelState[i];
      st.opacity += (target - st.opacity) * (reduceMotion ? 1 : 0.18);
      const p = projectToStage(v);
      const half = (labelHalf[i] || 50) + (i === active ? 60 : 0) + 6;
      p.x = THREE.MathUtils.clamp(p.x, half, Math.max(half, width - half));
      const label = labelEls[i];
      label.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      label.style.opacity = st.opacity.toFixed(3);
      label.style.zIndex = String(i === active ? 50 : Math.round(20 + viewZ));
      label.classList.toggle('is-back', isBack && i !== active);
      label.classList.toggle('is-active', i === active);
    });

    linkGeometry.attributes.position.needsUpdate = true;
    linkGeometry.attributes.color.needsUpdate = true;

    // Core label floats just above the chip
    if (coreLabel) {
      v.copy(coreWorld);
      v.y += 1.4;
      const p = projectToStage(v);
      coreLabel.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      coreLabel.style.opacity = THREE.MathUtils.clamp((intro - 0.6) * 2.5, 0, 1).toFixed(3);
    }
  }

  // Idle showcase: highlight the next orb that faces the viewer
  let lastShowcase = 0;
  function updateShowcase(now) {
    if (reduceMotion || now - lastInteraction < 4000 || hovered >= 0 || labelHover >= 0) return;
    if (now - lastShowcase < SHOWCASE_MS) return;
    lastShowcase = now;
    let next = -1;
    for (let k = 1; k <= orbs.length; k++) {
      const idx = ((showcase < 0 ? 0 : showcase) + k) % orbs.length;
      if (!labelEls[idx].classList.contains('is-back')) { next = idx; break; }
    }
    showcase = next;
  }

  /* ---------- Render loop ---------- */
  const clock = new THREE.Clock();
  let elapsed = 0;
  let introStart = -1;
  let rafId = 0;
  let running = false;
  let inView = true;
  let dirty = true;
  let scrollSmooth = window.scrollY;
  let scrollPrev = scrollSmooth;

  function requestRender() {
    dirty = true;
    if (reduceMotion && !running) start();
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;

    // Intro is timed on the wall clock so slow devices don't stretch it out
    if (introStart < 0) introStart = now;
    const intro = reduceMotion ? 2 : Math.min((now - introStart) / 1800, 2);

    const settling = Math.abs(velY) > 1e-4 || Math.abs(velX) > 1e-4 || parallax.distanceTo(parallaxTarget) > 1e-3;
    if (reduceMotion && !dirty && !settling) return;
    dirty = false;

    // Inertia after a drag
    if (!dragging) {
      drag.rotation.y += velY;
      drag.rotation.x = THREE.MathUtils.clamp(drag.rotation.x + velX, -0.45, 0.45);
      velY *= 0.94;
      velX *= 0.9;
      if (!reduceMotion) drag.rotation.x *= 0.98;   // ease back to level
    }

    // Pointer parallax
    parallax.lerp(parallaxTarget, 0.06);
    tilt.rotation.set(parallax.y * 0.12, parallax.x * 0.22, 0);

    if (!reduceMotion) {
      nestSpin.rotation.y += dt * 0.12;
      orbitSpin.rotation.y += dt * 0.09;
      coreRings.rotation.y += dt * 0.6;
      coreRings.children[1].rotation.z += dt * 0.4;
      // Chip hovers, sways to show off its face and its glow "breathes"
      core.position.y = CHIP_Y + Math.sin(elapsed * 1.6) * 0.05;
      core.rotation.y = Math.sin(elapsed * 0.7) * 0.5;
      core.userData.body.material.emissiveIntensity = 0.22 + Math.sin(elapsed * 2.2) * 0.12;
      coreRings.position.y = core.position.y;
      core.scale.setScalar(Math.max(easeOutBack(THREE.MathUtils.clamp(intro - 0.15, 0, 1)), 0.001));

      // Intro: nest grows in with a soft overshoot
      const s = easeOutBack(THREE.MathUtils.clamp(intro, 0, 1));
      nestSpin.scale.setScalar(Math.max(s, 0.001));
      coreRings.scale.setScalar(Math.max(easeOutBack(THREE.MathUtils.clamp(intro - 0.3, 0, 1)), 0.001));
      ring.material.opacity = 0.55 * THREE.MathUtils.clamp(intro - 0.2, 0, 1);

      // Mouse-wheel / scroll drives the viewing angle (smoothed):
      //  • turn: ~20° per 100px scrolled
      //  • tilt: the camera swings over the top to look down into the nest
      //  • scroll speed gives the product orbit an extra whirl
      scrollSmooth += (window.scrollY - scrollSmooth) * 0.1;
      const scrollVel = scrollSmooth - scrollPrev;
      scrollPrev = scrollSmooth;
      const sp = THREE.MathUtils.clamp(scrollSmooth / Math.max(hero.offsetHeight, 1), 0, 1);
      root.rotation.y = scrollSmooth * SCROLL_TURN;
      root.rotation.x = sp * 0.55;
      root.position.y = sp * 0.5;
      orbitSpin.rotation.y += scrollVel * 0.004;
      nestSpin.rotation.y += scrollVel * 0.0015;
    }

    updateShowcase(now);
    updateOrbsAndLabels(elapsed, intro);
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
  }, { threshold: 0 }).observe(stage);

  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  /* ---------- Resize ---------- */
  let resizeQueued = false;
  const onResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => {
      resizeQueued = false;
      const nowMobile = window.innerWidth < MOBILE_BP;
      if (nowMobile !== isMobile) {
        isMobile = nowMobile;
        buildNest();
      }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO));
      layout();
    });
  };
  if ('ResizeObserver' in window) new ResizeObserver(onResize).observe(stage);
  else window.addEventListener('resize', onResize);

  /* ---------- Context loss safety ---------- */
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stop();
    hero.classList.add('no-webgl');
  });

  /* ---------- Go ---------- */
  buildNest();
  layout();
  document.fonts?.ready.then(layout);   // re-measure labels once the web font is in
  canvas.classList.add('is-ready');
  hero.classList.remove('no-webgl');   // WebGL won: retire the CSS 3D fallback if it started
  start();
}

/* ==========================================================================
   FACTORIES
   ========================================================================== */

/**
 * Woven bowl: each strand is a tube following a wavy path around a flattened
 * sphere. Strands are merged into ONE geometry (one draw call) and coloured
 * deep violet at the bottom → light lavender at the rim.
 */
function createNestGeometry({ strands, tubular, radial }) {
  const parts = [];
  const tmp = new THREE.Color();
  const deep = new THREE.Color('#4a1fc4');
  const palette = STRAND_COLORS.map((c) => new THREE.Color(c));
  const minY = -NEST_R * NEST_Y_SCALE + NEST_Y_OFFSET;
  const maxY = NEST_Y_OFFSET + 0.1;

  for (let s = 0; s < strands; s++) {
    const theta0 = Math.random() * TAU;
    const span = Math.PI * (0.9 + Math.random() * 0.9) * (Math.random() < 0.5 ? -1 : 1);
    // A few strands form the bottom, most wrap the walls, some trace the rim
    const band = s / strands;
    const phiCenter = Math.PI * (band < 0.18 ? 0.08 + Math.random() * 0.12 : band > 0.84 ? 0.47 + Math.random() * 0.03 : 0.2 + Math.random() * 0.25);
    const amp = Math.PI * (0.02 + Math.random() * 0.07);
    const waves = 1 + Math.floor(Math.random() * 3);
    const wavePhase = Math.random() * TAU;
    const rJitter = 1 + (Math.random() - 0.5) * 0.08;

    const pts = [];
    const samples = 28;
    for (let j = 0; j <= samples; j++) {
      const t = j / samples;
      const theta = theta0 + span * t;
      const phi = phiCenter + amp * Math.sin(waves * theta + wavePhase);
      const r = NEST_R * rJitter * (1 + Math.sin(theta * 5 + s) * 0.025);
      pts.push(new THREE.Vector3(
        r * Math.sin(phi) * Math.cos(theta),
        -r * Math.cos(phi) * NEST_Y_SCALE + NEST_Y_OFFSET,
        r * Math.sin(phi) * Math.sin(theta)
      ));
    }

    const radius = band > 0.85 ? 0.055 + Math.random() * 0.02 : 0.026 + Math.random() * 0.026;
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), tubular, radius, radial, false);

    // Vertex colours: strand tint blended toward deep violet low in the bowl
    const base = palette[Math.floor(Math.random() * palette.length)];
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let k = 0; k < pos.count; k++) {
      const h = THREE.MathUtils.clamp((pos.getY(k) - minY) / (maxY - minY), 0, 1);
      tmp.copy(deep).lerp(base, 0.35 + h * 0.65);
      colors[k * 3] = tmp.r;
      colors[k * 3 + 1] = tmp.g;
      colors[k * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.deleteAttribute('uv');
    parts.push(geo);
  }

  const merged = mergeGeometries(parts, false);
  parts.forEach((g) => g.dispose());
  return merged;
}

/**
 * The AI core: a glossy violet processor chip with metal pins and a glowing
 * face ("AI" + circuit traces). It reads instantly as "software / AI".
 * Built in the XY plane, face towards +Z; the face is printed on both sides
 * so it stays readable whichever way the model is turned.
 */
function createChip() {
  const group = new THREE.Group();
  const SIZE = 1.2;
  const DEPTH = 0.2;

  // Body
  const body = new THREE.Mesh(
    new RoundedBoxGeometry(SIZE, SIZE, DEPTH, 4, 0.1),
    new THREE.MeshPhysicalMaterial({
      color: '#4a1fc4',
      roughness: 0.18,
      metalness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: '#5d2ede',
      emissiveIntensity: 0.25,
    })
  );
  group.add(body);

  // Pins: 6 per side, one instanced draw call
  const PER_SIDE = 6;
  const pins = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.075, 0.17, 0.07),
    new THREE.MeshPhysicalMaterial({ color: '#c9bdf7', roughness: 0.3, metalness: 0.35, clearcoat: 1 }),
    PER_SIDE * 4
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const one = new THREE.Vector3(1, 1, 1);
  const edge = SIZE / 2 + 0.07;
  let n = 0;
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < PER_SIDE; k++) {
      const t = (k / (PER_SIDE - 1) - 0.5) * (SIZE * 0.72);
      const horizontal = side < 2; // top / bottom rows
      const x = horizontal ? t : (side === 2 ? -edge : edge);
      const y = horizontal ? (side === 0 ? edge : -edge) : t;
      q.setFromAxisAngle(zAxis, horizontal ? 0 : Math.PI / 2);
      m.compose(new THREE.Vector3(x, y, 0), q, one);
      pins.setMatrixAt(n++, m);
    }
  }
  group.add(pins);

  // Glowing printed face (front + back)
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const drawFace = () => { drawChipFace(canvas); tex.needsUpdate = true; };
  drawFace();
  if (document.fonts) document.fonts.ready.then(drawFace); // redraw once Inter Tight is in

  const faceMat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const faceGeo = new THREE.PlaneGeometry(SIZE * 0.86, SIZE * 0.86);
  const front = new THREE.Mesh(faceGeo, faceMat);
  front.position.z = DEPTH / 2 + 0.002;
  const back = new THREE.Mesh(faceGeo, faceMat);
  back.position.z = -DEPTH / 2 - 0.002;
  back.rotation.y = Math.PI;
  group.add(front, back);

  group.userData.body = body;
  return group;
}

/** Paints the chip face: violet die, circuit traces with pads, "AI" mark. */
function drawChipFace(canvas) {
  const ctx = canvas.getContext('2d');
  const S = canvas.width;
  ctx.clearRect(0, 0, S, S);

  const bg = ctx.createLinearGradient(0, 0, S, S);
  bg.addColorStop(0, '#8b5bfa');
  bg.addColorStop(0.55, '#5d2ede');
  bg.addColorStop(1, '#3b1a9e');
  ctx.fillStyle = bg;
  roundRect(ctx, 0, 0, S, S, 54);
  ctx.fill();

  // Circuit traces: from each edge towards the centre, ending in pads
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lanes = [0.34, 0.42, 0.5, 0.58, 0.66];
  const inner = 0.27;
  lanes.forEach((l, i) => {
    const jog = (i - 2) * 0.035;
    // top, bottom, left, right
    [
      [l * S, 0, l * S, S * 0.12, (l + jog) * S, S * inner],
      [l * S, S, l * S, S * 0.88, (l + jog) * S, S * (1 - inner)],
      [0, l * S, S * 0.12, l * S, S * inner, (l + jog) * S],
      [S, l * S, S * 0.88, l * S, S * (1 - inner), (l + jog) * S],
    ].forEach(([sx, sy, mx, my, ex, ey]) => {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  // Inner die
  const die = ctx.createLinearGradient(0, S * 0.27, 0, S * 0.73);
  die.addColorStop(0, '#2a0f80');
  die.addColorStop(1, '#1a0a55');
  ctx.fillStyle = die;
  roundRect(ctx, S * 0.27, S * 0.27, S * 0.46, S * 0.46, 30);
  ctx.fill();
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.9)';
  ctx.lineWidth = 5;
  ctx.stroke();

  // "AI" mark
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(196, 181, 253, 0.95)';
  ctx.shadowBlur = 26;
  ctx.font = "800 118px 'Inter Tight', Inter, 'Segoe UI', Arial, sans-serif";
  ctx.fillText('AI', S / 2, S * 0.475);
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = "700 22px 'Inter Tight', Inter, 'Segoe UI', Arial, sans-serif";
  ctx.fillText('N I D U S L A B', S / 2, S * 0.64);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Two thin rings circling the core, like an atom / data orbit. */
function createCoreRings() {
  const group = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: '#c4b5fd', roughness: 0.2, metalness: 0.3, clearcoat: 1 });
  const a = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.014, 8, 120), mat);
  a.rotation.set(Math.PI / 2.4, 0, 0.3);
  const b = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.01, 8, 120), mat);
  b.rotation.set(Math.PI / 1.7, 0.4, 0);
  group.add(a, b);
  return group;
}

/** Soft violet contact shadow under the nest (a gradient-textured plane). */
function createContactShadow() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(60, 30, 140, 0.32)');
  g.addColorStop(0.45, 'rgba(60, 30, 140, 0.12)');
  g.addColorStop(1, 'rgba(60, 30, 140, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 4.4),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ---------- Easing ---------- */
function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function easeOutBack(t) {
  const c1 = 1.5;
  const c3 = c1 + 1;
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2;
}
