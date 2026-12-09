"use strict";
/* ============================================================================
   Zaskia3D — 03-stage3d.js: Three.js 3D Stage Engine, Textures, Motor Inertia & Canvas Interactions
   ============================================================================ */

/* ============================================================================
   5. THREE.JS 3D STAGE ENGINE (DYNAMIC STAGE, TRUE OPTICS, STEPPER INERTIA)
   ============================================================================ */
let hasWebGL = false;
let renderer = null;
let scene = null;
let camera = null;
let stageFog = null;
let stageEnvGroup = null;
let aimReticleGroup = null;
let aimReticleRing = null;
let aimReticleStem = null;
let aimReticleAlpha = 0;
let sharedGeo = null;
let sharedTex = null;
let fixtureObjs = [];
let activeTelemetry = { dist: 0, diam: 0, hitFloor: false };

// Pre-allocated math objects (zero allocations per frame)
let _euler = null;
let _vec = null;
let _dirWorld = null;
let _headPos = null;
let _col = null;
let _qBase = null;
let _qTmp = null;
let _qLocal = null;
let _axisY = null;
let _axisZ = null;
let _raycaster = null;
let _ndc = null;
let _aimPlane = null;
let _hitPt = null;
let _camTarget = null;

const cam = {
  th: 0.28,
  ph: 1.04,
  r: 13.5,
  targetTh: 0.28,
  targetPh: 1.04,
  targetR: 13.5
};

function createBeamCanvasTexture() {
  const cv = document.createElement("canvas");
  cv.width = 64;
  cv.height = 256;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, "rgba(255,255,255,0.95)");
  g.addColorStop(0.18, "rgba(255,255,255,0.58)");
  g.addColorStop(0.60, "rgba(255,255,255,0.22)");
  g.addColorStop(1.0, "rgba(255,255,255,0.02)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createSpotCanvasTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128;
  cv.height = 128;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, "rgba(255,255,255,1.0)");
  g.addColorStop(0.42, "rgba(255,255,255,0.68)");
  g.addColorStop(0.75, "rgba(255,255,255,0.22)");
  g.addColorStop(1.0, "rgba(255,255,255,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createGoboTextures() {
  const drawGobo = (fn) => {
    const cv = document.createElement("canvas");
    cv.width = 128;
    cv.height = 128;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, 128, 128);
    ctx.fillStyle = "#ffffff";
    fn(ctx);
    const tex = new THREE.CanvasTexture(cv);
    tex.needsUpdate = true;
    return tex;
  };

  return [
    sharedTex.spot,
    drawGobo((c) => {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        c.beginPath();
        c.arc(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 34, 11, 0, Math.PI * 2);
        c.fill();
      }
      c.beginPath(); c.arc(64, 64, 12, 0, Math.PI * 2); c.fill();
    }),
    drawGobo((c) => {
      c.strokeStyle = "#ffffff";
      c.lineWidth = 11;
      c.beginPath(); c.arc(64, 64, 42, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 6;
      c.beginPath(); c.arc(64, 64, 18, 0, Math.PI * 2); c.stroke();
    }),
    drawGobo((c) => {
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? 52 : 20;
        const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
        if (k === 0) c.moveTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
        else c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
      }
      c.closePath(); c.fill();
    }),
    drawGobo((c) => {
      c.translate(64, 64);
      c.rotate(-0.45);
      for (let y = -36; y <= 36; y += 24) c.fillRect(-50, y - 6, 100, 12);
    }),
    drawGobo((c) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        c.beginPath();
        c.ellipse(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 18, 10, a, 0, Math.PI * 2);
        c.fill();
      }
    })
  ];
}

function createAudienceLabelTexture() {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 64;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, 512, 64);
  ctx.fillStyle = "rgba(255, 179, 71, 0.88)";
  ctx.font = "bold 24px Inter, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("▼  SISI PENONTON / AUDIENCE  ▼", 256, 32);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function disposeGroup(grp) {
  if (!grp) return;
  grp.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}

function rebuildStageEnvironment() {
  if (!hasWebGL || !scene) return;
  if (stageEnvGroup) {
    scene.remove(stageEnvGroup);
    disposeGroup(stageEnvGroup);
  }

  stageEnvGroup = new THREE.Group();
  const W = state.stage.width;
  const D = state.stage.depth;
  const H = state.stage.trussH;

  // Stage Floor (Exact W x D meters)
  const floorGeo = new THREE.PlaneGeometry(W, D);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMesh = new THREE.Mesh(floorGeo, new THREE.MeshBasicMaterial({ color: 0x161221 }));
  stageEnvGroup.add(floorMesh);

  // Exact 1m x 1m Grid Lines
  const gridVerts = [];
  const halfW = W / 2;
  const halfD = D / 2;
  for (let x = -Math.floor(halfW); x <= Math.floor(halfW); x++) {
    gridVerts.push(x, 0.012, -halfD, x, 0.012, halfD);
  }
  for (let z = -Math.floor(halfD); z <= Math.floor(halfD); z++) {
    gridVerts.push(-halfW, 0.012, z, halfW, 0.012, z);
  }
  const gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridVerts, 3));
  const gridLines = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: 0x2f2544 }));
  stageEnvGroup.add(gridLines);

  // Center Crosshair Lines (X=0 & Z=0)
  const centerVerts = [0, 0.016, -halfD, 0, 0.016, halfD, -halfW, 0.016, 0, halfW, 0.016, 0];
  const centerGeo = new THREE.BufferGeometry();
  centerGeo.setAttribute("position", new THREE.Float32BufferAttribute(centerVerts, 3));
  stageEnvGroup.add(new THREE.LineSegments(centerGeo, new THREE.LineBasicMaterial({ color: 0x57447a })));

  // Audience Edge Strip (Amber) at +D/2
  const edgeGeo = new THREE.PlaneGeometry(W, 0.14);
  edgeGeo.rotateX(-Math.PI / 2);
  const edge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  edge.position.set(0, 0.02, halfD);
  stageEnvGroup.add(edge);

  // Audience Label
  const lblGeo = new THREE.PlaneGeometry(Math.min(4.4, W * 0.65), 0.55);
  lblGeo.rotateX(-Math.PI / 2);
  const lbl = new THREE.Mesh(
    lblGeo,
    new THREE.MeshBasicMaterial({ map: sharedTex.audience, transparent: true, depthWrite: false })
  );
  lbl.position.set(0, 0.025, halfD + 0.42);
  stageEnvGroup.add(lbl);

  // Stage Truss Structure scaled exactly to W, D, H
  const trussMat = new THREE.MeshBasicMaterial({ color: 0x3b334f });
  const trussWireMat = new THREE.MeshBasicMaterial({ color: 0x564b73, wireframe: true });
  const addTrussBar = (w, h, d, x, y, z) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, trussMat);
    const wire = new THREE.Mesh(geo, trussWireMat);
    mesh.position.set(x, y, z);
    wire.position.set(x, y, z);
    stageEnvGroup.add(mesh, wire);
  };

  const tx = halfW - 0.35;
  const tzBack = -(halfD - 0.5);
  const tzFront = Math.max(0.5, halfD - 1.5);
  const topY = H + 0.12;
  const towerH = topY + 0.12;

  // 4 Vertical Towers
  addTrussBar(0.24, towerH, 0.24, -tx, towerH / 2, tzBack);
  addTrussBar(0.24, towerH, 0.24,  tx, towerH / 2, tzBack);
  addTrussBar(0.20, towerH, 0.20, -tx, towerH / 2, tzFront);
  addTrussBar(0.20, towerH, 0.20,  tx, towerH / 2, tzFront);
  // Top Horizontal Bars
  addTrussBar(tx * 2 + 0.25, 0.24, 0.24, 0, topY, tzBack);
  addTrussBar(tx * 2 + 0.25, 0.22, 0.22, 0, topY, tzFront);
  const sideLen = Math.abs(tzFront - tzBack) + 0.24;
  const sideMidZ = (tzBack + tzFront) / 2;
  addTrussBar(0.22, 0.22, sideLen, -tx, topY, sideMidZ);
  addTrussBar(0.22, 0.22, sideLen,  tx, topY, sideMidZ);

  // Base Plates
  const plateGeo = new THREE.BoxGeometry(0.7, 0.06, 0.7);
  const plateMat = new THREE.MeshBasicMaterial({ color: 0x2c253d });
  [[-tx, tzBack], [tx, tzBack], [-tx, tzFront], [tx, tzFront]].forEach(([px, pz]) => {
    const p = new THREE.Mesh(plateGeo, plateMat);
    p.position.set(px, 0.03, pz);
    stageEnvGroup.add(p);
  });

  // 1.7m Performer Reference Silhouette at center stage (0, 0, 0)
  if (state.stage.showHuman) {
    const humMat = new THREE.MeshBasicMaterial({ color: 0x8b7ea8, transparent: true, opacity: 0.35, wireframe: true });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 1.38, 10), humMat);
    body.position.set(0, 0.69, 0);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), humMat);
    head.position.set(0, 1.56, 0);
    stageEnvGroup.add(body, head);
  }

  scene.add(stageEnvGroup);
  syncStageBoundsToSliders();
}

function syncStageBoundsToSliders() {
  const halfW = Number((state.stage.width / 2 + 1).toFixed(1));
  const halfD = Number((state.stage.depth / 2 + 1).toFixed(1));
  const maxY = Number((state.stage.trussH + 2).toFixed(1));
  const px = $("#posX");
  const py = $("#posY");
  const pz = $("#posZ");
  if (px) { px.min = String(-halfW); px.max = String(halfW); }
  if (py) { py.min = "0.2"; py.max = String(maxY); }
  if (pz) { pz.min = String(-halfD); pz.max = String(halfD); }
}

function initThree() {
  if (typeof THREE === "undefined") {
    $("#stageHint").innerHTML = '<span class="bg-red-900/80 text-white px-2 py-1 rounded">Library Three.js gagal dimuat. Kontrol DMX &amp; Cue tetap aktif.</span>';
    return;
  }

  const canvas = $("#stageCanvas");
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    hasWebGL = true;
  } catch (err) {
    $("#stageHint").innerHTML = '<span class="bg-red-900/80 text-white px-2 py-1 rounded">Perangkat tidak mendukung WebGL 3D. Kontrol DMX &amp; Cue tetap aktif.</span>';
    return;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050c);
  stageFog = new THREE.FogExp2(0x07050c, 0.022);
  scene.fog = stageFog;

  camera = new THREE.PerspectiveCamera(48, 4 / 3, 0.1, 160);

  // Pre-allocate reusable math objects
  _euler = new THREE.Euler(0, 0, 0, "YXZ");
  _vec = new THREE.Vector3();
  _dirWorld = new THREE.Vector3();
  _headPos = new THREE.Vector3();
  _col = new THREE.Color();
  _qBase = new THREE.Quaternion();
  _qTmp = new THREE.Quaternion();
  _qLocal = new THREE.Quaternion();
  _axisY = new THREE.Vector3(0, 1, 0);
  _axisZ = new THREE.Vector3(0, 0, 1);
  _raycaster = new THREE.Raycaster();
  _ndc = new THREE.Vector2();
  _aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  _hitPt = new THREE.Vector3();
  _camTarget = new THREE.Vector3(0, 1.5, 0);

  sharedTex = {
    beam: createBeamCanvasTexture(),
    spot: createSpotCanvasTexture(),
    audience: createAudienceLabelTexture()
  };
  sharedTex.gobos = createGoboTextures();

  // Shared Geometries
  const coneGeo = new THREE.CylinderGeometry(0.06, 1.0, 1.0, 24, 1, true);
  coneGeo.translate(0, -0.5, 0);

  const spotGeo = new THREE.CircleGeometry(1.0, 32);
  spotGeo.rotateX(-Math.PI / 2);

  const ringGeo = new THREE.TorusGeometry(0.32, 0.024, 8, 28);
  ringGeo.rotateX(Math.PI / 2);

  // Front direction indicator notch on base so Base Yaw (0/90/180/270) is visible!
  const notchGeo = new THREE.BoxGeometry(0.08, 0.05, 0.12);

  sharedGeo = {
    beamBase:   new THREE.BoxGeometry(0.34, 0.12, 0.34),
    beamHead:   new THREE.CylinderGeometry(0.11, 0.13, 0.24, 14),
    ringLed:    (() => { const rg = new THREE.TorusGeometry(0.142, 0.017, 8, 24); rg.rotateX(Math.PI / 2); return rg; })(),
    parBody:    new THREE.CylinderGeometry(0.17, 0.13, 0.24, 16),
    strobeBody: new THREE.BoxGeometry(0.68, 0.16, 0.18),
    strobeFace: new THREE.PlaneGeometry(0.60, 0.10),
    notch:      notchGeo,
    ring:       ringGeo,
    hit:        new THREE.SphereGeometry(0.52, 8, 8),
    cone:       coneGeo,
    spot:       spotGeo
  };

  // 3D Target Aim Reticle + Vertical Drop Stem
  aimReticleGroup = new THREE.Group();
  const retGeo = new THREE.RingGeometry(0.20, 0.32, 32);
  retGeo.rotateX(-Math.PI / 2);
  aimReticleRing = new THREE.Mesh(
    retGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  const stemGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.0, 8);
  stemGeo.translate(0, 0.5, 0);
  aimReticleStem = new THREE.Mesh(
    stemGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, depthWrite: false })
  );
  aimReticleGroup.add(aimReticleRing, aimReticleStem);
  aimReticleGroup.visible = false;
  scene.add(aimReticleGroup);

  rebuildStageEnvironment();
  fitCanvas();

  // ResizeObserver guarantees canvas matches stageWrap immediately on any layout change
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => fitCanvas());
    ro.observe($("#stageWrap"));
  }
}

function disposeFixtureObjs() {
  if (!scene) return;
  for (let i = 0; i < fixtureObjs.length; i++) {
    const o = fixtureObjs[i];
    scene.remove(o.g, o.bg, o.spot);
    for (let k = 0; k < o.ex.length; k++) {
      scene.remove(o.ex[k].bg, o.ex[k].spot);
    }
    for (let m = 0; m < o.mats.length; m++) {
      o.mats[m].dispose();
    }
  }
  fixtureObjs = [];
}

function rebuild3D() {
  if (!hasWebGL || !scene) return;
  disposeFixtureObjs();

  motorState = state.fx.map((f) => ({
    panDeg: ((f.pan / 255) - 0.5) * (f.panRange || 540),
    tiltDeg: ((f.tilt / 255) - 0.5) * (f.tiltRange || 270)
  }));

  fixtureObjs = state.fx.map((f, i) => {
    const mats = [];
    const g = new THREE.Group();

    const bodyMat = new THREE.MeshBasicMaterial({ color: 0x625a75 });
    const headMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const notchMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const hitMat = new THREE.MeshBasicMaterial({ visible: false });
    mats.push(bodyMat, headMat, notchMat, ringMat, hitMat);

    let headMesh;
    if (f.type === "par") {
      const body = new THREE.Mesh(sharedGeo.parBody, bodyMat);
      headMesh = new THREE.Mesh(sharedGeo.spot, headMat);
      headMesh.scale.set(0.14, 1, 0.14);
      headMesh.position.y = -0.13;
      g.add(body, headMesh);
    } else if (f.type === "strobe") {
      const body = new THREE.Mesh(sharedGeo.strobeBody, bodyMat);
      headMesh = new THREE.Mesh(sharedGeo.strobeFace, headMat);
      headMesh.position.set(0, -0.02, 0.095);
      const headBottom = new THREE.Mesh(sharedGeo.strobeFace, headMat);
      headBottom.rotation.x = Math.PI / 2;
      headBottom.position.set(0, -0.085, 0);
      g.add(body, headMesh, headBottom);
    } else {
      const base = new THREE.Mesh(sharedGeo.beamBase, bodyMat);
      const notch = new THREE.Mesh(sharedGeo.notch, notchMat);
      notch.position.set(0, 0.01, 0.18); // Shows physical front orientation (baseYaw)
      headMesh = new THREE.Mesh(sharedGeo.beamHead, headMat);
      headMesh.position.y = -0.17;
      g.add(base, notch, headMesh);
    }
    let ringLedMesh = null;
    if (f.type === "beam") {
      const rLedMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.95 });
      mats.push(rLedMat);
      ringLedMesh = new THREE.Mesh(sharedGeo.ringLed, rLedMat);
      ringLedMesh.position.set(0, -0.285, 0);
      ringLedMesh.visible = false;
      g.add(ringLedMesh);
    }

    const ring = new THREE.Mesh(sharedGeo.ring, ringMat);
    ring.position.y = 0.02;
    const hit = new THREE.Mesh(sharedGeo.hit, hitMat);
    hit.userData.fxIndex = i;
    g.add(ring, hit);

    const beamMat = new THREE.MeshBasicMaterial({
      map: sharedTex.beam,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const spotMat = new THREE.MeshBasicMaterial({
      map: sharedTex.spot,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    mats.push(beamMat, spotMat);

    const cone = new THREE.Mesh(sharedGeo.cone, beamMat);
    const bg = new THREE.Group();
    bg.add(cone);

    const spot = new THREE.Mesh(sharedGeo.spot, spotMat);

    const ex = [];
    if (f.type === "beam") {
      for (let k = 0; k < 7; k++) {
        const bMat2 = new THREE.MeshBasicMaterial({
          map: sharedTex.beam,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const sMat2 = new THREE.MeshBasicMaterial({
          map: sharedTex.spot,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        mats.push(bMat2, sMat2);

        const b2 = new THREE.Group();
        const pv = new THREE.Group();
        const cn = new THREE.Mesh(sharedGeo.cone, bMat2);
        const sp = new THREE.Mesh(sharedGeo.spot, sMat2);
        pv.add(cn);
        b2.add(pv);
        b2.visible = false;
        sp.visible = false;
        scene.add(b2, sp);
        ex.push({ bg: b2, pv, cone: cn, spot: sp });
      }
    }

    scene.add(g, bg, spot);
    return { g, bg, cone, spot, head: headMesh, ring, ringLed: ringLedMesh, hit, ex, mats, type: f.type };
  });
}

function update3D(tmSec, dtSec) {
  if (!hasWebGL || !scene || pause3D) return;

  const fxTime = getFxTimeSec(tmSec);
  const masterFactor = blackout ? 0 : (masterDim / 100);
  const hazeRatio = state.haze / 100;
  const beamHazeMul = 0.22 + hazeRatio * 0.95;

  if (stageFog) {
    stageFog.density = 0.005 + hazeRatio * 0.028;
  }

  // Smooth Aim Reticle fade
  if (aimReticleGroup && aimReticleAlpha > 0) {
    aimReticleAlpha = Math.max(0, aimReticleAlpha - 0.02);
    aimReticleRing.material.opacity = aimReticleAlpha;
    aimReticleStem.material.opacity = aimReticleAlpha * 0.6;
    const s = 1 + (1 - aimReticleAlpha) * 0.35;
    aimReticleRing.scale.set(s, 1, s);
    aimReticleGroup.visible = aimReticleAlpha > 0.01;
  }

  const activeIdx = getActiveIdx();
  const maxPanSpeed = 240;  // Real 230W/295W Beam pan stepper ~540° in 2.25s
  const maxTiltSpeed = 180; // Real tilt stepper ~270° in 1.5s

  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const o = fixtureObjs[i];
    if (!o) continue;

    // Evaluasi terpadu 6-lapisan (Fader -> Tombol Cue -> Look Instan -> Warna -> Flash) — identik 100% dengan DMX!
    const eff = testRaw.active
      ? Object.assign(makeFixtureState(f), { isBlinder: false, isStrobeFlash: false, isBeamHit: false, isFlashingThis: false })
      : computeEffectiveFixtureOutput(i, f, fxTime);

    const panRange = f.panRange || 540;
    const tiltRange = f.tiltRange || 270;
    const targetPanDeg = ((eff.pan / 255) - 0.5) * panRange;
    const targetTiltDeg = ((eff.tilt / 255) - 0.5) * tiltRange;

    // Stepper Motor Inertia Simulation (Beam only, when enabled)
    let pDeg = targetPanDeg;
    let tDeg = targetTiltDeg;
    if (f.type === "beam" && state.simMotor && motorState[i]) {
      const m = motorState[i];
      const maxDp = maxPanSpeed * dtSec;
      const maxDt = maxTiltSpeed * dtSec;
      const dp = targetPanDeg - m.panDeg;
      const dt = targetTiltDeg - m.tiltDeg;
      m.panDeg += clamp(dp, -maxDp, maxDp);
      m.tiltDeg += clamp(dt, -maxDt, maxDt);
      pDeg = m.panDeg;
      tDeg = m.tiltDeg;
    } else if (motorState[i]) {
      motorState[i].panDeg = targetPanDeg;
      motorState[i].tiltDeg = targetTiltDeg;
    }

    const p = pDeg * DEG2RAD;
    const t = tDeg * DEG2RAD;

    const prof = getFixtureProfile(f);
    const effStrobe = eff.isStrobeFlash ? 85 : (eff.isBlinder || eff.isBeamHit ? 0 : (eff.strobe || 0));
    const useBeamSoftStrobe = f.type === "beam" && !eff.isStrobeFlash && effStrobe > 0 && prof && prof.shutter && prof.shutter.softStrobe === true && !prof.shutter.rawMode;
    const smVal = useBeamSoftStrobe ? (evalSoftStrobeOpen(effStrobe, tmSec) ? 1 : 0) : strobeMod(effStrobe, tmSec, i);
    const effDim = eff.dim / 255;
    const intensity = effDim * smVal;

    // Base Mounting Orientation (Hanging vs Standing + Base Yaw)
    fillBaseQuaternion(f, _qBase, _qTmp);
    o.g.position.set(f.x, f.y, f.z);
    o.g.quaternion.copy(_qBase);

    // Head pivot position in world space
    _headPos.set(0, -0.16, 0).applyQuaternion(_qBase).add(o.g.position);
    o.bg.position.copy(_headPos);

    // Total beam orientation: Q_world = Q_base * Q_local(Euler YXZ(t, p, 0))
    _euler.set(t, p, 0, "YXZ");
    _qLocal.setFromEuler(_euler);
    o.bg.quaternion.copy(_qBase).multiply(_qLocal);

    // World beam unit direction vector
    _dirWorld.set(0, -1, 0).applyQuaternion(o.bg.quaternion);

    const hitFloor = _dirWorld.y < -0.04 && (_headPos.y / -_dirWorld.y) < 36;
    const len = hitFloor ? (_headPos.y / -_dirWorld.y) : 16;

    // Real optical full beam angle (degrees) + Frost/Zoom + Focus sharpness
    let angleDeg = f.beamAngle || TYPE_META[f.type].defaultAngle;
    if (f.type === "beam") {
      if ((eff.zoom || 0) > 0) angleDeg += (eff.zoom / 255) * 14.0;
      const defocus = Math.abs((eff.focus ?? 128) - 128) / 128;
      angleDeg += defocus * 1.8;
    }
    const halfAngleRad = clamp(angleDeg, 1, 130) * 0.5 * DEG2RAD;
    const tanHalf = Math.tan(halfAngleRad);
    const width = 0.06 + len * tanHalf;

    if (i === activeIdx) {
      activeTelemetry.dist = len;
      activeTelemetry.diam = width * 2;
      activeTelemetry.hitFloor = hitFloor;
    }

    let beamOpacity, spotOpacity;
    if (f.type === "par") {
      beamOpacity = 0.22 * intensity * beamHazeMul;
      spotOpacity = 0.62 * intensity;
    } else if (f.type === "strobe") {
      beamOpacity = 0.30 * intensity * beamHazeMul;
      spotOpacity = 0.80 * intensity;
    } else {
      const densityBoost = clamp(12 / Math.max(3, angleDeg), 0.7, 1.8);
      beamOpacity = 0.28 * intensity * beamHazeMul * densityBoost;
      spotOpacity = 0.78 * intensity;
    }

    const renderColorObj = (eff.isBlinder || eff.isStrobeFlash)
      ? { type: "par", r: 255, g: 255, b: 255, w: 255, col: 0 }
      : { type: f.type, profileId: f.profileId, r: eff.r, g: eff.g, b: eff.b, w: eff.w, col: eff.col };

    o.cone.scale.set(width, len, width);
    o.cone.visible = intensity > 0.008;

    applyFixtureColor(renderColorObj, _col, 0);
    o.cone.material.color.copy(_col);
    o.cone.material.opacity = clamp(beamOpacity, 0, 0.92);

    applyFixtureColor(renderColorObj, _col, intensity * 0.85);
    if (intensity < 0.02) o.head.material.color.setHex(0x2d273b);
    else o.head.material.color.copy(_col);

    // Visual 3D Ring LED (khusus Beam yang profilnya mengaktifkan channel Ring LED)
    if (o.ringLed && prof && prof.offs) {
      const hasRingCh = (prof.offs.ringDim > 0 || prof.offs.ringCol > 0 || prof.offs.ringFx > 0);
      const rDimVal = prof.offs.ringDim > 0 ? (eff.ringDim || 0) : ((eff.ringCol > 0 || eff.ringFx > 0) ? 255 : 0);
      const rBri = (rDimVal / 255) * masterFactor;
      o.ringLed.visible = hasRingCh && rBri > 0.03;
      if (o.ringLed.visible) {
        if ((eff.ringFx || 0) > 10) {
          const hue = ((tmSec * (0.4 + (eff.ringFx / 255) * 2.2) + i * 0.25) % 1 + 1) % 1;
          o.ringLed.material.color.setHSL(hue, 1.0, 0.56);
        } else if ((eff.ringCol || 0) <= 10) {
          o.ringLed.material.color.setHex(0xffffff);
        } else {
          o.ringLed.material.color.setHSL(((eff.ringCol - 10) / 245) % 1, 1.0, 0.56);
        }
        o.ringLed.material.opacity = clamp(0.35 + rBri * 0.65, 0.2, 1);
      }
    }

    const isSel = sel.has(i);
    o.ring.visible = isSel;
    if (isSel) {
      o.ring.material.color.setHex(i === activeIdx ? 0xffb347 : 0x38bdf8);
    }

    const wantGoboTex = (f.type === "beam" && sharedTex.gobos)
      ? (sharedTex.gobos[resolveBeamGoboIndex(eff.gobo)] || sharedTex.spot)
      : sharedTex.spot;

    o.spot.visible = hitFloor && intensity > 0.015;
    if (o.spot.visible) {
      if (o.spot.material.map !== wantGoboTex) {
        o.spot.material.map = wantGoboTex;
        o.spot.material.needsUpdate = true;
      }
      o.spot.position.set(
        _headPos.x + _dirWorld.x * len,
        0.03,
        _headPos.z + _dirWorld.z * len
      );
      o.spot.scale.set(width * 1.12, 1, width * 1.12);
      applyFixtureColor(renderColorObj, _col, 0.25);
      o.spot.material.color.copy(_col);
      o.spot.material.opacity = clamp(spotOpacity, 0, 0.95);
    }

    // Prism beams (Beam fixtures only)
    if (o.ex.length) {
      const pr = eff.prism || 0;
      const n = pr < 10 ? 1 : pr < 85 ? 3 : pr < 170 ? 5 : 8;
      const alpha = n === 3 ? 0.14 : n === 5 ? 0.20 : 0.26;
      const spinVel = (eff.prot || 0) < 8 ? 0 : ((eff.prot - 8) / 247) * 4.5;

      for (let k = 0; k < o.ex.length; k++) {
        const e = o.ex[k];
        const on = k < (n - 1) && intensity > 0.01;
        e.bg.visible = on;
        if (!on) {
          e.spot.visible = false;
          continue;
        }
        const ph = tmSec * spinVel + (2 * Math.PI * k) / (n - 1);
        e.bg.position.copy(_headPos);
        e.bg.quaternion.copy(o.bg.quaternion);
        e.pv.rotation.y = ph;
        e.cone.rotation.x = alpha;

        _vec.set(
          -Math.sin(alpha) * Math.sin(ph),
          -Math.cos(alpha),
          -Math.sin(alpha) * Math.cos(ph)
        ).applyQuaternion(o.bg.quaternion);

        const ok = _vec.y < -0.04 && (_headPos.y / -_vec.y) < 36;
        const len2 = ok ? (_headPos.y / -_vec.y) : 16;
        const w2 = 0.05 + len2 * tanHalf * 0.9;

        e.cone.scale.set(w2, len2, w2);
        applyFixtureColor(renderColorObj, _col, 0);
        e.cone.material.color.copy(_col);
        e.cone.material.opacity = clamp(beamOpacity * 0.70, 0, 0.80);

        e.spot.visible = ok && intensity > 0.015;
        if (e.spot.visible) {
          if (e.spot.material.map !== wantGoboTex) {
            e.spot.material.map = wantGoboTex;
            e.spot.material.needsUpdate = true;
          }
          e.spot.position.set(_headPos.x + _vec.x * len2, 0.032, _headPos.z + _vec.z * len2);
          e.spot.scale.set(w2 * 1.12, 1, w2 * 1.12);
          applyFixtureColor(renderColorObj, _col, 0.25);
          e.spot.material.color.copy(_col);
          e.spot.material.opacity = clamp(spotOpacity * 0.72, 0, 0.85);
        }
      }
    }
  }
}

function updateCamera() {
  if (!hasWebGL || !camera) return;
  cam.th += (cam.targetTh - cam.th) * 0.16;
  cam.ph += (cam.targetPh - cam.ph) * 0.16;
  cam.r  += (cam.targetR  - cam.r)  * 0.16;

  camera.position.set(
    _camTarget.x + cam.r * Math.sin(cam.ph) * Math.sin(cam.th),
    _camTarget.y + cam.r * Math.cos(cam.ph),
    _camTarget.z + cam.r * Math.sin(cam.ph) * Math.cos(cam.th)
  );
  camera.lookAt(_camTarget);
}

function fitCanvas() {
  if (!hasWebGL || !renderer || !camera) return;
  const canvas = $("#stageCanvas");
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (w <= 0 || h <= 0) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function setCameraPreset(preset) {
  const span = Math.max(state.stage.width, state.stage.depth);
  const dist = clamp(span * 1.35, 10, 26);
  if (preset === "foh") {
    cam.targetTh = 0; cam.targetPh = 1.24; cam.targetR = dist;
  } else if (preset === "top") {
    cam.targetTh = 0; cam.targetPh = 0.08; cam.targetR = dist * 1.1;
  } else if (preset === "side") {
    cam.targetTh = Math.PI / 2; cam.targetPh = 1.18; cam.targetR = dist;
  } else {
    cam.targetTh = 0.42; cam.targetPh = 0.98; cam.targetR = dist;
  }
}

/* ============================================================================
   6. CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, PICK & AIM TARGET)
   ============================================================================ */
function setupCanvasInteractions() {
  const canvas = $("#stageCanvas");
  const pointers = new Map();
  let movedDist = 0;
  let prevPinchDist = 0;

  const getPinchDist = () => {
    const pts = Array.from(pointers.values());
    return Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
  };

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    movedDist = 0;
    prevPinchDist = pointers.size === 2 ? getPinchDist() : 0;
  });

  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0];
    const dy = e.clientY - prev[1];
    movedDist += Math.abs(dx) + Math.abs(dy);

    if (pointers.size === 1) {
      cam.targetTh -= dx * 0.008;
      cam.targetPh = clamp(cam.targetPh - dy * 0.008, 0.08, 1.48);
      cam.th = cam.targetTh;
      cam.ph = cam.targetPh;
    }

    pointers.set(e.pointerId, [e.clientX, e.clientY]);

    if (pointers.size === 2) {
      const distNow = getPinchDist();
      if (prevPinchDist > 0 && distNow > 0) {
        cam.targetR = clamp(cam.targetR * (prevPinchDist / distNow), 4.5, 32);
        cam.r = cam.targetR;
      }
      prevPinchDist = distNow;
    }
  });

  const endPointer = (e) => {
    if (pointers.size === 1 && movedDist < 9 && e.type === "pointerup") {
      handleStageTap(e);
    }
    pointers.delete(e.pointerId);
    prevPinchDist = pointers.size === 2 ? getPinchDist() : 0;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    cam.targetR = clamp(cam.targetR * (1 + e.deltaY * 0.001), 4.5, 32);
  }, { passive: false });
}

function handleStageTap(e) {
  if (!hasWebGL || !camera || !_raycaster) return;
  const canvas = $("#stageCanvas");
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -(((e.clientY - rect.top) / rect.height) * 2 - 1)
  );
  _raycaster.setFromCamera(_ndc, camera);

  // Mode Bidik Target (intersects plane y = state.aimY)
  if (aimMode) {
    _aimPlane.constant = -state.aimY;
    const hit = _raycaster.ray.intersectPlane(_aimPlane, _hitPt);
    if (hit) {
      const maxX = state.stage.width / 2 + 2;
      const maxZ = state.stage.depth / 2 + 2;
      const tx = clamp(_hitPt.x, -maxX, maxX);
      const tz = clamp(_hitPt.z, -maxZ, maxZ);
      pushUndo();
      stopPlayback(false);

      let aimedCount = 0;
      sel.forEach((idx) => {
        const f = state.fx[idx];
        if (!f) return;
        // Par/Strobe brackets can only be aimed while in Rig tab!
        if (f.type === "beam" || activeTab === "rig") {
          aimFixtureAtPoint(f, tx, state.aimY, tz);
          aimedCount++;
        }
      });

      if (aimedCount === 0) {
        showToast("Par/Strobe dikunci di tab Kontrol. Pindah ke tab Rig & Kalibrasi untuk mengubah sudut bracket fisiknya.", "warn");
        return;
      }

      if (aimReticleGroup) {
        aimReticleGroup.position.set(tx, 0, tz);
        aimReticleRing.position.y = Math.max(0.04, state.aimY);
        aimReticleStem.visible = state.aimY > 0.05;
        aimReticleStem.scale.set(1, Math.max(0.01, state.aimY), 1);
        aimReticleAlpha = 1.0;
        aimReticleGroup.visible = true;
      }

      syncFadersAndRig();
      markDmxDirty();
      persist();
      return;
    }
  }

  // Pick fixture hit sphere
  const hitMeshes = fixtureObjs.map((o) => o.hit);
  const hits = _raycaster.intersectObjects(hitMeshes, false);
  if (hits.length > 0) {
    const idx = hits[0].object.userData.fxIndex;
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (sel.has(idx) && sel.size > 1) sel.delete(idx);
      else sel.add(idx);
    } else {
      sel = new Set([idx]);
    }
    syncSelectionUI();
    syncFadersAndRig();
  }
}


