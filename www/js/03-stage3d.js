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
let trussGroups = [];
let _fxHitMeshes = [];
let _appliedBeamDaylightMode = null;
let aimReticleGroup = null;
let aimReticleRing = null;
let aimReticleStem = null;
let aimReticleFloorRing = null;
let aimReticleCross = null;
let aimReticleAlpha = 0;
let _appliedAimReticleDaylight = null;
const _aimBoxScratch = { xMin: -8.5, xMax: 8.5, yMin: 0, yMax: 8.0, zMin: -6.8, zMax: 8.4, deckH: 0, halfW: 5, halfD: 4, cwExtra: 0 };
const _aimRayOut = { hit: false, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: "floor", label: "Lantai", onDeck: false, clampedFallback: false };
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
let _dragPlane = null;
let _dragNormal = null;
let _dragStartPt = null;
let _dragCurPt = null;
let _dragObjOrig = null;
let _dragGrabOff = null;
let _hudProjVec = null;
let _rayHit = { hit: false, dist: 16, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: "none" };
let _rayHit2 = { hit: false, dist: 16, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, surface: "none" };

// Pre-allocated scratch buffers for Direct Touch Drag 3D, Magnet Truss Snap & Live XYZ HUD (zero GC)
const EDIT3D_MAGNET_ATTACH_DIST = 0.48;
const EDIT3D_MAGNET_DETACH_DIST = 0.62;
const EDIT3D_TRUSS_SHAPE_SHORT = { straight: "Lurus", arch: "Lengkung", circle: "Circle", vwing: "V-Wing", tower: "Tiang" };
const _magSegA = { x: 0, y: 0, z: 0 };
const _magSegB = { x: 0, y: 0, z: 0 };
const _magClosest = { x: 0, y: 0, z: 0 };
const _magBestOut = { found: false, trussIdx: -1, u: 0, dist: 999, x: 0, y: 0, z: 0, shape: "" };
const _dragBounds = { xMin: -7, xMax: 7, yMin: 0.2, yMax: 8.5, zMin: -6, zMax: 6, deckH: 0 };
const _pickScratch = { kind: "", idx: -1 };
const _edit3dDragState = {
  active: false,
  pointerId: -1,
  kind: "", // "fx" | "truss"
  idx: -1,
  axisMode: "xz", // "xz" | "y"
  startX: 0,
  startY: 0,
  startZ: 0,
  startMount: "hanging",
  moved: false,
  undoPushed: false,
  magnetActive: false,
  magnetTrussIdx: -1,
  magnetU: 0,
  magnetLabel: "",
  hudManualActive: false,
  hudManualKind: "",
  hudManualIdx: -1,
  hudManualAxis: "xz",
  hudHideTimer: null,
  lastHudTransform: "",
  lastHudTitle: "",
  lastHudMag: "",
  lastHudX: "",
  lastHudY: "",
  lastHudZ: ""
};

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
function samplePointOnTruss(tr, u, out = null) {
  const t = clamp(Number(u) || 0, 0, 1);
  const len = Math.max(1.0, Number(tr.len) || 6.0);
  const ah = Number(tr.archH) || 0;
  let lx = 0, ly = 0, lz = 0;

  if (tr.shape === "tower") {
    const tx = Number(tr.x) || 0;
    const ty = (Number(tr.y) || 0) + t * len;
    const tz = Number(tr.z) || 0;
    if (out) { out.x = tx; out.y = ty; out.z = tz; return out; }
    return { x: tx, y: ty, z: tz };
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
  const rx = Math.round(((Number(tr.x) || 0) + wx) * 100) / 100;
  const ry = Math.round(Math.max(0.2, (Number(tr.y) || 0) + y1) * 100) / 100;
  const rz = Math.round(((Number(tr.z) || 0) + wz) * 100) / 100;
  if (out) { out.x = rx; out.y = ry; out.z = rz; return out; }
  return { x: rx, y: ry, z: rz };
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

function isStage3DDaylightActive() {
  return (typeof stage3dDaylight !== "undefined" && !!stage3dDaylight) ||
    (stageMode === "edit" && typeof edit3dLightingMode !== "undefined" && edit3dLightingMode === "daylight");
}

function isEdit3DDaylightMode() {
  return isStage3DDaylightActive();
}

function applyStage3DBeamBlendingMode(force = false) {
  if (!hasWebGL || typeof THREE === "undefined") return;
  const isDaylight = isEdit3DDaylightMode();
  if (!force && _appliedBeamDaylightMode === isDaylight) return;
  _appliedBeamDaylightMode = isDaylight;
  const wantBlend = isDaylight ? THREE.NormalBlending : THREE.AdditiveBlending;
  for (let i = 0; i < fixtureObjs.length; i++) {
    const o = fixtureObjs[i];
    if (!o) continue;
    if (o.cone && o.cone.material && o.cone.material.blending !== wantBlend) {
      o.cone.material.blending = wantBlend;
      o.cone.material.needsUpdate = true;
    }
    if (o.core && o.core.material && o.core.material.blending !== wantBlend) {
      o.core.material.blending = wantBlend;
      o.core.material.needsUpdate = true;
    }
    if (o.spot && o.spot.material && o.spot.material.blending !== wantBlend) {
      o.spot.material.blending = wantBlend;
      o.spot.material.needsUpdate = true;
    }
    if (o.bounce && o.bounce.material && o.bounce.material.blending !== wantBlend) {
      o.bounce.material.blending = wantBlend;
      o.bounce.material.needsUpdate = true;
    }
    if (o.flare && o.flare.material && o.flare.material.blending !== wantBlend) {
      o.flare.material.blending = wantBlend;
      o.flare.material.needsUpdate = true;
    }
    if (o.ex && o.ex.length) {
      for (let k = 0; k < o.ex.length; k++) {
        const e = o.ex[k];
        if (e.cone && e.cone.material && e.cone.material.blending !== wantBlend) {
          e.cone.material.blending = wantBlend;
          e.cone.material.needsUpdate = true;
        }
        if (e.spot && e.spot.material && e.spot.material.blending !== wantBlend) {
          e.spot.material.blending = wantBlend;
          e.spot.material.needsUpdate = true;
        }
      }
    }
  }
}

// Zero-allocation in-place color compensation for Daylight 3D (#d4dde8):
// - Preserves 100% original hue for all colored beams (Red/Blue/Green/Yellow/Cyan/Magenta/Amber/etc.)
// - Preserves true WHITE for white beams (pure #ffffff core/spot/flare on #d4dde8 neutral-light backdrop!)
function compensateDaylightBeamColor(col, isCore = false) {
  const maxC = Math.max(col.r, col.g, col.b);
  const minC = Math.min(col.r, col.g, col.b);
  const sumC = col.r + col.g + col.b;
  if ((maxC - minC) < 0.14 && sumC > 2.2) {
    // True white beam: keep crisp white core/spot, slightly cool-white outer cone so it reads clearly as WHITE on #d4dde8
    if (isCore) col.setRGB(1.0, 1.0, 1.0);
    else col.setRGB(0.97, 0.985, 1.0);
  } else if (sumC > 1.85 && (maxC - minC) >= 0.14) {
    // High-luminance chromatic colors (Yellow/Cyan/Lime): deepen lightly (~14%) without shifting hue
    col.multiplyScalar(isCore ? 0.92 : 0.86);
  }
}

function buildModularTrussesInto(group) {
  trussHitMeshes = [];
  trussGroups = [];
  const trusses = (state.stage && Array.isArray(state.stage.trusses)) ? state.stage.trusses : [];
  const isSilver = (state.stage && state.stage.trussColor) !== "black";
  const isDaylight = isEdit3DDaylightMode();
  const workOn = (stageMode === "edit" && edit3dWorklight && !isDaylight);

  const solidCol = isDaylight
    ? (isSilver ? 0x334155 : 0x1e293b)
    : (isSilver ? (workOn ? 0x6b7280 : 0x4b5563) : (workOn ? 0x353242 : 0x201d2b));
  const wireCol = isDaylight
    ? (isSilver ? 0x0f172a : 0x020617)
    : (isSilver ? (workOn ? 0xcbd5e1 : 0x94a3b8) : (workOn ? 0x646078 : 0x3f3a52));
  const selSolid = isDaylight ? 0x0284c7 : 0x0284c7;
  const selWire  = isDaylight ? 0x0369a1 : 0x7dd3fc;

  const basePlateGeo = new THREE.BoxGeometry(0.68, 0.06, 0.68);
  const basePlateMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x1e293b : (isSilver ? 0x475569 : 0x252035) });

  trusses.forEach((tr, idx) => {
    const trGrp = new THREE.Group();
    trussGroups[idx] = trGrp;
    group.add(trGrp);

    const isSel = (stageMode === "edit" && idx === edit3dSelectedTrussIdx);
    const matS = new THREE.MeshBasicMaterial({ color: isSel ? selSolid : solidCol });
    const matW = new THREE.MeshBasicMaterial({ color: isSel ? selWire : wireCol, wireframe: true });

    if (tr.shape === "tower") {
      const p0 = samplePointOnTruss(tr, 0);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(trGrp, p0, p1, 0.24, matS, matW, trussHitMeshes, idx);
      const plate = new THREE.Mesh(basePlateGeo, basePlateMat);
      plate.position.set(p0.x, Math.max(0.03, p0.y + 0.03), p0.z);
      trGrp.add(plate);
    } else if (tr.shape === "straight") {
      const p0 = samplePointOnTruss(tr, 0);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(trGrp, p0, p1, 0.22, matS, matW, trussHitMeshes, idx);
    } else if (tr.shape === "vwing") {
      const p0 = samplePointOnTruss(tr, 0);
      const pm = samplePointOnTruss(tr, 0.5);
      const p1 = samplePointOnTruss(tr, 1);
      addTrussStrutBetween(trGrp, p0, pm, 0.22, matS, matW, trussHitMeshes, idx);
      addTrussStrutBetween(trGrp, pm, p1, 0.22, matS, matW, trussHitMeshes, idx);
    } else if (tr.shape === "arch") {
      const segs = 12;
      let prev = samplePointOnTruss(tr, 0);
      for (let s = 1; s <= segs; s++) {
        const cur = samplePointOnTruss(tr, s / segs);
        addTrussStrutBetween(trGrp, prev, cur, 0.22, matS, matW, trussHitMeshes, idx);
        prev = cur;
      }
    } else if (tr.shape === "circle") {
      const segs = 16;
      let prev = samplePointOnTruss(tr, 0);
      for (let s = 1; s <= segs; s++) {
        const cur = samplePointOnTruss(tr, s / segs);
        addTrussStrutBetween(trGrp, prev, cur, 0.20, matS, matW, trussHitMeshes, idx);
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
  const isDaylight = isEdit3DDaylightMode();
  const workOn = (stageMode === "edit" && edit3dWorklight && !isDaylight);

  // Scene atmosphere (Dark Show / Worklight / Anti-Glare Daylight #d4dde8 with true white beam headroom)
  const bgHex = isDaylight ? 0xd4dde8 : (workOn ? 0x191628 : 0x07050c);
  scene.background.setHex(bgHex);
  if (stageFog) {
    stageFog.color.setHex(bgHex);
    stageFog.density = isDaylight ? 0.0012 : (workOn ? 0.004 : (0.005 + (state.haze / 100) * 0.028));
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
    new THREE.MeshBasicMaterial({ color: isDaylight ? 0xc2cedd : (workOn ? 0x1e1a2c : 0x0d0a15) })
  );
  groundMesh.position.set(0, 0, encD.enabled ? (encD.zMin + encD.zMax) * 0.5 : 1.0);
  stageEnvGroup.add(groundMesh);

  // 2. Stage Floor / Deck Surface (y = deckH)
  const floorCol = isDaylight
    ? (st.floorStyle === "reflective" ? 0xb8c5d6 : (st.floorStyle === "matte" ? 0xcbd5e1 : 0xc6d1df))
    : (st.floorStyle === "reflective"
      ? (workOn ? 0x2d2740 : 0x1a1529)
      : (st.floorStyle === "matte" ? (workOn ? 0x231e32 : 0x100d18) : (workOn ? 0x262038 : 0x161221)));

  if (deckH > 0.02) {
    const deckBox = new THREE.Mesh(
      new THREE.BoxGeometry(W, deckH, D),
      new THREE.MeshBasicMaterial({ color: isDaylight ? 0xb0bdd0 : (workOn ? 0x2a243d : 0x141020) })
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
        new THREE.MeshBasicMaterial({ color: isDaylight ? 0xcbd5e1 : (workOn ? 0x2a243d : 0x141020) })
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
    const cwEdge = new THREE.Mesh(cwEdgeGeo, new THREE.MeshBasicMaterial({ color: isDaylight ? 0xd97706 : 0xffb347 }));
    cwEdge.position.set(0, deckH + 0.018, halfD + cwLen);
    stageEnvGroup.add(cwEdge);
  }

  // 3. Floor Grid / Reflective Accent Lines
  if (st.floorStyle === "grid" || workOn || isDaylight) {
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
    stageEnvGroup.add(new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: isDaylight ? 0x64748b : (workOn ? 0x4c3f6e : 0x2f2544) })));

    const centerVerts = [0, gy + 0.004, -halfD, 0, gy + 0.004, halfD, -halfW, gy + 0.004, 0, halfW, gy + 0.004, 0];
    const centerGeo = new THREE.BufferGeometry();
    centerGeo.setAttribute("position", new THREE.Float32BufferAttribute(centerVerts, 3));
    stageEnvGroup.add(new THREE.LineSegments(centerGeo, new THREE.LineBasicMaterial({ color: isDaylight ? 0x334155 : 0x57447a })));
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
  const edge = new THREE.Mesh(edgeGeo, new THREE.MeshBasicMaterial({ color: isDaylight ? 0xd97706 : 0xffb347 }));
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
      new THREE.MeshBasicMaterial({ color: isDaylight ? 0x94a3b8 : (workOn ? 0x2d283f : 0x151221), side: THREE.DoubleSide, transparent: true, opacity: isDaylight ? 0.34 : 0.78 })
    );
    roofMesh.position.set(0, H + 0.36, 0);
    stageEnvGroup.add(roofMesh);
  } else if (st.roofType === "arch") {
    const segs = 10;
    const matRoof = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x94a3b8 : (workOn ? 0x2d283f : 0x151221), side: THREE.DoubleSide, transparent: true, opacity: isDaylight ? 0.32 : 0.74 });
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
      : new THREE.MeshBasicMaterial({ color: isDaylight ? 0x475569 : (workOn ? 0x211c30 : 0x0d0b14), side: THREE.DoubleSide });
    const bdMesh = new THREE.Mesh(bdGeo, bdMat);
    bdMesh.position.set(0, deckH + bdH / 2, -halfD + 0.16);
    stageEnvGroup.add(bdMesh);

    if (st.backdrop === "led") {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(W - 0.3, bdH + 0.12, 0.14),
        new THREE.MeshBasicMaterial({ color: isDaylight ? 0x1e293b : 0x1c1829 })
      );
      frame.position.set(0, deckH + bdH / 2, -halfD + 0.08);
      stageEnvGroup.add(frame);
    }
  }

  if (st.wings) {
    const wingLen = D * 0.44;
    const wingMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x64748b : (workOn ? 0x231e32 : 0x0e0b16), side: THREE.DoubleSide });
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
    const spkMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x475569 : (workOn ? 0x2c273b : 0x171422) });
    const grilleMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x1e293b : (workOn ? 0x453e59 : 0x262135), wireframe: true });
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
    const djMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x475569 : (workOn ? 0x322b45 : 0x1b1729) });
    const djAcc = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x0284c7 : 0x38bdf8 });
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
    const bMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x475569 : (workOn ? 0x362f4a : 0x1e192d) });
    const drumCol = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x1e293b : 0x64748b });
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
    const humMat = new THREE.MeshBasicMaterial({ color: isDaylight ? 0x334155 : 0x8b7ea8, transparent: true, opacity: isDaylight ? 0.55 : 0.36, wireframe: true });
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
      color: isDaylight ? 0xe2e8f0 : (workOn ? 0x1b172b : 0x0b0813),
      side: THREE.BackSide
    });
    const encBox = new THREE.Mesh(encGeo, encMat);
    encBox.position.set(0, encD.roomH / 2, (encD.zMin + encD.zMax) * 0.5);
    const encWire = new THREE.Mesh(
      encGeo,
      new THREE.MeshBasicMaterial({ color: isDaylight ? 0x0284c7 : (workOn ? 0x38bdf8 : 0x27203a), wireframe: true, transparent: true, opacity: isDaylight ? 0.45 : (workOn ? 0.35 : 0.22) })
    );
    encWire.position.copy(encBox.position);
    stageEnvGroup.add(encBox, encWire);
  }

  scene.add(stageEnvGroup);
  applyStage3DBeamBlendingMode();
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
  _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  _dragNormal = new THREE.Vector3(0, 1, 0);
  _dragStartPt = new THREE.Vector3();
  _dragCurPt = new THREE.Vector3();
  _dragObjOrig = new THREE.Vector3();
  _dragGrabOff = new THREE.Vector3();
  _hudProjVec = new THREE.Vector3();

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

  // 3D Target Aim Reticle + Surface Crosshair + Vertical Plumb Stem + Floor Footprint Ring (0-GC)
  aimReticleGroup = new THREE.Group();
  const retGeo = new THREE.RingGeometry(0.20, 0.34, 32);
  retGeo.rotateX(-Math.PI / 2);
  aimReticleRing = new THREE.Mesh(
    retGeo,
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  const stemGeo = new THREE.CylinderGeometry(0.016, 0.016, 1.0, 8);
  stemGeo.translate(0, 0.5, 0);
  aimReticleStem = new THREE.Mesh(
    stemGeo,
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false })
  );
  const floorRetGeo = new THREE.RingGeometry(0.11, 0.19, 24);
  floorRetGeo.rotateX(-Math.PI / 2);
  aimReticleFloorRing = new THREE.Mesh(
    floorRetGeo,
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })
  );
  const crossGeo = new THREE.BufferGeometry();
  crossGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([
    -0.68, 0, 0,  0.68, 0, 0,
     0, 0, -0.68, 0, 0,  0.68
  ]), 3));
  aimReticleCross = new THREE.LineSegments(
    crossGeo,
    new THREE.LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0, depthWrite: false })
  );
  aimReticleGroup.add(aimReticleRing, aimReticleStem, aimReticleFloorRing, aimReticleCross);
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
  _fxHitMeshes = [];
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
  _fxHitMeshes = fixtureObjs.map((o) => o.hit);
  applyStage3DBeamBlendingMode(true);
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
  const isDaylight = isEdit3DDaylightMode();
  applyStage3DBeamBlendingMode(false);

  if (stageFog) {
    const workOn = (stageMode === "edit" && edit3dWorklight && !isDaylight);
    stageFog.density = isDaylight ? 0.0012 : (workOn ? 0.004 : (0.005 + hazeRatio * 0.026));
  }

  // Smooth Aim Reticle fade (dtSec-based, 0-GC, Daylight-contrast aware)
  if (aimReticleGroup && aimReticleAlpha > 0) {
    if (_appliedAimReticleDaylight !== isDaylight) {
      _appliedAimReticleDaylight = isDaylight;
      const mainHex = isDaylight ? 0xea580c : 0x38bdf8;
      const subHex = isDaylight ? 0xc2410c : 0x7dd3fc;
      aimReticleRing.material.color.setHex(mainHex);
      aimReticleStem.material.color.setHex(subHex);
      if (aimReticleFloorRing) aimReticleFloorRing.material.color.setHex(subHex);
      if (aimReticleCross) aimReticleCross.material.color.setHex(subHex);
    }
    const fadeStep = Math.min(0.12, Math.max(0.004, (Number(dtSec) || 0.016) * 0.82));
    aimReticleAlpha = Math.max(0, aimReticleAlpha - fadeStep);
    aimReticleRing.material.opacity = aimReticleAlpha;
    aimReticleStem.material.opacity = aimReticleAlpha * 0.65;
    if (aimReticleFloorRing) aimReticleFloorRing.material.opacity = aimReticleAlpha * 0.72;
    if (aimReticleCross) aimReticleCross.material.opacity = aimReticleAlpha * 0.58;
    const s = 1 + (1 - aimReticleAlpha) * 0.32;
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
    if (isDaylight) compensateDaylightBeamColor(_col, false);
    o.cone.material.color.copy(_col);
    o.cone.material.opacity = isDaylight ? clamp(beamOpacity * 1.25, 0, 0.78) : clamp(beamOpacity, 0, 0.90);

    // Inner Sharp Beam Core (Standar & Ultra — Beam & Strobe)
    const showCore = !isLow && intensity > 0.02 && (f.type === "beam" || f.type === "strobe");
    o.core.visible = showCore;
    if (showCore) {
      const coreW = Math.max(0.035, width * (f.type === "beam" ? 0.34 : 0.42));
      o.core.scale.set(coreW, len, coreW);
      applyFixtureColor(renderColorObj, _col, isDaylight ? 0.22 : 0.55);
      if (isDaylight) compensateDaylightBeamColor(_col, true);
      o.core.material.color.copy(_col);
      o.core.material.opacity = isDaylight ? clamp(beamOpacity * 1.05, 0, 0.82) : clamp(beamOpacity * (isUltra ? 1.15 : 0.92), 0, 0.88);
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
      applyFixtureColor(renderColorObj, _col, isDaylight ? 0.25 : 0.65);
      if (isDaylight) compensateDaylightBeamColor(_col, true);
      o.flare.material.color.copy(_col);
      o.flare.material.opacity = clamp(intensity * (isDaylight ? 0.68 : (isUltra ? 0.82 : 0.65)), 0, 0.9);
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
      applyFixtureColor(renderColorObj, _col, isDaylight ? 0.08 : 0.25);
      if (isDaylight) compensateDaylightBeamColor(_col, true);
      o.spot.material.color.copy(_col);
      o.spot.material.opacity = isDaylight ? clamp(spotOpacity * 0.88, 0, 0.88) : clamp(spotOpacity, 0, 0.95);
    }

    const showBounce = !isLow && hit.hit && intensity > 0.04;
    o.bounce.visible = showBounce;
    if (showBounce) {
      const bScale = (isReflective ? 2.45 : 1.95) * (isUltra ? 1.15 : 0.95);
      orientEllipticalSpot(o.bounce, hit, _dirWorld.x, _dirWorld.y, _dirWorld.z, width, bScale, 0.016);
      applyFixtureColor(renderColorObj, _col, isDaylight ? 0.0 : 0.15);
      if (isDaylight) compensateDaylightBeamColor(_col, false);
      o.bounce.material.color.copy(_col);
      const bAlpha = (isReflective ? 0.46 : 0.26) * (isUltra ? 1.2 : 0.85) * intensity * (isDaylight ? 0.62 : 1.0);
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
        if (isDaylight) compensateDaylightBeamColor(_col, false);
        e.cone.material.color.copy(_col);
        e.cone.material.opacity = clamp(beamOpacity * 0.68, 0, isDaylight ? 0.68 : 0.78);

        e.spot.visible = h2.hit && intensity > 0.015;
        if (e.spot.visible) {
          if (e.spot.material.map !== wantGoboTex) {
            e.spot.material.map = wantGoboTex;
            e.spot.material.needsUpdate = true;
          }
          orientEllipticalSpot(e.spot, h2, _vec.x, _vec.y, _vec.z, w2, 1.10, 0.032);
          applyFixtureColor(renderColorObj, _col, isDaylight ? 0.08 : 0.25);
          if (isDaylight) compensateDaylightBeamColor(_col, true);
          e.spot.material.color.copy(_col);
          e.spot.material.opacity = clamp(spotOpacity * 0.70, 0, isDaylight ? 0.78 : 0.84);
        }
      }
    }
  }

  // Keep Floating Live XYZ HUD synced with camera orbit/zoom while active
  if (stageMode === "edit" && (_edit3dDragState.active || _edit3dDragState.hudManualActive)) {
    updateEdit3DDragHud();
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

const STAGE3D_BASE_FOV = 48;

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
  const aspect = w / h;
  camera.aspect = aspect;
  // Kompensasi effective vertical FOV sementara saat Split 58%/40% tanpa menyentuh cam.r / cam.targetR!
  let effFov = STAGE3D_BASE_FOV;
  const isNormal = (typeof stageMode === "undefined" || stageMode === "normal");
  const isSplit = (typeof isQuickDockSplitActive === "function" && isQuickDockSplitActive());
  if (isNormal && isSplit && aspect < 1.45) {
    const halfRad = (STAGE3D_BASE_FOV * 0.5) * (Math.PI / 180);
    const compRad = Math.atan(Math.tan(halfRad) * (1.45 / Math.max(aspect, 0.45)));
    effFov = clamp((compRad * 2) * (180 / Math.PI), STAGE3D_BASE_FOV, 72);
  }
  camera.fov = effFov;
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
   STUDIO EDIT 3D PRO: DIRECT TOUCH DRAG 3D, MAGNET TRUSS SNAP & FLOATING XYZ HUD
   (Zero-Allocation Hot-Path · 60fps Android WebView)
   ============================================================================ */
function _ensureEdit3DDragMath() {
  if (_dragPlane || typeof THREE === "undefined") return;
  _dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  _dragNormal = new THREE.Vector3(0, 1, 0);
  _dragStartPt = new THREE.Vector3();
  _dragCurPt = new THREE.Vector3();
  _dragObjOrig = new THREE.Vector3();
  _dragGrabOff = new THREE.Vector3();
  _hudProjVec = new THREE.Vector3();
}

function getEdit3DDragBounds(kind, out = _dragBounds) {
  const st = state.stage || {};
  const W = Number(st.width) || 10;
  const D = Number(st.depth) || 8;
  const H = Number(st.trussH) || 5.5;
  const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
  const enc = getEnclosureDims(st);
  out.deckH = deckH;
  if (kind === "truss") {
    out.xMin = -14;
    out.xMax = 14;
    out.yMin = 0;
    out.yMax = enc.enabled ? Math.min(12, Math.max(2, enc.roomH - 0.1)) : 12;
    out.zMin = -14;
    out.zMax = 14;
    return out;
  }
  let xMin = -(W / 2 + 2), xMax = W / 2 + 2;
  let zMin = -(D / 2 + 2), zMax = D / 2 + 2;
  let yMin = 0.2, yMax = H + 3;
  if (enc.enabled) {
    xMin = Math.max(xMin, enc.xMin + 0.25);
    xMax = Math.min(xMax, enc.xMax - 0.25);
    zMin = Math.max(zMin, enc.zMin + 0.25);
    zMax = Math.min(zMax, enc.zMax - 0.25);
    yMax = Math.min(yMax, Math.max(2.0, enc.roomH - 0.25));
  }
  out.xMin = xMin;
  out.xMax = xMax;
  out.yMin = yMin;
  out.yMax = yMax;
  out.zMin = zMin;
  out.zMax = zMax;
  return out;
}

function _checkTrussSegmentClosest(px, py, pz, u0, u1, trIdx, trShape, bestOut) {
  const abx = _magSegB.x - _magSegA.x;
  const aby = _magSegB.y - _magSegA.y;
  const abz = _magSegB.z - _magSegA.z;
  const lenSq = abx * abx + aby * aby + abz * abz;
  let s = 0;
  if (lenSq > 1e-6) {
    s = ((px - _magSegA.x) * abx + (py - _magSegA.y) * aby + (pz - _magSegA.z) * abz) / lenSq;
    if (s < 0) s = 0;
    else if (s > 1) s = 1;
  }
  const cx = _magSegA.x + abx * s;
  const cy = _magSegA.y + aby * s;
  const cz = _magSegA.z + abz * s;
  const dx = px - cx, dy = py - cy, dz = pz - cz;
  const dSq = dx * dx + dy * dy + dz * dz;
  if (dSq < bestOut.dist * bestOut.dist) {
    bestOut.found = true;
    bestOut.trussIdx = trIdx;
    bestOut.u = u0 + (u1 - u0) * s;
    bestOut.dist = Math.sqrt(dSq);
    bestOut.x = Math.round(cx * 100) / 100;
    bestOut.y = Math.round(cy * 100) / 100;
    bestOut.z = Math.round(cz * 100) / 100;
    bestOut.shape = trShape;
  }
}

function findNearestTrussSnap(px, py, pz, out = _magBestOut) {
  out.found = false;
  out.trussIdx = -1;
  out.u = 0;
  out.dist = 9999;
  out.x = px;
  out.y = py;
  out.z = pz;
  out.shape = "";
  const trs = (state.stage && Array.isArray(state.stage.trusses)) ? state.stage.trusses : null;
  if (!trs || !trs.length) return out;

  for (let i = 0; i < trs.length; i++) {
    const tr = trs[i];
    if (!tr) continue;
    const sh = tr.shape || "straight";
    if (sh === "straight" || sh === "tower") {
      samplePointOnTruss(tr, 0, _magSegA);
      samplePointOnTruss(tr, 1, _magSegB);
      _checkTrussSegmentClosest(px, py, pz, 0, 1, i, sh, out);
    } else if (sh === "vwing") {
      samplePointOnTruss(tr, 0, _magSegA);
      samplePointOnTruss(tr, 0.5, _magSegB);
      _checkTrussSegmentClosest(px, py, pz, 0, 0.5, i, sh, out);
      samplePointOnTruss(tr, 0.5, _magSegA);
      samplePointOnTruss(tr, 1, _magSegB);
      _checkTrussSegmentClosest(px, py, pz, 0.5, 1, i, sh, out);
    } else {
      const segs = sh === "circle" ? 16 : 12;
      samplePointOnTruss(tr, 0, _magSegA);
      for (let k = 1; k <= segs; k++) {
        const u0 = (k - 1) / segs;
        const u1 = k / segs;
        samplePointOnTruss(tr, u1, _magSegB);
        _checkTrussSegmentClosest(px, py, pz, u0, u1, i, sh, out);
        _magSegA.x = _magSegB.x;
        _magSegA.y = _magSegB.y;
        _magSegA.z = _magSegB.z;
      }
    }
  }
  return out;
}

function pickEdit3DDraggable(clientX, clientY, rect) {
  _pickScratch.kind = "";
  _pickScratch.idx = -1;
  if (!hasWebGL || !camera || !_raycaster || !rect || rect.width <= 0 || rect.height <= 0) return null;
  _ensureEdit3DDragMath();

  const relX = clientX - rect.left;
  const relY = clientY - rect.top;
  _ndc.set((relX / rect.width) * 2 - 1, -(relY / rect.height) * 2 + 1);
  _raycaster.setFromCamera(_ndc, camera);

  const fxHits = _fxHitMeshes.length ? _raycaster.intersectObjects(_fxHitMeshes, false) : [];
  const trHits = trussHitMeshes.length ? _raycaster.intersectObjects(trussHitMeshes, false) : [];

  // Prioritize Truss when user is actively on Truss tab and truss hit is closer (or no fixture hit)
  if (edit3dTab === "truss" && trHits.length > 0 && (!fxHits.length || trHits[0].distance <= fxHits[0].distance + 0.15)) {
    const tIdx = trHits[0].object.userData.trussIndex;
    if (Number.isInteger(tIdx)) {
      _pickScratch.kind = "truss";
      _pickScratch.idx = tIdx;
      return _pickScratch;
    }
  }

  if (fxHits.length > 0) {
    const fIdx = fxHits[0].object.userData.fxIndex;
    if (Number.isInteger(fIdx)) {
      _pickScratch.kind = "fx";
      _pickScratch.idx = fIdx;
      return _pickScratch;
    }
  }

  if (trHits.length > 0) {
    const tIdx = trHits[0].object.userData.trussIndex;
    if (Number.isInteger(tIdx)) {
      _pickScratch.kind = "truss";
      _pickScratch.idx = tIdx;
      return _pickScratch;
    }
  }

  // Thumb-friendly screen-space proximity fallback for small fixture meshes (6-inch phone screens)
  if (_hudProjVec && state.fx && state.fx.length) {
    let bestFx = -1;
    let bestPxDist = 34;
    for (let i = 0; i < state.fx.length; i++) {
      const f = state.fx[i];
      if (!f) continue;
      _hudProjVec.set(f.x, f.y, f.z).project(camera);
      if (_hudProjVec.z < -1 || _hudProjVec.z > 1) continue;
      const sx = (_hudProjVec.x * 0.5 + 0.5) * rect.width;
      const sy = (-_hudProjVec.y * 0.5 + 0.5) * rect.height;
      const d = Math.hypot(sx - relX, sy - relY);
      if (d < bestPxDist) {
        bestPxDist = d;
        bestFx = i;
      }
    }
    if (bestFx >= 0) {
      _pickScratch.kind = "fx";
      _pickScratch.idx = bestFx;
      return _pickScratch;
    }
  }

  return null;
}

function _formatEdit3DAxisSigned(v) {
  const n = Number(v) || 0;
  if (Math.abs(n) < 0.005) return "0.00";
  return n > 0 ? ("+" + n.toFixed(2)) : n.toFixed(2);
}

function updateEdit3DDragHud() {
  const hud = $("#edit3dDragHud");
  if (!hud) return;
  const st = _edit3dDragState;
  const showActive = stageMode === "edit" && (st.active || st.hudManualActive);
  if (!showActive) {
    if (!hud.classList.contains("hidden")) hud.classList.add("hidden");
    return;
  }

  const kind = st.active ? st.kind : st.hudManualKind;
  const idx = st.active ? st.idx : st.hudManualIdx;
  const axisMode = st.active ? st.axisMode : st.hudManualAxis;

  let wx = 0, wy = 0, wz = 0, headOff = 0.45, titleStr = "", magStr = "";
  if (kind === "fx") {
    const f = state.fx && state.fx[idx];
    if (!f) { hud.classList.add("hidden"); return; }
    wx = Number(f.x) || 0;
    wy = Number(f.y) || 0;
    wz = Number(f.z) || 0;
    headOff = f.mount === "standing" ? 0.55 : 0.44;
    const shortType = (TYPE_META[f.type] && TYPE_META[f.type].short) || "L";
    titleStr = `L${idx + 1}·${shortType}`;
    if (st.active && st.magnetActive && st.magnetLabel) {
      magStr = `🧲 ${st.magnetLabel}`;
    }
  } else if (kind === "truss") {
    const tr = state.stage && state.stage.trusses && state.stage.trusses[idx];
    if (!tr) { hud.classList.add("hidden"); return; }
    wx = Number(tr.x) || 0;
    wy = Number(tr.y) || 0;
    wz = Number(tr.z) || 0;
    headOff = tr.shape === "tower" ? Math.min(2.2, (Number(tr.len) || 4) * 0.55) : 0.48;
    titleStr = `T${idx + 1}·${EDIT3D_TRUSS_SHAPE_SHORT[tr.shape] || tr.shape || "Truss"}`;
  } else {
    hud.classList.add("hidden");
    return;
  }

  if (hud.classList.contains("hidden")) hud.classList.remove("hidden");
  hud.classList.toggle("is-magnet", !!magStr);
  hud.classList.toggle("is-axis-y", axisMode === "y");

  const dirX = wx < -0.005 ? "Kiri" : (wx > 0.005 ? "Kanan" : "Tengah");
  const dirZ = wz < -0.005 ? "Blkg" : (wz > 0.005 ? "Depan" : "Tengah");
  const xTxt = `↔ X ${_formatEdit3DAxisSigned(wx)}m (${dirX})`;
  const yTxt = `↕ Y ${wy.toFixed(2)}m (Tinggi)`;
  const zTxt = `⇕ Z ${_formatEdit3DAxisSigned(wz)}m (${dirZ})`;

  const elTitle = $("#e3dHudTitleTxt");
  const elMag = $("#e3dHudMag");
  const elX = $("#e3dHudX");
  const elY = $("#e3dHudY");
  const elZ = $("#e3dHudZ");

  if (elTitle && st.lastHudTitle !== titleStr) { st.lastHudTitle = titleStr; elTitle.textContent = titleStr; }
  if (elMag && st.lastHudMag !== magStr) {
    st.lastHudMag = magStr;
    elMag.textContent = magStr;
    elMag.classList.toggle("hidden", !magStr);
  }
  if (elX) {
    if (st.lastHudX !== xTxt) { st.lastHudX = xTxt; elX.textContent = xTxt; }
    elX.classList.toggle("is-active", axisMode === "xz" || axisMode === "x");
  }
  if (elY) {
    if (st.lastHudY !== yTxt) { st.lastHudY = yTxt; elY.textContent = yTxt; }
    elY.classList.toggle("is-active", axisMode === "y");
  }
  if (elZ) {
    if (st.lastHudZ !== zTxt) { st.lastHudZ = zTxt; elZ.textContent = zTxt; }
    elZ.classList.toggle("is-active", axisMode === "xz" || axisMode === "z");
  }

  // Zero-allocation 3D -> 2D screen projection with viewport & thumb clearance clamp
  const canvas = $("#stageCanvas");
  const canvasW = (canvas && canvas.clientWidth) || window.innerWidth || 390;
  const canvasH = (canvas && canvas.clientHeight) || window.innerHeight || 680;
  const topBar = $(".s3d-edit-top");
  const topSafe = ((topBar && topBar.offsetHeight) || 72) + 8;
  const drawer = $("#e3dDrawer");
  const isLand = typeof isLandscapeEditSplit === "function" && isLandscapeEditSplit();
  const drawerBottomH = (!isLand && drawer && !edit3dDrawerFolded) ? (drawer.offsetHeight || 0) : 0;
  const hudW = hud.offsetWidth || 196;
  const hudH = hud.offsetHeight || 72;

  let sx = canvasW * 0.5;
  let sy = topSafe + hudH + 42;
  if (hasWebGL && camera && _hudProjVec) {
    _hudProjVec.set(wx, wy + headOff, wz).project(camera);
    if (Number.isFinite(_hudProjVec.x) && Number.isFinite(_hudProjVec.y) && _hudProjVec.z >= -1 && _hudProjVec.z <= 1.2) {
      sx = (_hudProjVec.x * 0.5 + 0.5) * canvasW;
      sy = (-_hudProjVec.y * 0.5 + 0.5) * canvasH;
    }
  }

  const maxX = Math.max(8, canvasW - hudW - 8);
  const maxY = Math.max(topSafe, canvasH - drawerBottomH - hudH - 10);
  const px = Math.round(clamp(sx - hudW * 0.5, 8, maxX));
  const py = Math.round(clamp(sy - hudH - 40, topSafe, maxY));
  const trStr = `translate3d(${px}px,${py}px,0)`;
  if (st.lastHudTransform !== trStr) {
    st.lastHudTransform = trStr;
    hud.style.transform = trStr;
  }
}

function showEdit3DManualHud(kind, idx, axis = "xz", autoHideMs = 0) {
  if (stageMode !== "edit") return;
  const st = _edit3dDragState;
  if (st.hudHideTimer) { clearTimeout(st.hudHideTimer); st.hudHideTimer = null; }
  st.hudManualActive = true;
  st.hudManualKind = kind;
  st.hudManualIdx = idx;
  st.hudManualAxis = axis || "xz";
  updateEdit3DDragHud();
  if (autoHideMs > 0) {
    st.hudHideTimer = setTimeout(() => {
      st.hudHideTimer = null;
      st.hudManualActive = false;
      if (!st.active) updateEdit3DDragHud();
    }, autoHideMs);
  }
}

function hideEdit3DDragHud(delayMs = 0) {
  const st = _edit3dDragState;
  if (st.hudHideTimer) { clearTimeout(st.hudHideTimer); st.hudHideTimer = null; }
  if (delayMs > 0) {
    st.hudHideTimer = setTimeout(() => {
      st.hudHideTimer = null;
      st.hudManualActive = false;
      if (!st.active) updateEdit3DDragHud();
    }, delayMs);
    return;
  }
  st.hudManualActive = false;
  st.lastHudTransform = "";
  st.lastHudTitle = "";
  st.lastHudMag = "";
  st.lastHudX = "";
  st.lastHudY = "";
  st.lastHudZ = "";
  const hud = $("#edit3dDragHud");
  if (hud) hud.classList.add("hidden");
}

function beginEdit3DDrag(e, pick, rect) {
  if (!pick || stageMode !== "edit") return false;
  if (typeof liveLocked !== "undefined" && liveLocked) return false;
  _ensureEdit3DDragMath();
  if (!_dragPlane || !camera || !_raycaster) return false;

  const kind = pick.kind;
  const idx = pick.idx;
  let objX = 0, objY = 0, objZ = 0;

  if (kind === "fx") {
    const f = state.fx && state.fx[idx];
    if (!f) return false;
    objX = Number(f.x) || 0;
    objY = Number(f.y) || 0;
    objZ = Number(f.z) || 0;
    // Sync fixture selection & drawer tab 1x on pointerdown only
    const needSelSync = !sel.has(idx) || sel.size > 1;
    const needTabSync = edit3dTab !== "lamps";
    if (needSelSync) {
      sel = new Set([idx]);
      renderedFaderMode = "";
      if (typeof syncSelectionUI === "function") syncSelectionUI();
    }
    if (needTabSync) {
      edit3dTab = "lamps";
      if (typeof syncEdit3DTabButtons === "function") syncEdit3DTabButtons();
    }
    if ((needSelSync || needTabSync) && typeof renderEdit3DDrawerBody === "function") {
      renderEdit3DDrawerBody();
    }
  } else if (kind === "truss") {
    const tr = state.stage && state.stage.trusses && state.stage.trusses[idx];
    if (!tr) return false;
    objX = Number(tr.x) || 0;
    objY = Number(tr.y) || 0;
    objZ = Number(tr.z) || 0;
    const needTrSync = edit3dSelectedTrussIdx !== idx || edit3dTab !== "truss";
    if (needTrSync) {
      edit3dSelectedTrussIdx = idx;
      edit3dTab = "truss";
      rebuildStageEnvironment();
      if (typeof syncEdit3DTabButtons === "function") syncEdit3DTabButtons();
      if (typeof renderEdit3DDrawerBody === "function") renderEdit3DDrawerBody();
    }
  } else {
    return false;
  }

  const axisMode = edit3dGestureMode === "y" ? "y" : "xz";
  _dragObjOrig.set(objX, objY, objZ);
  if (axisMode === "xz") {
    _dragNormal.set(0, 1, 0);
  } else {
    camera.getWorldDirection(_dragNormal);
    _dragNormal.y = 0;
    if (_dragNormal.lengthSq() < 1e-4) _dragNormal.set(0, 0, 1);
    else _dragNormal.normalize();
  }
  _dragPlane.setFromNormalAndCoplanarPoint(_dragNormal, _dragObjOrig);

  // Compute initial grab offset so object NEVER jumps on touch start
  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -(((e.clientY - rect.top) / rect.height) * 2 - 1)
  );
  _raycaster.setFromCamera(_ndc, camera);
  if (_raycaster.ray.intersectPlane(_dragPlane, _dragStartPt)) {
    _dragGrabOff.subVectors(_dragObjOrig, _dragStartPt);
  } else {
    _dragGrabOff.set(0, 0, 0);
  }

  getEdit3DDragBounds(kind, _dragBounds);
  const st = _edit3dDragState;
  if (st.hudHideTimer) { clearTimeout(st.hudHideTimer); st.hudHideTimer = null; }
  st.active = true;
  st.pointerId = e.pointerId;
  st.kind = kind;
  st.idx = idx;
  st.axisMode = axisMode;
  st.startX = objX;
  st.startY = objY;
  st.startZ = objZ;
  st.startMount = (kind === "fx" && state.fx && state.fx[idx]) ? (state.fx[idx].mount || "hanging") : "hanging";
  st.moved = false;
  st.undoPushed = false;
  st.magnetActive = false;
  st.magnetTrussIdx = -1;
  st.magnetU = 0;
  st.magnetLabel = "";
  st.hudManualActive = false;

  updateEdit3DDragHud();
  return true;
}

function moveEdit3DDrag(e, rect) {
  const st = _edit3dDragState;
  if (!st.active || e.pointerId !== st.pointerId || !rect || rect.width <= 0 || rect.height <= 0) return false;
  if (!camera || !_raycaster || !_dragPlane) return false;

  _ndc.set(
    ((e.clientX - rect.left) / rect.width) * 2 - 1,
    -(((e.clientY - rect.top) / rect.height) * 2 - 1)
  );
  _raycaster.setFromCamera(_ndc, camera);

  // Guard near-parallel rays on horizontal XZ plane so coordinates never shoot to infinity
  if (st.axisMode === "xz" && Math.abs(_raycaster.ray.direction.y) < 0.045) return true;
  if (!_raycaster.ray.intersectPlane(_dragPlane, _dragCurPt)) return true;

  let rawX = st.axisMode === "xz" ? (_dragCurPt.x + _dragGrabOff.x) : st.startX;
  let rawY = st.axisMode === "y"  ? (_dragCurPt.y + _dragGrabOff.y) : st.startY;
  let rawZ = st.axisMode === "xz" ? (_dragCurPt.z + _dragGrabOff.z) : st.startZ;

  rawX = clamp(rawX, _dragBounds.xMin, _dragBounds.xMax);
  rawY = clamp(rawY, _dragBounds.yMin, _dragBounds.yMax);
  rawZ = clamp(rawZ, _dragBounds.zMin, _dragBounds.zMax);

  let nextX = edit3dSnap ? (Math.round(rawX * 4) / 4) : (Math.round(rawX * 100) / 100);
  let nextY = edit3dSnap ? (Math.round(rawY * 4) / 4) : (Math.round(rawY * 100) / 100);
  let nextZ = edit3dSnap ? (Math.round(rawZ * 4) / 4) : (Math.round(rawZ * 100) / 100);

  if (st.kind === "fx") {
    const f = state.fx && state.fx[st.idx];
    if (!f) return true;
    let nextMount = f.mount || "hanging";

    // Magnet Auto-Snap Truss with Hysteresis (attach <= 0.48m, detach > 0.62m; 0 allocations!)
    let snappedToTruss = false;
    if (edit3dSnap) {
      const mag = findNearestTrussSnap(rawX, rawY, rawZ, _magBestOut);
      const thresh = st.magnetActive ? EDIT3D_MAGNET_DETACH_DIST : EDIT3D_MAGNET_ATTACH_DIST;
      if (mag.found && mag.dist <= thresh) {
        snappedToTruss = true;
        st.magnetActive = true;
        st.magnetTrussIdx = mag.trussIdx;
        st.magnetU = mag.u;
        st.magnetLabel = `T${mag.trussIdx + 1}·${EDIT3D_TRUSS_SHAPE_SHORT[mag.shape] || mag.shape}`;
        nextX = clamp(mag.x, _dragBounds.xMin, _dragBounds.xMax);
        nextZ = clamp(mag.z, _dragBounds.zMin, _dragBounds.zMax);
        const lowFloorCut = _dragBounds.deckH + 1.05;
        if (mag.shape === "tower") {
          if (mag.u >= 0.85 || mag.y <= lowFloorCut) {
            nextMount = "standing";
            nextY = clamp(Math.round((mag.y + 0.08) * 100) / 100, _dragBounds.yMin, _dragBounds.yMax);
          } else {
            nextMount = "hanging";
            nextY = clamp(Math.round((mag.y - 0.14) * 100) / 100, _dragBounds.yMin, _dragBounds.yMax);
          }
        } else if (mag.y >= Math.max(1.6, _dragBounds.deckH + 1.2)) {
          nextMount = "hanging";
          nextY = clamp(Math.round(Math.max(0.25, mag.y - 0.16) * 100) / 100, _dragBounds.yMin, _dragBounds.yMax);
        } else {
          nextMount = "standing";
          nextY = clamp(Math.round((mag.y + 0.08) * 100) / 100, _dragBounds.yMin, _dragBounds.yMax);
        }
      }
    }
    if (!snappedToTruss) {
      st.magnetActive = false;
      st.magnetTrussIdx = -1;
      st.magnetU = 0;
      st.magnetLabel = "";
      nextX = clamp(nextX, _dragBounds.xMin, _dragBounds.xMax);
      nextY = clamp(nextY, _dragBounds.yMin, _dragBounds.yMax);
      nextZ = clamp(nextZ, _dragBounds.zMin, _dragBounds.zMax);
    }

    if (f.x !== nextX || f.y !== nextY || f.z !== nextZ || f.mount !== nextMount) {
      if (!st.undoPushed) {
        if (typeof pushEdit3DUndoCheckpoint === "function") pushEdit3DUndoCheckpoint();
        st.undoPushed = true;
      }
      f.x = nextX;
      f.y = nextY;
      f.z = nextZ;
      f.mount = nextMount;
      st.moved = true;
      const o = fixtureObjs[st.idx];
      if (o && o.g) o.g.position.set(f.x, f.y, f.z);
    }
    if (typeof syncEdit3DLiveSlidersInPlace === "function") syncEdit3DLiveSlidersInPlace("fx", st.idx);
  } else if (st.kind === "truss") {
    const tr = state.stage && state.stage.trusses && state.stage.trusses[st.idx];
    if (!tr) return true;
    nextX = clamp(nextX, _dragBounds.xMin, _dragBounds.xMax);
    nextY = clamp(nextY, _dragBounds.yMin, _dragBounds.yMax);
    nextZ = clamp(nextZ, _dragBounds.zMin, _dragBounds.zMax);
    if (tr.x !== nextX || tr.y !== nextY || tr.z !== nextZ) {
      if (!st.undoPushed) {
        if (typeof pushEdit3DUndoCheckpoint === "function") pushEdit3DUndoCheckpoint();
        st.undoPushed = true;
      }
      tr.x = nextX;
      tr.y = nextY;
      tr.z = nextZ;
      st.moved = true;
      const trGrp = trussGroups[st.idx];
      if (trGrp) trGrp.position.set(tr.x - st.startX, tr.y - st.startY, tr.z - st.startZ);
    }
    if (typeof syncEdit3DLiveSlidersInPlace === "function") syncEdit3DLiveSlidersInPlace("truss", st.idx);
  }

  updateEdit3DDragHud();
  return true;
}

function finishEdit3DDrag(commit = true) {
  const st = _edit3dDragState;
  if (!st.active) return;
  const wasMoved = st.moved;
  const wasKind = st.kind;
  const wasIdx = st.idx;
  st.active = false;
  st.pointerId = -1;
  st.moved = false;
  st.undoPushed = false;
  st.magnetActive = false;
  st.magnetTrussIdx = -1;
  st.magnetLabel = "";

  if (wasMoved && wasKind === "truss") {
    if (commit && stageMode === "edit") rebuildStageEnvironment();
    else if (trussGroups[wasIdx]) trussGroups[wasIdx].position.set(0, 0, 0);
  }
  if (commit && wasMoved) {
    if (typeof invalidateLayout2dCache === "function") invalidateLayout2dCache();
    if (typeof markPixelMapUvDirty === "function") markPixelMapUvDirty();
    if (typeof refreshFixture3DLabels === "function") refreshFixture3DLabels();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
    if (typeof markDmxDirty === "function") markDmxDirty();
  }
  hideEdit3DDragHud(commit && wasMoved ? 320 : 0);
}

function cancelEdit3DDragIfActive() {
  if (_edit3dDragState.active) finishEdit3DDrag(false);
  hideEdit3DDragHud(0);
}

/* ============================================================================
   CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, DIRECT 3D DRAG, PICK & AIM)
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
      // Direct Touch Drag 3D in Studio Edit 3D when gesture mode is XZ or Y
      if (stageMode === "edit" && (edit3dGestureMode === "xz" || edit3dGestureMode === "y")) {
        const rect = canvas.getBoundingClientRect();
        const pick = pickEdit3DDraggable(e.clientX, e.clientY, rect);
        if (pick && beginEdit3DDrag(e, pick, rect)) {
          e.preventDefault();
        }
      }
    }
    if (pointers.size === 2) {
      // 2-finger pinch zoom / pan ALWAYS takes priority cleanly
      if (_edit3dDragState.active) finishEdit3DDrag(true);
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
  }, { passive: false });

  canvas.addEventListener("pointermove", (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev[0];
    const dy = e.clientY - prev[1];
    movedDist += Math.abs(dx) + Math.abs(dy);

    if (pointers.size === 1 && _edit3dDragState.active && e.pointerId === _edit3dDragState.pointerId) {
      e.preventDefault();
      moveEdit3DDrag(e, canvas.getBoundingClientRect());
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      return;
    }

    if (pointers.size === 1) {
      // Smart fallback: orbit camera normally when touching empty space or in Orbit mode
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
  }, { passive: false });

  const endPointer = (e) => {
    const wasDraggingThis = _edit3dDragState.active && e.pointerId === _edit3dDragState.pointerId;
    if (wasDraggingThis) {
      finishEdit3DDrag(e.type === "pointerup" || _edit3dDragState.moved);
    } else if (pointers.size === 1 && !hadMultiTouch && movedDist < 9 && e.type === "pointerup") {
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

  window.addEventListener("blur", () => {
    pointers.clear();
    prevPinchDist = 0;
    prevPinchCenter = null;
    if (_edit3dDragState.active) finishEdit3DDrag(true);
  });

  canvas.addEventListener("wheel", (e) => {
    e.preventDefault();
    cam.targetR = clamp(cam.targetR * (1 + e.deltaY * 0.001), 2.5, 42);
  }, { passive: false });
}

function getAimBoxDims(st, floorBaseY = 0, out = _aimBoxScratch) {
  const s = st || state.stage || {};
  const W = Number(s.width) || 10;
  const D = Number(s.depth) || 8;
  const H = Number(s.trussH) || 5.5;
  const deckH = clamp(Number(s.deckH) || 0, 0, 1.5);
  const halfW = W * 0.5;
  const halfD = D * 0.5;
  const cwExtra = s.catwalk ? getCatwalkDims(s).cwLen : 0;
  const enc = getEnclosureDims(s);

  let xMin, xMax, zMin, zMax, yMax;
  if (enc.enabled) {
    xMin = enc.xMin;
    xMax = enc.xMax;
    zMin = enc.zMin;
    zMax = enc.zMax;
    yMax = enc.roomH;
  } else {
    const sidePad = clamp(W * 0.35, 2.5, 6.0);
    const backPad = clamp(D * 0.35, 2.0, 5.5);
    const frontPad = clamp(D * 0.55, 3.0, 7.5);
    const roofPad = clamp(H * 0.45, 2.0, 5.0);
    xMin = -(halfW + sidePad);
    xMax = halfW + sidePad;
    zMin = (s.backdrop && s.backdrop !== "none") ? (-halfD + 0.16) : -(halfD + backPad);
    zMax = halfD + cwExtra + frontPad;
    yMax = Math.max(H + roofPad, floorBaseY + 2.5);
  }
  const yMin = Math.min(floorBaseY, yMax - 0.5);

  out.xMin = xMin;
  out.xMax = xMax;
  out.yMin = yMin;
  out.yMax = yMax;
  out.zMin = zMin;
  out.zMax = zMax;
  out.deckH = deckH;
  out.halfW = halfW;
  out.halfD = halfD;
  out.cwExtra = cwExtra;
  return out;
}

function _isPointOverStageDeck(st, x, z, halfW, halfD) {
  if (Math.abs(x) <= halfW && Math.abs(z) <= halfD) return true;
  if (st && st.catwalk) {
    const { cwLen, cwW } = getCatwalkDims(st);
    if (Math.abs(x) <= cwW * 0.5 && z >= halfD && z <= halfD + cwLen) return true;
  }
  return false;
}

function intersectAimBox6Sided(ray, st, floorBaseY = 0, surfaceMode = "auto", out = _aimRayOut) {
  const box = getAimBoxDims(st, floorBaseY, _aimBoxScratch);
  const ox = ray.origin.x, oy = ray.origin.y, oz = ray.origin.z;
  const dx = ray.direction.x, dy = ray.direction.y, dz = ray.direction.z;
  const EPS = 1e-6;

  out.hit = false;
  out.onDeck = false;
  out.clampedFallback = false;

  // Mode Preset "Depan": bidang vertikal udara di depan panggung/penonton agar FOH bisa bidik crowd air tanpa putar kamera
  if (surfaceMode === "front" && Math.abs(dz) > 0.12) {
    const zFront = Math.min(box.zMax, box.halfD + box.cwExtra + clamp((st.depth || 8) * 0.32, 2.0, 3.8));
    const tF = (zFront - oz) / dz;
    if (tF > 0.05) {
      const yFloorFront = Math.max(1.2, box.yMin);
      out.hit = true;
      out.x = clamp(ox + dx * tF, box.xMin, box.xMax);
      out.y = clamp(oy + dy * tF, yFloorFront, box.yMax);
      out.z = zFront;
      out.nx = 0; out.ny = 0; out.nz = dz < 0 ? 1 : -1;
      out.surface = "front";
      out.label = "Depan";
      out.onDeck = false;
      return out;
    }
  }

  // Analytical Kay-Kajiya Slab Ray-AABB Intersection (Exit-Face Only: tExit otomatis menembus sisi dekat kamera!)
  let tEnter = -Infinity;
  let tExit = Infinity;
  let exitAxis = 1;
  let exitSign = -1;
  let missed = false;

  // X slab
  if (Math.abs(dx) < EPS) {
    if (ox < box.xMin || ox > box.xMax) missed = true;
  } else {
    let t1 = (box.xMin - ox) / dx;
    let t2 = (box.xMax - ox) / dx;
    let sExit = 1;
    if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sExit = -1; }
    if (t1 > tEnter) tEnter = t1;
    if (t2 < tExit) { tExit = t2; exitAxis = 0; exitSign = sExit; }
  }

  // Y slab
  if (!missed) {
    if (Math.abs(dy) < EPS) {
      if (oy < box.yMin || oy > box.yMax) missed = true;
    } else {
      let t1 = (box.yMin - oy) / dy;
      let t2 = (box.yMax - oy) / dy;
      let sExit = 1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sExit = -1; }
      if (t1 > tEnter) tEnter = t1;
      if (t2 < tExit) { tExit = t2; exitAxis = 1; exitSign = sExit; }
    }
  }

  // Z slab
  if (!missed) {
    if (Math.abs(dz) < EPS) {
      if (oz < box.zMin || oz > box.zMax) missed = true;
    } else {
      let t1 = (box.zMin - oz) / dz;
      let t2 = (box.zMax - oz) / dz;
      let sExit = 1;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; sExit = -1; }
      if (t1 > tEnter) tEnter = t1;
      if (t2 < tExit) { tExit = t2; exitAxis = 2; exitSign = sExit; }
    }
  }

  const boxHit = (!missed && tExit > 0.05 && tExit >= tEnter - 1e-4);

  // Prioritas 1: Permukaan Deck / Catwalk saat ray mengarah ke bawah (agar tap di atas deck tidak tenggelam ke lantai y=0)
  if (box.deckH > 0.02 && dy < -1e-4) {
    const yDeck = floorBaseY + box.deckH;
    const tDeck = (yDeck - oy) / dy;
    if (tDeck > 0.05 && (!boxHit || tDeck <= tExit + 1e-3)) {
      const hx = ox + dx * tDeck;
      const hz = oz + dz * tDeck;
      if (_isPointOverStageDeck(st, hx, hz, box.halfW, box.halfD)) {
        out.hit = true;
        out.x = hx;
        out.y = yDeck;
        out.z = hz;
        out.nx = 0; out.ny = 1; out.nz = 0;
        out.surface = "floor";
        out.label = "Deck";
        out.onDeck = true;
        return out;
      }
    }
  }

  // Prioritas 2: Anti-Paralaks Kamera Samping (Smp) khusus ruang udara (exitAxis !== 1, sehingga tap lantai/deck/atap selalu mendarat di X aslinya!)
  // Transisi mulus (smoothstep) antara 0°..21° dari Smp agar geser kamera ~15-20° tidak pernah lompat patah.
  if (boxHit && exitAxis !== 1 && typeof cam === "object" && Math.abs(dx) > 0.35) {
    const absCos = Math.abs(Math.cos(cam.th));
    if (absCos < 0.36) {
      const tCtr = (0 - ox) / dx;
      if (tCtr > 0.05 && tCtr < tExit) {
        const cy = oy + dy * tCtr;
        const cz = oz + dz * tCtr;
        if (cy > box.yMin + 0.15 && cy < box.yMax - 0.15 && cz >= box.zMin - 1e-3 && cz <= box.zMax + 1e-3) {
          const u = clamp((absCos - 0.10) / (0.36 - 0.10), 0, 1);
          const blendW = 1 - (u * u * (3 - 2 * u)); // 1.0 saat tepat Smp (<=5.7°), melandai halus ke 0.0 pada ~21°
          const tBlend = tExit + (tCtr - tExit) * blendW;
          out.hit = true;
          out.x = clamp(ox + dx * tBlend, box.xMin, box.xMax);
          out.y = clamp(oy + dy * tBlend, box.yMin, box.yMax);
          out.z = clamp(oz + dz * tBlend, box.zMin, box.zMax);
          if (blendW >= 0.5) {
            out.nx = ox > 0 ? 1 : -1; out.ny = 0; out.nz = 0;
            out.surface = "center";
            out.label = "Tengah";
          } else if (exitAxis === 2 && exitSign < 0) {
            out.nx = 0; out.ny = 0; out.nz = 1; out.surface = "back"; out.label = "Belakang";
          } else if (exitAxis === 2 && exitSign > 0) {
            out.nx = 0; out.ny = 0; out.nz = -1; out.surface = "front"; out.label = "Depan";
          } else {
            out.nx = exitSign < 0 ? 1 : -1; out.ny = 0; out.nz = 0; out.surface = "side"; out.label = "Samping";
          }
          out.onDeck = _isPointOverStageDeck(st, out.x, out.z, box.halfW, box.halfD);
          return out;
        }
      }
    }
  }

  // Prioritas 3: Exact Exit-Face Hit pada 1 dari 6 sisi kotak
  if (boxHit) {
    out.hit = true;
    out.x = clamp(ox + dx * tExit, box.xMin, box.xMax);
    out.y = clamp(oy + dy * tExit, box.yMin, box.yMax);
    out.z = clamp(oz + dz * tExit, box.zMin, box.zMax);
    if (exitAxis === 1 && exitSign < 0) {
      out.nx = 0; out.ny = 1; out.nz = 0; out.surface = "floor"; out.label = "Lantai";
    } else if (exitAxis === 1 && exitSign > 0) {
      out.nx = 0; out.ny = -1; out.nz = 0; out.surface = "ceiling"; out.label = "Atap";
    } else if (exitAxis === 2 && exitSign < 0) {
      out.nx = 0; out.ny = 0; out.nz = 1; out.surface = "back"; out.label = "Belakang";
    } else if (exitAxis === 2 && exitSign > 0) {
      out.nx = 0; out.ny = 0; out.nz = -1; out.surface = "front"; out.label = "Depan";
    } else if (exitAxis === 0 && exitSign < 0) {
      out.nx = 1; out.ny = 0; out.nz = 0; out.surface = "side"; out.label = "Samping";
    } else {
      out.nx = -1; out.ny = 0; out.nz = 0; out.surface = "side"; out.label = "Samping";
    }
    out.onDeck = _isPointOverStageDeck(st, out.x, out.z, box.halfW, box.halfD);
    return out;
  }

  // Prioritas 4: Fallback Anti Dead-Tap (jika ray dari kamera luar melewati tepi luar kotak / langit ekstrem)
  const cx = (box.xMin + box.xMax) * 0.5;
  const cy = (box.yMin + box.yMax) * 0.5;
  const cz = (box.zMin + box.zMax) * 0.5;
  let tFb = Math.max(0.25, (cx - ox) * dx + (cy - oy) * dy + (cz - oz) * dz);
  if (dy > 0.08 && oy < box.yMax) {
    const tCeil = (box.yMax - oy) / dy;
    if (tCeil > 0.1) tFb = tCeil;
  } else if (dy < -0.08 && oy > box.yMin) {
    const tFlr = (box.yMin - oy) / dy;
    if (tFlr > 0.1) tFb = tFlr;
  }
  const rx = ox + dx * tFb;
  const ry = oy + dy * tFb;
  const rz = oz + dz * tFb;
  out.hit = true;
  out.clampedFallback = true;
  out.x = clamp(rx, box.xMin, box.xMax);
  out.y = clamp(ry, box.yMin, box.yMax);
  out.z = clamp(rz, box.zMin, box.zMax);
  if (out.y >= box.yMax - 0.02) {
    out.nx = 0; out.ny = -1; out.nz = 0; out.surface = "ceiling"; out.label = "Atap";
  } else if (out.y <= box.yMin + 0.02) {
    out.nx = 0; out.ny = 1; out.nz = 0; out.surface = "floor"; out.label = "Lantai";
  } else if (out.z <= box.zMin + 0.02) {
    out.nx = 0; out.ny = 0; out.nz = 1; out.surface = "back"; out.label = "Belakang";
  } else if (out.z >= box.zMax - 0.02) {
    out.nx = 0; out.ny = 0; out.nz = -1; out.surface = "front"; out.label = "Depan";
  } else {
    out.nx = out.x <= box.xMin + 0.02 ? 1 : -1; out.ny = 0; out.nz = 0; out.surface = "side"; out.label = "Samping";
  }
  out.onDeck = _isPointOverStageDeck(st, out.x, out.z, box.halfW, box.halfD);
  return out;
}

function _isBeamAimClamped(f, tx, ty, tz) {
  if (!f || f.type !== "beam") return false;
  const standing = f.mount === "standing";
  const vx = tx - f.x;
  const vy = ty - (f.y + (standing ? 0.295 : -0.295));
  const vz = tz - f.z;
  const len = Math.hypot(vx, vy, vz);
  if (len < 1e-4) return false;
  const yawRad = (f.baseYaw || 0) * DEG2RAD;
  const cy = Math.cos(-yawRad), sy = Math.sin(-yawRad);
  const dx = vx / len, dy = vy / len, dz = vz / len;
  let lx = dx * cy + dz * sy;
  let ly = dy;
  let lz = -dx * sy + dz * cy;
  if (standing) { lx = -lx; ly = -ly; }
  const panRange = Math.max(180, Number(f.panRange) || 540);
  const tiltRange = Math.max(90, Number(f.tiltRange) || 270);
  const headYawEff = typeof getBeamHeadYawRad === "function" ? getBeamHeadYawRad(f) : ((f.headYaw || 0) * (standing ? -1 : 1) * DEG2RAD);
  const pAct = ((clamp(Number(f.pan ?? 127.5), 0, 255) / 255) - 0.5) * panRange * DEG2RAD + headYawEff;
  const tAct = ((clamp(Number(f.tilt ?? 108), 0, 255) / 255) - 0.5) * tiltRange * DEG2RAD;
  const ax = -Math.sin(tAct) * Math.sin(pAct);
  const ay = -Math.cos(tAct);
  const az = -Math.sin(tAct) * Math.cos(pAct);
  const dot = ax * lx + ay * ly + az * lz;
  return dot < 0.9945; // > ~6 derajat deviasi karena Pan/Tilt Limiter atau dead-zone mekanis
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

  // Mode Bidik Target 3D 6-Sisi (aktif eksklusif saat aimMode === true & di luar Studio Edit 3D)
  if (aimMode && stageMode !== "edit") {
    if (typeof guardLiveLocked === "function" && guardLiveLocked("Mode Bidik 3D")) return;

    // Smart Auto-Target: jika sel kosong sama sekali, otomatis pilih semua Beam agar langsung siap bidik
    let autoSelectedCount = 0;
    if (!sel || sel.size === 0) {
      const beams = typeof getBeamIndicesSorted === "function" ? getBeamIndicesSorted() : [];
      if (beams.length > 0) {
        beams.forEach((bi) => sel.add(bi));
        autoSelectedCount = beams.length;
      }
    }

    // Validasi target SEBELUM pushUndo() & stopPlayback() agar tidak memutus Cue/menumpuk Undo kosong!
    const aimTargets = [];
    const aimedBeams = [];
    sel.forEach((idx) => {
      const f = state.fx[idx];
      if (!f) return;
      if (f.type === "beam" || activeTab === "rig") {
        aimTargets.push(idx);
        if (f.type === "beam") aimedBeams.push(idx);
      }
    });

    if (aimTargets.length === 0) {
      showToast("Par/Strobe dikunci di tab Kontrol. Pindah ke tab Rig untuk mengubah sudut bracket fisiknya.", "warn");
      return;
    }

    const tapY = safeNum(state.tapAimY, 0, 4, 0);
    const st = state.stage;
    const deckH = clamp(Number(st.deckH) || 0, 0, 1.5);
    const surfMode = (typeof aimSurfaceMode === "string") ? aimSurfaceMode : "auto";
    const hitRes = intersectAimBox6Sided(_raycaster.ray, st, tapY, surfMode, _aimRayOut);

    if (hitRes && hitRes.hit) {
      const tx = hitRes.x;
      const targetY = hitRes.y;
      const tz = hitRes.z;
      const isBlind = !!(typeof faderBlind !== "undefined" && faderBlind);

      pushUndo();
      if (!isBlind) stopPlayback(false, false);

      let clippedCount = 0;
      for (let i = 0; i < aimTargets.length; i++) {
        const f = state.fx[aimTargets[i]];
        if (!f) continue;
        aimFixtureAtPoint(f, tx, targetY, tz);
        if (f.type === "beam" && _isBeamAimClamped(f, tx, targetY, tz)) clippedCount++;
      }

      if (aimedBeams.length > 0 && !isBlind) {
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

      if (typeof aimLastHitInfo === "object" && aimLastHitInfo) {
        aimLastHitInfo.valid = true;
        aimLastHitInfo.surface = hitRes.surface;
        aimLastHitInfo.label = hitRes.label;
        aimLastHitInfo.x = tx;
        aimLastHitInfo.y = targetY;
        aimLastHitInfo.z = tz;
      }

      if (aimReticleGroup) {
        const isDay = isStage3DDaylightActive();
        _appliedAimReticleDaylight = isDay;
        const mainHex = isDay ? 0xea580c : 0x38bdf8;
        const subHex = isDay ? 0xc2410c : 0x7dd3fc;
        aimReticleRing.material.color.setHex(mainHex);
        aimReticleStem.material.color.setHex(subHex);
        if (aimReticleFloorRing) aimReticleFloorRing.material.color.setHex(subHex);
        if (aimReticleCross) aimReticleCross.material.color.setHex(subHex);

        // Orientasikan cincin & crosshair menempel normal permukaan (0-GC)
        _vNorm.set(hitRes.nx, hitRes.ny, hitRes.nz).normalize();
        if (_vNorm.y < -0.999) _spotQuat.set(1, 0, 0, 0);
        else _spotQuat.setFromUnitVectors(_axisY, _vNorm);

        const stemBaseY = (deckH > 0.02 && hitRes.onDeck) ? deckH : 0;
        const off = 0.035;
        aimReticleGroup.position.set(tx, 0, tz);
        aimReticleRing.position.set(hitRes.nx * off, Math.max(off, targetY + hitRes.ny * off), hitRes.nz * off);
        aimReticleRing.quaternion.copy(_spotQuat);

        if (aimReticleCross) {
          aimReticleCross.position.copy(aimReticleRing.position);
          aimReticleCross.quaternion.copy(_spotQuat);
          aimReticleCross.visible = true;
        }

        const dropH = targetY - stemBaseY;
        const showPlumb = dropH > 0.12;
        aimReticleStem.visible = showPlumb;
        if (showPlumb) {
          aimReticleStem.position.set(0, stemBaseY, 0);
          aimReticleStem.scale.set(1, Math.max(0.01, dropH), 1);
        }
        if (aimReticleFloorRing) {
          aimReticleFloorRing.visible = showPlumb;
          aimReticleFloorRing.position.set(0, stemBaseY + 0.035, 0);
        }

        aimReticleAlpha = 1.0;
        aimReticleGroup.visible = true;
      }

      if (autoSelectedCount > 0) {
        if (typeof syncSelectionUI === "function") syncSelectionUI();
        showToast(`🎯 Auto-pilih semua Beam (${autoSelectedCount} unit).`, "info");
      } else if (clippedCount > 0) {
        showToast(`⚠ ${clippedCount} Beam tertahan batas Tilt / Limiter.`, "warn");
      }

      syncFadersAndRig();
      if (typeof syncAimPtBarUI === "function") syncAimPtBarUI();
      if (typeof syncActiveHoldStatusStrip === "function") syncActiveHoldStatusStrip();
      markDmxDirty();
      if (isBlind) {
        if (typeof syncBlindDirtyChips === "function") syncBlindDirtyChips();
        if (typeof syncBlindBarUI === "function") syncBlindBarUI();
      } else {
        persist();
      }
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
