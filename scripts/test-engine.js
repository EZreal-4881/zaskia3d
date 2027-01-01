#!/usr/bin/env node
"use strict";

/**
 * Zaskia3D — Zero-Dependency Automated Engine Test Suite
 * Uses only built-in Node.js modules (node:vm, node:assert/strict, node:fs, node:path).
 *
 * Loads core engine scripts in the exact <script> order declared in www/index.html
 * into an isolated vm.createContext() with minimal DOM/Browser mocks, then verifies
 * core hardware & playback safety guards documented in ZASKIA3D_CONTRACTS.md.
 */

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const { performance } = require("node:perf_hooks");

const ROOT_DIR = path.resolve(__dirname, "..");
const WWW_DIR = path.join(ROOT_DIR, "www");
const INDEX_HTML_PATH = path.join(WWW_DIR, "index.html");

// Core non-UI engine modules required to exercise State, Patterns, 6-Layer DMX,
// Cue Engine, Live Deck, Art-Net Single-Gate, Recipes, Phasers, Pixel Mapper & Scene Master.
const REQUIRED_ENGINE_SCRIPTS = [
  "js/01a-state-profiles.js",
  "js/01b-state-defaults.js",
  "js/01c-state-runtime.js",
  "js/01d-state-sanitizer.js",
  "js/02-patterns.js",
  "js/04-dmx-layers.js",
  "js/05-cue-engine.js",
  "js/06-live-deck.js",
  "js/10-rig-preset-io.js",
  "js/11-artnet-dmx.js",
  "js/17-recipes-layout2d.js",
  "js/18-phasers.js",
  "js/19-pixel-mapper.js",
  "js/20-scene-master.js"
];

/**
 * Extract local <script src="js/..."> entries from www/index.html in exact load order,
 * and verify that every required engine script is present in www/index.html.
 */
function resolveOrderedEngineScripts() {
  const html = fs.readFileSync(INDEX_HTML_PATH, "utf8");
  const scriptRegex = /<script\s+[^>]*src=["'](js\/[^"']+)["'][^>]*>\s*<\/script>/gi;
  const htmlOrder = [];
  let m;
  while ((m = scriptRegex.exec(html)) !== null) {
    htmlOrder.push(m[1]);
  }
  const requiredSet = new Set(REQUIRED_ENGINE_SCRIPTS);
  const ordered = htmlOrder.filter((src) => requiredSet.has(src));

  const missing = REQUIRED_ENGINE_SCRIPTS.filter((src) => !ordered.includes(src));
  if (missing.length > 0) {
    throw new Error(`Script tidak ditemukan di www/index.html: ${missing.join(", ")}`);
  }
  return ordered;
}

/**
 * Create a lightweight mock DOM element so any incidental DOM queries/mutations
 * inside core scripts never crash in headless Node.js.
 */
function createMockElement(tagName = "div") {
  const attrs = new Map();
  const classes = new Set();
  const children = [];
  const el = {
    tagName: String(tagName).toUpperCase(),
    nodeName: String(tagName).toUpperCase(),
    id: "",
    className: "",
    textContent: "",
    innerHTML: "",
    value: "",
    checked: false,
    disabled: false,
    width: 300,
    height: 150,
    style: {},
    dataset: {},
    children,
    parentNode: null,
    classList: {
      add(...cls) { cls.forEach((c) => classes.add(c)); },
      remove(...cls) { cls.forEach((c) => classes.delete(c)); },
      toggle(c, force) {
        if (force === true) { classes.add(c); return true; }
        if (force === false) { classes.delete(c); return false; }
        if (classes.has(c)) { classes.delete(c); return false; }
        classes.add(c);
        return true;
      },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs.set(String(k), String(v)); },
    getAttribute(k) { return attrs.has(String(k)) ? attrs.get(String(k)) : null; },
    removeAttribute(k) { attrs.delete(String(k)); },
    hasAttribute(k) { return attrs.has(String(k)); },
    appendChild(child) {
      if (child && typeof child === "object") {
        child.parentNode = el;
        children.push(child);
      }
      return child;
    },
    removeChild(child) {
      const idx = children.indexOf(child);
      if (idx >= 0) {
        children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    },
    remove() {
      if (el.parentNode && typeof el.parentNode.removeChild === "function") {
        el.parentNode.removeChild(el);
      }
    },
    get firstChild() { return children.length ? children[0] : null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    focus() {},
    blur() {},
    click() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40 }; },
    getContext() {
      return {
        clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, closePath() {},
        moveTo() {}, lineTo() {}, arc() {}, fill() {}, stroke() {}, save() {}, restore() {},
        translate() {}, rotate() {}, scale() {}, fillText() {}, measureText() { return { width: 0 }; },
        createLinearGradient() { return { addColorStop() {} }; },
        createRadialGradient() { return { addColorStop() {} }; },
        setLineDash() {},
        putImageData() {},
        getImageData() { return { data: new Uint8ClampedArray(4) }; }
      };
    }
  };
  return el;
}

/**
 * Create an isolated VM context with minimal browser/DOM mocks and tracked timers.
 */
function createEngineSandbox() {
  const store = new Map();
  const localStorage = {
    getItem(k) { return store.has(String(k)) ? store.get(String(k)) : null; },
    setItem(k, v) { store.set(String(k), String(v)); },
    removeItem(k) { store.delete(String(k)); },
    clear() { store.clear(); },
    key(i) { return Array.from(store.keys())[i] ?? null; },
    get length() { return store.size; }
  };

  class MockEvent {
    constructor(type, init = {}) {
      this.type = String(type);
      this.bubbles = !!init.bubbles;
      this.cancelable = !!init.cancelable;
      this.defaultPrevented = false;
    }
    preventDefault() { this.defaultPrevented = true; }
    stopPropagation() {}
  }

  class MockCustomEvent extends MockEvent {
    constructor(type, init = {}) {
      super(type, init);
      this.detail = init.detail !== undefined ? init.detail : null;
    }
  }

  class MockAudioContext {
    constructor() {
      this.state = "suspended";
      this.currentTime = 0;
      this.sampleRate = 48000;
      this.destination = {};
    }
    createGain() { return { gain: { value: 1 }, connect() {}, disconnect() {} }; }
    createAnalyser() {
      return {
        fftSize: 2048,
        frequencyBinCount: 1024,
        smoothingTimeConstant: 0.8,
        connect() {},
        disconnect() {},
        getByteFrequencyData(arr) { if (arr) arr.fill(0); },
        getByteTimeDomainData(arr) { if (arr) arr.fill(128); }
      };
    }
    createBiquadFilter() { return { type: "lowpass", frequency: { value: 1000 }, Q: { value: 1 }, gain: { value: 0 }, connect() {}, disconnect() {} }; }
    createMediaStreamSource() { return { connect() {}, disconnect() {} }; }
    resume() { this.state = "running"; return Promise.resolve(); }
    close() { this.state = "closed"; return Promise.resolve(); }
  }

  const documentMock = {
    body: createMockElement("body"),
    documentElement: createMockElement("html"),
    head: createMockElement("head"),
    hidden: false,
    visibilityState: "visible",
    getElementById() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    createElement(tag) { return createMockElement(tag); },
    createDocumentFragment() { return createMockElement("fragment"); },
    createTextNode(txt) { return { nodeType: 3, textContent: String(txt) }; },
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; }
  };

  // Track timers so leaked setTimeout/setInterval from scripts never hang Node exit.
  const activeTimeouts = new Set();
  const activeIntervals = new Set();
  let rafSeq = 0;

  const sandbox = {
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    RegExp,
    JSON,
    Error,
    TypeError,
    RangeError,
    Uint8Array,
    Uint8ClampedArray,
    Uint16Array,
    Uint32Array,
    Int8Array,
    Int16Array,
    Int32Array,
    Float32Array,
    Float64Array,
    ArrayBuffer,
    DataView,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    encodeURIComponent,
    decodeURIComponent,
    structuredClone: typeof structuredClone === "function" ? structuredClone : undefined,

    document: documentMock,
    localStorage,
    sessionStorage: localStorage,
    performance: { now: () => performance.now() },
    Event: MockEvent,
    CustomEvent: MockCustomEvent,
    AudioContext: MockAudioContext,
    webkitAudioContext: MockAudioContext,
    navigator: { userAgent: "Zaskia3D-TestEngine/Node", platform: "Linux", hardwareConcurrency: 4 },
    location: { href: "http://localhost/", protocol: "http:", hostname: "localhost", pathname: "/" },
    screen: { width: 1280, height: 720 },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() { return true; },
    matchMedia() { return { matches: false, addEventListener() {}, removeEventListener() {} }; },
    requestAnimationFrame() { return ++rafSeq; },
    cancelAnimationFrame() {},
    setTimeout(fn, ms, ...args) {
      const id = setTimeout(() => {
        activeTimeouts.delete(id);
        if (typeof fn === "function") fn(...args);
      }, ms);
      if (typeof id.unref === "function") id.unref();
      activeTimeouts.add(id);
      return id;
    },
    clearTimeout(id) {
      activeTimeouts.delete(id);
      clearTimeout(id);
    },
    setInterval(fn, ms, ...args) {
      const id = setInterval(() => {
        if (typeof fn === "function") fn(...args);
      }, ms);
      if (typeof id.unref === "function") id.unref();
      activeIntervals.add(id);
      return id;
    },
    clearInterval(id) {
      activeIntervals.delete(id);
      clearInterval(id);
    },

    // Minimal UI no-op stubs called directly by non-UI engine modules (e.g. 05-cue-engine.js)
    // when UI modules (12a..15e) are intentionally not mounted in headless engine tests.
    syncCueListRunningStates() {},
    syncCustomBoardActiveStates() {},
    syncActiveHoldStatusStrip() {},
    syncQuickDockUI() {},
    renderCueList() {},
    renderFaders() {},
    renderAll() {},
    updateLiveBadge() {},
    syncLiveDeckUI() {},
    syncPlaybackBtns() {},
    syncArtNetUI() {},
    syncDmxTable() {},
    update3DNow() {},
    rebuild3D() {},
    saveState() {}
  };

  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);

  function cleanupTimers() {
    for (const id of activeTimeouts) clearTimeout(id);
    for (const id of activeIntervals) clearInterval(id);
    activeTimeouts.clear();
    activeIntervals.clear();
  }

  return { ctx, sandbox, cleanupTimers };
}

/**
 * Load all ordered core engine scripts into the VM context.
 */
function bootEngine() {
  const orderedScripts = resolveOrderedEngineScripts();
  const { ctx, sandbox, cleanupTimers } = createEngineSandbox();

  for (const relPath of orderedScripts) {
    const absPath = path.join(WWW_DIR, relPath);
    const code = fs.readFileSync(absPath, "utf8");
    vm.runInContext(code, ctx, { filename: relPath });
  }

  const evalInEngine = (code) => vm.runInContext(code, ctx);
  return { ctx, sandbox, orderedScripts, evalInEngine, cleanupTimers };
}

/**
 * Reset engine state to a clean, deterministic fixture + cue bank setup before each test.
 */
function resetDeterministicRig(evalInEngine) {
  evalInEngine(`(() => {
    cueSlots = [];
    cueRunner = null;
    cueReleaseTransitions = [];
    _manualCueIds.clear();
    if (typeof _autoloadOwnersByTarget !== "undefined" && _autoloadOwnersByTarget.clear) {
      _autoloadOwnersByTarget.clear();
    }
    if (typeof _autoloadActiveChain !== "undefined" && _autoloadActiveChain.clear) {
      _autoloadActiveChain.clear();
    }
    if (typeof stopAllCues === "function") {
      // Keep clean state without triggering fade transitions
      cueSlots.length = 0;
      cueReleaseTransitions.length = 0;
    }

    blackout = false;
    masterDim = 100;
    faderBlind = false;
    blindBaseFx = null;
    liveLocked = false;
    if (typeof lockMode !== "undefined") lockMode = "off";
    if (typeof playbackAttrFilterBits !== "undefined") playbackAttrFilterBits = ATTR_BIT_ALL;
    if (typeof playbackStompBits !== "undefined") playbackStompBits = 0;
    if (typeof liveOverride !== "undefined" && liveOverride) {
      liveOverride.look = null;
      liveOverride.col = null;
      liveOverride.opt = null;
      liveOverride.beamCmd = null;
    }
    if (typeof liveImpact !== "undefined" && liveImpact) {
      for (const k of Object.keys(liveImpact)) {
        if (typeof liveImpact[k] === "boolean") liveImpact[k] = false;
      }
    }
    if (typeof flashState !== "undefined" && flashState) {
      for (const k of Object.keys(flashState)) flashState[k] = false;
    }
    if (typeof flashHoldUntilMs !== "undefined" && flashHoldUntilMs) {
      for (const k of Object.keys(flashHoldUntilMs)) flashHoldUntilMs[k] = 0;
    }
    if (typeof aiDropFlashUntilMs !== "undefined") aiDropFlashUntilMs = 0;
    if (typeof testRaw !== "undefined" && testRaw) {
      testRaw.active = false;
      testRaw.targetMode = "all";
      if (Array.isArray(testRaw.values)) testRaw.values.fill(0);
    }
    if (typeof dmxPark !== "undefined") {
      dmxPark = {};
    }
    if (typeof sceneMaster !== "undefined" && sceneMaster) {
      sceneMaster.armed = false;
    }

    activeNowMs = 1000;
    activeNowSec = 1.0;

    // 4 deterministic fixtures: 2 Beams (default Redsun 271 w/ lockDim255), 1 Par, 1 Strobe
    const f0 = makeDefaultFixture(0, { type: "beam" });
    const f1 = makeDefaultFixture(1, { type: "beam" });
    const f2 = makeDefaultFixture(2, { type: "par" });
    const f3 = makeDefaultFixture(3, { type: "strobe" });
    f0.addr = 1;
    f1.addr = 17;
    f2.addr = 33;
    f3.addr = 49;

    f0.dim = 40; f0.pan = 90; f0.tilt = 80; f0.col = 0; f0.reset = 0; f0.lamp = 0;
    f1.dim = 50; f1.pan = 110; f1.tilt = 95; f1.col = 0; f1.reset = 0; f1.lamp = 0;
    f2.dim = 60; f2.r = 20; f2.g = 30; f2.b = 40; f2.w = 0;
    f3.dim = 0;  f3.r = 0;  f3.g = 0;  f3.b = 0;  f3.w = 0;

    state.fx = [f0, f1, f2, f3];
    state.cueBanks = [{ id: "bank_test", name: "Test Bank", buttons: [] }];
    state.activeCueBankId = "bank_test";
    state.groupMasters = makeDefaultGroupMasters();
    if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
  })()`);
}

/**
 * Helper inside VM to create a dummy Cue button with custom step values and push it into state.cueBanks[0].
 */
function addDummyCue(evalInEngine, spec) {
  const json = JSON.stringify(spec);
  evalInEngine(`(() => {
    const spec = ${json};
    const stepState = state.fx.map((f) => Object.assign({}, makeFixtureState(f), spec.stepOverride || {}));
    const btn = {
      id: spec.id,
      name: spec.name || spec.id,
      target: spec.target || "all",
      priority: spec.priority || "ltp",
      pressMode: spec.pressMode || "toggle",
      curve: spec.curve || "snap",
      loop: spec.loop !== undefined ? !!spec.loop : true,
      offOnOverwrite: spec.offOnOverwrite !== undefined ? !!spec.offOnOverwrite : true,
      stomp: !!spec.stomp,
      mask: spec.mask || { pos: true, col: true, dim: true, opt: true, fx: true },
      steps: [{
        name: "Step 1",
        time: spec.time ?? 0,
        hold: spec.hold ?? 1,
        state: stepState
      }]
    };
    state.cueBanks[0].buttons.push(btn);
  })()`);
}

// ============================================================================
// TEST SUITE DEFINITION
// ============================================================================

async function main() {
  const suiteStartMs = performance.now();
  const results = [];
  let engine = null;

  async function runTest(name, fn) {
    const t0 = performance.now();
    try {
      await fn();
      const dt = performance.now() - t0;
      results.push({ name, pass: true, dtMs: dt });
      console.log(`  [PASS] ${name} (${dt.toFixed(1)} ms)`);
    } catch (err) {
      const dt = performance.now() - t0;
      results.push({ name, pass: false, dtMs: dt, err });
      console.error(`  [FAIL] ${name} (${dt.toFixed(1)} ms)`);
      console.error(`         ${err && err.stack ? err.stack.split("\n").slice(0, 4).join("\n         ") : err}`);
    }
  }

  console.log("=== Zaskia3D Automated Engine Test Suite (0-dependency node:vm) ===");

  // --------------------------------------------------------------------------
  // TEST 1: Boot engine & inisialisasi state fixture/cue dummy tanpa uncaught error
  // --------------------------------------------------------------------------
  await runTest("1. Boot engine & inisialisasi state fixture/cue dummy tanpa uncaught error", () => {
    engine = bootEngine();
    const { evalInEngine, orderedScripts } = engine;

    assert.equal(orderedScripts.length, REQUIRED_ENGINE_SCRIPTS.length);
    assert.ok(orderedScripts.indexOf("js/01a-state-profiles.js") < orderedScripts.indexOf("js/04-dmx-layers.js"));
    assert.ok(orderedScripts.indexOf("js/04-dmx-layers.js") < orderedScripts.indexOf("js/05-cue-engine.js"));

    resetDeterministicRig(evalInEngine);
    addDummyCue(evalInEngine, {
      id: "cue_boot",
      name: "Boot Check",
      stepOverride: { dim: 200, pan: 150, tilt: 120, r: 255, g: 128, b: 0 }
    });

    const summary = evalInEngine(`({
      fxLen: state.fx.length,
      fxTypes: state.fx.map((f) => f.type),
      bankLen: state.cueBanks.length,
      btnLen: state.cueBanks[0].buttons.length,
      hasStartCue: typeof startCueButton === "function",
      hasComputeEff: typeof computeEffectiveFixtureOutput === "function",
      hasMapDim: typeof mapBeamDimmerDmx === "function",
      hasAttrBitDim: typeof ATTR_BIT_DIM === "number" && ATTR_BIT_DIM > 0,
      hasManualSet: _manualCueIds instanceof Set,
      sanitizedOk: typeof sanitizeProjectData === "function" && Array.isArray(sanitizeProjectData(JSON.parse(JSON.stringify(state))).fx)
    })`);

    assert.equal(summary.fxLen, 4);
    assert.deepEqual(Array.from(summary.fxTypes), ["beam", "beam", "par", "strobe"]);
    assert.equal(summary.bankLen, 1);
    assert.equal(summary.btnLen, 1);
    assert.equal(summary.hasStartCue, true);
    assert.equal(summary.hasComputeEff, true);
    assert.equal(summary.hasMapDim, true);
    assert.equal(summary.hasAttrBitDim, true);
    assert.equal(summary.hasManualSet, true);
    assert.equal(summary.sanitizedOk, true);
  });

  // Guard: stop remaining tests cleanly if engine failed to boot
  if (!engine) {
    process.exit(1);
  }
  const { evalInEngine } = engine;

  // --------------------------------------------------------------------------
  // TEST 2: 6-Layer Non-Destructive (GUARD: 04-dmx-layers.js:L1613)
  // startCueButton() membuat slot di cueSlots TANPA memutasi state.fx[]
  // --------------------------------------------------------------------------
  await runTest("2. 6-Layer Non-Destructive: startCueButton() membuat slot di cueSlots TANPA memutasi state.fx[]", () => {
    resetDeterministicRig(evalInEngine);
    addDummyCue(evalInEngine, {
      id: "cue_nondestructive",
      name: "Full Bright Look",
      curve: "snap",
      time: 0,
      stepOverride: { dim: 255, pan: 210, tilt: 175, r: 255, g: 10, b: 190, gobo: 32 }
    });

    const beforeFx = evalInEngine(`JSON.parse(JSON.stringify(state.fx))`);

    const started = evalInEngine(`startCueButton("cue_nondestructive", "button", 0, 0, 1000)`);
    assert.equal(started, true, "startCueButton harus mengembalikan true");

    // Majukan tick agar slot mengevaluasi step & hitung output efektif 6-layer
    const probe = evalInEngine(`(() => {
      activeNowMs = 1050;
      activeNowSec = 1.05;
      tickPlayback(1050);
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      const eff0 = computeEffectiveFixtureOutput(0, state.fx[0], 1.05);
      const eff2 = computeEffectiveFixtureOutput(2, state.fx[2], 1.05);
      return {
        slotCount: cueSlots.length,
        slotBtnId: cueSlots[0] ? cueSlots[0].btnId : null,
        eff0Dim: eff0.dim,
        eff0Pan: eff0.pan,
        eff2R: eff2.r,
        afterFx: JSON.parse(JSON.stringify(state.fx))
      };
    })()`);

    assert.equal(probe.slotCount, 1, "cueSlots wajib berisi 1 slot aktif");
    assert.equal(probe.slotBtnId, "cue_nondestructive");
    assert.equal(probe.eff0Dim, 255, "Output efektif Beam wajib mencerminkan nilai Cue");
    assert.equal(probe.eff0Pan, 210, "Output efektif Pan wajib mencerminkan nilai Cue");
    assert.equal(probe.eff2R, 255, "Output efektif Par Red wajib mencerminkan nilai Cue");
    assert.deepEqual(probe.afterFx, beforeFx, "state.fx[] DILARANG termutasi oleh startCueButton() atau 6-Layer stack");
  });

  // --------------------------------------------------------------------------
  // TEST 3: PRELOAD guard
  // startCueButton(..., { isPreload: true }) tidak menyertakan ATTR_BIT_DIM di playAttrBits
  // --------------------------------------------------------------------------
  await runTest("3. PRELOAD guard: startCueButton(..., { isPreload: true }) membuang ATTR_BIT_DIM dari playAttrBits", () => {
    resetDeterministicRig(evalInEngine);
    // Mulai dari kondisi gelap (dim = 0) agar terbukti PRELOAD tidak menyalakan Dimmer
    evalInEngine(`state.fx.forEach((f) => { f.dim = 0; });`);

    addDummyCue(evalInEngine, {
      id: "cue_preload",
      name: "Preload Pos & Color",
      curve: "snap",
      time: 0,
      stepOverride: { dim: 255, pan: 195, tilt: 160, r: 0, g: 200, b: 255 }
    });

    const res = evalInEngine(`(() => {
      const ok = startCueButton("cue_preload", "button", 0, 0, 1000, { isPreload: true });
      const sl = cueSlots.find((s) => s.btnId === "cue_preload");
      activeNowMs = 1050;
      activeNowSec = 1.05;
      tickPlayback(1050);
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      const eff0 = computeEffectiveFixtureOutput(0, state.fx[0], 1.05);
      return {
        ok,
        hasSlot: !!sl,
        isPreload: sl ? sl.isPreload : false,
        playAttrBits: sl ? sl.playAttrBits : -1,
        dimBitMask: sl ? (sl.playAttrBits & ATTR_BIT_DIM) : -1,
        posBitMask: sl ? (sl.playAttrBits & ATTR_BIT_POS) : 0,
        eff0Dim: eff0.dim,
        eff0Pan: eff0.pan
      };
    })()`);

    assert.equal(res.ok, true);
    assert.equal(res.hasSlot, true);
    assert.equal(res.isPreload, true);
    assert.equal(res.dimBitMask, 0, "playAttrBits pada PRELOAD wajib membuang ATTR_BIT_DIM");
    assert.notEqual(res.posBitMask, 0, "Atribut non-Dimmer (POS) harus tetap aktif pada PRELOAD");
    assert.equal(res.eff0Dim, 0, "Cue PRELOAD tidak boleh menyalakan Dimmer lampu yang sedang gelap");
    assert.equal(res.eff0Pan, 195, "Cue PRELOAD harus tetap menggerakkan posisi Pan");
  });

  // --------------------------------------------------------------------------
  // TEST 4: Momentary guard
  // isFlash: true (boolean true maupun { isFlash: true }) tidak memicu Off-on-Overwritten terhadap Cue normal aktif
  // --------------------------------------------------------------------------
  await runTest("4. Momentary guard: isFlash (boolean true & { isFlash: true }) tidak memicu Off-on-Overwritten", () => {
    resetDeterministicRig(evalInEngine);

    addDummyCue(evalInEngine, {
      id: "cue_base_normal",
      name: "Normal Base Cue",
      stepOverride: { dim: 180, pan: 100, tilt: 100 }
    });
    addDummyCue(evalInEngine, {
      id: "cue_flash_bool",
      name: "Flash via Boolean",
      stepOverride: { dim: 255, pan: 128, tilt: 128 }
    });
    addDummyCue(evalInEngine, {
      id: "cue_flash_obj",
      name: "Flash via Object",
      stepOverride: { dim: 255, pan: 140, tilt: 140 }
    });
    addDummyCue(evalInEngine, {
      id: "cue_normal_overwrite",
      name: "Normal Overwrite Control",
      stepOverride: { dim: 220, pan: 160, tilt: 160 }
    });

    const r = evalInEngine(`(() => {
      const okBase = startCueButton("cue_base_normal", "button", 0, 0, 1000);
      const okBool = startCueButton("cue_flash_bool", "button", 1, 0, 1100, true);
      const afterBoolIds = cueSlots.map((s) => s.btnId);
      const flashBoolFlag = !!(cueSlots.find((s) => s.btnId === "cue_flash_bool") || {}).isFlash;

      const okObj = startCueButton("cue_flash_obj", "button", 2, 0, 1200, { isFlash: true });
      const afterObjIds = cueSlots.map((s) => s.btnId);
      const flashObjFlag = !!(cueSlots.find((s) => s.btnId === "cue_flash_obj") || {}).isFlash;

      // Kontrol pembanding: Cue normal (non-momentary) dengan target & mask penuh HARUS memicu Off-on-Overwritten
      const okNorm2 = startCueButton("cue_normal_overwrite", "button", 3, 0, 1300);
      const afterOverwriteIds = cueSlots.map((s) => s.btnId);

      return {
        okBase, okBool, okObj, okNorm2,
        flashBoolFlag, flashObjFlag,
        afterBoolIds, afterObjIds, afterOverwriteIds
      };
    })()`);

    assert.equal(r.okBase, true);
    assert.equal(r.okBool, true);
    assert.equal(r.okObj, true);
    assert.equal(r.okNorm2, true);
    assert.equal(r.flashBoolFlag, true, "Slot dari argumen boolean true harus memiliki isFlash === true");
    assert.equal(r.flashObjFlag, true, "Slot dari argumen { isFlash: true } harus memiliki isFlash === true");

    assert.ok(r.afterBoolIds.includes("cue_base_normal"), "Boolean isFlash=true DILARANG mematikan Cue normal aktif");
    assert.ok(r.afterBoolIds.includes("cue_flash_bool"), "Slot flash (boolean) harus masuk cueSlots");

    assert.ok(r.afterObjIds.includes("cue_base_normal"), "Object { isFlash: true } DILARANG mematikan Cue normal aktif");
    assert.ok(r.afterObjIds.includes("cue_flash_obj"), "Slot flash (object) harus masuk cueSlots");

    assert.ok(!r.afterOverwriteIds.includes("cue_base_normal"), "Kontrol: Cue normal baru dengan cakupan penuh harus menimpa Cue normal lama");
    assert.ok(r.afterOverwriteIds.includes("cue_normal_overwrite"));
    assert.ok(r.afterOverwriteIds.includes("cue_flash_bool"), "Momentary flash aktif juga DILARANG dimatikan oleh Cue normal baru");
    assert.ok(r.afterOverwriteIds.includes("cue_flash_obj"), "Momentary flash aktif juga DILARANG dimatikan oleh Cue normal baru");
  });

  // --------------------------------------------------------------------------
  // TEST 5: Super Scene guard
  // { fromSuperScene: true } tidak menimpa Cue manual di _manualCueIds
  // --------------------------------------------------------------------------
  await runTest("5. Super Scene guard: { fromSuperScene: true } tidak menimpa Cue manual di _manualCueIds", () => {
    resetDeterministicRig(evalInEngine);

    addDummyCue(evalInEngine, {
      id: "cue_manual_op",
      name: "Manual Operator Cue",
      stepOverride: { dim: 210, pan: 115, tilt: 105 }
    });
    addDummyCue(evalInEngine, {
      id: "cue_ss_track_1",
      name: "Super Scene Track Cue 1",
      stepOverride: { dim: 255, pan: 180, tilt: 150 }
    });
    addDummyCue(evalInEngine, {
      id: "cue_ss_track_2",
      name: "Super Scene Track Cue 2",
      stepOverride: { dim: 240, pan: 200, tilt: 170 }
    });

    const r = evalInEngine(`(() => {
      const okManual = startCueButton("cue_manual_op", "button", 0, 0, 1000);
      const manualRegisteredBefore = _manualCueIds.has("cue_manual_op");

      const okSS1 = startCueButton("cue_ss_track_1", "button", 1, 0, 1100, { fromSuperScene: true });
      const idsAfterSS1 = cueSlots.map((s) => s.btnId);
      const manualStillRegistered = _manualCueIds.has("cue_manual_op");
      const ss1InManualSet = _manualCueIds.has("cue_ss_track_1");

      // Super Scene kedua boleh menimpa Super Scene pertama, tapi tetap DILARANG menimpa Cue manual
      const okSS2 = startCueButton("cue_ss_track_2", "button", 2, 0, 1200, { fromSuperScene: true });
      const idsAfterSS2 = cueSlots.map((s) => s.btnId);

      return {
        okManual, okSS1, okSS2,
        manualRegisteredBefore, manualStillRegistered, ss1InManualSet,
        idsAfterSS1, idsAfterSS2
      };
    })()`);

    assert.equal(r.okManual, true);
    assert.equal(r.okSS1, true);
    assert.equal(r.okSS2, true);
    assert.equal(r.manualRegisteredBefore, true, "Cue manual harus tercatat di _manualCueIds");
    assert.equal(r.manualStillRegistered, true, "Cue manual harus tetap di _manualCueIds setelah Super Scene berjalan");
    assert.equal(r.ss1InManualSet, false, "Cue dari Super Scene tidak boleh masuk ke _manualCueIds");
    assert.ok(r.idsAfterSS1.includes("cue_manual_op"), "Super Scene DILARANG menimpa Cue manual aktif");
    assert.ok(r.idsAfterSS1.includes("cue_ss_track_1"));
    assert.ok(r.idsAfterSS2.includes("cue_manual_op"), "Cue manual harus tetap bertahan meski beberapa blok Super Scene aktif");
    assert.ok(r.idsAfterSS2.includes("cue_ss_track_2"));
    assert.ok(!r.idsAfterSS2.includes("cue_ss_track_1"), "Blok Super Scene lama (non-manual) dapat ditimpa blok Super Scene baru");
  });

  // --------------------------------------------------------------------------
  // TEST 6: Beam Safe Command guard
  // fromSnap pada slot baru selalu memiliki reset: 0 dan lamp: 0
  // --------------------------------------------------------------------------
  await runTest("6. Beam Safe Command guard: fromSnap pada slot baru selalu memiliki reset: 0 dan lamp: 0", () => {
    resetDeterministicRig(evalInEngine);

    // Suntikkan nilai reset & lamp non-nol pada fixture Beam di state.fx untuk menguji sanitasi snapshot
    evalInEngine(`(() => {
      state.fx[0].reset = 205;
      state.fx[0].lamp = 230;
      state.fx[1].reset = 199;
      state.fx[1].lamp = 150;
    })()`);

    addDummyCue(evalInEngine, {
      id: "cue_safe_snap",
      name: "Safe Snap Beam Cue",
      target: "beam",
      stepOverride: { dim: 255, pan: 128, tilt: 128, reset: 0, lamp: 0 }
    });

    const r = evalInEngine(`(() => {
      const ok = startCueButton("cue_safe_snap", "button", 0, 0, 1000);
      const sl = cueSlots.find((s) => s.btnId === "cue_safe_snap");
      const snapSummary = sl && Array.isArray(sl.fromSnap)
        ? sl.fromSnap.map((s, idx) => ({ idx, type: state.fx[idx].type, reset: s.reset, lamp: s.lamp }))
        : [];
      return { ok, hasSlot: !!sl, snapSummary };
    })()`);

    assert.equal(r.ok, true);
    assert.equal(r.hasSlot, true);
    assert.equal(r.snapSummary.length, 4);
    for (const item of r.snapSummary) {
      if (item.type === "beam") {
        assert.equal(item.reset, 0, `fromSnap[${item.idx}] (Beam) wajib memiliki reset === 0`);
        assert.equal(item.lamp, 0, `fromSnap[${item.idx}] (Beam) wajib memiliki lamp === 0`);
      }
    }
  });

  // --------------------------------------------------------------------------
  // TEST 7 (Bonus GUARD 04-dmx-layers.js:L9): Dimmer 255-Lock Ballast Discharge
  // --------------------------------------------------------------------------
  await runTest("7. Ballast Discharge Guard (04-dmx-layers.js:L9): lockDim255 memetakan <15 -> 0 dan >=15 -> 255", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      const beamFx = state.fx[0];
      const beamProf = getFixtureProfile(beamFx);
      const lockedProf = Object.assign({}, beamProf, { lockDim255: true });
      const linearProf = Object.assign({}, beamProf, { lockDim255: false });
      return {
        defaultIsLocked: !!(beamProf && beamProf.lockDim255 === true),
        d0: mapBeamDimmerDmx(0, lockedProf),
        d14: mapBeamDimmerDmx(14, lockedProf),
        d15: mapBeamDimmerDmx(15, lockedProf),
        d120: mapBeamDimmerDmx(120, lockedProf),
        d255: mapBeamDimmerDmx(255, lockedProf),
        linear100: mapBeamDimmerDmx(100, linearProf)
      };
    })()`);

    assert.equal(r.d0, 0);
    assert.equal(r.d14, 0, "lockDim255: rawDim 14 (<15) wajib 0");
    assert.equal(r.d15, 255, "lockDim255: rawDim 15 (>=15) wajib 255");
    assert.equal(r.d120, 255, "lockDim255: rawDim 120 (>=15) wajib 255");
    assert.equal(r.d255, 255);
    assert.equal(r.linear100, 100, "Profil tanpa lockDim255 harus memetakan dimmer secara linear");
  });

  // --------------------------------------------------------------------------
  // TEST 8 (Bonus GUARD 04-dmx-layers.js:L1613): Layer 6 Flash menembus Blackout
  // --------------------------------------------------------------------------
  await runTest("8. Layer 6 Flash Guard (04-dmx-layers.js:L1613): Flash/Blinder wajib menembus Blackout", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      state.fx[0].dim = 200;
      const beforeDim = state.fx[0].dim;
      blackout = true;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      const effBo = computeEffectiveFixtureOutput(0, state.fx[0], 1.0);

      // Aktifkan Layer 6 Flash (Blinder) saat Blackout masih aktif
      flashState.blinder = true;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      const effFlash = computeEffectiveFixtureOutput(0, state.fx[0], 1.0);

      return {
        boDim: effBo.dim,
        flashDim: effFlash.dim,
        isFlashingThis: !!effFlash.isFlashingThis,
        baseDimUnchanged: state.fx[0].dim === beforeDim
      };
    })()`);

    assert.equal(r.boDim, 0, "Saat Blackout tanpa Flash, dimmer efektif wajib 0");
    assert.equal(r.flashDim, 255, "Layer 6 Flash wajib menembus Blackout ke 255");
    assert.equal(r.isFlashingThis, true);
    assert.equal(r.baseDimUnchanged, true, "Blackout/Flash tidak boleh memutasi state.fx[].dim");
  });

  // --------------------------------------------------------------------------
  // TEST 9 (Bonus GUARD 11-artnet-dmx.js:L1443 & L1502): Single-Gate & DMX Park
  // --------------------------------------------------------------------------
  await runTest("9. Single-Gate & DMX Park Guard (11-artnet-dmx.js): Park tembus Blackout & Gate A gugur saat liveLocked", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      // Park channel 1 (addr fixture 0) ke 188 lalu aktifkan Blackout
      dmxPark[1] = 188;
      blackout = true;
      if (typeof invalidateEffFrameCache === "function") invalidateEffFrameCache();
      computeLiveDmxUniverse(1.0);
      const parkUnderBo = dmxUniverse[0];

      // Gate A: testRaw aktif saat unlocked -> blokir Live & DMX Park, keluarkan nilai testRaw
      testRaw.active = true;
      testRaw.targetMode = "all";
      testRaw.values[0] = 77;
      liveLocked = false;
      computeLiveDmxUniverse(1.0);
      const gateAUnlockedCh1 = dmxUniverse[0];

      // Gate A: gugur otomatis saat liveLocked = true -> kembali ke Gate B + DMX Park
      liveLocked = true;
      computeLiveDmxUniverse(1.0);
      const gateALockedCh1 = dmxUniverse[0];

      return { parkUnderBo, gateAUnlockedCh1, gateALockedCh1 };
    })()`);

    assert.equal(r.parkUnderBo, 188, "DMX Park wajib tetap bertahan saat Blackout");
    assert.equal(r.gateAUnlockedCh1, 77, "Gate A testRaw aktif saat tidak terkunci dan memblokir Park/Live");
    assert.equal(r.gateALockedCh1, 188, "Gate A testRaw wajib gugur otomatis saat liveLocked === true");
  });

  if (engine && typeof engine.cleanupTimers === "function") {
    engine.cleanupTimers();
  }

  const totalMs = performance.now() - suiteStartMs;
  const passed = results.filter((x) => x.pass).length;
  const failed = results.length - passed;

  console.log("------------------------------------------------------------------");
  console.log(`SUMMARY: ${passed}/${results.length} PASSED, ${failed} FAILED (${totalMs.toFixed(1)} ms)`);

  if (failed > 0) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error("FATAL TEST RUNNER ERROR:", err);
  process.exit(1);
});
