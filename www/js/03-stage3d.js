"use strict";
/* ============================================================================
   Zaskia3D — 03-stage3d.js: Stage Studio 3D Engine (v7.4.0)
   - 5 Modular Truss Shapes (Straight, Arch, Circle, V-Wing, Tower) + samplePointOnTruss
   - Custom Stage (Deck, Catwalk, Floor Styles, Roof, Backdrop/LED, Wings, Speakers, DJ/Band, Siluet 0-5)
   - Optional 1-Sided Venue Enclosure (Batas Ruangan Keliling ON/OFF manual)
   - Realistic Low-Poly Fixtures: Beam (Base+LCD + Yoke Pan + Head Tilt + Ring LED), Par LED, Strobe
   - Dual-Layer Volumetric Beam (Core + Halo), Lens Flare, Multi-Surface Raycast, Elliptical Spot & Bounce
   - 6 Camera Presets, Auto-Orbit, Floating L1-L16 Labels, Quality (Hemat/Standar/Ultra) & PNG Capture
   ============================================================================ */

let hasWebGL = false;
let renderer = null;
let scene = null;
let camera = null;
let stageFog = null;
let stageEnvGroup = null;
let trussHitMeshes = [];
let aimReticleGroup = null;
let aimReticleRing = null;
let aimReticleStem = null;
let aimReticleAlpha = 0;
let sharedGeo = null;
let sharedTex = null;
let fixtureObjs = [];
let activeTelemetry = { dist: 0, diam: 0, hitFloor: false };

// Pre-allocated math objects (zero per-frame allocations)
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
let _spotMat = null;
let _spotQuat = null;
let _vNorm = null;
let _vMaj = null;
let _vMin = null;
let _camRight = null;
let _camUp = null;
let _rayHit = { hit: false, dist: 16, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: "none" };
let _rayHit2 = { hit: false, dist: 16, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: "none" };

const cam = {
  th: 0.28,
  ph: 1.04,
  r: 13.5,
  targetTh: 0.28,
  targetPh: 1.04,
  targetR: 13.5,
  lookX: 0,
  lookY: 1.5,
  lookZ: 0,
  targetLookX: 0,
  targetLookY: 1.5,
  targetLookZ: 0
};

/* ============================================================================
   PROCEDURAL CANVAS TEXTURES (BEAM HALO, BEAM CORE, LENS FLARE, SPOT, GOBOS, LED WALL)
   ============================================================================ */
function createBeamCanvasTexture() {
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 256;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0,  "rgba(255,255,255,0.92)");
  g.addColorStop(0.14, "rgba(255,255,255,0.62)");
  g.addColorStop(0.50, "rgba(255,255,255,0.24)");
  g.addColorStop(0.85, "rgba(255,255,255,0.07)");
  g.addColorStop(1.0,  "rgba(255,255,255,0.01)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createBeamCoreTexture() {
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 256;
  const ctx = cv.getContext("2d");
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0,  "rgba(255,255,255,1.0)");
  g.addColorStop(0.25, "rgba(255,255,255,0.82)");
  g.addColorStop(0.68, "rgba(255,255,255,0.34)");
  g.addColorStop(1.0,  "rgba(255,255,255,0.04)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 256);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createLensFlareTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0,  "rgba(255,255,255,1.0)");
  g.addColorStop(0.18, "rgba(255,255,255,0.88)");
  g.addColorStop(0.45, "rgba(255,255,255,0.30)");
  g.addColorStop(1.0,  "rgba(255,255,255,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createSpotCanvasTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0,  "rgba(255,255,255,1.0)");
  g.addColorStop(0.42, "rgba(255,255,255,0.68)");
  g.addColorStop(0.75, "rgba(255,255,255,0.22)");
  g.addColorStop(1.0,  "rgba(255,255,255,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createBounceCanvasTexture() {
  const cv = document.createElement("canvas");
  cv.width = 128; cv.height = 128;
  const ctx = cv.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0,  "rgba(255,255,255,0.52)");
  g.addColorStop(0.45, "rgba(255,255,255,0.18)");
  g.addColorStop(1.0,  "rgba(255,255,255,0.0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createGoboTextures() {
  const drawGobo = (fn) => {
    const cv = document.createElement("canvas");
    cv.width = 128; cv.height = 128;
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
        c.beginPath(); c.arc(64 + Math.cos(a) * 34, 64 + Math.sin(a) * 34, 11, 0, Math.PI * 2); c.fill();
      }
      c.beginPath(); c.arc(64, 64, 12, 0, Math.PI * 2); c.fill();
    }),
    drawGobo((c) => {
      c.strokeStyle = "#ffffff";
      c.lineWidth = 11; c.beginPath(); c.arc(64, 64, 42, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 6;  c.beginPath(); c.arc(64, 64, 18, 0, Math.PI * 2); c.stroke();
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
      c.translate(64, 64); c.rotate(-0.45);
      for (let y = -36; y <= 36; y += 24) c.fillRect(-50, y - 6, 100, 12);
    }),
    drawGobo((c) => {
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        c.beginPath(); c.ellipse(64 + Math.cos(a) * 26, 64 + Math.sin(a) * 26, 18, 10, a, 0, Math.PI * 2); c.fill();
      }
    })
  ];
}

function createAudienceLabelTexture() {
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 64;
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

function createLedWallTexture(briPct = 35) {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 128;
  const ctx = cv.getContext("2d");
  const k = clamp(briPct / 100, 0, 1);
  const g = ctx.createLinearGradient(0, 0, 256, 128);
  g.addColorStop(0.0, `rgb(${Math.round(14 + k * 28)},${Math.round(18 + k * 58)},${Math.round(38 + k * 115)})`);
  g.addColorStop(0.5, `rgb(${Math.round(24 + k * 56)},${Math.round(14 + k * 34)},${Math.round(52 + k * 120)})`);
  g.addColorStop(1.0, `rgb(${Math.round(12 + k * 24)},${Math.round(28 + k * 72)},${Math.round(44 + k * 110)})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 128);
  // Subtle LED cabinet seams
  ctx.strokeStyle = `rgba(0,0,0,${(0.35 + (1 - k) * 0.25).toFixed(2)})`;
  ctx.lineWidth = 1;
  for (let x = 0; x <= 256; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 128); ctx.stroke(); }
  for (let y = 0; y <= 128; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke(); }
  // Subtle Zaskia3D emblem wave
  ctx.strokeStyle = `rgba(56,189,248,${(0.12 + k * 0.35).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 8) {
    const y = 64 + Math.sin(x * 0.05) * 18 * (0.4 + k * 0.6);
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function createFixtureLabelTexture(text, colorCss = "#ffb347", wide = false) {
  const cv = document.createElement("canvas");
  const W = wide ? 192 : 128;
  const H = 48;
  cv.width = W; cv.height = H;
  const ctx = cv.getContext("2d");
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "rgba(10, 8, 18, 0.86)";
  ctx.strokeStyle = colorCss;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(6, 6, W - 12, H - 12, 10) : ctx.rect(6, 6, W - 12, H - 12);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = wide ? "bold 19px JetBrains Mono, monospace" : "bold 20px JetBrains Mono, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, W / 2, 25);
  const tex = new THREE.CanvasTexture(cv);
  tex.needsUpdate = true;
  return tex;
}

function getFixture3DLabelSpec(f, i) {
  const showCh = !!(state.stage && state.stage.labelShowCh);
  const lblCol = f.type === "beam" ? "#ffb347" : (f.type === "par" ? "#38bdf8" : "#f472b6");
  const custom = (f && typeof f.label === "string") ? f.label.trim().slice(0, 10) : "";
  if (!showCh) {
    if (custom) return { text: `L${i + 1} ${custom}`, color: lblCol, wide: true, sx: 1.08, sy: 0.28 };
    return { text: `L${i + 1}`, color: lblCol, wide: false, sx: 0.75, sy: 0.28 };
  }
  const chNum = clamp(Math.round(f.addr || 1), 1, 2048);
  const addrStr = chNum > 512
    ? `U${Math.floor((chNum - 1) / 512) + 1}:${String(((chNum - 1) % 512) + 1).padStart(3, "0")}`
    : String(chNum).padStart(3, "0");
  const baseTag = custom ? `L${i + 1} ${custom.slice(0, 6)}` : `L${i + 1} Add`;
  return { text: `${baseTag} ${addrStr}`, color: lblCol, wide: true, sx: 1.18, sy: 0.28 };
}

function refreshFixture3DLabels() {
  if (!hasWebGL || !fixtureObjs || !fixtureObjs.length) return;
  for (let i = 0; i < fixtureObjs.length; i++) {
    const o = fixtureObjs[i];
    const f = state.fx[i];
    if (!o || !o.label || !f) continue;
    const spec = getFixture3DLabelSpec(f, i);
    const oldMap = o.label.material.map;
    o.label.material.map = createFixtureLabelTexture(spec.text, spec.color, spec.wide);
    o.label.material.needsUpdate = true;
    o.label.scale.set(spec.sx, spec.sy, 1);
    if (oldMap && oldMap !== sharedTex.flare) {
      try { oldMap.dispose(); } catch (e) {}
    }
  }
}

/* ============================================================================
   MODULAR TRUSS GEOMETRY SAMPLER (USED BY BOTH 3D RENDER & AUTO-ARRANGE LAMPS!)
   ============================================================================ */
function samplePointOnTruss(tr, u) {
  const t = clamp(Number(u) || 0, 0, 1);
  const len = Math.max(1.0, Number(tr.len) || 6.0);
  const ah = Number(tr.archH) || 0;
  let lx = 0, ly = 0, lz = 0;

  if (tr.shape === "tower") {
    return { x: Number(tr.x) || 0, y: (Number(tr.y) || 0) + t * len, z: Number(tr.z) || 0 };
  }
  if (tr.shape === "straight") {
    lx = (t - 0.5) * len;
  } else if (tr.shape === "arch") {
    lx = (t - 0.5) * len;
    ly = Math.sin(t * Math.PI) * Math.max(0.3, Math.abs(ah) || 1.6);
  } else if (tr.shape === "circle") {
    const rad = len * 0.5;
    const ang = t * Math.PI * 2;
    lx = Math.cos(ang) * rad;
    lz = Math.sin(ang) * rad;
  } else if (tr.shape === "vwing") {
    lx = (t - 0.5) * len;
    ly = Math.abs(t - 0.5) * 2 * ah;
  }

  // Apply local tilt (around X) then yaw (around Y)
  const tiltRad = (Number(tr.tilt) || 0) * DEG2RAD;
  const yawRad = (Number(tr.yaw) || 0) * DEG2RAD;
  const ct = Math.cos(tiltRad), st = Math.sin(tiltRad);
  const y1 = ly * ct - lz * st;
  const z1 = ly * st + lz * ct;
  const cy = Math.cos(yawRad), sy = Math.sin(yawRad);
  const wx = lx * cy + z1 * sy;
  const wz = -lx * sy + z1 * cy;
  return {
    x: Number(((Number(tr.x) || 0) + wx).toFixed(2)),
    y: Number(Math.max(0.2, (Number(tr.y) || 0) + y1).toFixed(2)),
    z: Number(((Number(tr.z) || 0) + wz).toFixed(2))
  };
}

function addTrussStrutBetween(group, p1, p2, thick, matSolid, matWire, hitArr, trussIdx) {
  const dx = p2.x - p1.x, dy = p2.y - p1.y, dz = p2.z - p1.z;
  const segLen = Math.hypot(dx, dy, dz);
  if (segLen < 0.05) return;
  const geo = new THREE.BoxGeometry(thick, segLen, thick);
  const mx = (p1.x + p2.x) * 0.5, my = (p1.y + p2.y) * 0.5, mz = (p1.z + p2.z) * 0.5;
  const dir = new THREE.Vector3(dx / segLen, dy / segLen, dz / segLen);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

  const mSolid = new THREE.Mesh(geo, matSolid);
  mSolid.position.set(mx, my, mz);
  mSolid.quaternion.copy(q);
  const mWire = new THREE.Mesh(geo, matWire);
  mWire.position.set(mx, my, mz);
  mWire.quaternion.copy(q);
  group.add(mSolid, mWire);

  if (hitArr && stageMode === "edit") {
    const hGeo = new THREE.BoxGeometry(thick * 2.4, segLen, thick * 2.4);
    const hMat = new THREE.MeshBasicMaterial({ visible: false });
    const hMesh = new THREE.Mesh(hGeo, hMat);
    hMesh.position.set(mx, my, mz);
    hMesh.quaternion.copy(q);
    hMesh.userData.trussIndex = trussIdx;
    group.add(hMesh);
    hitArr.push(hMesh);
  }
}

function buildModularTrussesInto(group) {
  trussHitMeshes = [];
  const trusses = (state.stage && Array.isArray(state.stage.trusses)) ? state.stage.trusses : [];
  const isSilver = (state.stage && state.stage.trussColor) !== "black";
  const workOn = (stageMode === "edit" && edit3dWorklight);

  const solidCol = isSilver ? (workOn ? 0x6b7280 : 0x4b5563) : (workOn ? 0x353242 : 0x201d2b);
  const wireCol  = isSilver ? (workOn ? 0xcbd5e1 : 0x94a3b8) : (workOn ? 0x646078 : 0x3f3a52);
  const selSolid = 0x0284c7;
  const selWire  = 0x7dd3fc;

  const basePlateGeo = new THREE.BoxGeometry(0.68, 0.06, 0.68);
  const basePlateMat = new THREE.MeshBasicMaterial({ color: isSilver ? 0x475569 : 0x252035 });

  trusses.forEach((tr, idx) => {
    const isSel = (stageMode === "edit" && idx === edit3dSelectedTrussIdx);
    const matS = new THREE.MeshBasicMaterial({ color: isSel ? selSolid : solidCol });
    const matW = new THREE.MeshBasicMaterial({ color: isSel ? selWire : wireCol, wireframe: true });

    if (tr.shape === "tower") {
      const p0 = samplePointOnTruss(tr, 0);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(group, p0, p1, 0.24, matS, matW, trussHitMeshes, idx);
      const plate = new THREE.Mesh(basePlateGeo, basePlateMat);
      plate.position.set(p0.x, Math.max(0.03, p0.y + 0.03), p0.z);
      group.add(plate);
    } else if (tr.shape === "straight") {
      const p0 = samplePointOnTruss(tr, 0);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(group, p0, p1, 0.22, matS, matW, trussHitMeshes, idx);
    } else if (tr.shape === "vwing") {
      const p0 = samplePointOnTruss(tr, 0);
      const pm = samplePointOnTruss(tr, 0.5);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(group, p0, pm, 0.22, matS, matW, trussHitMeshes, idx);
      addTrussStrutBetween(group, pm, p1, 0.22, matS, matW, trussHitMeshes, idx);
    } else if (tr.shape === "arch") {
      const segs = 12;
      let prev = samplePointOnTruss(tr, 0);
      for (let s = 1; s <= segs; s++) {
        const cur = samplePointOnTruss(tr, s / segs);
        addTrussStrutBetween(group, prev, cur, 0.22, matS, matW, trussHitMeshes, idx);
        prev = cur;
      }
    } else if (tr.shape === "circle") {
      const segs = 16;
      let prev = samplePointOnTruss(tr, 0);
      for (let s = 1; s <= segs; s++) {
        const cur = samplePointOnTruss(tr, s / segs);
        addTrussStrutBetween(group, prev, cur, 0.20, matS, matW, trussHitMeshes, idx);
        prev = cur;
      }
    }
  });
}

/* ============================================================================
   DISPOSE & REBUILD STAGE ENVIRONMENT (DECK, CATWALK, ROOF, BACKDROP, PROPS, ENCLOSURE)
   ============================================================================ */
function disposeGroup(grp) {
  if (!grp) return;
  grp.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      const disposeMat = (m) => {
        if (m.map && m.map !== sharedTex.beam && m.map !== sharedTex.core && m.map !== sharedTex.flare && m.map !== sharedTex.spot && m.map !== sharedTex.bounce && m.map !== sharedTex.audience && !(sharedTex.gobos && sharedTex.gobos.includes(m.map))) {
          m.map.dispose();
        }
        m.dispose();
      };
      if (Array.isArray(child.material)) child.material.forEach(disposeMat);
      else disposeMat(child.material);
    }
  });
}

function getCatwalkDims(st) {
  const cwLen = clamp(st.depth * 0.48, 2.2, 5.0);
  const cwW = clamp(st.width * 0.24, 1.6, 2.6);
  return { cwLen, cwW };
}

function getEnclosureDims(st) {
  const enc = (st && st.enclosure) || { enabled: false, pad: 3.5, height: 8.5 };
  const pad = clamp(Number(enc.pad) || 3.5, 1.0, 12.0);
  const cwExtra = st.catwalk ? getCatwalkDims(st).cwLen : 0;
  const roomW = st.width + pad * 2;
  const roomD = st.depth + pad * 2 + cwExtra;
  const roomH = Math.max(st.trussH + 1.0, clamp(Number(enc.height) || 8.5, 4.0, 16.0));
  const zCenter = cwExtra * 0.5;
  return { enabled: !!enc.enabled, pad, roomW, roomD, roomH, zMin: zCenter - roomD / 2, zMax: zCenter + roomD / 2, xMin: -roomW / 2, xMax: roomW / 2 };
}

function rebuildStageEnvironment() {
  if (!hasWebGL || !scene) return;
  if (stageEnvGroup) {
    scene.remove(stageEnvGroup);
    disposeGroup(stageEnvGroup);
  }

  const st = state.stage;
  const W = st.width;
  const D = st.depth;
  const H = st.trussH;
  const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
  const halfW = W / 2;
  const halfD = D / 2;
  const workOn = (stageMode === "edit" && edit3dWorklight);

  // Scene atmosphere (Worklight brightens during Edit 3D, instantly darkens back when saved!)
  const bgHex = workOn ? 0x191628 : 0x07050c;
  scene.background.setHex(bgHex);
  if (stageFog) {
    stageFog.color.setHex(bgHex);
    stageFog.density = workOn ? 0.004 : (0.005 + (state.haze / 100) * 0.028);
  }

  stageEnvGroup = new THREE.Group();

  // 1. Outer Audience Ground Floor (y = 0)
  const encD = getEnclosureDims(st);
  const groundW = encD.enabled ? encD.roomW : Math.max(W + 14, 24);
  const groundD = encD.enabled ? encD.roomD : Math.max(D + 16, 24);
  const groundGeo = new THREE.PlaneGeometry(groundW, groundD);
  groundGeo.rotateX(-Math.PI / 2);
  const groundMesh = new THREE.Mesh(
    groundGeo,
    new THREE.MeshBasicMaterial({ color: workOn ? 0x1e1a2c : 0x0d0a15 })
  );
  groundMesh.position.set(0, 0, encD.enabled ? (encD.zMin + encD.zMax) * 0.5 : 1.0);
  stageEnvGroup.add(groundMesh);

  // 2. Stage Floor / Deck Surface (y = deckH)
  const floorCol = st.floorStyle === "reflective"
    ? (workOn ? 0x2d2740 : 0x1a1529)
    : (st.floorStyle === "matte" ? (workOn ? 0x231e32 : 0x100d18) : (workOn ? 0x262038 : 0x161221));

  if (deckH > 0.02) {
    const deckBox = new THREE.Mesh(
      new THREE.BoxGeometry(W, deckH, D),
      new THREE.MeshBasicMaterial({ color: workOn ? 0x2a243d : 0x141020 })
    );
    deckBox.position.set(0, deckH / 2, 0);
    stageEnvGroup.add(deckBox);
  }
  const stageTopGeo = new THREE.PlaneGeometry(W, D);
  stageTopGeo.rotateX(-Math.PI / 2);
  const stageTopMesh = new THREE.Mesh(stageTopGeo, new THREE.MeshBasicMaterial({ color: floorCol }));
  stageTopMesh.position.set(0, deckH + 0.004, 0);
  stageEnvGroup.add(stageTopMesh);

  // Catwalk (T-Shape extension forward from +halfD)
  if (st.catwalk) {
    const { cwLen, cwW } = getCatwalkDims(st);
    const cwZ = halfD + cwLen / 2;
    if (deckH > 0.02) {
      const cwBox = new THREE.Mesh(
        new THREE.BoxGeometry(cwW, deckH, cwLen),
        new THREE.MeshBasicMaterial({ color: workOn ? 0x2a243d : 0x141020 })
      );
      cwBox.position.set(0, deckH / 2, cwZ);
      stageEnvGroup.add(cwBox);
    }
    const cwTopGeo = new THREE.PlaneGeometry(cwW, cwLen);
    cwTopGeo.rotateX(-Math.PI / 2);
    const cwTop = new THREE.Mesh(cwTopGeo, new THREE.MeshBasicMaterial({ color: floorCol }));
    cwTop.position.set(0, deckH + 0.005, cwZ);
    stageEnvGroup.add(cwTop);

    const cwEdgeGeo = new THREE.PlaneGeometry(cwW, 0.12);
    cwEdgeGeo.rotateX(-Math.PI / 2);
    const cwEdge = new THREE.Mesh(cwEdgeGeo, new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    cwEdge.position.set(0, deckH + 0.018, halfD + cwLen);
    stageEnvGroup.add(cwEdge);
  }

  // 3. Floor Grid / Reflective Accent Lines
  if (st.floorStyle === "grid" || workOn) {
    const gridVerts = [];
    const gy = deckH + 0.012;
    for (let x = -Math.floor(halfW); x <= Math.floor(halfW); x++) {
      gridVerts.push(x, gy, -halfD, x, gy, halfD);
    }
    for (let z = -Math.floor(halfD); z <= Math.floor(halfD); z++) {
      gridVerts.push(-halfW, gy, z, halfW, gy, z);
    }
    const gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute("position", new THREE.Float32BufferAttribute(gridVerts, 3));
    stageEnvGroup.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: workOn ? 0x4c3f6e : 0x2f2544 })));

    const centerVerts = [0, gy + 0.004, -halfD, 0, gy + 0.004, halfD, -halfW, gy + 0.004, 0, halfW, gy + 0.004, 0];
    const centerGeo = new THREE.BufferGeometry();
    centerGeo.setAttribute("position", new THREE.Float32BufferAttribute(centerVerts, 3));
    stageEnvGroup.add(new THREE.LineSegments(centerGeo, new THREE.LineBasicMaterial({ color: 0x57447a })));
  } else if (st.floorStyle === "reflective") {
    const sheenVerts = [];
    const gy = deckH + 0.012;
    for (let x = -Math.floor(halfW); x <= Math.floor(halfW); x += 2) {
      sheenVerts.push(x, gy, -halfD, x, gy, halfD);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.Float32BufferAttribute(sheenVerts, 3));
    stageEnvGroup.add(new THREE.LineSegments(sg, new THREE.LineBasicMaterial({ color: 0x3b2f5e, transparent: true, opacity: 0.45 })));
  }

  // Audience Edge Strip (Amber) & Label
  const edgeGeo = new THREE.PlaneGeometry(W, 0.14);
  edgeGeo.rotateX(-Math.PI / 2);
  const edge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({ color: 0xffb347 }));
  edge.position.set(0, deckH + 0.018, halfD);
  stageEnvGroup.add(edge);

  const lblGeo = new THREE.PlaneGeometry(Math.min(4.4, W * 0.65), 0.55);
  lblGeo.rotateX(-Math.PI / 2);
  const lbl = new THREE.Mesh(
    lblGeo,
    new THREE.MeshBasicMaterial({ map: sharedTex.audience, transparent: true, depthWrite: false })
  );
  const lblZ = st.catwalk ? (halfD + getCatwalkDims(st).cwLen + 0.45) : (halfD + 0.42);
  lbl.position.set(0, 0.025, lblZ);
  stageEnvGroup.add(lbl);

  // 4. Modular Trusses (5 Shapes)
  buildModularTrussesInto(stageEnvGroup);

  // 5. Roof / Tenda Canopy (Flat or Arch)
  if (st.roofType === "flat") {
    const roofGeo = new THREE.PlaneGeometry(W + 0.4, D + 0.4);
    roofGeo.rotateX(Math.PI / 2);
    const roofMesh = new THREE.Mesh(
      roofGeo,
      new THREE.MeshBasicMaterial({ color: workOn ? 0x2d283f : 0x151221, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    roofMesh.position.set(0, H + 0.36, 0);
    stageEnvGroup.add(roofMesh);
  } else if (st.roofType === "arch") {
    const segs = 10;
    const matRoof = new THREE.MeshBasicMaterial({ color: workOn ? 0x2d283f : 0x151221, side: THREE.DoubleSide, transparent: true, opacity: 0.74 });
    for (let s = 0; s < segs; s++) {
      const u0 = s / segs, u1 = (s + 1) / segs;
      const x0 = (u0 - 0.5) * (W + 0.4), x1 = (u1 - 0.5) * (W + 0.4);
      const y0 = H + 0.30 + Math.sin(u0 * Math.PI) * 1.15;
      const y1 = H + 0.30 + Math.sin(u1 * Math.PI) * 1.15;
      const slen = Math.hypot(x1 - x0, y1 - y0);
      const pGeo = new THREE.PlaneGeometry(slen + 0.02, D + 0.4);
      const pm = new THREE.Mesh(pGeo, matRoof);
      pm.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, 0);
      pm.rotation.x = Math.PI / 2;
      pm.rotation.y = Math.atan2(y1 - y0, x1 - x0);
      stageEnvGroup.add(pm);
    }
  }

  // 6. Backdrop Belakang (-Z: Curtain / LED Videotron) & Wings
  const bdH = Math.max(1.5, H - deckH);
  if (st.backdrop === "curtain" || st.backdrop === "led") {
    const bdGeo = new THREE.PlaneGeometry(W - 0.4, bdH);
    const bdMat = st.backdrop === "led"
      ? new THREE.MeshBasicMaterial({ map: createLedWallTexture(st.backdropBri), side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color: workOn ? 0x211c30 : 0x0d0b14, side: THREE.DoubleSide });
    const bdMesh = new THREE.Mesh(bdGeo, bdMat);
    bdMesh.position.set(0, deckH + bdH / 2, -halfD + 0.16);
    stageEnvGroup.add(bdMesh);

    if (st.backdrop === "led") {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(W - 0.3, bdH + 0.12, 0.14),
        new THREE.MeshBasicMaterial({ color: 0x1c1829 })
      );
      frame.position.set(0, deckH + bdH / 2, -halfD + 0.08);
      stageEnvGroup.add(frame);
    }
  }

  if (st.wings) {
    const wingLen = D * 0.44;
    const wingMat = new THREE.MeshBasicMaterial({ color: workOn ? 0x231e32 : 0x0e0b16, side: THREE.DoubleSide });
    const wingGeo = new THREE.PlaneGeometry(wingLen, bdH);
    [-1, 1].forEach((side) => {
      const wm = new THREE.Mesh(wingGeo, wingMat);
      wm.rotation.y = Math.PI / 2;
      wm.position.set(side * (halfW - 0.08), deckH + bdH / 2, -halfD + wingLen / 2 + 0.15);
      stageEnvGroup.add(wm);
    });
  }

  // 7. Speakers (Subwoofer & Line Array)
  if (st.speakers) {
    const spkMat = new THREE.MeshBasicMaterial({ color: workOn ? 0x2c273b : 0x171422 });
    const grilleMat = new THREE.MeshBasicMaterial({ color: workOn ? 0x453e59 : 0x262135, wireframe: true });
    [-1, 1].forEach((side) => {
      const sx = side * (halfW - 0.55);
      // Dual stacked subwoofers on stage/ground
      const subGeo = new THREE.BoxGeometry(0.85, 1.15, 0.72);
      const sub = new THREE.Mesh(subGeo, spkMat);
      const subG = new THREE.Mesh(subGeo, grilleMat);
      sub.position.set(sx, 0.575, halfD - 0.35);
      subG.position.copy(sub.position);
      stageEnvGroup.add(sub, subG);

      // Hanging Line Array (4 curved boxes)
      for (let b = 0; b < 4; b++) {
        const laGeo = new THREE.BoxGeometry(0.72, 0.24, 0.44);
        const la = new THREE.Mesh(laGeo, spkMat);
        la.position.set(sx, H - 0.45 - b * 0.28, halfD - 1.05 + b * 0.04);
        la.rotation.x = 0.08 * b;
        stageEnvGroup.add(la);
      }
    });
  }

  // 8. Stage Props: DJ Booth or Band Setup
  if (st.propMode === "dj") {
    const djMat = new THREE.MeshBasicMaterial({ color: workOn ? 0x322b45 : 0x1b1729 });
    const djAcc = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const booth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.08, 0.85), djMat);
    booth.position.set(0, deckH + 0.54, -0.35);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.08, 0.04), djAcc);
    strip.position.set(0, deckH + 0.92, 0.09);
    const deckL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), djAcc);
    deckL.position.set(-0.45, deckH + 1.10, -0.35);
    const deckR = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 14), djAcc);
    deckR.position.set(0.45, deckH + 1.10, -0.35);
    stageEnvGroup.add(booth, strip, deckL, deckR);
  } else if (st.propMode === "band") {
    const bMat = new THREE.MeshBasicMaterial({ color: workOn ? 0x362f4a : 0x1e192d });
    const drumCol = new THREE.MeshBasicMaterial({ color: 0x64748b });
    // Drum riser + kick drum at back center
    const riser = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 1.8), bMat);
    riser.position.set(0, deckH + 0.175, -halfD * 0.45);
    const kickGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.45, 14);
    kickGeo.rotateX(Math.PI / 2);
    const kick = new THREE.Mesh(kickGeo, drumCol);
    kick.position.set(0, deckH + 0.67, -halfD * 0.45 + 0.25);
    // Twin Guitar/Bass Amps
    const ampL = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.45), bMat);
    ampL.position.set(-halfW * 0.52, deckH + 0.425, -halfD * 0.35);
    const ampR = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.85, 0.45), bMat);
    ampR.position.set(halfW * 0.52, deckH + 0.425, -halfD * 0.35);
    // Keyboard stand
    const kbd = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.10, 0.36), drumCol);
    kbd.position.set(halfW * 0.32, deckH + 0.92, -0.2);
    stageEnvGroup.add(riser, kick, ampL, ampR, kbd);
  }

  // 9. Performer Reference Silhouettes (0 / 1 / 3 / 5) standing cleanly on y = deckH
  const hCount = clamp(Number(st.humanCount ?? (st.showHuman ? 1 : 0)), 0, 5);
  if (hCount > 0) {
    const humMat = new THREE.MeshBasicMaterial({ color: 0x8b7ea8, transparent: true, opacity: 0.36, wireframe: true });
    const spots = [
      [0, 0.35],
      [-Math.min(2.2, halfW * 0.48), -0.35],
      [ Math.min(2.2, halfW * 0.48), -0.35],
      [0, -halfD * 0.45],
      [ Math.min(1.6, halfW * 0.34), -halfD * 0.25]
    ];
    for (let k = 0; k < Math.min(hCount, spots.length); k++) {
      const [hx, hz] = spots[k];
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.15, 1.38, 10), humMat);
      body.position.set(hx, deckH + 0.69, hz);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), humMat);
      head.position.set(hx, deckH + 1.56, hz);
      stageEnvGroup.add(body, head);
    }
  }

  // 10. Optional 1-Sided Venue Enclosure (Batas Ruangan Keliling — BackSide so camera outside is NEVER blocked!)
  if (encD.enabled) {
    const encGeo = new THREE.BoxGeometry(encD.roomW, encD.roomH, encD.roomD);
    const encMat = new THREE.MeshBasicMaterial({
      color: workOn ? 0x1b172b : 0x0b0813,
      side: THREE.BackSide
    });
    const encBox = new THREE.Mesh(encGeo, encMat);
    encBox.position.set(0, encD.roomH / 2, (encD.zMin + encD.zMax) * 0.5);
    const encWire = new THREE.Mesh(
      encGeo,
      new THREE.MeshBasicMaterial({ color: workOn ? 0x38bdf8 : 0x27203a, wireframe: true, transparent: true, opacity: workOn ? 0.35 : 0.22 })
    );
    encWire.position.copy(encBox.position);
    stageEnvGroup.add(encBox, encWire);
  }

  scene.add(stageEnvGroup);
  syncStageBoundsToSliders();
}

function syncStageBoundsToSliders() {
  const halfW = Number((state.stage.width / 2 + 2).toFixed(1));
  const halfD = Number((state.stage.depth / 2 + 2).toFixed(1));
  const maxY = Number((state.stage.trussH + 3).toFixed(1));
  const px = $("#posXTrack");
  const py = $("#posYTrack");
  const pz = $("#posZTrack");
  if (px) { px.dataset.min = String(-halfW); px.dataset.max = String(halfW); }
  if (py) { py.dataset.min = "0.2"; py.dataset.max = String(maxY); }
  if (pz) { pz.dataset.min = String(-halfD); pz.dataset.max = String(halfD); }
}

function applyQuality3D() {
  if (!hasWebGL || !renderer) return;
  const q = (state.stage && state.stage.quality3d) || "med";
  const maxDpr = q === "low" ? 1.0 : (q === "high" ? 1.5 : 1.15);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  fitCanvas();
}

/* ============================================================================
   MULTI-SURFACE RAYCASTER & ELLIPTICAL SPOT ORIENTATION (ZERO ALLOCATIONS)
   ============================================================================ */
function traceLightRay(ox, oy, oz, dx, dy, dz, out) {
  const st = state.stage;
  const W = st.width, D = st.depth, H = st.trussH;
  const halfW = W * 0.5, halfD = D * 0.5;
  const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
  const enc = getEnclosureDims(st);

  let bestT = 42.0;
  let hit = false;
  let nx = 0, ny = 1, nz = 0, surface = "none";

  const consider = (t, cnx, cny, cnz, surf) => {
    if (t > 0.08 && t < bestT) {
      bestT = t; hit = true; nx = cnx; ny = cny; nz = cnz; surface = surf;
    }
  };

  // 1. Stage Deck / Catwalk surface (y = deckH)
  if (deckH > 0.02 && dy < -0.02 && oy > deckH) {
    const t = (deckH - oy) / dy;
    if (t > 0.08 && t < bestT) {
      const hx = ox + dx * t, hz = oz + dz * t;
      let onDeck = (Math.abs(hx) <= halfW && Math.abs(hz) <= halfD);
      if (!onDeck && st.catwalk) {
        const { cwLen, cwW } = getCatwalkDims(st);
        onDeck = (Math.abs(hx) <= cwW * 0.5 && hz >= halfD && hz <= halfD + cwLen);
      }
      if (onDeck) consider(t, 0, 1, 0, "deck");
    }
  }

  // 2. Ground floor (y = 0)
  if (dy < -0.02 && oy > 0.01) {
    const t = -oy / dy;
    consider(t, 0, 1, 0, "floor");
  }

  // 3. Backdrop plane (z = -halfD + 0.16)
  if (st.backdrop !== "none" && dz < -0.02) {
    const zPlane = -halfD + 0.16;
    const t = (zPlane - oz) / dz;
    if (t > 0.08 && t < bestT) {
      const hx = ox + dx * t, hy = oy + dy * t;
      if (Math.abs(hx) <= halfW - 0.15 && hy >= deckH && hy <= H + 0.35) {
        consider(t, 0, 0, 1, "backdrop");
      }
    }
  }

  // 4. Side Wings (x = ±(halfW - 0.08))
  if (st.wings) {
    const wingLen = D * 0.44;
    const zMinW = -halfD + 0.15, zMaxW = zMinW + wingLen;
    if (dx < -0.02) {
      const t = (-(halfW - 0.08) - ox) / dx;
      if (t > 0.08 && t < bestT) {
        const hy = oy + dy * t, hz = oz + dz * t;
        if (hy >= deckH && hy <= H && hz >= zMinW && hz <= zMaxW) consider(t, 1, 0, 0, "wing");
      }
    }
    if (dx > 0.02) {
      const t = ((halfW - 0.08) - ox) / dx;
      if (t > 0.08 && t < bestT) {
        const hy = oy + dy * t, hz = oz + dz * t;
        if (hy >= deckH && hy <= H && hz >= zMinW && hz <= zMaxW) consider(t, -1, 0, 0, "wing");
      }
    }
  }

  // 5. Roof / Tent Canopy
  if (st.roofType !== "none" && dy > 0.02) {
    const yRoof = H + (st.roofType === "arch" ? 0.85 : 0.35);
    if (oy < yRoof) {
      const t = (yRoof - oy) / dy;
      if (t > 0.08 && t < bestT) {
        const hx = ox + dx * t, hz = oz + dz * t;
        if (Math.abs(hx) <= halfW + 0.3 && Math.abs(hz) <= halfD + 0.3) {
          consider(t, 0, -1, 0, "roof");
        }
      }
    }
  }

  // 6. Optional Venue Enclosure (4 Walls + Ceiling)
  if (enc.enabled) {
    if (dx < -0.01) consider((enc.xMin - ox) / dx,  1,  0,  0, "wall");
    if (dx >  0.01) consider((enc.xMax - ox) / dx, -1,  0,  0, "wall");
    if (dz < -0.01) consider((enc.zMin - oz) / dz,  0,  0,  1, "wall");
    if (dz >  0.01) consider((enc.zMax - oz) / dz,  0,  0, -1, "wall");
    if (dy >  0.01) consider((enc.roomH - oy) / dy, 0, -1,  0, "ceiling");
  }

  out.hit = hit;
  out.dist = hit ? bestT : 16.0;
  out.x = ox + dx * out.dist;
  out.y = oy + dy * out.dist;
  out.z = oz + dz * out.dist;
  out.nx = nx; out.ny = ny; out.nz = nz;
  out.surface = surface;
  return out;
}

function orientEllipticalSpot(mesh, hit, dx, dy, dz, baseRadius, scaleMul, offsetDist = 0.028) {
  mesh.position.set(
    hit.x + hit.nx * offsetDist,
    hit.y + hit.ny * offsetDist,
    hit.z + hit.nz * offsetDist
  );
  const dot = dx * hit.nx + dy * hit.ny + dz * hit.nz;
  const cosInc = clamp(Math.abs(dot), 0.18, 1.0);
  const elong = clamp(1.0 / cosInc, 1.0, 3.6);

  // Tangent major axis = projection of ray direction onto hit plane
  let mx = dx - dot * hit.nx;
  let my = dy - dot * hit.ny;
  let mz = dz - dot * hit.nz;
  let mLen = Math.hypot(mx, my, mz);
  if (mLen < 1e-4) {
    // Ray perpendicular to surface -> pick any tangent perpendicular to normal
    if (Math.abs(hit.ny) < 0.9) { mx = 0; my = 1; mz = 0; }
    else { mx = 0; my = 0; mz = 1; }
    const d2 = mx * hit.nx + my * hit.ny + mz * hit.nz;
    mx -= d2 * hit.nx; my -= d2 * hit.ny; mz -= d2 * hit.nz;
    mLen = Math.hypot(mx, my, mz) || 1;
  }
  _vMaj.set(mx / mLen, my / mLen, mz / mLen);
  _vNorm.set(hit.nx, hit.ny, hit.nz);
  _vMin.crossVectors(_vNorm, _vMaj).normalize();
  _spotMat.makeBasis(_vMin, _vNorm, _vMaj);
  _spotQuat.setFromRotationMatrix(_spotMat);
  mesh.quaternion.copy(_spotQuat);
  const r = baseRadius * scaleMul;
  mesh.scale.set(r, 1, r * elong);
}

/* ============================================================================
   THREE.JS INIT & REALISTIC FIXTURE BUILDER
   ============================================================================ */
function initThree() {
  if (typeof THREE === "undefined") {
    $("#stageHint").innerHTML = '<span class="bg-red-900/80 text-white px-2 py-1 rounded">Library Three.js gagal dimuat. Kontrol DMX &amp; Cue tetap aktif.</span>';
    return;
  }

  const canvas = $("#stageCanvas");
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
    hasWebGL = true;
  } catch (err) {
    $("#stageHint").innerHTML = '<span class="bg-red-900/80 text-white px-2 py-1 rounded">Perangkat tidak mendukung WebGL 3D. Kontrol DMX &amp; Cue tetap aktif.</span>';
    return;
  }

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x07050c);
  stageFog = new THREE.FogExp2(0x07050c, 0.022);
  scene.fog = stageFog;

  camera = new THREE.PerspectiveCamera(48, 4 / 3, 0.1, 180);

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
  _spotMat = new THREE.Matrix4();
  _spotQuat = new THREE.Quaternion();
  _vNorm = new THREE.Vector3();
  _vMaj = new THREE.Vector3();
  _vMin = new THREE.Vector3();
  _camRight = new THREE.Vector3();
  _camUp = new THREE.Vector3();

  sharedTex = {
    beam: createBeamCanvasTexture(),
    core: createBeamCoreTexture(),
    flare: createLensFlareTexture(),
    spot: createSpotCanvasTexture(),
    bounce: createBounceCanvasTexture(),
    audience: createAudienceLabelTexture()
  };
  sharedTex.gobos = createGoboTextures();

  // Shared Geometries (Realistic Low-Poly Models)
  const coneGeo = new THREE.CylinderGeometry(0.055, 1.0, 1.0, 24, 1, true);
  coneGeo.translate(0, -0.5, 0);

  const spotGeo = new THREE.CircleGeometry(1.0, 32);
  spotGeo.rotateX(-Math.PI / 2);

  const ringGeo = new THREE.TorusGeometry(0.34, 0.024, 8, 28);
  ringGeo.rotateX(Math.PI / 2);

  const bezelGeo = new THREE.TorusGeometry(0.112, 0.014, 8, 20);
  bezelGeo.rotateX(Math.PI / 2);

  const ringLedGeo = new THREE.TorusGeometry(0.132, 0.016, 8, 24);
  ringLedGeo.rotateX(Math.PI / 2);

  sharedGeo = {
    // Beam realistic parts (Base + LCD + Yoke U-arm + Tilting Head + Lens + Bezel)
    beamBase:     new THREE.BoxGeometry(0.36, 0.13, 0.34),
    beamLcd:      new THREE.PlaneGeometry(0.12, 0.06),
    beamYokeTop:  new THREE.BoxGeometry(0.32, 0.045, 0.08),
    beamYokeArm:  new THREE.BoxGeometry(0.045, 0.25, 0.075),
    beamHeadBody: new THREE.CylinderGeometry(0.115, 0.128, 0.24, 16),
    beamHeadRear: new THREE.CylinderGeometry(0.10, 0.115, 0.06, 16),
    beamLens:     (() => { const lg = new THREE.CircleGeometry(0.105, 18); lg.rotateX(Math.PI / 2); return lg; })(),
    beamBezel:    bezelGeo,
    ringLed:      ringLedGeo,
    // Par LED realistic parts (Heatsink body + U-bracket + front lens plate + LED dots)
    parBody:      new THREE.CylinderGeometry(0.165, 0.135, 0.21, 12),
    parBracket:   new THREE.BoxGeometry(0.38, 0.03, 0.04),
    parArm:       new THREE.BoxGeometry(0.03, 0.18, 0.04),
    parDot:       (() => { const dg = new THREE.CircleGeometry(0.028, 10); dg.rotateX(Math.PI / 2); return dg; })(),
    // Strobe bar realistic parts (Wide heatsink + end caps + RGB panel + center flash tube)
    strobeBody:   new THREE.BoxGeometry(0.72, 0.16, 0.18),
    strobeFace:   new THREE.PlaneGeometry(0.64, 0.11),
    strobeTube:   new THREE.PlaneGeometry(0.62, 0.032),
    // Common
    notch:        new THREE.BoxGeometry(0.08, 0.045, 0.11),
    ring:         ringGeo,
    hit:          new THREE.SphereGeometry(0.52, 8, 8),
    cone:         coneGeo,
    spot:         spotGeo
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

  applyQuality3D();
  rebuildStageEnvironment();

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
    if (o.bounce) scene.remove(o.bounce);
    if (o.flare) scene.remove(o.flare);
    if (o.label) scene.remove(o.label);
    for (let k = 0; k < o.ex.length; k++) {
      scene.remove(o.ex[k].bg, o.ex[k].spot);
    }
    for (let m = 0; m < o.mats.length; m++) {
      if (o.mats[m].map && o.mats[m].isSpriteMaterial && o.mats[m].map !== sharedTex.flare) {
        o.mats[m].map.dispose();
      }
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

    const bodyMat  = new THREE.MeshBasicMaterial({ color: 0x2a2438 });
    const trimMat  = new THREE.MeshBasicMaterial({ color: 0x4b4363 });
    const headMat  = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const notchMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const ringMat  = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const hitMat   = new THREE.MeshBasicMaterial({ visible: false });
    mats.push(bodyMat, trimMat, headMat, notchMat, ringMat, hitMat);

    let yokeGroup = null;
    let headPivot = null;
    let headMesh = null;
    let strobeStrip = null;
    let ringLedMesh = null;

    if (f.type === "par") {
      // Realistic Par LED: Heatsink body + U-bracket + 7 glowing LED eyes
      const brkTop = new THREE.Mesh(sharedGeo.parBracket, trimMat);
      brkTop.position.set(0, 0.04, 0);
      const armL = new THREE.Mesh(sharedGeo.parArm, trimMat);
      armL.position.set(-0.18, -0.05, 0);
      const armR = new THREE.Mesh(sharedGeo.parArm, trimMat);
      armR.position.set(0.18, -0.05, 0);
      const body = new THREE.Mesh(sharedGeo.parBody, bodyMat);
      body.position.set(0, -0.10, 0);
      const bezel = new THREE.Mesh(sharedGeo.beamBezel, trimMat);
      bezel.scale.set(1.38, 1, 1.38);
      bezel.position.set(0, -0.205, 0);
      headMesh = new THREE.Mesh(sharedGeo.beamLens, headMat);
      headMesh.scale.set(1.25, 1, 1.25);
      headMesh.position.set(0, -0.208, 0);
      g.add(brkTop, armL, armR, body, bezel, headMesh);
      // 7 LED eyes cluster
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      mats.push(eyeMat);
      for (let d = 0; d < 6; d++) {
        const ang = (d / 6) * Math.PI * 2;
        const dot = new THREE.Mesh(sharedGeo.parDot, headMat);
        dot.position.set(Math.cos(ang) * 0.085, -0.212, Math.sin(ang) * 0.085);
        g.add(dot);
      }
    } else if (f.type === "strobe") {
      // Realistic Strobe Bar: Wide heatsink + side brackets + RGB panel + bright center flash tube
      const body = new THREE.Mesh(sharedGeo.strobeBody, bodyMat);
      const capL = new THREE.Mesh(sharedGeo.parArm, trimMat);
      capL.position.set(-0.37, 0.03, 0);
      const capR = new THREE.Mesh(sharedGeo.parArm, trimMat);
      capR.position.set(0.37, 0.03, 0);
      headMesh = new THREE.Mesh(sharedGeo.strobeFace, headMat);
      headMesh.position.set(0, -0.01, 0.094);
      const headBot = new THREE.Mesh(sharedGeo.strobeFace, headMat);
      headBot.rotation.x = Math.PI / 2;
      headBot.position.set(0, -0.084, 0);
      const tubeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      mats.push(tubeMat);
      strobeStrip = new THREE.Mesh(sharedGeo.strobeTube, tubeMat);
      strobeStrip.position.set(0, -0.01, 0.097);
      const stripBot = new THREE.Mesh(sharedGeo.strobeTube, tubeMat);
      stripBot.rotation.x = Math.PI / 2;
      stripBot.position.set(0, -0.087, 0);
      g.add(body, capL, capR, headMesh, headBot, strobeStrip, stripBot);
    } else {
      // Realistic Moving Head Beam: Base + LCD + Direction Notch + Pan Yoke + Tilt Head + Lens + Ring LED
      const base = new THREE.Mesh(sharedGeo.beamBase, bodyMat);
      const lcdMat = new THREE.MeshBasicMaterial({ color: 0x0ea5e9 });
      mats.push(lcdMat);
      const lcd = new THREE.Mesh(sharedGeo.beamLcd, lcdMat);
      lcd.position.set(0, 0.0, 0.173);
      const notch = new THREE.Mesh(sharedGeo.notch, notchMat);
      notch.position.set(0, 0.01, 0.19);
      g.add(base, lcd, notch);

      // Yoke (rotates on local Y = Pan!)
      yokeGroup = new THREE.Group();
      yokeGroup.position.set(0, -0.085, 0);
      const yTop = new THREE.Mesh(sharedGeo.beamYokeTop, trimMat);
      const yArmL = new THREE.Mesh(sharedGeo.beamYokeArm, trimMat);
      yArmL.position.set(-0.145, -0.125, 0);
      const yArmR = new THREE.Mesh(sharedGeo.beamYokeArm, trimMat);
      yArmR.position.set(0.145, -0.125, 0);
      yokeGroup.add(yTop, yArmL, yArmR);

      // Tilting Head (rotates on local X = Tilt!)
      headPivot = new THREE.Group();
      headPivot.position.set(0, -0.21, 0);
      const hBody = new THREE.Mesh(sharedGeo.beamHeadBody, bodyMat);
      const hRear = new THREE.Mesh(sharedGeo.beamHeadRear, trimMat);
      hRear.position.set(0, 0.13, 0);
      const hBezel = new THREE.Mesh(sharedGeo.beamBezel, trimMat);
      hBezel.position.set(0, -0.122, 0);
      headMesh = new THREE.Mesh(sharedGeo.beamLens, headMat);
      headMesh.position.set(0, -0.126, 0);
      headPivot.add(hBody, hRear, hBezel, headMesh);

      const rLedMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.95 });
      mats.push(rLedMat);
      ringLedMesh = new THREE.Mesh(sharedGeo.ringLed, rLedMat);
      ringLedMesh.position.set(0, -0.124, 0);
      ringLedMesh.visible = false;
      headPivot.add(ringLedMesh);

      yokeGroup.add(headPivot);
      g.add(yokeGroup);
    }

    const ring = new THREE.Mesh(sharedGeo.ring, ringMat);
    ring.position.y = 0.02;
    const hit = new THREE.Mesh(sharedGeo.hit, hitMat);
    hit.userData.fxIndex = i;
    g.add(ring, hit);

    // Dual-Layer Volumetric Beam (Outer Halo + Inner Sharp Core)
    const beamMat = new THREE.MeshBasicMaterial({
      map: sharedTex.beam,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const coreMat = new THREE.MeshBasicMaterial({
      map: sharedTex.core,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const spotMat = new THREE.MeshBasicMaterial({
      map: sharedTex.spot,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const bounceMat = new THREE.MeshBasicMaterial({
      map: sharedTex.bounce,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    const flareMat = new THREE.SpriteMaterial({
      map: sharedTex.flare,
      color: 0xffffff,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    mats.push(beamMat, coreMat, spotMat, bounceMat, flareMat);

    const cone = new THREE.Mesh(sharedGeo.cone, beamMat);
    const core = new THREE.Mesh(sharedGeo.cone, coreMat);
    const bg = new THREE.Group();
    bg.add(cone, core);

    const spot = new THREE.Mesh(sharedGeo.spot, spotMat);
    const bounce = new THREE.Mesh(sharedGeo.spot, bounceMat);
    bounce.visible = false;

    const flare = new THREE.Sprite(flareMat);
    flare.visible = false;

    // Floating Unit Label Sprite (L1..L16 + opsional urutan Ch DMX)
    const lblSpec = getFixture3DLabelSpec(f, i);
    const lblMat = new THREE.SpriteMaterial({
      map: createFixtureLabelTexture(lblSpec.text, lblSpec.color, lblSpec.wide),
      transparent: true,
      depthTest: false
    });
    mats.push(lblMat);
    const label = new THREE.Sprite(lblMat);
    label.scale.set(lblSpec.sx, lblSpec.sy, 1);
    label.visible = false;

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
          depthWrite: false,
          side: THREE.DoubleSide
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

    scene.add(g, bg, spot, bounce, flare, label);
    return {
      g, yoke: yokeGroup, headPivot, bg, cone, core, spot, bounce, flare, label,
      head: headMesh, strobeStrip, ring, ringLed: ringLedMesh, hit, ex, mats, type: f.type
    };
  });
}

/* ============================================================================
   REAL-TIME 3D FRAME UPDATE (DUAL-LAYER BEAM, LENS FLARE, MULTI-SURFACE ELLIPSE & BOUNCE)
   ============================================================================ */
function update3D(tmSec, dtSec) {
  if (!hasWebGL || !scene || pause3D) return;

  const fxTime = getFxTimeSec(tmSec);
  const masterFactor = blackout ? 0 : (masterDim / 100);
  const hazeRatio = state.haze / 100;
  const beamHazeMul = 0.24 + hazeRatio * 0.95;
  const q3d = (state.stage && state.stage.quality3d) || "med";
  const isLow = q3d === "low";
  const isUltra = q3d === "high";
  const isReflective = state.stage && state.stage.floorStyle === "reflective";
  const showLabels = monitorLabelsOn || (stageMode === "edit");

  if (stageFog) {
    const workOn = (stageMode === "edit" && edit3dWorklight);
    stageFog.density = workOn ? 0.004 : (0.005 + hazeRatio * 0.026);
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
  const maxPanSpeed = 240;
  const maxTiltSpeed = 180;

  for (let i = 0; i < state.fx.length; i++) {
    const f = state.fx[i];
    const o = fixtureObjs[i];
    if (!o) continue;

    let eff;
    if (testRaw.active) {
      eff = Object.assign(makeFixtureState(f), { isBlinder: false, isStrobeFlash: false, isBeamHit: false, isFlashingThis: false });
    } else if (typeof faderBlind !== "undefined" && faderBlind && typeof resolveStagePreviewFixtureOutput === "function") {
      eff = resolveStagePreviewFixtureOutput(i, f, fxTime);
    } else {
      eff = computeEffectiveFixtureOutput(i, f, fxTime);
    }

    const panRange = f.panRange || 540;
    const tiltRange = f.tiltRange || 270;
    const targetPanDeg = ((eff.pan / 255) - 0.5) * panRange;
    const targetTiltDeg = ((eff.tilt / 255) - 0.5) * tiltRange;

    let pDeg = targetPanDeg;
    let tDeg = targetTiltDeg;
    if (f.type === "beam" && state.simMotor && motorState[i]) {
      const m = motorState[i];
      const maxDp = maxPanSpeed * dtSec;
      const maxDt = maxTiltSpeed * dtSec;
      m.panDeg += clamp(targetPanDeg - m.panDeg, -maxDp, maxDp);
      m.tiltDeg += clamp(targetTiltDeg - m.tiltDeg, -maxDt, maxDt);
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

    // Animate Realistic Moving Head Yoke (Pan) & Head (Tilt)
    // Base Sorotan Kepala (headYaw): selalu searah baseYaw (+90° = Kanan) di mode Truss maupun Lantai
    const headYawRad = typeof getBeamHeadYawRad === "function"
      ? getBeamHeadYawRad(f)
      : ((f.type === "beam" ? (f.headYaw || 0) : 0) * (f.mount === "standing" ? -1 : 1) * DEG2RAD);
    const pVis = p + headYawRad;
    if (o.yoke) o.yoke.rotation.y = pVis;
    if (o.headPivot) o.headPivot.rotation.x = t;

    // Head pivot & aperture world position
    const pivotYOff = f.type === "beam" ? -0.295 : (f.type === "par" ? -0.20 : -0.09);
    _headPos.set(0, pivotYOff, 0).applyQuaternion(_qBase).add(o.g.position);
    o.bg.position.copy(_headPos);

    // Total beam orientation: Q_world = Q_base * Ry(p) * Rx(t)
    _euler.set(t, pVis, 0, "YXZ");
    _qLocal.setFromEuler(_euler);
    o.bg.quaternion.copy(_qBase).multiply(_qLocal);

    // World beam unit direction vector
    _dirWorld.set(0, -1, 0).applyQuaternion(o.bg.quaternion);

    // Multi-Surface Raycast (Deck, Catwalk, Floor, Backdrop, Wings, Roof, Venue Enclosure)
    const hit = traceLightRay(_headPos.x, _headPos.y, _headPos.z, _dirWorld.x, _dirWorld.y, _dirWorld.z, _rayHit);
    const len = hit.dist;

    // Real optical full beam angle + Frost/Zoom + Focus
    let angleDeg = f.beamAngle || TYPE_META[f.type].defaultAngle;
    if (f.type === "beam") {
      if ((eff.zoom || 0) > 0) angleDeg += (eff.zoom / 255) * 14.0;
      const defocus = Math.abs((eff.focus ?? 128) - 128) / 128;
      angleDeg += defocus * 1.8;
    }
    const halfAngleRad = clamp(angleDeg, 1, 130) * 0.5 * DEG2RAD;
    const tanHalf = Math.tan(halfAngleRad);
    const width = 0.055 + len * tanHalf;

    if (i === activeIdx) {
      activeTelemetry.dist = len;
      activeTelemetry.diam = width * 2;
      activeTelemetry.hitFloor = hit.hit;
    }

    let beamOpacity, spotOpacity;
    if (f.type === "par") {
      beamOpacity = 0.20 * intensity * beamHazeMul;
      spotOpacity = 0.64 * intensity;
    } else if (f.type === "strobe") {
      beamOpacity = 0.28 * intensity * beamHazeMul;
      spotOpacity = 0.80 * intensity;
    } else {
      const densityBoost = clamp(12 / Math.max(3, angleDeg), 0.72, 1.85);
      beamOpacity = 0.26 * intensity * beamHazeMul * densityBoost;
      spotOpacity = 0.80 * intensity;
    }

    const renderColorObj = (eff.isBlinder || eff.isStrobeFlash)
      ? { type: "par", r: 255, g: 255, b: 255, w: 255, col: 0 }
      : { type: f.type, profileId: f.profileId, r: eff.r, g: eff.g, b: eff.b, w: eff.w, col: eff.col };

    // Outer Volumetric Halo Cone
    o.cone.scale.set(width, len, width);
    o.cone.visible = intensity > 0.008;
    applyFixtureColor(renderColorObj, _col, 0);
    o.cone.material.color.copy(_col);
    o.cone.material.opacity = clamp(beamOpacity, 0, 0.90);

    // Inner Sharp Beam Core (Standar & Ultra — Beam & Strobe)
    const showCore = !isLow && intensity > 0.02 && (f.type === "beam" || f.type === "strobe");
    o.core.visible = showCore;
    if (showCore) {
      const coreW = Math.max(0.035, width * (f.type === "beam" ? 0.34 : 0.42));
      o.core.scale.set(coreW, len, coreW);
      applyFixtureColor(renderColorObj, _col, 0.55);
      o.core.material.color.copy(_col);
      o.core.material.opacity = clamp(beamOpacity * (isUltra ? 1.15 : 0.92), 0, 0.88);
    }

    // Lens Head Glow & Lens Flare Sprite
    applyFixtureColor(renderColorObj, _col, intensity * 0.85);
    if (intensity < 0.02) o.head.material.color.setHex(0x231d30);
    else o.head.material.color.copy(_col);
    if (o.strobeStrip) {
      o.strobeStrip.material.color.setHex(intensity > 0.05 ? 0xffffff : 0x262135);
    }

    const showFlare = !isLow && intensity > 0.08;
    o.flare.visible = showFlare;
    if (showFlare) {
      o.flare.position.copy(_headPos).addScaledVector(_dirWorld, f.type === "beam" ? 0.14 : 0.04);
      const flSize = (f.type === "beam" ? 0.52 : (f.type === "strobe" ? 0.68 : 0.44)) * (0.65 + intensity * 0.55) * (isUltra ? 1.18 : 1.0);
      o.flare.scale.set(flSize, flSize, 1);
      applyFixtureColor(renderColorObj, _col, 0.65);
      o.flare.material.color.copy(_col);
      o.flare.material.opacity = clamp(intensity * (isUltra ? 0.82 : 0.65), 0, 0.9);
    }

    // Floating Unit Label (L1..L16)
    o.label.visible = showLabels;
    if (showLabels) {
      o.label.position.set(f.x, f.y + (f.mount === "standing" ? -0.35 : 0.42), f.z);
    }

    // Ring LED Visual (Lunar 260 V2 etc.)
    if (o.ringLed && prof && prof.offs) {
      const hasRingCh = (prof.offs.ringDim > 0 || prof.offs.ringCol > 0 || prof.offs.ringFx > 0);
      const rDimVal = prof.offs.ringDim > 0 ? (eff.ringDim || 0) : ((eff.ringCol > 0 || eff.ringFx > 0) ? 255 : 0);
      const rBri = testRaw.active ? ((rDimVal / 255) * masterFactor) : (rDimVal / 255);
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

    // Selection Ring (hidden in Clean View)
    const isSel = sel.has(i) && !(stageMode === "monitor" && monitorCleanView);
    o.ring.visible = isSel;
    if (isSel) {
      o.ring.material.color.setHex(i === activeIdx ? 0xffb347 : 0x38bdf8);
    }

    // Elliptical Surface Spot + Gobo + Surface Bounce Halo
    const wantGoboTex = (f.type === "beam" && sharedTex.gobos)
      ? (sharedTex.gobos[resolveBeamGoboIndex(eff.gobo)] || sharedTex.spot)
      : sharedTex.spot;

    o.spot.visible = hit.hit && intensity > 0.015;
    if (o.spot.visible) {
      if (o.spot.material.map !== wantGoboTex) {
        o.spot.material.map = wantGoboTex;
        o.spot.material.needsUpdate = true;
      }
      orientEllipticalSpot(o.spot, hit, _dirWorld.x, _dirWorld.y, _dirWorld.z, width, 1.12, 0.026);
      applyFixtureColor(renderColorObj, _col, 0.25);
      o.spot.material.color.copy(_col);
      o.spot.material.opacity = clamp(spotOpacity, 0, 0.95);
    }

    const showBounce = !isLow && hit.hit && intensity > 0.04;
    o.bounce.visible = showBounce;
    if (showBounce) {
      const bScale = (isReflective ? 2.45 : 1.95) * (isUltra ? 1.15 : 0.95);
      orientEllipticalSpot(o.bounce, hit, _dirWorld.x, _dirWorld.y, _dirWorld.z, width, bScale, 0.016);
      applyFixtureColor(renderColorObj, _col, 0.15);
      o.bounce.material.color.copy(_col);
      const bAlpha = (isReflective ? 0.46 : 0.26) * (isUltra ? 1.2 : 0.85) * intensity;
      o.bounce.material.opacity = clamp(bAlpha, 0, 0.65);
    }

    // Prism Sub-Beams (Multi-Surface Raycast + Elliptical Spot)
    if (o.ex.length) {
      const pr = eff.prism || 0;
      const nRaw = pr < 10 ? 1 : pr < 85 ? 3 : pr < 170 ? 5 : 8;
      const n = isLow ? Math.min(nRaw, 3) : nRaw;
      const alpha = nRaw === 3 ? 0.14 : nRaw === 5 ? 0.20 : 0.26;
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

        const h2 = traceLightRay(_headPos.x, _headPos.y, _headPos.z, _vec.x, _vec.y, _vec.z, _rayHit2);
        const len2 = h2.dist;
        const w2 = 0.048 + len2 * tanHalf * 0.88;

        e.cone.scale.set(w2, len2, w2);
        applyFixtureColor(renderColorObj, _col, 0);
        e.cone.material.color.copy(_col);
        e.cone.material.opacity = clamp(beamOpacity * 0.68, 0, 0.78);

        e.spot.visible = h2.hit && intensity > 0.015;
        if (e.spot.visible) {
          if (e.spot.material.map !== wantGoboTex) {
            e.spot.material.map = wantGoboTex;
            e.spot.material.needsUpdate = true;
          }
          orientEllipticalSpot(e.spot, h2, _vec.x, _vec.y, _vec.z, w2, 1.10, 0.032);
          applyFixtureColor(renderColorObj, _col, 0.25);
          e.spot.material.color.copy(_col);
          e.spot.material.opacity = clamp(spotOpacity * 0.70, 0, 0.84);
        }
      }
    }
  }
}

/* ============================================================================
   CAMERA CONTROLS (6 PRESETS + AUTO-ORBIT + PNG CAPTURE)
   ============================================================================ */
function clampCameraFocus() {
  const st = state.stage || {};
  const maxX = Math.max(8, (st.width || 10) * 0.85);
  const cwExtra = (st.catwalk && typeof getCatwalkDims === "function") ? getCatwalkDims(st).cwLen : 0;
  const maxZ = Math.max(8, (st.depth || 8) * 0.85 + cwExtra);
  const maxY = Math.max(9, (st.trussH || 5.5) + 3.5);
  cam.targetLookX = clamp(cam.targetLookX, -maxX, maxX);
  cam.targetLookY = clamp(cam.targetLookY, 0.2, maxY);
  cam.targetLookZ = clamp(cam.targetLookZ, -maxZ, maxZ);
}

function panCameraFocusByScreenDelta(panDx, panDy, viewHeightPx) {
  if (!hasWebGL || !camera || !_camRight || !_camUp) return;
  camera.updateMatrixWorld();
  _camRight.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
  _camUp.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
  const h = Math.max(200, viewHeightPx || 360);
  const worldPerPx = (2 * cam.r * Math.tan(camera.fov * 0.5 * DEG2RAD)) / h;
  const moveX = -panDx * worldPerPx;
  const moveY =  panDy * worldPerPx;
  cam.targetLookX += _camRight.x * moveX + _camUp.x * moveY;
  cam.targetLookY += _camRight.y * moveX + _camUp.y * moveY;
  cam.targetLookZ += _camRight.z * moveX + _camUp.z * moveY;
  clampCameraFocus();
  cam.lookX = cam.targetLookX;
  cam.lookY = cam.targetLookY;
  cam.lookZ = cam.targetLookZ;
}

function updateCamera() {
  if (!hasWebGL || !camera) return;
  if (monitorAutoOrbit && stageMode === "monitor") {
    cam.targetTh += 0.0045;
  }
  cam.th += (cam.targetTh - cam.th) * 0.16;
  cam.ph += (cam.targetPh - cam.ph) * 0.16;
  cam.r  += (cam.targetR  - cam.r)  * 0.16;
  cam.lookX += (cam.targetLookX - cam.lookX) * 0.16;
  cam.lookY += (cam.targetLookY - cam.lookY) * 0.16;
  cam.lookZ += (cam.targetLookZ - cam.lookZ) * 0.16;

  const sinPh = Math.sin(cam.ph);
  const cosPh = Math.cos(cam.ph);
  const camX = cam.lookX + cam.r * sinPh * Math.sin(cam.th);
  const camZ = cam.lookZ + cam.r * sinPh * Math.cos(cam.th);

  // Hitung ketinggian lantai aman (menyesuaikan tinggi Deck / Catwalk agar kamera tidak tembus lantai)
  const st = state.stage || {};
  const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
  const halfW = (st.width || 10) * 0.5;
  const halfD = (st.depth || 8) * 0.5;
  let floorClearY = 0.42;
  if (deckH > 0.05) {
    let overDeck = (Math.abs(camX) <= halfW + 0.35 && Math.abs(camZ) <= halfD + 0.35);
    if (!overDeck && st.catwalk && typeof getCatwalkDims === "function") {
      const { cwLen, cwW } = getCatwalkDims(st);
      overDeck = (Math.abs(camX) <= cwW * 0.5 + 0.35 && camZ >= halfD && camZ <= halfD + cwLen + 0.35);
    }
    if (overDeck) floorClearY = deckH + 0.38;
  }

  // Bebas lihat ke atas atap/truss: begitu kamera menyentuh tinggi lantai, posisi Y bertahan di atas lantai
  // sementara titik pandang (effLookY) otomatis mendongak naik secara mulus (tanpa pernah terkunci!).
  const dy = cam.r * cosPh;
  let camY = cam.lookY + dy;
  let effLookY = cam.lookY;
  if (camY < floorClearY) {
    camY = floorClearY;
    effLookY = camY - dy;
  }

  _camTarget.set(cam.lookX, effLookY, cam.lookZ);
  camera.position.set(camX, camY, camZ);
  camera.lookAt(_camTarget);
}

function fitCanvas() {
  if (typeof layout2dActive !== "undefined" && layout2dActive && typeof fitLayout2dCanvas === "function") {
    fitLayout2dCanvas();
    if (typeof drawLayout2D === "function") drawLayout2D(activeNowSec, performance.now(), true);
  }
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
  const dist = clamp(span * 1.35, 9.5, 28);
  const deckH = clamp(Number(state.stage.deckH) || 0, 0, 1.5);
  cam.targetLookX = 0;
  cam.targetLookZ = 0;
  cam.targetLookY = 1.5 + deckH * 0.6;
  if (preset === "foh") {
    cam.targetTh = 0; cam.targetPh = 1.24; cam.targetR = dist;
  } else if (preset === "audience") {
    // Low-angle penonton mendongak ke arah truss, sinar & atap panggung
    cam.targetTh = 0.08; cam.targetPh = 1.78; cam.targetR = clamp(span * 1.05, 7.5, 18);
    cam.targetLookY = 1.5 + deckH * 0.6;
  } else if (preset === "back") {
    // Sudut belakang panggung (Backstage)
    cam.targetTh = Math.PI; cam.targetPh = 1.18; cam.targetR = dist * 0.96;
  } else if (preset === "top") {
    cam.targetTh = 0; cam.targetPh = 0.08; cam.targetR = dist * 1.12;
  } else if (preset === "side") {
    cam.targetTh = Math.PI / 2; cam.targetPh = 1.18; cam.targetR = dist;
  } else {
    cam.targetTh = 0.42; cam.targetPh = 0.98; cam.targetR = dist;
  }
}

function captureStage3DPngBase64() {
  if (!hasWebGL || !renderer || !scene || !camera) return "";
  const prevRings = fixtureObjs.map((o) => o.ring.visible);
  fixtureObjs.forEach((o) => { o.ring.visible = false; });
  renderer.render(scene, camera);
  let dataUrl = "";
  try { dataUrl = $("#stageCanvas").toDataURL("image/png"); } catch (e) {}
  fixtureObjs.forEach((o, i) => { o.ring.visible = prevRings[i]; });
  renderer.render(scene, camera);
  return dataUrl.includes(",") ? dataUrl.split(",")[1] : "";
}

/* ============================================================================
   CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, PICK FIXTURE/TRUSS & AIM)
   ============================================================================ */
function setupCanvasInteractions() {
  const canvas = $("#stageCanvas");
  const pointers = new Map();
  let movedDist = 0;
  let prevPinchDist = 0;
  let prevPinchCenter = null;
  let hadMultiTouch = false;

  const getPinchMetrics = () => {
    const pts = Array.from(pointers.values());
    const dx = pts[0][0] - pts[1][0];
    const dy = pts[0][1] - pts[1][1];
    return {
      dist: Math.hypot(dx, dy),
      cx: (pts[0][0] + pts[1][0]) * 0.5,
      cy: (pts[0][1] + pts[1][1]) * 0.5
    };
  };

  canvas.addEventListener("pointerdown", (e) => {
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 1) {
      movedDist = 0;
      hadMultiTouch = false;
    }
    if (pointers.size === 2) {
      hadMultiTouch = true;
      const m = getPinchMetrics();
      prevPinchDist = m.dist;
      prevPinchCenter = [m.cx, m.cy];
    } else {
      prevPinchDist = 0;
      prevPinchCenter = null;
    }
    if (monitorAutoOrbit) {
      monitorAutoOrbit = false;
      if (typeof syncMonitor3DOverlayUI === "function") syncMonitor3DOverlayUI();
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0];
    const dy = e.clientY - prev[1];
    movedDist += Math.abs(dx) + Math.abs(dy);

    if (pointers.size === 1) {
      // Desktop: klik kanan atau Shift+seret untuk geser fokus kamera
      if ((e.buttons & 2) || e.shiftKey) {
        panCameraFocusByScreenDelta(dx, dy, canvas.clientHeight);
      } else {
        cam.targetTh -= dx * 0.008;
        cam.targetPh = clamp(cam.targetPh - dy * 0.008, 0.06, 2.82);
        cam.th = cam.targetTh;
        cam.ph = cam.targetPh;
      }
    }

    pointers.set(e.pointerId, [e.clientX, e.clientY]);

    if (pointers.size === 2) {
      const m = getPinchMetrics();
      if (prevPinchDist > 0 && m.dist > 0) {
        cam.targetR = clamp(cam.targetR * (prevPinchDist / m.dist), 2.5, 42);
        cam.r = cam.targetR;
      }
      if (prevPinchCenter) {
        panCameraFocusByScreenDelta(m.cx - prevPinchCenter[0], m.cy - prevPinchCenter[1], canvas.clientHeight);
      }
      prevPinchDist = m.dist;
      prevPinchCenter = [m.cx, m.cy];
    }
  });

  const endPointer = (e) => {
    if (pointers.size === 1 && !hadMultiTouch && movedDist < 9 && e.type === "pointerup") {
      handleStageTap(e);
    }
    pointers.delete(e.pointerId);
    if (pointers.size === 2) {
      const m = getPinchMetrics();
      prevPinchDist = m.dist;
      prevPinchCenter = [m.cx, m.cy];
    } else {
      prevPinchDist = 0;
      prevPinchCenter = null;
    }
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("lostpointercapture", endPointer);

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    cam.targetR = clamp(cam.targetR * (1 + e.deltaY * 0.001), 2.5, 42);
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

  // Mode Bidik Target (only outside Edit 3D)
  if (aimMode && stageMode !== "edit") {
    const tapY = safeNum(state.tapAimY, 0, 4, 0);
    const st = state.stage;
    const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
    const halfW = st.width * 0.5;
    const halfD = st.depth * 0.5;
    let hit = null;
    let onDeck = false;
    let targetY = tapY;
    if (deckH > 0.02) {
      _aimPlane.constant = -(tapY + deckH);
      const deckHit = _raycaster.ray.intersectPlane(_aimPlane, _hitPt);
      if (deckHit) {
        let inBounds = Math.abs(_hitPt.x) <= halfW && Math.abs(_hitPt.z) <= halfD;
        if (!inBounds && st.catwalk) {
          const { cwLen, cwW } = getCatwalkDims(st);
          inBounds = Math.abs(_hitPt.x) <= cwW * 0.5 && _hitPt.z >= halfD && _hitPt.z <= halfD + cwLen;
        }
        if (inBounds) {
          hit = deckHit;
          onDeck = true;
          targetY = tapY + deckH;
        }
      }
    }
    if (!hit) {
      _aimPlane.constant = -tapY;
      hit = _raycaster.ray.intersectPlane(_aimPlane, _hitPt);
      targetY = tapY;
    }
    if (hit) {
      const cwExtra = st.catwalk ? getCatwalkDims(st).cwLen : 0;
      const maxX = halfW + 6;
      const maxZ = halfD + cwExtra + 6;
      const tx = clamp(_hitPt.x, -maxX, maxX);
      const tz = clamp(_hitPt.z, -maxZ, maxZ);
      pushUndo();
      stopPlayback(false);

      let aimedCount = 0;
      const aimedBeams = [];
      sel.forEach((idx) => {
        const f = state.fx[idx];
        if (!f) return;
        if (f.type === "beam" || activeTab === "rig") {
          aimFixtureAtPoint(f, tx, targetY, tz);
          aimedCount++;
          if (f.type === "beam") aimedBeams.push(idx);
        }
      });

      if (aimedCount === 0) {
        showToast("Par/Strobe dikunci di tab Kontrol. Pindah ke tab Rig untuk mengubah sudut bracket fisiknya.", "warn");
        return;
      }

      if (aimedBeams.length > 0) {
        if (typeof rigCalTest !== "undefined" && rigCalTest.active) {
          rigCalTest.active = false;
          if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
        }
        if (typeof liveOverride !== "undefined" && liveOverride.look && typeof clearLiveLookOverride === "function") {
          clearLiveLookOverride(false, true);
        }
        if (Array.isArray(patTargets) && patTargets.some((bi) => aimedBeams.includes(bi)) && typeof requestFxStop === "function") {
          requestFxStop("beam", true);
        }
        if (typeof aiDir !== "undefined" && aiDir.active && state.aiDirector && state.aiDirector.auth && state.aiDirector.auth.motion) {
          showToast("⚠ Izin Gerak AI Director sedang aktif (menimpa posisi bidik). Matikan izin Gerak AI untuk melihat hasil bidik langsung.", "warn");
        }
      }

      if (aimReticleGroup) {
        const stemBaseY = onDeck ? deckH : 0;
        aimReticleGroup.position.set(tx, 0, tz);
        aimReticleRing.position.y = Math.max(0.04, targetY);
        aimReticleStem.visible = (targetY - stemBaseY) > 0.05;
        aimReticleStem.position.y = stemBaseY;
        aimReticleStem.scale.set(1, Math.max(0.01, targetY - stemBaseY), 1);
        aimReticleAlpha = 1.0;
        aimReticleGroup.visible = true;
      }

      syncFadersAndRig();
      markDmxDirty();
      persist();
      return;
    }
  }

  // In Edit 3D: Pick Truss first when on Truss tab, or Pick Fixture when tapped!
  const hitMeshes = fixtureObjs.map((o) => o.hit);
  const fxHits = _raycaster.intersectObjects(hitMeshes, false);

  if (stageMode === "edit" && edit3dTab === "truss" && trussHitMeshes.length) {
    const trHits = _raycaster.intersectObjects(trussHitMeshes, false);
    if (trHits.length > 0 && (!fxHits.length || trHits[0].distance < fxHits[0].distance)) {
      const tIdx = trHits[0].object.userData.trussIndex;
      if (Number.isInteger(tIdx)) {
        edit3dSelectedTrussIdx = tIdx;
        rebuildStageEnvironment();
        if (typeof renderEdit3DDrawerBody === "function") renderEdit3DDrawerBody();
        return;
      }
    }
  }

  if (fxHits.length > 0) {
    const idx = fxHits[0].object.userData.fxIndex;
    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      if (sel.has(idx) && sel.size > 1) sel.delete(idx);
      else sel.add(idx);
    } else {
      sel = new Set([idx]);
    }
    renderedFaderMode = "";
    if (typeof renderColorSwatches === "function") renderColorSwatches();
    syncSelectionUI();
    syncFadersAndRig();
    if (stageMode === "edit" && typeof renderEdit3DDrawerBody === "function") {
      if (edit3dTab !== "lamps") {
        edit3dTab = "lamps";
        if (typeof syncEdit3DTabButtons === "function") syncEdit3DTabButtons();
      }
      renderEdit3DDrawerBody();
    }
    return;
  }

  // Fallback: in Edit 3D on any tab, tapping a truss selects it and jumps to Truss sub-tab
  if (stageMode === "edit" && trussHitMeshes.length) {
    const trHits = _raycaster.intersectObjects(trussHitMeshes, false);
    if (trHits.length > 0) {
      const tIdx = trHits[0].object.userData.trussIndex;
      if (Number.isInteger(tIdx)) {
        edit3dSelectedTrussIdx = tIdx;
        edit3dTab = "truss";
        rebuildStageEnvironment();
        if (typeof syncEdit3DTabButtons === "function") syncEdit3DTabButtons();
        if (typeof renderEdit3DDrawerBody === "function") renderEdit3DDrawerBody();
      }
    }
  }
}
