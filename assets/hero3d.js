/* Hero 3D scene: a sphere of test nodes linked like a test graph, with pulses running along the links.
   Three.js is loaded only here. Without WebGL the hero keeps its flat background. */
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

const host = document.getElementById('hero3d');
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); }
catch (e) { renderer = null; }

if (host && renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, 9);
  const world = new THREE.Group();
  scene.add(world);

  /* nodes on a Fibonacci sphere */
  const N = 90, R = 2.6, nodes = [];
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
    nodes.push(new THREE.Vector3(Math.cos(a) * r * R, y * R, Math.sin(a) * r * R));
  }
  /* each node linked to its 3 nearest neighbours */
  const edges = [], seen = new Set();
  nodes.forEach((p, i) => {
    nodes.map((q, j) => [p.distanceTo(q), j]).filter(([, j]) => j !== i).sort((a, b) => a[0] - b[0]).slice(0, 3)
      .forEach(([, j]) => { const key = i < j ? `${i}-${j}` : `${j}-${i}`; if (!seen.has(key)) { seen.add(key); edges.push([i, j]); } });
  });

  const lineGeo = new THREE.BufferGeometry().setFromPoints(edges.flatMap(([i, j]) => [nodes[i], nodes[j]]));
  const lineMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0.35 });
  world.add(new THREE.LineSegments(lineGeo, lineMat));

  /* round points instead of squares */
  const disc = document.createElement('canvas'); disc.width = disc.height = 64;
  const g = disc.getContext('2d'); g.beginPath(); g.arc(32, 32, 30, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  const round = new THREE.CanvasTexture(disc);
  const dotGeo = new THREE.BufferGeometry().setFromPoints(nodes);
  const dotMat = new THREE.PointsMaterial({ size: 0.11, map: round, transparent: true, opacity: 0.95, depthWrite: false });
  world.add(new THREE.Points(dotGeo, dotMat));

  /* inner wireframe core */
  const coreMat = new THREE.MeshBasicMaterial({ wireframe: true, transparent: true, opacity: 0.12 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.25, 1), coreMat);
  world.add(core);

  /* pulses: small spheres travelling along random links, like tests running */
  const pulseMat = new THREE.MeshBasicMaterial();
  const passMat = new THREE.MeshBasicMaterial();
  const pulseGeo = new THREE.SphereGeometry(0.045, 12, 12);
  const pulses = Array.from({ length: 26 }, () => {
    const m = new THREE.Mesh(pulseGeo, pulseMat);
    world.add(m);
    return { m, e: edges[(Math.random() * edges.length) | 0], t: Math.random(), v: 0.25 + Math.random() * 0.5 };
  });

  /* outer dust */
  const dust = [];
  for (let i = 0; i < 400; i++) dust.push(new THREE.Vector3().randomDirection().multiplyScalar(4 + Math.random() * 6));
  const dustMat = new THREE.PointsMaterial({ size: 0.035, map: round, transparent: true, opacity: 0.45, depthWrite: false });
  scene.add(new THREE.Points(new THREE.BufferGeometry().setFromPoints(dust), dustMat));

  const paint = () => {
    const accent = new THREE.Color(css('--accent')), text = new THREE.Color(css('--text')), pass = new THREE.Color(css('--pass'));
    lineMat.color = text; dotMat.color = accent; coreMat.color = accent; pulseMat.color = accent; passMat.color = pass; dustMat.color = text;
  };
  paint();
  new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  /* size and placement: to the right on wide screens, centred and fainter on phones */
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    /* work in pixels: globe radius and centre, then convert to scene units */
    const wide = w > 900, unit = 2 * camera.position.z * Math.tan(Math.PI / 8) / h;
    const radius = wide ? Math.min(w * 0.2, 290) : Math.min(w * 0.42, 190);
    const cx = wide ? w * 0.74 : w * 0.5, cy = wide ? 430 : 300;
    world.scale.setScalar(radius * unit / R);
    /* point sizes do not follow the group scale, so scale them by hand */
    const k = radius * unit / R; dotMat.size = 0.11 * k; dustMat.size = 0.035 * Math.max(k, 0.6);
    world.position.set((cx - w / 2) * unit, (h / 2 - cy) * unit, 0);
    host.classList.toggle('faint', !wide);
  };
  new ResizeObserver(resize).observe(host);
  resize();

  const target = { x: 0, y: 0 };
  addEventListener('pointermove', e => { target.x = (e.clientX / innerWidth - 0.5); target.y = (e.clientY / innerHeight - 0.5); }, { passive: true });

  let visible = true, last = performance.now();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible && !reduce) { last = performance.now(); requestAnimationFrame(loop); } }).observe(host);

  function frame(dt) {
    world.rotation.y += dt * 0.12;
    world.rotation.x += (target.y * 0.5 - world.rotation.x) * 0.04;
    world.rotation.z += (-target.x * 0.25 - world.rotation.z) * 0.04;
    core.rotation.x -= dt * 0.2; core.rotation.y -= dt * 0.15;
    pulses.forEach(p => {
      p.t += dt * p.v;
      if (p.t >= 1) { p.t = 0; p.e = edges[(Math.random() * edges.length) | 0]; p.m.material = Math.random() < 0.3 ? passMat : pulseMat; }
      p.m.position.lerpVectors(nodes[p.e[0]], nodes[p.e[1]], p.t);
    });
    renderer.render(scene, camera);
  }
  function loop(now) {
    if (!visible || document.hidden) return;
    frame(Math.min((now - last) / 1000, 0.05)); last = now;
    requestAnimationFrame(loop);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !reduce) { last = performance.now(); loop(last); } });

  if (reduce) { frame(0); new ResizeObserver(() => frame(0)).observe(host); }
  host.classList.add('ready');
}
