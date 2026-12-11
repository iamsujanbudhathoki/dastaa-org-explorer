import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js';

function makeLabelTexture(title, countText, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const r = 24;
  ctx.beginPath();
  ctx.moveTo(r, 8);
  ctx.lineTo(canvas.width - r, 8);
  ctx.quadraticCurveTo(canvas.width - 8, 8, canvas.width - 8, r);
  ctx.lineTo(canvas.width - 8, canvas.height - r);
  ctx.quadraticCurveTo(canvas.width - 8, canvas.height - 8, canvas.width - r, canvas.height - 8);
  ctx.lineTo(r, canvas.height - 8);
  ctx.quadraticCurveTo(8, canvas.height - 8, 8, canvas.height - r);
  ctx.lineTo(8, r);
  ctx.quadraticCurveTo(8, 8, r, 8);
  ctx.closePath();

  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(38, 54, 10, 0, Math.PI * 2);
  ctx.fillStyle = accentHex;
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
  ctx.fillText(title, 62, 64);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif';
  ctx.fillText(countText, 62, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

window.initDbFlow3D = function initDbFlow3D(config) {
  const container = document.getElementById(config.containerId);
  if (!container) return null;

  container.innerHTML = '';
  container.style.position = 'relative';

  // Top HUD
  const hud = document.createElement('div');
  hud.style.cssText =
    'position:absolute;top:10px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:2;gap:8px;flex-wrap:wrap;';
  hud.innerHTML = `
    <div style="display:flex;align-items:center;gap:8px;background:rgba(15,23,42,0.85);border:1px solid rgba(148,163,184,0.28);padding:5px 10px;border-radius:8px;color:#e2e8f0;font-size:11.5px;backdrop-filter:blur(6px);">
      <span data-el="dot" style="width:8px;height:8px;border-radius:50%;background:#64748b;display:inline-block;"></span>
      <span><strong>3D Step-by-Step DB Flow (${config.versionLabel})</strong> · Drag to rotate · Scroll to zoom</span>
    </div>
    <div style="display:flex;gap:6px;pointer-events:auto;align-items:center;flex-wrap:wrap;">
      <select data-act="speed" aria-label="Animation speed" style="background:rgba(15,23,42,0.92);color:#f8fafc;border:1px solid rgba(148,163,184,0.38);border-radius:7px;padding:4px 8px;font-size:11px;font-weight:600;cursor:pointer;">
        <option value="0.25">0.25x</option>
        <option value="0.5">0.5x</option>
        <option value="1" selected>1x</option>
        <option value="2">2x</option>
        <option value="3">3x</option>
      </select>
      <button type="button" data-act="play" style="background:rgba(32,134,97,0.95);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:7px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;">Play Step-by-Step</button>
      <button type="button" data-act="step" style="background:rgba(65,126,201,0.92);color:#fff;border:1px solid rgba(255,255,255,0.2);border-radius:7px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;">Next Step &rarr;</button>
      <button type="button" data-act="toggle" style="background:rgba(15,23,42,0.88);color:#e2e8f0;border:1px solid rgba(148,163,184,0.35);border-radius:7px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;">Pause</button>
      <button type="button" data-act="reset" style="background:rgba(15,23,42,0.88);color:#e2e8f0;border:1px solid rgba(148,163,184,0.35);border-radius:7px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;">Reset View</button>
      <button type="button" data-act="fullscreen" style="background:rgba(15,23,42,0.88);color:#e2e8f0;border:1px solid rgba(148,163,184,0.35);border-radius:7px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;">Fullscreen</button>
    </div>
  `;
  container.appendChild(hud);

  // Bottom Step Status Banner
  const stepBanner = document.createElement('div');
  stepBanner.style.cssText =
    'position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.9);border:1px solid rgba(148,163,184,0.32);color:#f8fafc;padding:6px 14px;border-radius:8px;font-size:12px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;pointer-events:none;z-index:2;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;';
  stepBanner.textContent = 'Ready — click "Play Step-by-Step" or perform an action on the left.';
  container.appendChild(stepBanner);

  const statusDot = hud.querySelector('[data-el="dot"]');

  const width = container.clientWidth || 760;
  const height = container.clientHeight || 360;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1220);
  scene.fog = new THREE.FogExp2(0x0b1220, 0.02);

  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
  let targetTheta = 0.08;
  let targetPhi = 1.06;
  let targetRadius = config.cameraRadius || 21;
  let theta = targetTheta;
  let phi = targetPhi;
  let radius = targetRadius;

  function updateCamera() {
    camera.position.x = radius * Math.sin(phi) * Math.sin(theta);
    camera.position.y = radius * Math.cos(phi);
    camera.position.z = radius * Math.sin(phi) * Math.cos(theta);
    camera.lookAt(0, -0.3, 0);
  }
  updateCamera();

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.cursor = 'grab';
  container.appendChild(renderer.domElement);

  // Lights
  scene.add(new THREE.AmbientLight(0xdbeafe, 0.92));
  const dirLight = new THREE.DirectionalLight(0xffffff, 1.15);
  dirLight.position.set(10, 18, 12);
  scene.add(dirLight);
  const accentLight = new THREE.PointLight(0x208661, 1.3, 40);
  accentLight.position.set(-8, 6, 8);
  scene.add(accentLight);

  const grid = new THREE.GridHelper(36, 24, 0x1e293b, 0x162033);
  grid.position.y = -3.4;
  scene.add(grid);

  // Build table nodes
  const nodeMap = new Map();
  const baseGeo = new THREE.CylinderGeometry(1.05, 1.15, 0.7, 28);
  const ringGeo = new THREE.RingGeometry(1.25, 1.48, 32);

  config.nodes.forEach(n => {
    const color = new THREE.Color(n.color || '#208661');
    const group = new THREE.Group();
    group.position.set(n.x, n.y || 0, n.z);

    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: color.clone().multiplyScalar(0.24),
      metalness: 0.25,
      roughness: 0.35
    });
    const mesh = new THREE.Mesh(baseGeo, mat);
    group.add(mesh);

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.32;
    group.add(ring);

    const labelTex = makeLabelTexture(n.label, '0 rows', n.color || '#208661');
    const spriteMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(4.6, 1.3, 1);
    sprite.position.set(0, 1.45, 0);
    group.add(sprite);

    scene.add(group);
    nodeMap.set(n.id, {
      cfg: n,
      group,
      mesh,
      mat,
      ring,
      ringMat,
      sprite,
      pulse: 0,
      count: 0
    });
  });

  // Build curved FK pipes (NO ambient bubbles when idle!)
  const edgeMap = new Map();
  config.edges.forEach(e => {
    const a = nodeMap.get(e.from);
    const b = nodeMap.get(e.to);
    if (!a || !b) return;

    const p1 = a.group.position.clone();
    const p2 = b.group.position.clone();
    const mid = p1.clone().add(p2).multiplyScalar(0.5);
    mid.y += e.arc !== undefined ? e.arc : 1.25;

    const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
    const tubeGeo = new THREE.TubeGeometry(curve, 48, 0.048, 8, false);
    const edgeColor = new THREE.Color(e.color || '#38bdf8');
    const tubeMat = new THREE.MeshBasicMaterial({
      color: edgeColor,
      transparent: true,
      opacity: 0.18
    });
    const tube = new THREE.Mesh(tubeGeo, tubeMat);
    scene.add(tube);

    // Inner stream tube revealed progressively via setDrawRange for liquid-light stream effect
    const streamGeo = new THREE.TubeGeometry(curve, 48, 0.105, 10, false);
    const totalIndices = streamGeo.index ? streamGeo.index.count : 0;
    streamGeo.setDrawRange(0, 0);
    const streamMat = new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.88
    });
    const streamMesh = new THREE.Mesh(streamGeo, streamMat);
    scene.add(streamMesh);

    edgeMap.set(`${e.from}->${e.to}`, {
      cfg: e,
      curve,
      tubeMat,
      streamGeo,
      streamMat,
      totalIndices,
      glow: 0,
      color: edgeColor
    });
  });

  // Tapered multi-particle stream head + flowing tail droplets (visible ONLY while playing a step)
  const STREAM_COUNT = 18;
  const STREAM_SPAN = 0.34;
  const streamSpheres = [];
  const unitSphereGeo = new THREE.SphereGeometry(1, 14, 14);
  for (let i = 0; i < STREAM_COUNT; i++) {
    const frac = i / (STREAM_COUNT - 1); // 0 = bright head, 1 = soft tail
    const radiusScale = 0.28 * (1 - frac * 0.72);
    const color = new THREE.Color().lerpColors(new THREE.Color(0xa7f3d0), new THREE.Color(0x208661), frac);
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: Math.max(0.12, 1 - frac * 0.85)
    });
    const mesh = new THREE.Mesh(unitSphereGeo, mat);
    mesh.scale.setScalar(radiusScale);
    mesh.visible = false;
    scene.add(mesh);
    streamSpheres.push({ mesh, offset: frac * STREAM_SPAN });
  }

  // Sequential step-by-step state
  let recordedSteps = config.edges.map(e => `${e.from}->${e.to}`);
  let currentStepIndex = -1;
  let activeEdge = null;
  let stepProgress = 0;
  let isPlayingAuto = false;
  let isPaused = false;
  let stepCooldown = 0;
  let speedMultiplier = 1;

  function setIdleVisuals() {
    streamSpheres.forEach(s => { s.mesh.visible = false; });
    edgeMap.forEach(ed => {
      ed.streamGeo.setDrawRange(0, 0);
      ed.tubeMat.opacity = 0.18;
    });
    activeEdge = null;
    statusDot.style.background = '#64748b';
    statusDot.style.boxShadow = 'none';
  }

  function startStep(index) {
    if (index < 0 || index >= recordedSteps.length) {
      setIdleVisuals();
      isPlayingAuto = false;
      stepBanner.textContent = `Done (${recordedSteps.length} step${recordedSteps.length === 1 ? '' : 's'}) — click "Play Step-by-Step" to replay.`;
      return;
    }

    currentStepIndex = index;
    const key = recordedSteps[index];
    const edge = edgeMap.get(key);
    if (!edge) {
      startStep(index + 1);
      return;
    }

    // Dim other edges, highlight current edge & reset stream
    edgeMap.forEach(ed => {
      ed.glow = 0;
      ed.tubeMat.opacity = 0.14;
      ed.streamGeo.setDrawRange(0, 0);
    });
    edge.glow = 1.0;
    edge.tubeMat.opacity = 0.45;

    const srcNode = nodeMap.get(edge.cfg.from);
    const dstNode = nodeMap.get(edge.cfg.to);
    if (srcNode) srcNode.pulse = 0.85;

    activeEdge = edge;
    stepProgress = 0;
    stepCooldown = 0;

    statusDot.style.background = '#208661';
    statusDot.style.boxShadow = '0 0 8px #208661';
    stepBanner.textContent = `Step ${index + 1} / ${recordedSteps.length} · ${srcNode ? srcNode.cfg.label : edge.cfg.from}  →  ${dstNode ? dstNode.cfg.label : edge.cfg.to}`;
  }

  function playAllSteps() {
    if (!recordedSteps.length) return;
    isPaused = false;
    toggleBtn.textContent = 'Pause';
    isPlayingAuto = true;
    startStep(0);
  }

  function playSingleNextStep() {
    if (!recordedSteps.length) return;
    isPaused = false;
    toggleBtn.textContent = 'Pause';
    isPlayingAuto = false;
    const nextIdx = (currentStepIndex + 1) >= recordedSteps.length ? 0 : currentStepIndex + 1;
    startStep(nextIdx);
  }

  function triggerFlow(edgeKeys = [], touchedNodes = [], autoPlay = true) {
    const valid = edgeKeys.filter(k => edgeMap.has(k));
    if (valid.length) {
      recordedSteps = valid;
      currentStepIndex = -1;
      if (autoPlay) {
        playAllSteps();
      } else {
        setIdleVisuals();
        stepBanner.textContent = `Loaded ${valid.length} step(s) — click "Play Step-by-Step" or "Next Step" to animate.`;
      }
    } else if (touchedNodes.length) {
      touchedNodes.forEach(id => {
        const n = nodeMap.get(id);
        if (n) n.pulse = 1.0;
      });
    }
  }

  function updateCounts(counts) {
    Object.entries(counts).forEach(([id, val]) => {
      const n = nodeMap.get(id);
      if (!n) return;
      const num = Number(val) || 0;
      if (n.count === num && n._renderedOnce) return;
      n.count = num;
      n._renderedOnce = true;
      const oldTex = n.sprite.material.map;
      n.sprite.material.map = makeLabelTexture(n.cfg.label, `${num} row${num === 1 ? '' : 's'}`, n.cfg.color || '#208661');
      n.sprite.material.needsUpdate = true;
      if (oldTex) oldTex.dispose();
      n.mesh.scale.y = Math.min(2.4, 0.9 + num * 0.06);
    });
  }

  // Drag orbit & wheel zoom
  let isDragging = false;
  let prevX = 0;
  let prevY = 0;

  renderer.domElement.addEventListener('pointerdown', e => {
    isDragging = true;
    prevX = e.clientX;
    prevY = e.clientY;
    renderer.domElement.style.cursor = 'grabbing';
  });
  window.addEventListener('pointermove', e => {
    if (!isDragging) return;
    const dx = e.clientX - prevX;
    const dy = e.clientY - prevY;
    prevX = e.clientX;
    prevY = e.clientY;
    targetTheta -= dx * 0.007;
    targetPhi = Math.max(0.35, Math.min(1.48, targetPhi - dy * 0.007));
  });
  window.addEventListener('pointerup', () => {
    isDragging = false;
    renderer.domElement.style.cursor = 'grab';
  });
  renderer.domElement.addEventListener('wheel', e => {
    e.preventDefault();
    targetRadius = Math.max(10, Math.min(34, targetRadius + e.deltaY * 0.012));
  }, { passive: false });

  // HUD controls
  hud.querySelector('[data-act="speed"]').addEventListener('change', e => {
    const val = parseFloat(e.target.value);
    if (!Number.isNaN(val) && val > 0) speedMultiplier = val;
  });
  hud.querySelector('[data-act="play"]').addEventListener('click', playAllSteps);
  hud.querySelector('[data-act="step"]').addEventListener('click', playSingleNextStep);
  const toggleBtn = hud.querySelector('[data-act="toggle"]');
  toggleBtn.addEventListener('click', () => {
    isPaused = !isPaused;
    toggleBtn.textContent = isPaused ? 'Resume' : 'Pause';
  });
  hud.querySelector('[data-act="reset"]').addEventListener('click', () => {
    targetTheta = 0.08;
    targetPhi = 1.06;
    targetRadius = config.cameraRadius || 21;
  });
  const fsBtn = hud.querySelector('[data-act="fullscreen"]');
  fsBtn.addEventListener('click', () => {
    if (!document.fullscreenElement) {
      if (container.requestFullscreen) container.requestFullscreen();
    } else if (document.exitFullscreen) {
      document.exitFullscreen();
    }
  });
  document.addEventListener('fullscreenchange', () => {
    const isFs = document.fullscreenElement === container;
    fsBtn.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
  });

  const ro = new ResizeObserver(() => {
    const w = container.clientWidth || 760;
    const h = container.clientHeight || 360;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  ro.observe(container);

  let prevTime = performance.now();
  function animate(now) {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, (now - prevTime) / 1000);
    prevTime = now;

    theta += (targetTheta - theta) * 0.1;
    phi += (targetPhi - phi) * 0.1;
    radius += (targetRadius - radius) * 0.1;
    updateCamera();

    if (!isPaused) {
      if (activeEdge) {
        const endLimit = 1 + STREAM_SPAN;
        if (stepProgress < endLimit) {
          const prevProg = stepProgress;
          stepProgress = Math.min(endLimit, stepProgress + dt * 0.68 * speedMultiplier);

          // Update tapered stream droplets along the curve
          for (const s of streamSpheres) {
            const t = stepProgress - s.offset;
            if (t >= 0 && t <= 1) {
              s.mesh.visible = true;
              s.mesh.position.copy(activeEdge.curve.getPointAt(t));
            } else {
              s.mesh.visible = false;
            }
          }

          // Update glowing liquid-light stream ribbon on the active pipe
          const headT = Math.min(1, stepProgress);
          const tailT = Math.max(0, stepProgress - STREAM_SPAN);
          const total = activeEdge.totalIndices;
          const startIdx = Math.floor((tailT * total) / 6) * 6;
          const endIdx = Math.ceil((headT * total) / 6) * 6;
          activeEdge.streamGeo.setDrawRange(startIdx, Math.max(0, endIdx - startIdx));

          // Pulse destination node right when the leading head arrives
          if (prevProg < 1 && stepProgress >= 1) {
            const dst = nodeMap.get(activeEdge.cfg.to);
            if (dst) dst.pulse = 1.0;
          }

          if (stepProgress >= endLimit) {
            streamSpheres.forEach(s => { s.mesh.visible = false; });
            activeEdge.streamGeo.setDrawRange(0, 0);
            stepCooldown = 0.35;
          }
        } else if (stepCooldown > 0) {
          stepCooldown -= dt * speedMultiplier;
          if (stepCooldown <= 0) {
            if (isPlayingAuto) {
              startStep(currentStepIndex + 1);
            } else {
              activeEdge = null;
              statusDot.style.background = '#417ec9';
              statusDot.style.boxShadow = 'none';
            }
          }
        }
      }

      // Node pulse decay
      nodeMap.forEach(n => {
        if (n.pulse > 0) {
          n.pulse = Math.max(0, n.pulse - dt * 1.15);
          const s = 1 + n.pulse * 0.48;
          n.ring.scale.set(s, s, 1);
          n.ringMat.opacity = 0.18 + n.pulse * 0.78;
          n.mat.emissiveIntensity = 1 + n.pulse * 2.0;
        } else {
          n.ring.scale.set(1, 1, 1);
          n.ringMat.opacity = 0.18;
          n.mat.emissiveIntensity = 1;
        }
      });
    }

    renderer.render(scene, camera);
  }
  requestAnimationFrame(animate);

  return { updateCounts, triggerFlow };
};

window.dispatchEvent(new Event('dastaa:db-flow-ready'));
