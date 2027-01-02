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
  "js/07-audio-mic.js",
  "js/10-rig-preset-io.js",
  "js/11-artnet-dmx.js",
  "js/17-recipes-layout2d.js",
  "js/18-phasers.js",
  "js/19-pixel-mapper.js",
  "js/20-scene-master.js",
  "js/21-macros-setlist.js",
  "js/22-midi-mapping.js",
  "js/23-super-scene.js"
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
    syncPatternUI() {},
    syncChaseUI() {},
    syncLiveRecipeUI() {},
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

  // --------------------------------------------------------------------------
  // TEST 10 (Fase 2 Audit Regresi): Group Master NaN Guard, Scene Master Cancel & Blind Freeze Pool
  // --------------------------------------------------------------------------
  await runTest("10. Group Master NaN Guard, Scene Master Cancel Sync & Blind Freeze Zero-Alloc Pool", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      // 1) NaN poisoning guard di _applyGmEntryToIdx
      state.groupMasters.beam = { pct: NaN, mode: "scale", mute: false, hue: NaN, sat: NaN, strobe: NaN };
      markGroupMasterLutDirty();
      const scaleAfterNaN = getFixtureGroupMasterScale(0);
      const capAfterNaN = getFixtureGroupMasterCap(0);
      const hueAfterNaN = getFixtureGroupMasterHue(0);
      const satAfterNaN = getFixtureGroupMasterSat(0);
      const strAfterNaN = getFixtureGroupMasterStrobe(0);

      // Reset bersih lalu Arm Scene Master -> ubah Group Master + Blinder -> Cancel
      resetGroupSubDims(false);
      const armed = armSceneMaster();
      setGroupMaster("beam", 40, "limit", true);
      setGroupBlinder("beam", true);
      const capWhileArmed = getFixtureGroupMasterCap(0);
      cancelSceneMaster(true);
      const pctAfterCancel = state.groupMasters.beam.pct;
      const subDimAfterCancel = groupSubDim.beam;
      const blinderAfterCancel = !!(groupBlinderActive && groupBlinderActive.beam);
      const capAfterCancel = getFixtureGroupMasterCap(0);

      // 3) Blind Freeze zero-allocation pool + Group Master scale
      setGroupMaster("beam", 50, "scale", true);
      const held = {
        dim: 200, pan: 127.5, tilt: 108, col: 0, r: 255, g: 255, b: 255, w: 0,
        strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, fx: 0, zoom: 0, focus: 128,
        ptSpeed: 0, reset: 0, lamp: 0, ringDim: 0, ringCol: 0, ringFx: 0, macro: 0, speed: 0, aux1: 0,
        shutterOverride: null, _ptLimited: true
      };
      const eff1 = computeBlindFrozenFixtureEff(0, state.fx[0], held);
      const eff2 = computeBlindFrozenFixtureEff(0, state.fx[0], held);
      const samePoolRef = (eff1 === eff2) && (eff1 !== held);
      const scaledFrozenDim = eff2.dim;

      return {
        scaleAfterNaN, capAfterNaN, hueAfterNaN, satAfterNaN, strAfterNaN,
        armed, capWhileArmed, pctAfterCancel, subDimAfterCancel, blinderAfterCancel, capAfterCancel,
        samePoolRef, scaledFrozenDim
      };
    })()`);

    assert.equal(r.scaleAfterNaN, 1, "NaN pct di groupMasters tidak boleh meracuni LUT scale");
    assert.equal(r.capAfterNaN, 255, "NaN pct tidak boleh meracuni LUT cap");
    assert.equal(r.hueAfterNaN, 0, "NaN hue tidak boleh meracuni LUT hue");
    assert.equal(r.satAfterNaN, 1, "NaN sat tidak boleh meracuni LUT sat");
    assert.equal(r.strAfterNaN, 0, "NaN strobe tidak boleh meracuni LUT strobe");
    assert.equal(r.armed, true, "Scene Master harus berhasil di-Arm");
    assert.equal(Math.round(r.capWhileArmed), 102, "Limit 40% saat Armed harus menjepit cap ~102");
    assert.equal(r.pctAfterCancel, 100, "cancelSceneMaster harus memulihkan state.groupMasters.beam.pct");
    assert.equal(r.subDimAfterCancel, 100, "cancelSceneMaster harus menyinkronkan legacy groupSubDim.beam");
    assert.equal(r.blinderAfterCancel, false, "cancelSceneMaster harus membersihkan groupBlinderActive");
    assert.equal(r.capAfterCancel, 255, "cancelSceneMaster harus me-rebuild LUT cap ke 255");
    assert.equal(r.samePoolRef, true, "computeBlindFrozenFixtureEff wajib memakai ulang pool zero-alloc");
    assert.equal(r.scaledFrozenDim, 100, "Blind Freeze wajib menerapkan Group Master scale 50% (200 -> 100)");
  });

  // --------------------------------------------------------------------------
  // TEST 11 (Fase 2 Audit Regresi): Cue Include NaN/Empty Guard & Show Lock Auto-Clear HL
  // --------------------------------------------------------------------------
  await runTest("11. Cue Include NaN/Empty-Step Guard & Show Lock Auto-Clear Highlight", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      state.fx[0].pan = 90;
      state.fx[0].tilt = 70;
      state.fx[0].dim = 50;
      const corruptBtn = {
        id: "cue_test_nan",
        name: "Corrupt Cue",
        target: "beam",
        mask: { dim: true, pos: true, col: true, beam: true, fx: true },
        steps: [{ state: [{ dim: 210, pan: "not_a_number", tilt: null, col: 48 }] }]
      };
      const emptyBtn = {
        id: "cue_test_empty",
        name: "Empty Cue",
        target: "beam",
        mask: { dim: true, pos: true, col: true, beam: true, fx: true },
        steps: [{ state: [] }]
      };
      state.cueBanks[0].buttons.push(corruptBtn, emptyBtn);

      const resCorrupt = includeCueToProgrammer("cue_test_nan", 0, { switchToFader: false });
      const fx0AfterCorrupt = { dim: state.fx[0].dim, pan: state.fx[0].pan, tilt: state.fx[0].tilt, col: state.fx[0].col };
      const resEmpty = includeCueToProgrammer("cue_test_empty", 0, { switchToFader: false });

      // Show Lock wajib otomatis mematikan Highlight agar tidak terjebak read-only
      faderHighlight = true;
      setLockMode("partial");
      const hlAfterLock = faderHighlight;
      const includeBlockedWhenLocked = includeCueToProgrammer("cue_test_nan", 0, { switchToFader: false });
      setLockMode("off");

      return {
        corruptOk: !!(resCorrupt && resCorrupt.ok),
        corruptCount: resCorrupt ? resCorrupt.count : -1,
        fx0AfterCorrupt,
        emptyRes: resEmpty,
        hlAfterLock,
        includeBlockedWhenLocked
      };
    })()`);

    assert.equal(r.corruptOk, true, "Include Cue dengan field korup tetap harus menarik field valid");
    assert.equal(r.corruptCount, 1, "Jumlah lampu ter-Include harus akurat sesuai data step yang cocok");
    assert.equal(r.fx0AfterCorrupt.dim, 210, "Field dim valid wajib terisi");
    assert.equal(r.fx0AfterCorrupt.pan, 90, "Field pan korup (NaN) tidak boleh menimpa nilai pan eksisting");
    assert.equal(r.fx0AfterCorrupt.tilt, 70, "Field tilt null tidak boleh menimpa nilai tilt eksisting");
    assert.equal(r.fx0AfterCorrupt.col, 48, "Field col valid wajib terisi");
    assert.equal(r.emptyRes, false, "Step Cue tanpa data lampu & tanpa dynamicFx tidak boleh ghost-include");
    assert.equal(r.hlAfterLock, false, "setLockMode('partial') wajib otomatis mematikan faderHighlight");
    assert.equal(r.includeBlockedWhenLocked, false, "Include Cue wajib diblokir saat Show Lock aktif");
  });

  // --------------------------------------------------------------------------
  // TEST 12 (Fase 3 Pixel Mapper Cross-Module Audit): Blind Proj, Show Lock, Sanitizer, Macro, SuperScene, SceneMaster
  // --------------------------------------------------------------------------
  await runTest("12. Pixel Mapper: Blind proj isolation, Show Lock touch guard, orphan grp/Macro/SuperScene & SceneMaster cancel", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      // Pastikan rig punya lampu dengan posisi Y & Z berbeda agar proyeksi front vs top menghasilkan V berbeda
      if (state.fx.length >= 2) {
        state.fx[0].x = -3; state.fx[0].y = 4.5; state.fx[0].z = -2.5;
        state.fx[1].x = 3;  state.fx[1].y = 0.5; state.fx[1].z = 2.5;
      }
      state.layout2d = { proj: "front", order: [], manualPos: {} };
      state.pixelMap = makeDefaultPixelMap();
      markPixelMapUvDirty();
      const uvFrontBefore = Object.assign({}, getPixelMapUvForFixture(0, false));

      // 1. Blind Mode: toggleLayout2dProjection() ke "top" TIDAK boleh bocor ke Live UV LUT maupun persist(), dan Blind Undo wajib memulihkannya
      toggleFaderBlind(true);
      toggleLayout2dProjection();
      const uvLiveDuringBlind = Object.assign({}, getPixelMapUvForFixture(0, true));
      const uvDraftDuringBlind = Object.assign({}, getPixelMapUvForFixture(0, false));
      const blindDirtyAfterProj = typeof getBlindNonFxChangeLabels === "function" ? getBlindNonFxChangeLabels().join(",") : "";
      persist(true);
      const persistedProj = JSON.parse(localStorage.getItem(STORAGE_KEY)).layout2d.proj;
      doBlindUndo();
      const projAfterBlindUndo = state.layout2d.proj;
      toggleLayout2dProjection();
      revertFaderBlind();
      const projAfterRevert = state.layout2d.proj;

      // 2. Show Lock Partial: handleLayout2dPixelTouch & toggleLayout2dProjection wajib diblokir, tapi loadPixelMapPresetById tetap bebas
      state.pixelMap = makeDefaultPixelMap();
      const angBeforeLock = state.pixelMap.layers[0].angle;
      const cxBeforeLock = state.pixelMap.layers[0].cx;
      setLockMode("partial");
      const touchResLocked = handleLayout2dPixelTouch(10, 10, 200, 160, true);
      const projResLocked = toggleLayout2dProjection();
      const projAfterLockedToggle = state.layout2d.proj;
      const angAfterLock = state.pixelMap.layers[0].angle;
      const cxAfterLock = state.pixelMap.layers[0].cx;
      const presetLoadWhenLocked = loadPixelMapPresetById(PIXELMAP_BUILTIN_PRESETS[1].id, false);
      setLockMode("off");

      // 3. Sanitizer: target grp:orphan wajib fallback ke "all" bahkan saat customGroups = []
      const sanOrphan = sanitizePixelMapObj({
        id: "pm_test_grp",
        name: "Orphan Grp",
        layers: [{ enabled: true, gen: "sweep", target: "grp:deleted_999" }]
      }, []);
      const sanTarget = sanOrphan.layers[0].target;

      // 4. Live Macro pixel_preset orphan tidak boleh menyalakan pixelMapRunning
      stopAllFxAndChase(true);
      const macroOrphanOk = executeMacroStepAction({ type: "pixel_preset", arg: "pm_does_not_exist" });
      const pmRunAfterOrphanMacro = pixelMapRunning;

      // 5. Super Scene _ssApplyFxBlock orphan pixelMap tidak boleh mengambil ownership / spam
      _ssOwnedFx.pixelMap = false;
      _ssActiveFxBlockId.pixelMap = "";
      _ssApplyFxBlock("pixelMap", { id: "blk_pm_orphan", kind: "pixelmap", refId: "pm_does_not_exist" });
      const ssOwnedOrphan = _ssOwnedFx.pixelMap;
      const ssActiveIdOrphan = _ssActiveFxBlockId.pixelMap;
      _ssActiveFxBlockId.pixelMap = "";

      // 6. Scene Master cancel wajib bersihkan fxOverlayCueSlots.pixelMap & fxPendingRestore.pixelMap
      stopAllFxAndChase(true);
      const prevPmId = state.pixelMap.id;
      const smArmed = armSceneMaster();
      fxOverlayCueSlots.pixelMap = new WeakSet();
      fxPendingRestore.pixelMap = { dummy: true };
      requestFxStart("pixelMap", false);
      cancelSceneMaster(true);
      const smOverlayAfterCancel = fxOverlayCueSlots.pixelMap;
      const smPendingAfterCancel = fxPendingRestore.pixelMap;
      const smPmRunAfterCancel = pixelMapRunning;
      const smPmIdAfterCancel = state.pixelMap ? state.pixelMap.id : null;

      return {
        uvFrontBefore, uvLiveDuringBlind, uvDraftDuringBlind,
        blindDirtyAfterProj, persistedProj, projAfterBlindUndo, projAfterRevert,
        touchResLocked, projResLocked, projAfterLockedToggle, angBeforeLock, angAfterLock, cxBeforeLock, cxAfterLock, presetLoadWhenLocked,
        sanTarget,
        macroOrphanOk, pmRunAfterOrphanMacro,
        ssOwnedOrphan, ssActiveIdOrphan,
        smArmed, smOverlayAfterCancel, smPendingAfterCancel, smPmRunAfterCancel, prevPmId, smPmIdAfterCancel
      };
    })()`);

    assert.ok(Math.abs(r.uvLiveDuringBlind.v - r.uvFrontBefore.v) < 1e-4, "Live UV LUT saat Blind wajib tetap memakai proyeksi pra-Blind (0% bocor)");
    assert.ok(Math.abs(r.uvDraftDuringBlind.v - r.uvFrontBefore.v) > 0.05, "Draft UV LUT saat Blind wajib mencerminkan proyeksi baru ('top')");
    assert.equal(r.persistedProj, "front", "flushPersistNow saat Blind wajib menjaga layout2d.proj pra-Blind");
    assert.ok(r.blindDirtyAfterProj.includes("2D"), "getBlindNonFxChangeLabels wajib menandai perubahan proyeksi 2D sebagai dirty ('2D')");
    assert.equal(r.projAfterBlindUndo, "front", "doBlindUndo wajib memulihkan perubahan proyeksi 2D saat Blind");
    assert.equal(r.projAfterRevert, "front", "revertFaderBlind wajib memulihkan state.layout2d.proj");
    assert.equal(r.touchResLocked, false, "handleLayout2dPixelTouch wajib diblokir saat Show Lock Partial");
    assert.equal(r.projResLocked, false, "toggleLayout2dProjection wajib diblokir saat Show Lock Partial");
    assert.equal(r.projAfterLockedToggle, "front", "state.layout2d.proj tidak boleh berubah saat Show Lock Partial");
    assert.equal(r.angAfterLock, r.angBeforeLock, "angle Pixel Map tidak boleh berubah saat Show Lock Partial");
    assert.equal(r.cxAfterLock, r.cxBeforeLock, "cx Pixel Map tidak boleh berubah saat Show Lock Partial");
    assert.equal(r.presetLoadWhenLocked, true, "loadPixelMapPresetById (busking preset) tetap diizinkan saat Show Lock Partial");
    assert.equal(r.sanTarget, "all", "sanitizePixelMapObj wajib mem-fallback target grp:orphan ke 'all' walau customGroups kosong");
    assert.equal(r.macroOrphanOk, false, "Live Macro pixel_preset orphan wajib return false");
    assert.equal(r.pmRunAfterOrphanMacro, false, "Live Macro pixel_preset orphan tidak boleh menyalakan pixelMapRunning");
    assert.equal(r.ssOwnedOrphan, false, "Super Scene blok pixelmap orphan tidak boleh mengklaim _ssOwnedFx.pixelMap");
    assert.equal(r.ssActiveIdOrphan, "blk_pm_orphan", "Super Scene blok pixelmap orphan wajib ditandai agar tidak spam 60fps");
    assert.equal(r.smArmed, true, "armSceneMaster wajib sukses");
    assert.equal(r.smOverlayAfterCancel, null, "cancelSceneMaster wajib membersihkan fxOverlayCueSlots.pixelMap");
    assert.equal(r.smPendingAfterCancel, null, "cancelSceneMaster wajib membersihkan fxPendingRestore.pixelMap");
    assert.equal(r.smPmRunAfterCancel, false, "cancelSceneMaster wajib memulihkan pixelMapRunning ke kondisi sebelum Arm");
    assert.equal(r.smPmIdAfterCancel, r.prevPmId, "cancelSceneMaster wajib memulihkan state.pixelMap sebelumnya");
  });

  // --------------------------------------------------------------------------
  // TEST 13 (Fase 4 Cross-Module Audit): SceneMaster BG/Persist/Phaser/AI-Guard, Autoload-OFF vs SuperScene, ShowLock Macro, S2L Cache
  // --------------------------------------------------------------------------
  await runTest("13. Fase 4 Audit: SceneMaster BG/Persist/Phaser/AI-Guard, Autoload-OFF vs SuperScene, ShowLock Macro & S2L Cache", () => {
    resetDeterministicRig(evalInEngine);

    const r = evalInEngine(`(() => {
      // 1. Scene Master: pre-Arm phaser=null, pixelMap=null, fxMaster.sizeMul=100 -> stage -> flushPersistNow -> cancelSceneMaster
      resetSceneMasterRuntimeState();
      state.phaser = null;
      state.pixelMap = null;
      state.fxMaster = { sizeMul: 100, softSec: 0 };
      const armed1 = armSceneMaster();
      state.phaser = { id: "ph_staged", name: "Staged" };
      state.pixelMap = { id: "pm_staged", name: "Staged" };
      state.fxMaster.sizeMul = 40;
      persistPending = true;
      flushPersistNow();
      const savedDuringArm = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      cancelSceneMaster(true);
      const phaserAfterCancel = state.phaser;
      const pmAfterCancel = state.pixelMap;
      const fxSizeAfterCancel = state.fxMaster.sizeMul;

      // 2. Scene Master: runBackgroundDmxStep() wajib memajukan tickSceneMaster() saat screen hidden
      const prevArtEn = state.artnet.enabled;
      const prevHidden = document.hidden;
      const stubNames = ["btoa", "tickAiDirector", "tickAutoShowPlayback", "tickCueTimecode"];
      const prevStubs = {};
      stubNames.forEach((k) => {
        prevStubs[k] = Object.prototype.hasOwnProperty.call(globalThis, k) ? globalThis[k] : undefined;
        if (typeof globalThis[k] !== "function") globalThis[k] = (k === "btoa") ? ((s) => String(s || "")) : (() => {});
      });
      state.artnet.enabled = true;
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      armSceneMaster();
      commitSceneMaster(0.2);
      const committingBefore = sceneMaster.committing;
      sceneMaster.commitStartMs = performance.now() - 500;
      runBackgroundDmxStep();
      const armedAfterBg = sceneMaster.armed;
      const committingAfterBg = sceneMaster.committing;
      state.artnet.enabled = prevArtEn;
      Object.defineProperty(document, "hidden", { value: prevHidden, configurable: true });
      stubNames.forEach((k) => {
        if (prevStubs[k] === undefined) delete globalThis[k];
        else globalThis[k] = prevStubs[k];
      });

      // 3. Scene Master: AI Drop Flash tidak boleh bocor ke Beam dengan followLookAi=false
      const beamIdx = state.fx.findIndex((f) => f && f.type === "beam");
      let aiDropDimBlocked = -1;
      if (beamIdx >= 0) {
        const bf = state.fx[beamIdx];
        const bProf = getFixtureProfile(bf);
        const prevFollow = bProf ? bProf.followLookAi : undefined;
        const prevDim = bf.dim;
        bf.dim = 0;
        if (bProf) bProf.followLookAi = false;
        armSceneMaster();
        const prevAiAct = aiDir.active;
        const prevDropUntil = aiDir.dropFlashUntilMs;
        aiDir.active = true;
        aiDir.dropFlashUntilMs = (activeNowMs || performance.now()) + 5000;
        const smEff = computeSceneMasterFixtureEff(beamIdx, bf, 1.0, activeNowMs || performance.now());
        aiDropDimBlocked = smEff ? smEff.dim : -1;
        aiDir.active = prevAiAct;
        aiDir.dropFlashUntilMs = prevDropUntil;
        cancelSceneMaster(true);
        bf.dim = prevDim;
        if (bProf) bProf.followLookAi = prevFollow;
      }

      // 4. Autoload explicit OFF wajib membersihkan _autoloadOwnersByTarget agar Super Scene bisa stop Cue C nanti
      stopPlayback(false, false);
      const bk = getActiveCueBank();
      const prevBtns = bk.buttons.slice();
      const mkCue = (id, name, autoloads) => ({
        id, name, target: "all", trigger: "time", loop: false, offOnOverwrite: false,
        steps: [{ time: 0.1, hold: 5, autoloads: autoloads || [], state: [{ dim: 200 }] }]
      });
      bk.buttons.push(
        mkCue("al_child_c", "Child C", []),
        mkCue("al_parent_a", "Parent A", [{ btnId: "al_child_c", action: "on" }]),
        mkCue("al_parent_b", "Parent B", [{ btnId: "al_child_c", action: "off" }])
      );
      startCueButton("al_parent_a", "button", 0, 0, 1000);
      const childOnFromA = isCueBtnRunning("al_child_c");
      startCueButton("al_parent_b", "button", 0, 0, 1100);
      const childAfterExplicitOff = isCueBtnRunning("al_child_c");
      const ownersAfterExplicitOff = _autoloadOwnersByTarget.has("al_child_c");
      // Sekarang Super Scene nyalakan lalu hentikan Child C — tidak boleh macet nyala!
      startCueButton("al_child_c", "button", 0, 0, 1200, { fromSuperScene: true });
      const childOnFromSs = isCueBtnRunning("al_child_c");
      stopCueSlotByBtnId("al_child_c", false, false, { fromSuperScene: true });
      const childAfterSsStop = isCueBtnRunning("al_child_c");
      stopPlayback(false, false);
      bk.buttons = prevBtns;

      // 5. Show Lock Partial: _buildMacroArgControl tidak boleh memutasi step.arg
      const prevOpt = typeof globalThis.Option === "function" ? globalThis.Option : null;
      const origCreateEl = document.createElement;
      if (!prevOpt) globalThis.Option = function Option(text, value) { return { text, value: String(value ?? "") }; };
      document.createElement = function(tag) {
        const el = origCreateEl.call(document, tag);
        if (String(tag).toLowerCase() === "select") {
          el.options = [];
          let _v = "";
          el.add = (o) => { el.options.push(o); if (el.options.length === 1) _v = o.value; };
          Object.defineProperty(el, "value", {
            get() { return _v; },
            set(nv) { _v = el.options.some((o) => o.value === String(nv)) ? String(nv) : ""; }
          });
        }
        return el;
      };
      setLockMode("partial");
      const testStep = { type: "cue_start", arg: "orphan_cue_xyz", delayMs: 0 };
      _buildMacroArgControl(testStep, () => {});
      const argAfterLockedBuild = testStep.arg;
      setLockMode("off");
      document.createElement = origCreateEl;
      if (!prevOpt) delete globalThis.Option;

      // 6. S2L col_cycle wajib invalidateEffFrameCache agar tidak stale-frame
      liveOverride.color = null;
      _effFrameCache[0] = { dummy: true };
      executeStlBandAction(1, "col_cycle", "", 2000);
      const cacheLenAfterS2l = _effFrameCache.length;
      liveOverride.color = null;

      // 7. S2L 3-Band cross-module: HIGH=chase tetap menggerakkan evalChaseForFixture, MID=pump (Bass OFF) tetap memompa Layer 4b, dan Bass OFF tidak membekukan Beat Cue
      const prevStl = JSON.parse(JSON.stringify(state.stlMultiBand));
      const prevMicAct = micBeat.active;
      const prevMicHits = micBeat.hitCount;
      const prevMicPump = micBeat.pumpLevel;
      const prevMicStep = micBeat.manualChaseStep;
      const prevChaseCfg = Object.assign({}, state.chase);
      state.stlMultiBand.bands.bass.enabled = false;
      state.stlMultiBand.bands.bass.action = "strobe_hit";
      state.stlMultiBand.bands.mid.enabled = true;
      state.stlMultiBand.bands.mid.action = "pump";
      state.stlMultiBand.bands.high.enabled = true;
      state.stlMultiBand.bands.high.action = "chase";
      saveMicConfigFromRuntime();
      micBeat.active = true;
      micBeat.isSilent = false;
      micBeat.hitCount = 0;
      micBeat.pumpEverHit = false;
      micBeat.pumpLevel = 0;
      // Bass strobe_hit tidak boleh membajak pumpLevel milik Mid=pump!
      executeStlBandAction(0, "strobe_hit", "", 2900);
      const bassHijackPumpLevel = micBeat.pumpLevel;
      const bassHijackPumpEver = micBeat.pumpEverHit;
      if (typeof flashHoldUntilMs === "object" && flashHoldUntilMs) flashHoldUntilMs.strobe = 0;
      executeStlBandAction(1, "pump", "", 3000);
      micBeat.pumpLevel = 0.0;
      const parIdx = state.fx.findIndex((f) => f && f.type === "par");
      let midPumpDim = 255;
      if (parIdx >= 0) {
        const pf = state.fx[parIdx];
        const prevPdim = pf.dim;
        pf.dim = 255;
        invalidateEffFrameCache();
        midPumpDim = computeEffectiveFixtureOutput(parIdx, pf, 1.0).dim;
        pf.dim = prevPdim;
      }
      state.chase.target = "all";
      state.chase.dimMode = "odd_even";
      state.chase.waveform = "snap";
      micBeat.manualChaseStep = 0;
      const chStep0 = evalCustomChaseForFixture(0, 0.1, state.chase, true);
      const chDim0 = chStep0 ? (chStep0.dimMul ?? 1) : -1;
      micBeat.manualChaseStep = 1;
      const chStep1 = evalCustomChaseForFixture(0, 0.1, state.chase, true);
      const chDim1 = chStep1 ? (chStep1.dimMul ?? 1) : -1;
      const highChaseStepped = chDim0 >= 0 && chDim1 >= 0 && Math.abs(chDim0 - chDim1) > 0.3;
      const beatDriveWhenBassOff = micBeat.hasBeatDrive;

      state.stlMultiBand = prevStl;
      state.chase = prevChaseCfg;
      micBeat.active = prevMicAct;
      micBeat.hitCount = prevMicHits;
      micBeat.pumpLevel = prevMicPump;
      micBeat.manualChaseStep = prevMicStep;
      loadMicConfigIntoRuntime();

      return {
        armed1,
        savedPhaser: savedDuringArm.phaser,
        savedPm: savedDuringArm.pixelMap,
        savedFxSize: savedDuringArm.fxMaster ? savedDuringArm.fxMaster.sizeMul : null,
        phaserAfterCancel, pmAfterCancel, fxSizeAfterCancel,
        committingBefore, armedAfterBg, committingAfterBg,
        aiDropDimBlocked,
        childOnFromA, childAfterExplicitOff, ownersAfterExplicitOff, childOnFromSs, childAfterSsStop,
        argAfterLockedBuild,
        cacheLenAfterS2l,
        bassHijackPumpLevel, bassHijackPumpEver,
        midPumpDim, highChaseStepped, beatDriveWhenBassOff
      };
    })()`);

    assert.equal(r.armed1, true, "armSceneMaster wajib sukses");
    assert.equal(r.savedPhaser, null, "flushPersistNow saat Scene Master Armed wajib menjaga phaser=null (tidak bocor)");
    assert.equal(r.savedPm, null, "flushPersistNow saat Scene Master Armed wajib menjaga pixelMap=null (tidak bocor)");
    assert.equal(r.savedFxSize, 100, "flushPersistNow saat Scene Master Armed wajib menjaga fxMaster.sizeMul pra-Arm");
    assert.notEqual(r.phaserAfterCancel && r.phaserAfterCancel.id, "ph_staged", "cancelSceneMaster wajib membersihkan staged state.phaser saat pra-Arm null");
    assert.notEqual(r.pmAfterCancel && r.pmAfterCancel.id, "pm_staged", "cancelSceneMaster wajib membersihkan staged state.pixelMap saat pra-Arm null");
    assert.equal(r.fxSizeAfterCancel, 100, "cancelSceneMaster wajib memulihkan state.fxMaster.sizeMul");
    assert.equal(r.committingBefore, true, "commitSceneMaster(0.2) wajib masuk status committing");
    assert.equal(r.armedAfterBg, false, "runBackgroundDmxStep wajib menyelesaikan fade commit Scene Master saat layar hidden");
    assert.equal(r.committingAfterBg, false, "committing wajib false setelah selesai di runBackgroundDmxStep");
    assert.equal(r.aiDropDimBlocked, 0, "AI Drop Flash saat Scene Master Armed tidak boleh membobol Beam dengan followLookAi=false");
    assert.equal(r.childOnFromA, true, "Parent A wajib menyalakan Child C via Autoload");
    assert.equal(r.childAfterExplicitOff, false, "Parent B explicit Autoload OFF wajib mematikan Child C");
    assert.equal(r.ownersAfterExplicitOff, false, "Explicit Autoload OFF wajib menghapus zombie owner di _autoloadOwnersByTarget");
    assert.equal(r.childOnFromSs, true, "Super Scene wajib bisa menyalakan Child C setelah explicit OFF");
    assert.equal(r.childAfterSsStop, false, "Super Scene wajib bisa mematikan Child C bersih (tidak macet oleh zombie owner)");
    assert.equal(r.argAfterLockedBuild, "orphan_cue_xyz", "_buildMacroArgControl tidak boleh memutasi step.arg saat Show Lock Partial");
    assert.equal(r.cacheLenAfterS2l, 0, "executeStlBandAction col_cycle wajib meng-invalidate _effFrameCache");
    assert.equal(r.bassHijackPumpLevel, 0, "Bass strobe_hit tidak boleh membajak pumpLevel milik Mid=pump");
    assert.equal(r.bassHijackPumpEver, false, "Bass strobe_hit tidak boleh menyalakan pumpEverHit");
    assert.ok(r.midPumpDim < 100, "S2L MID=pump (walau Bass OFF & hitCount=0) wajib memompa dimmer Layer 4b");
    assert.equal(r.highChaseStepped, true, "S2L HIGH=chase (walau Bass bukan chase) wajib melangkahkan evalChaseForFixture via manualChaseStep");
    assert.equal(r.beatDriveWhenBassOff, false, "hasBeatDrive wajib false saat Bass OFF dan tidak ada band beat_sync/cue agar Beat Cue tidak membeku");
  });

  // 14. Regresi v15.0.0 Fase 1 Cross-Module Audit (Blind Freeze PT Limiter, Cue NaN Guard, Sanitizer Beats, Rig Template LUT, Lock QuickDock, Indikator Mixer Detail)
  await runTest("14. v15.0 Fase 1 Audit: Blind Freeze PT Limiter, Cue Size NaN, Sanitizer Beats, Rig LUT & Lock Sync", () => {
    resetDeterministicRig(evalInEngine);
    const r = evalInEngine(`(() => {
      // A. Blind Freeze + Drop Hit wajib tetap dijepit Pan/Tilt Limiter & isFlashingThis bersih dari gmBlinder
      const beamIdx = state.fx.findIndex((f) => f && f.type === "beam");
      const bf = state.fx[beamIdx];
      const prevPtLim = JSON.parse(JSON.stringify(state.ptLimit));
      state.ptLimit = {
        enabled: false, panMin: 0, panMax: 255, tiltMin: 0, tiltMax: 255, dimMin: 0, dimMax: 100,
        byGroup: {},
        byFixture: { [String(beamIdx)]: { enabled: true, panMin: 90, panMax: 140, tiltMin: 70, tiltMax: 110, dimMin: 0, dimMax: 100 } }
      };
      markFixtureLimitsLutDirty();
      const held = {
        dim: 200, pan: 120, tilt: 90, col: 0, r: 255, g: 255, b: 255, w: 0,
        strobe: 0, gobo: 0, prism: 0, prot: 0, prism2: 0, fx: 0, zoom: 0, focus: 128,
        ptSpeed: 0, reset: 0, lamp: 0, ringDim: 0, ringCol: 0, ringFx: 0, macro: 0, speed: 0, aux1: 0,
        shutterOverride: null, _ptLimited: true
      };
      liveImpact.drophit = true;
      const effDrop = computeBlindFrozenFixtureEff(beamIdx, bf, held);
      const dropPan = effDrop.pan, dropTilt = effDrop.tilt;
      liveImpact.drophit = false;
      // Blind Freeze fast-path tanpa modifier lain: held di luar batas PT Limiter baru wajib tetap dijepit!
      const heldOutsidePt = Object.assign({}, held, { pan: 10, tilt: 240 });
      const effClipOnly = computeBlindFrozenFixtureEff(beamIdx, bf, heldOutsidePt);
      const clipOnlyPan = effClipOnly.pan, clipOnlyTilt = effClipOnly.tilt;
      setGroupBlinder("beam", true);
      const effBl = computeBlindFrozenFixtureEff(beamIdx, bf, held);
      const blIsFlash = effBl.isFlashingThis;
      const blIsBlinder = effBl.isBlinder;
      setGroupBlinder("beam", false);

      // B. setCueSlotLiveSize(NaN) tidak boleh menyebarkan NaN ke sizeMul
      const bk = getActiveCueBank();
      const prevBtns = bk.buttons.slice();
      bk.buttons = [{
        id: "audit_nan_cue", name: "Audit NaN", color: "cyan", target: "all",
        pressMode: "toggle", priority: "ltp", offOnOverwrite: true, loop: true,
        trigger: "timer", beats: 2, curve: "smooth",
        mask: { pos: true, col: true, dim: true, gobo: true, fx: true },
        dynamicFx: null,
        steps: [{ time: 0.2, hold: 0.2, state: state.fx.map((f) => makeFixtureState(f)) }]
      }];
      startCueButton("audit_nan_cue", "button", 0, 0, 1000);
      setCueSlotLiveSize("audit_nan_cue", NaN);
      const slNan = getCueSlotByBtnId("audit_nan_cue");
      const sizeMulAfterNan = slNan ? slNan.sizeMul : -1;
      stopPlayback(false, false);
      bk.buttons = prevBtns;

      // C. sanitizeProjectData wajib men-sanitasi dynamicFx.ppPar.beats & ppStrobe.beats
      const sanProj = sanitizeProjectData({
        fx: state.fx.slice(0, 2),
        cueBanks: [{
          id: "b1", name: "B1",
          buttons: [{
            id: "c1", name: "C1",
            dynamicFx: {
              parPatActive: true, ppPar: { type: "warm_breath", beats: "bad" },
              strobePatActive: true, ppStrobe: { type: "drop_mgun", beats: -3 }
            },
            steps: [{ time: 1, hold: 0, state: [] }]
          }]
        }]
      });
      const sanParBeats = sanProj.cueBanks[0].buttons[0].dynamicFx.ppPar.beats;
      const sanStrBeats = sanProj.cueBanks[0].buttons[0].dynamicFx.ppStrobe.beats;

      // D. applyRigTemplateObject wajib sync & dirty Fixture Limits LUT walau fx.length sama
      const prevFxLen = state.fx.length;
      const uiStubNames = ["renderColorSwatches", "renderPalettes", "syncMasterBarUI", "syncSelectionUI", "syncFadersAndRig", "renderProfileEditor", "renderTestRawUI", "renderDMX", "updateHeaderMeta", "syncRigProUI"];
      const savedStubs = {};
      uiStubNames.forEach((k) => { savedStubs[k] = globalThis[k]; if (typeof globalThis[k] !== "function") globalThis[k] = () => {}; });
      const hadRfm = Object.prototype.hasOwnProperty.call(globalThis, "renderedFaderMode");
      const prevRfm = globalThis.renderedFaderMode;
      globalThis.renderedFaderMode = "";
      const tplSameLen = {
        name: "Audit Tpl Same Len",
        fx: state.fx.map((f) => Object.assign({}, f)),
        ptLimit: {
          enabled: false, panMin: 0, panMax: 255, tiltMin: 0, tiltMax: 255, dimMin: 0, dimMax: 100,
          byGroup: {},
          byFixture: {
            [String(beamIdx)]: { enabled: true, panMin: 100, panMax: 130, tiltMin: 80, tiltMax: 105, dimMin: 0, dimMax: 100 },
            "999": { enabled: true, panMin: 10, panMax: 20, tiltMin: 10, tiltMax: 20, dimMin: 0, dimMax: 100 }
          }
        }
      };
      applyRigTemplateObject(tplSameLen);
      const bAfterTpl = getFixturePanTiltBounds(state.fx[beamIdx], beamIdx);
      const tplPanMin = bAfterTpl.panMin, tplPanMax = bAfterTpl.panMax;
      const tplOrphanRemoved = !(state.ptLimit.byFixture && state.ptLimit.byFixture["999"]);
      uiStubNames.forEach((k) => { if (savedStubs[k] === undefined) delete globalThis[k]; else globalThis[k] = savedStubs[k]; });
      if (!hadRfm) delete globalThis.renderedFaderMode; else globalThis.renderedFaderMode = prevRfm;
      state.ptLimit = prevPtLim;
      markFixtureLimitsLutDirty();

      // E. setLockMode("partial") wajib memanggil toggleQuickDockPinPicker(false)
      let pinPickerClosedArg = null;
      const prevQdToggle = globalThis.toggleQuickDockPinPicker;
      globalThis.toggleQuickDockPinPicker = (v) => { pinPickerClosedArg = v; return false; };
      setLockMode("partial");
      setLockMode("off");
      if (prevQdToggle === undefined) delete globalThis.toggleQuickDockPinPicker; else globalThis.toggleQuickDockPinPicker = prevQdToggle;

      // F. getActiveSubDimSummary() wajib menandai Mute/Hue/Sat/Strobe aktif walau pct === 100
      resetGroupSubDims(false);
      setGroupMasterFx("beam", { mute: true }, true);
      setGroupMasterFx("par", { hue: 120, sat: 0, strobe: 180 }, true);
      const gmSum = getActiveSubDimSummary();
      const gmHasAll = !!(gmSum && gmSum.anyReduced && gmSum.muteCount === 1 && gmSum.hueCount === 1 && gmSum.satCount === 1 && gmSum.strobeCount === 1);
      resetGroupSubDims(false);

      return {
        dropPan, dropTilt, clipOnlyPan, clipOnlyTilt, blIsFlash, blIsBlinder,
        sizeMulAfterNan, sanParBeats, sanStrBeats,
        prevFxLen, curFxLen: state.fx.length, tplPanMin, tplPanMax, tplOrphanRemoved,
        pinPickerClosedArg, gmHasAll
      };
    })()`);

    assert.ok(r.dropPan >= 90 && r.dropPan <= 140, "Blind Freeze Drop Hit Pan wajib dijepit per-fixture limiter [90..140]");
    assert.ok(r.dropTilt >= 70 && r.dropTilt <= 110, "Blind Freeze Drop Hit Tilt wajib dijepit per-fixture limiter [70..110]");
    assert.equal(r.clipOnlyPan, 90, "Blind Freeze fast-path wajib tetap menjepit held.pan keluar batas limiter baru ke 90");
    assert.equal(r.clipOnlyTilt, 110, "Blind Freeze fast-path wajib tetap menjepit held.tilt keluar batas limiter baru ke 110");
    assert.equal(r.blIsFlash, false, "Blind Freeze Group Blinder tidak boleh mencemari flag Emergency isFlashingThis");
    assert.equal(r.blIsBlinder, true, "Blind Freeze Group Blinder wajib mengeset isBlinder=true");
    assert.equal(Number.isFinite(r.sizeMulAfterNan), true, "setCueSlotLiveSize(NaN) tidak boleh menghasilkan NaN");
    assert.equal(r.sizeMulAfterNan, 1, "setCueSlotLiveSize(NaN) wajib fallback aman ke 1.0");
    assert.equal(r.sanParBeats, 4, "sanitizeProjectData wajib men-sanitasi dynamicFx.ppPar.beats korup ('bad') ke default 4");
    assert.equal(r.sanStrBeats, 0.25, "sanitizeProjectData wajib menjepit dynamicFx.ppStrobe.beats negatif (-3) ke pecahan beat aman 0.25");
    assert.equal(r.curFxLen, r.prevFxLen, "Template audit panjang fixture sama");
    assert.equal(r.tplPanMin, 100, "applyRigTemplateObject wajib langsung memperbarui Fixture Limits LUT (panMin=100)");
    assert.equal(r.tplPanMax, 130, "applyRigTemplateObject wajib langsung memperbarui Fixture Limits LUT (panMax=130)");
    assert.equal(r.tplOrphanRemoved, true, "applyRigTemplateObject wajib membuang byFixture out-of-bounds (999)");
    assert.equal(r.pinPickerClosedArg, false, "setLockMode('partial') wajib menutup Quick Dock Pin Picker");
    assert.equal(r.gmHasAll, true, "getActiveSubDimSummary wajib mendeteksi Mute/Hue/Sat/Strobe aktif walau pct=100");
  });

  // 15. Regresi v15.0.0 Fase 2: Cross-Module MIDI, Multi-Cell, Auto-Arrange, Live Mixer Custom Group & Phaser XY
  await runTest("15. v15.0 Fase 2 Audit: MIDI Release, Impact Timestamp, Custom Group Sync & Auto-Arrange Guard", () => {
    resetDeterministicRig(evalInEngine);
    const r = evalInEngine(`(() => {
      // A. Momentary MIDI Note -> continuous (master_dim) wajib reset ke 0 saat masuk Full Lock (forceRelease)
      const prevMm = state.midiMap ? JSON.parse(JSON.stringify(state.midiMap)) : makeDefaultMidiMap();
      const prevMasterDim = masterDim;
      state.midiMap = {
        enabled: true,
        softTakeover: false,
        ledFeedback: false,
        entries: [
          { id: "t_mm_dim", msgType: "note", channel: 0, num: 60, keyCode: "", keyLabel: "", actionType: "master_dim", actionId: "", mode: "momentary", execMode: "", label: "Mom Master" },
          { id: "t_mm_imp", msgType: "note", channel: 0, num: 61, keyCode: "", keyLabel: "", actionType: "pin", actionId: "impact:strobe_hit", mode: "momentary", execMode: "", label: "Pin Impact" },
          { id: "t_mm_kbd", msgType: "kbd", channel: -1, num: 0, keyCode: "Space", keyLabel: "SPACE", actionType: "blackout", actionId: "", mode: "momentary", execMode: "", label: "Kbd BO" }
        ]
      };
      rebuildMidiLookupTables();

      // Tahan momentary master_dim -> 100%, lalu masuk Full Lock -> wajib kembali 0% (tidak nyangkut!)
      masterDim = 50;
      handleMidiMessageBytes(0x90, 60, 127);
      const dimWhileHeld = masterDim;
      setLockMode("full");
      const dimAfterFullLock = masterDim;
      const hasKbdInFullLock = hasMidiKbdBinding("Space");
      setLockMode("off");
      const hasKbdWhenUnlocked = hasMidiKbdBinding("Space");
      const hasKbdUnbound = hasMidiKbdBinding("KeyZ");

      // B. pin:impact:strobe_hit wajib menyetel liveImpactStartMs.strobe_hit > 0
      liveImpact.strobe_hit = false;
      liveImpactStartMs.strobe_hit = 0;
      activeNowMs = 12345;
      handleMidiMessageBytes(0x90, 61, 127);
      const impOn = !!liveImpact.strobe_hit;
      const impStartMs = liveImpactStartMs.strobe_hit;
      handleMidiMessageBytes(0x80, 61, 0);
      const impOffAfterUp = !liveImpact.strobe_hit;

      // C. setGroupMaster & setGroupMasterFx wajib memanggil syncCustomBoardActiveStates()
      let customSyncCalls = 0;
      const prevSyncCb = globalThis.syncCustomBoardActiveStates;
      globalThis.syncCustomBoardActiveStates = () => { customSyncCalls++; };
      setGroupMaster("beam", 75, "scale", true);
      setGroupMasterFx("beam", { hue: 30 }, true);
      resetGroupSubDims(false);
      if (prevSyncCb === undefined) delete globalThis.syncCustomBoardActiveStates; else globalThis.syncCustomBoardActiveStates = prevSyncCb;

      // D. autoArrangeFixtures dengan mode tidak valid wajib return false tanpa pushUndo / mutasi manualPos
      if (!state.layout2d) state.layout2d = makeDefaultLayout2d();
      state.layout2d.manualPos = { "0": { u: 0.25, v: 0.5 } };
      const undoBeforeBadArr = undoStack.length;
      const badArrRes = autoArrangeFixtures("invalid_mode_xyz");
      const undoAfterBadArr = undoStack.length;
      const manualPosPreserved = !!(state.layout2d.manualPos && state.layout2d.manualPos["0"]);

      // E. addMultiCellFixtureArray over-limit tidak mengorupsi state.fx / customGroups
      const fxLenBefore = state.fx.length;
      const grpLenBefore = (state.customGroups || []).length;
      const prevMaxCh = state.maxCh;
      state.maxCh = 20;
      const overRes = addMultiCellFixtureArray({ rows: 4, cols: 4, profileId: "builtin_pixel_rgb3" });
      const fxLenAfterOver = state.fx.length;
      const grpLenAfterOver = (state.customGroups || []).length;
      state.maxCh = prevMaxCh;

      // F. Phaser XY _phXyLastCoordKey adalah integer (0-alloc) & clampPhaserStepToSafeBounds patuh bounds
      const coordKeyIsNum = typeof _phXyLastCoordKey === "number";

      // Restore state
      state.midiMap = prevMm;
      rebuildMidiLookupTables();
      masterDim = prevMasterDim;

      return {
        dimWhileHeld, dimAfterFullLock, hasKbdInFullLock, hasKbdWhenUnlocked, hasKbdUnbound,
        impOn, impStartMs, impOffAfterUp,
        customSyncCalls,
        badArrRes, undoBeforeBadArr, undoAfterBadArr, manualPosPreserved,
        overOk: !!(overRes && overRes.ok), fxLenBefore, fxLenAfterOver, grpLenBefore, grpLenAfterOver,
        coordKeyIsNum
      };
    })()`);

    assert.equal(r.dimWhileHeld, 100, "Momentary MIDI Note -> master_dim wajib naik ke 100 saat ditekan");
    assert.equal(r.dimAfterFullLock, 0, "setLockMode('full') wajib melepas momentary MIDI continuous kembali ke 0 (forceRelease)");
    assert.equal(r.hasKbdInFullLock, false, "hasMidiKbdBinding wajib false saat Full Lock");
    assert.equal(r.hasKbdWhenUnlocked, true, "hasMidiKbdBinding wajib true untuk tombol Space yang ter-map");
    assert.equal(r.hasKbdUnbound, false, "hasMidiKbdBinding wajib false untuk tombol yang tidak ter-map");
    assert.equal(r.impOn, true, "MIDI pin impact:strobe_hit wajib mengaktifkan liveImpact.strobe_hit");
    assert.equal(r.impStartMs, 12345, "MIDI pin impact:strobe_hit wajib menyetel liveImpactStartMs.strobe_hit");
    assert.equal(r.impOffAfterUp, true, "MIDI Note Off momentary impact wajib mematikan liveImpact.strobe_hit");
    assert.ok(r.customSyncCalls >= 2, "setGroupMaster & setGroupMasterFx wajib memanggil syncCustomBoardActiveStates()");
    assert.equal(r.badArrRes, false, "autoArrangeFixtures dengan mode tidak valid wajib mengembalikan false");
    assert.equal(r.undoAfterBadArr, r.undoBeforeBadArr, "autoArrangeFixtures mode invalid tidak boleh pushUndo");
    assert.equal(r.manualPosPreserved, true, "autoArrangeFixtures mode invalid tidak boleh menghapus layout2d.manualPos");
    assert.equal(r.overOk, false, "addMultiCellFixtureArray over-limit DMX wajib ditolak bersih");
    assert.equal(r.fxLenAfterOver, r.fxLenBefore, "addMultiCellFixtureArray over-limit tidak boleh mengubah state.fx");
    assert.equal(r.grpLenAfterOver, r.grpLenBefore, "addMultiCellFixtureArray over-limit tidak boleh menambah customGroups");
    assert.equal(r.coordKeyIsNum, true, "Phaser XY _phXyLastCoordKey wajib integer (0 alokasi string per frame)");
  });

  // 16. Regresi v15.0.0 Fase 3: Super Scene Cross-Module Ownership, Undo/Export Overlay, Custom Group Key, Scene Master Cancel & Orphan 60fps
  await runTest("16. v15.0 Fase 3 Audit: Super Scene Undo/Export Overlay, Custom Group grp:, Scene Master Cancel, Orphan 60fps & NaN Guard", () => {
    resetDeterministicRig(evalInEngine);
    const r = evalInEngine(`(() => {
      stopSuperScene(false, true);
      stopPlayback(false, false);

      // Siapkan 1 Cue & 1 Custom Group
      const bk = state.cueBanks[0];
      bk.buttons = [
        {
          id: "ss_cue_1",
          name: "SS Cue 1",
          color: "#38bdf8",
          target: "all",
          pressMode: "toggle",
          priority: "ltp",
          loop: true,
          offOnOverwrite: true,
          steps: [{ time: 0, hold: 0, state: snapAll(false).map((s) => Object.assign({}, s, { dim: 220 })) }]
        }
      ];
      state.customGroups = [{ id: "cg_ss_test", name: "Front Truss", indices: [0, 1] }];
      reconcileGroupMasters();
      setGroupMaster("grp:cg_ss_test", 100, "scale", true);
      setLiveRecipeColors("#112233", "#445566", { presetKey: "custom", skipUndo: true, skipPersist: true, triggerFade: false });

      // Buat Super Scene uji dengan: Cue, Custom Group Mixer (legacy unprefixed + grp:), Recipe, Orphan FX/Look, dan NaN block
      state.superScenes = [{
        id: "ss_audit_16",
        name: "Audit F3",
        audioName: "",
        bpm: 120,
        durationSec: 30,
        loop: false,
        snapBeat: true,
        tracks: [
          {
            id: "trk_1", name: "Cue", muted: false, solo: false,
            blocks: [{ id: "b_cue", kind: "cue", refId: "ss_cue_1", label: "SS Cue", startSec: 0, durSec: 10, color: "#3b82f6", params: {} }]
          },
          {
            id: "trk_2", name: "Mix+Rec", muted: false, solo: false,
            blocks: [
              { id: "b_mix_cg", kind: "mixer", refId: "cg_ss_test", label: "CG Mix", startSec: 0, durSec: 10, color: "#f59e0b", params: { groupKey: "cg_ss_test", pct: 45, strobe: 90 } },
              { id: "b_rec", kind: "recipe", refId: "custom", label: "Rec", startSec: 0, durSec: 10, color: "#10b981", params: { presetKey: "custom", colA: "#ff00aa", colB: "#00ffaa" } }
            ]
          },
          {
            id: "trk_3", name: "Orphans+NaN", muted: false, solo: false,
            blocks: [
              { id: "b_orph_fx", kind: "fx", refId: "tidak_ada_pat_xyz", label: "Orphan FX", startSec: 0, durSec: 10, color: "#06b6d4", params: { fxKind: "beam", patternKey: "tidak_ada_pat_xyz" } },
              { id: "b_orph_lk", kind: "look", refId: "tidak_ada_look_xyz", label: "Orphan Look", startSec: 0, durSec: 10, color: "#eab308", params: {} },
              { id: "b_orph_mx", kind: "mixer", refId: "grp:cg_hilang", label: "Orphan Mix", startSec: 0, durSec: 10, color: "#f59e0b", params: { groupKey: "grp:cg_hilang", pct: 20 } },
              { id: "b_nan_rec", kind: "recipe", refId: "custom", label: "NaN Rec", startSec: NaN, durSec: 5, color: "#10b981", params: { presetKey: "custom", colA: "#010203", colB: "#040506" } }
            ]
          }
        ]
      }];
      state.activeSuperSceneId = "ss_audit_16";

      // A. Scrub ke t=2s: Custom Group mixer (termasuk legacy unprefixed id) wajib aktif ke 45%, Recipe ke #ff00aa, NaN block di-skip, Orphan FX/Look TIDAK klaim ownership
      scrubSuperSceneTo(2, { skipUi: true });
      const cgEntry = getGroupMasterEntry("grp:cg_ss_test");
      const cgPctActive = cgEntry ? cgEntry.pct : -1;
      const cgStrobeActive = cgEntry ? cgEntry.strobe : -1;
      const recColActive = state.colorRecipes ? state.colorRecipes.colA : "";
      const orphanBeamOwned = !!_ssOwnedFx.beam;
      const orphanLookOwned = !!_ssOwnedLook;
      const orphanFxMarked = isSuperSceneBlockOrphan(state.superScenes[0].tracks[2].blocks[0]);
      const orphanMixMarked = isSuperSceneBlockOrphan(state.superScenes[0].tracks[2].blocks[2]);
      const validMixMarked = isSuperSceneBlockOrphan(state.superScenes[0].tracks[1].blocks[0]);

      // B. captureUndoSnapshot() & buildExportText('json') wajib menyimpan baseline bersih (#112233 & 100%), BUKAN override sementara Super Scene!
      const undoSnapObj = JSON.parse(captureUndoSnapshot());
      const exportObj = JSON.parse(buildExportText("json"));
      const undoRecColA = undoSnapObj.colorRecipes ? undoSnapObj.colorRecipes.colA : "";
      const undoCgPct = (undoSnapObj.groupMasters && undoSnapObj.groupMasters["grp:cg_ss_test"]) ? undoSnapObj.groupMasters["grp:cg_ss_test"].pct : -1;
      const exportRecColA = exportObj.colorRecipes ? exportObj.colorRecipes.colA : "";
      const exportCgPct = (exportObj.groupMasters && exportObj.groupMasters["grp:cg_ss_test"]) ? exportObj.groupMasters["grp:cg_ss_test"].pct : -1;

      // C. Scene Master Arm -> Cancel saat Super Scene punya Cue aktif TIDAK boleh mempromosikan Cue Super Scene ke _manualCueIds!
      playSuperScene(false);
      const cueOwnedBeforeSm = isCueOwnedBySuperScene("ss_cue_1");
      armSceneMaster();
      // Coba createSuperScene() & loadAudioFile() saat Scene Master ARMED & Super Scene punya owned -> wajib ditolak agar staging tidak korup!
      const createdDuringSm = createSuperScene("Blocked Scene");
      const prevAudioFile = audioDecodedFile;
      loadAudioFile({ name: "blocked_during_sm.mp3" });
      const audioBlockedDuringSm = (audioDecodedFile === prevAudioFile) && hasSuperSceneOwnedState();
      cancelSceneMaster(true);
      const cueStillInManualAfterCancel = _manualCueIds.has("ss_cue_1");
      stopSuperScene(false, true);
      const cueRunningAfterStop = isCueBtnRunning("ss_cue_1");
      const recColAfterStop = state.colorRecipes ? state.colorRecipes.colA : "";
      const cgPctAfterStop = (getGroupMasterEntry("grp:cg_ss_test") || {}).pct;

      // D. sanitizeProjectData wajib menormalisasi mixer groupKey custom unprefixed -> "grp:<id>"
      const san = sanitizeProjectData({
        app: "previs3d",
        fx: state.fx,
        customGroups: [{ id: "cg_san_1", name: "San Group", indices: [0] }],
        superScenes: [{
          id: "ss_s1", name: "San SS", bpm: 120, durationSec: 20,
          tracks: [{
            id: "t1", name: "T1", muted: false, solo: false,
            blocks: [{ id: "b1", kind: "mixer", refId: "cg_san_1", startSec: 0, durSec: 4, params: { groupKey: "cg_san_1", pct: 60 } }]
          }]
        }]
      });
      const sanGroupKey = san.superScenes[0].tracks[0].blocks[0].params.groupKey;

      // E. applyRigTemplateObject wajib menghentikan Super Scene & melepas owned state bersih
      playSuperScene(true);
      const playingBeforeTpl = isSuperScenePlaying();
      const uiStubNames = ["renderColorSwatches", "renderPalettes", "syncMasterBarUI", "syncSelectionUI", "syncFadersAndRig", "renderProfileEditor", "renderTestRawUI", "renderDMX", "updateHeaderMeta", "syncRigProUI"];
      const savedStubs = {};
      uiStubNames.forEach((k) => { savedStubs[k] = globalThis[k]; if (typeof globalThis[k] !== "function") globalThis[k] = () => {}; });
      const hadRfm = Object.prototype.hasOwnProperty.call(globalThis, "renderedFaderMode");
      const prevRfm = globalThis.renderedFaderMode;
      globalThis.renderedFaderMode = "";
      applyRigTemplateObject({ name: "SS Stop Tpl", fx: state.fx.map((f) => Object.assign({}, f)) });
      const playingAfterTpl = isSuperScenePlaying();
      const ownedAfterTpl = hasSuperSceneOwnedState();
      uiStubNames.forEach((k) => { if (savedStubs[k] === undefined) delete globalThis[k]; else globalThis[k] = savedStubs[k]; });
      if (!hadRfm) delete globalThis.renderedFaderMode; else globalThis.renderedFaderMode = prevRfm;

      return {
        cgPctActive, cgStrobeActive, recColActive,
        orphanBeamOwned, orphanLookOwned, orphanFxMarked, orphanMixMarked, validMixMarked,
        undoRecColA, undoCgPct, exportRecColA, exportCgPct,
        cueOwnedBeforeSm, createdDuringSm, audioBlockedDuringSm, cueStillInManualAfterCancel, cueRunningAfterStop,
        recColAfterStop, cgPctAfterStop, sanGroupKey,
        playingBeforeTpl, playingAfterTpl, ownedAfterTpl
      };
    })()`);

    assert.equal(r.cgPctActive, 45, "Super Scene mixer block untuk Custom Group wajib mengeset Group Master pct=45");
    assert.equal(r.cgStrobeActive, 90, "Super Scene mixer block untuk Custom Group wajib mengeset Group Master strobe=90");
    assert.equal(r.recColActive, "#ff00aa", "Super Scene recipe block aktif wajib menerapkan #ff00aa (NaN block wajib di-skip)");
    assert.equal(r.orphanBeamOwned, false, "Orphan FX block tidak boleh mengklaim _ssOwnedFx.beam");
    assert.equal(r.orphanLookOwned, false, "Orphan Look block tidak boleh mengklaim _ssOwnedLook");
    assert.equal(r.orphanFxMarked, true, "Orphan FX block wajib terdeteksi oleh isSuperSceneBlockOrphan()");
    assert.equal(r.orphanMixMarked, true, "Orphan Mixer custom group wajib terdeteksi oleh isSuperSceneBlockOrphan()");
    assert.equal(r.validMixMarked, false, "Mixer block custom group valid wajib bukan orphan");
    assert.equal(r.undoRecColA, "#112233", "captureUndoSnapshot() wajib menyimpan baseline Recipe bersih (#112233), bukan override Super Scene");
    assert.equal(r.undoCgPct, 100, "captureUndoSnapshot() wajib menyimpan baseline Group Master bersih (100%), bukan override Super Scene");
    assert.equal(r.exportRecColA, "#112233", "buildExportText('json') wajib mengekspor baseline Recipe bersih (#112233)");
    assert.equal(r.exportCgPct, 100, "buildExportText('json') wajib mengekspor baseline Group Master bersih (100%)");
    assert.equal(r.cueOwnedBeforeSm, true, "Cue yang dimulai Super Scene wajib tercatat di isCueOwnedBySuperScene()");
    assert.equal(r.createdDuringSm, null, "createSuperScene() wajib ditolak saat Scene Master ARMED & Super Scene masih memegang owned state");
    assert.equal(r.audioBlockedDuringSm, true, "loadAudioFile() wajib ditolak saat Scene Master ARMED & Super Scene masih memegang owned state agar staging tidak korup");
    assert.equal(r.cueStillInManualAfterCancel, false, "cancelSceneMaster() DILARANG mempromosikan Cue milik Super Scene ke _manualCueIds");
    assert.equal(r.cueRunningAfterStop, false, "stopSuperScene() setelah cancelSceneMaster() wajib tetap bisa mematikan Cue milik Super Scene");
    assert.equal(r.recColAfterStop, "#112233", "stopSuperScene() wajib memulihkan Recipe baseline ke #112233");
    assert.equal(r.cgPctAfterStop, 100, "stopSuperScene() wajib memulihkan Custom Group Master baseline ke 100%");
    assert.equal(r.sanGroupKey, "grp:cg_san_1", "sanitizeProjectData wajib menormalisasi custom groupKey unprefixed ke 'grp:cg_san_1'");
    assert.equal(r.playingBeforeTpl, true, "Super Scene aktif sebelum applyRigTemplateObject");
    assert.equal(r.playingAfterTpl, false, "applyRigTemplateObject wajib menghentikan Super Scene");
    assert.equal(r.ownedAfterTpl, false, "applyRigTemplateObject wajib melepas seluruh owned state Super Scene");
  });

  // --------------------------------------------------------------------------
  // TEST 17: v13.1 Blind Pro Cross-Module Audit (Export/Undo, rawCh, Rig Revert, Include Lock, AI Helper)
  // --------------------------------------------------------------------------
  await runTest("17. v13.1 Blind Pro Audit: Safe Export/Undo Overlay, Freeze rawCh Isolation, Rig Revert & Include Lock Guard", () => {
    resetDeterministicRig(evalInEngine);
    const r = evalInEngine(`(() => {
      stopPlayback(false, false);
      if (typeof stopSuperScene === "function") stopSuperScene(false, true);
      if (typeof resetBlindRuntimeState === "function") resetBlindRuntimeState();
      if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
      setLockMode("off");

      const uiStubNames = ["rebuild3D", "renderColorSwatches", "renderPresetLibraryUI", "renderProfileEditor", "syncSelectionUI", "syncFadersAndRig", "renderTestRawUI", "renderDMX", "sendFailsafeConfigToEsp32", "syncRigProUI", "syncFaderProUI", "syncLiveRecipeUI", "syncLayout2dUI", "syncPatternUI", "syncChaseUI", "syncPhaserUI", "syncPixelMapUI", "renderCueList", "updateHeaderMeta", "syncMasterBarUI", "renderPalettes"];
      const savedStubs = {};
      uiStubNames.forEach((k) => { savedStubs[k] = globalThis[k]; if (typeof globalThis[k] !== "function") globalThis[k] = () => {}; });
      const hadRfm = Object.prototype.hasOwnProperty.call(globalThis, "renderedFaderMode");
      const prevRfm = globalThis.renderedFaderMode;
      globalThis.renderedFaderMode = "";

      try {
        // A. Freeze rawCh isolation: mutating state.fx[0].rawCh in Blind MUST NOT leak into blindHoldEff[0].rawCh
        state.fx[0].dim = 120;
        state.fx[0].rawCh = [10, 20, 30];
        state.colorRecipes.colA = "#123456";
        toggleFaderBlind(true);
        state.fx[0].dim = 250;
        state.fx[0].rawCh[0] = 240;
        state.colorRecipes.colA = "#fedcba";
        const holdRaw0AfterBlindEdit = (Array.isArray(blindHoldEff) && blindHoldEff[0] && Array.isArray(blindHoldEff[0].rawCh))
          ? blindHoldEff[0].rawCh[0]
          : -1;

        // B. buildExportText("json") during Blind MUST export baseline (dim=120, colA=#123456), NOT draft
        const expBlind = JSON.parse(buildExportText("json"));
        const expBlindDim0 = expBlind.fx[0].dim;
        const expBlindColA = expBlind.colorRecipes.colA;

        // C. autoArrangeFixtures / applyBatchRigEdit / assignProfileToSelectedFixtures during Blind MUST revert Blind first
        sel = new Set([0]);
        autoArrangeFixtures("line", { indices: [0, 1] });
        const blindAfterArrange = !!faderBlind;
        const dim0AfterArrange = state.fx[0].dim;

        // Re-enter Blind, mutate dim, then applyBatchRigEdit -> must auto-revert Blind
        toggleFaderBlind(true);
        state.fx[0].dim = 244;
        sel = new Set([0, 1]);
        applyBatchRigEdit("selected", { angle: true });
        const blindAfterBatch = !!faderBlind;
        const dim0AfterBatch = state.fx[0].dim;

        // Re-enter Blind, mutate dim, then assignProfileToSelectedFixtures -> must auto-revert Blind
        toggleFaderBlind(true);
        state.fx[0].dim = 233;
        const curProfId = state.fx[0].profileId;
        assignProfileToSelectedFixtures(curProfId, false, [0]);
        const blindAfterProf = !!faderBlind;
        const dim0AfterProf = state.fx[0].dim;

        // D. Scene Master ARMED: buildExportText("json") & captureUndoSnapshot() MUST export/snapshot baseline, NOT draft
        state.fx[0].dim = 88;
        state.colorRecipes.colA = "#224466";
        const smArmed = armSceneMaster();
        state.fx[0].dim = 255;
        state.colorRecipes.colA = "#ff00ff";
        const expSm = JSON.parse(buildExportText("json"));
        const undoSm = JSON.parse(captureUndoSnapshot());
        const expSmDim0 = expSm.fx[0].dim;
        const expSmColA = expSm.colorRecipes.colA;
        const undoSmDim0 = undoSm.fx[0].dim;
        const undoSmColA = undoSm.colorRecipes.colA;

        // assignProfileToSelectedFixtures during Scene Master ARMED MUST cancel Scene Master & restore baseline dim=88 before pushUndo
        assignProfileToSelectedFixtures(curProfId, false, [0]);
        const smArmedAfterProf = isSceneMasterArmed();
        const dim0AfterSmProf = state.fx[0].dim;

        // E. includeCueToProgrammer() MUST obey guardLiveLocked even if faderBlind is set
        const prevLock = lockMode;
        const prevLiveLocked = liveLocked;
        lockMode = "partial";
        liveLocked = true;
        faderBlind = true;
        const incBlocked = includeCueToProgrammer("cue_nondestructive", 0, { switchToFader: false });
        faderBlind = false;
        lockMode = prevLock;
        liveLocked = prevLiveLocked;

        return {
          holdRaw0AfterBlindEdit,
          expBlindDim0, expBlindColA,
          blindAfterArrange, dim0AfterArrange,
          blindAfterBatch, dim0AfterBatch,
          blindAfterProf, dim0AfterProf,
          smArmed, expSmDim0, expSmColA, undoSmDim0, undoSmColA,
          smArmedAfterProf, dim0AfterSmProf,
          incBlocked
        };
      } finally {
        uiStubNames.forEach((k) => { if (savedStubs[k] === undefined) delete globalThis[k]; else globalThis[k] = savedStubs[k]; });
        if (!hadRfm) delete globalThis.renderedFaderMode; else globalThis.renderedFaderMode = prevRfm;
      }
    })()`);

    assert.equal(r.holdRaw0AfterBlindEdit, 10, "captureBlindStageOutputs() wajib deep-clone rawCh agar mutasi Blind tidak membocori blindHoldEff");
    assert.equal(r.expBlindDim0, 120, "buildExportText('json') saat Blind wajib mengekspor blindBaseFx.dim (120), bukan draft Blind (250)");
    assert.equal(r.expBlindColA, "#123456", "buildExportText('json') saat Blind wajib mengekspor blindBaseRecipes.colA (#123456)");
    assert.equal(r.blindAfterArrange, false, "autoArrangeFixtures() wajib otomatis mematikan/revert Blind sebelum pushUndo");
    assert.equal(r.dim0AfterArrange, 120, "autoArrangeFixtures() wajib memulihkan baseline Blind (120), bukan draft (250)");
    assert.equal(r.blindAfterBatch, false, "applyBatchRigEdit() wajib otomatis revert Blind sebelum pushUndo");
    assert.equal(r.dim0AfterBatch, 120, "applyBatchRigEdit() wajib memulihkan baseline Blind (120), bukan draft (244)");
    assert.equal(r.blindAfterProf, false, "assignProfileToSelectedFixtures() wajib otomatis revert Blind sebelum pushUndo");
    assert.equal(r.dim0AfterProf, 120, "assignProfileToSelectedFixtures() wajib memulihkan baseline Blind (120), bukan draft (233)");
    assert.equal(r.smArmed, true, "armSceneMaster() harus aktif");
    assert.equal(r.expSmDim0, 88, "buildExportText('json') saat Scene Master ARMED wajib mengekspor baseline dim (88), bukan draft (255)");
    assert.equal(r.expSmColA, "#224466", "buildExportText('json') saat Scene Master ARMED wajib mengekspor baseline Recipe (#224466)");
    assert.equal(r.undoSmDim0, 88, "captureUndoSnapshot() saat Scene Master ARMED wajib merekam baseline dim (88), bukan draft (255)");
    assert.equal(r.undoSmColA, "#224466", "captureUndoSnapshot() saat Scene Master ARMED wajib merekam baseline Recipe (#224466)");
    assert.equal(r.smArmedAfterProf, false, "assignProfileToSelectedFixtures() wajib otomatis membatalkan Scene Master ARMED");
    assert.equal(r.dim0AfterSmProf, 88, "assignProfileToSelectedFixtures() wajib memulihkan baseline Scene Master (88) sebelum mutasi profil");
    assert.equal(r.incBlocked, false, "includeCueToProgrammer() wajib diblokir guardLiveLocked saat liveLocked meskipun faderBlind=true");

    // F. AI Helper safe_act "stop_blind" wajib memanggil revertFaderBlind (bukan langsung commit via toggleFaderBlind(false))
    const aiHelperSrc = fs.readFileSync(path.join(WWW_DIR, "js/ency/14-ai-helper.js"), "utf8");
    const stopBlindMatch = aiHelperSrc.match(/act\.act\s*===\s*"stop_blind"\s*\)\s*\{([^}]+)\}/);
    assert.ok(stopBlindMatch, "Handler safe_act 'stop_blind' harus ditemukan di 14-ai-helper.js");
    assert.ok(stopBlindMatch[1].includes("revertFaderBlind"), "safe_act 'stop_blind' wajib memanggil revertFaderBlind() agar tidak memaksa commit draft Blind");

    // G. Show Lock guards di Tab Fader (12b/12c) & sinkronisasi kalibrasi fisik Rig -> blindBaseFx (15c)
    const faderUiSrc = fs.readFileSync(path.join(WWW_DIR, "js/12b-ui-fader.js"), "utf8");
    const faderProSrc = fs.readFileSync(path.join(WWW_DIR, "js/12c-ui-fader-pro.js"), "utf8");
    const rigEvtSrc = fs.readFileSync(path.join(WWW_DIR, "js/15c-events-cue-test-rig.js"), "utf8");
    assert.ok(faderUiSrc.includes('guardLiveLocked(`Fader Raw Ch ${c}`)'), "Fader Raw Direct wajib dijaga guardLiveLocked");
    assert.ok(faderUiSrc.includes('guardLiveLocked(`Dimmer L${fi + 1}`)'), "Fader Dimmer Bank All wajib dijaga guardLiveLocked");
    assert.ok(faderUiSrc.includes('guardLiveLocked(`Fader ${entry.name}`)'), "Fader Custom Channel wajib dijaga guardLiveLocked");
    assert.ok(faderUiSrc.includes('guardLiveLocked(`Kontrol Cepat ${title}`)'), "Tombol Quick Preset qfx wajib dijaga guardLiveLocked");
    assert.ok(/function commitFaderPrecisionValue[\s\S]{0,220}guardLiveLocked\("Presisi DMX"\)/.test(faderProSrc), "commitFaderPrecisionValue() wajib dijaga guardLiveLocked");
    assert.ok(rigEvtSrc.includes("_syncRigPhysicalToBlindBase") && rigEvtSrc.includes("_pushRigMainUndo"), "Kalibrasi & posisi fisik Tab Rig wajib sinkron ke blindBaseFx dan pushUndo utama");
  });

  // --------------------------------------------------------------------------
  // TEST 18: v13.2 MAtricks Pro Cross-Module Guards (Scene Master Cancel, Kill Strobe Mid-Sweep, Palette Snap & Rig Sort)
  // --------------------------------------------------------------------------
  await runTest("18. v13.2 MAtricks Pro Audit: Scene Master Cancel, Kill Strobe Mid-Sweep, Palette Snap & Rig Sort", () => {
    resetDeterministicRig(evalInEngine);
    const r = evalInEngine(`(() => {
      stopPlayback(false, false);
      if (typeof stopSuperScene === "function") stopSuperScene(false, true);
      if (typeof resetBlindRuntimeState === "function") resetBlindRuntimeState();
      if (typeof resetSceneMasterRuntimeState === "function") resetSceneMasterRuntimeState();
      setLockMode("off");
      const uiStubs = ["rebuild3D", "syncSelectionUI", "syncFadersAndRig", "renderTestRawUI", "renderDMX", "sendFailsafeConfigToEsp32", "persist", "syncLiveDeckProUI", "syncLiveOverrideUI", "syncLiveMatricksUI", "syncSceneMasterUI", "syncActiveHoldStatusStrip", "syncCustomBoardActiveStates", "flushArtNetNow", "notifyAiOperatorOverride", "triggerBeamFxRefresh", "updateHeaderMeta", "syncMasterBarUI", "syncPatternUI", "syncChaseUI", "syncPhaserUI", "syncPixelMapUI", "syncLayout2dUI", "syncLiveRecipeUI", "syncAutoBuskUI", "syncAiDirectorUI", "syncMasterSpeedCrossUI", "syncSuperSceneUI", "syncCueListRunningStates", "syncPlaybackExecUI"];
      const saved = {};
      uiStubs.forEach((k) => { saved[k] = globalThis[k]; if (typeof globalThis[k] !== "function") globalThis[k] = () => {}; });
      try {
        // Siapkan rig 4 Beam (L0..L3) + 2 Par (L4..L5) dengan x teracak agar sortFixturesLeftToRight benar-benar meremap
        state.fx = [
          makeDefaultFixture(0, { type: "beam", x: -3 }),
          makeDefaultFixture(1, { type: "beam", x: -1 }),
          makeDefaultFixture(2, { type: "beam", x: 1 }),
          makeDefaultFixture(3, { type: "beam", x: 3 }),
          makeDefaultFixture(4, { type: "par", x: -2 }),
          makeDefaultFixture(5, { type: "par", x: 2 })
        ];
        state.fx.forEach((f) => { f.dim = 200; f.strobe = 0; f.pan = 128; f.tilt = 110; f.r = 10; f.g = 20; f.b = 30; });
        sel = new Set([0, 1, 2, 3, 4, 5]);
        liveOverride.look = null;
        liveOverride.color = null;
        liveOverride.optics = { gobo: null, prism: null, spin: false, frost: null, strobe: null };
        liveBuskBlend = null;
        smoothTrans = null;
        cueReleaseTransitions = [];
        state.buskFadeSec = 1.5;
        state.matricks = Object.assign(makeDefaultMatricks(), { timingMode: "delay", delaySweepSec: 1.5, wings: 2, paletteTiming: true });
        activeNowMs = 10000;
        activeNowSec = 10;
        invalidateEffFrameCache();

        // A. Scene Master Cancel wajib membuang liveBuskBlend & cueReleaseTransitions dari staging batal (0 kebocoran)
        const smOk = armSceneMaster();
        applyColPalette({ col: 20, rgbw: [255, 0, 0, 0] });
        const hadBlendInSm = !!liveBuskBlend;
        cueReleaseTransitions.push({ t0Ms: activeNowMs, durMs: 1200, maxDelayMs: 500, totalMs: 1700, fromByFx: { 0: { dim: 255, pan: 10, tilt: 10, col: 0 } } });
        cancelSceneMaster(true);
        const blendAfterSmCancel = liveBuskBlend;
        const relAfterSmCancel = cueReleaseTransitions.length;
        activeNowMs = 10100; activeNowSec = 10.1;
        invalidateEffFrameCache();
        const effParAfterCancel = computeEffectiveFixtureOutput(4, state.fx[4], 10.1, true);

        // B. Kill Strobe wajib tembus 0ms meski liveBuskBlend (Delay Sweep) sedang berjalan dengan fromArr.strobe=200
        state.fx[0].strobe = 200; state.fx[3].strobe = 200;
        activeNowMs = 20000; activeNowSec = 20;
        invalidateEffFrameCache();
        captureBuskFadeFrom([0, 1, 2, 3], { opticsOnly: true });
        applyLiveOpticOverride("kill_strobe");
        activeNowMs = 20050; activeNowSec = 20.05;
        invalidateEffFrameCache();
        const strobeAfterKillMidSweep0 = computeEffectiveFixtureOutput(0, state.fx[0], 20.05, true).strobe;
        const strobeAfterKillMidSweep3 = computeEffectiveFixtureOutput(3, state.fx[3], 20.05, true).strobe;
        clearLiveOpticsOverride(true);
        state.fx[0].strobe = 0; state.fx[3].strobe = 0;

        // C. Palette Snap (paletteTiming=false) wajib membuang liveBuskBlend stale yang masih berjalan
        state.matricks.paletteTiming = true;
        activeNowMs = 30000; activeNowSec = 30;
        applyPosPalette({ preset: "fan" }, true);
        const blendDuringPalTimed = !!liveBuskBlend;
        state.matricks.paletteTiming = false;
        activeNowMs = 30100; activeNowSec = 30.1;
        applyPosPalette({ preset: "center" }, true);
        const blendAfterPosSnap = liveBuskBlend;
        state.matricks.paletteTiming = true;
        applyLiveSingleColor("Biru");
        const blendBeforeColSnap = !!liveBuskBlend;
        state.matricks.paletteTiming = false;
        applyColPalette({ col: 32, rgbw: [0, 255, 0, 0] });
        const blendAfterColSnap = liveBuskBlend;

        // D. sortFixturesLeftToRight() wajib membersihkan liveBuskBlend & smoothTrans agar indeks lama tidak bentrok tipe
        state.matricks.paletteTiming = true;
        activeNowMs = 40000; activeNowSec = 40;
        captureBuskFadeFrom([0, 1, 2, 3, 4, 5]);
        smoothTrans = { t0: 40000, durMs: 1000, maxDelayMs: 500, totalMs: 1500, fromMap: new Map(), toMap: new Map() };
        const hadBlendBeforeSort = !!liveBuskBlend;
        sortFixturesLeftToRight();
        const blendAfterSort = liveBuskBlend;
        const smoothAfterSort = smoothTrans;
        invalidateEffFrameCache();
        const eff0AfterSort = computeEffectiveFixtureOutput(0, state.fx[0], 40.1, true);

        // E. cueGoBack() pada multi-step Cue wajib memanggil _assignCueSlotSweepDelays(sl) agar sweep tidak stale
        state.matricks = Object.assign(makeDefaultMatricks(), { timingMode: "delay", delaySweepSec: 0, wings: 0 });
        const bk0 = getActiveCueBank();
        const mkStepState = (dVal) => state.fx.map((f) => Object.assign(makeFixtureState(f), { dim: dVal }));
        const goBackBtn = {
          id: "cue_goback_sweep_test",
          name: "GoBackSweep",
          trigger: "go",
          curve: "smooth",
          target: "all",
          steps: [
            { name: "S1", time: 0.6, hold: 0, state: mkStepState(100) },
            { name: "S2", time: 1.2, hold: 0, state: mkStepState(255) }
          ]
        };
        bk0.buttons.push(goBackBtn);
        activeNowMs = 50000; activeNowSec = 50;
        startCueButton(goBackBtn.id, "button", bk0.buttons.length - 1, 0, activeNowMs);
        const slGb = getCueSlotByBtnId(goBackBtn.id);
        const sweepBeforeGoNext = slGb ? slGb.sweepMaxDelayMs : -1;
        activeNowMs = 51000; activeNowSec = 51;
        cueGoNext();
        state.matricks.delaySweepSec = 1.2;
        activeNowMs = 52000; activeNowSec = 52;
        cueGoBack();
        const sweepAfterGoBackOn = slGb ? slGb.sweepMaxDelayMs : -1;
        activeNowMs = 53000; activeNowSec = 53;
        cueGoNext();
        state.matricks.delaySweepSec = 0;
        activeNowMs = 54000; activeNowSec = 54;
        cueGoBack();
        const sweepAfterGoBackOff = slGb ? slGb.sweepMaxDelayMs : -1;
        stopPlayback(false, false);
        bk0.buttons.pop();

        return {
          smOk, hadBlendInSm, blendAfterSmCancel, relAfterSmCancel,
          parRAfterCancel: effParAfterCancel.r,
          strobeAfterKillMidSweep0, strobeAfterKillMidSweep3,
          blendDuringPalTimed, blendAfterPosSnap, blendBeforeColSnap, blendAfterColSnap,
          hadBlendBeforeSort, blendAfterSort, smoothAfterSort,
          panFiniteAfterSort: Number.isFinite(eff0AfterSort.pan),
          sweepBeforeGoNext, sweepAfterGoBackOn, sweepAfterGoBackOff
        };
      } finally {
        uiStubs.forEach((k) => { if (saved[k] === undefined) delete globalThis[k]; else globalThis[k] = saved[k]; });
      }
    })()`);

    assert.equal(r.smOk, true, "armSceneMaster() harus aktif");
    assert.equal(r.hadBlendInSm, true, "Staging Live Color saat Scene Master harus membuat liveBuskBlend");
    assert.equal(r.blendAfterSmCancel, null, "cancelSceneMaster() wajib mengosongkan liveBuskBlend agar warna staging batal tidak bocor");
    assert.equal(r.relAfterSmCancel, 0, "cancelSceneMaster() wajib mengosongkan cueReleaseTransitions");
    assert.equal(r.parRAfterCancel, 10, "Output Par pasca cancelSceneMaster() wajib kembali ke baseline R=10 (0 kebocoran merah staging)");
    assert.equal(r.strobeAfterKillMidSweep0, 0, "Kill Strobe wajib tembus 0ms pada L0 meski Delay Sweep sedang berjalan");
    assert.equal(r.strobeAfterKillMidSweep3, 0, "Kill Strobe wajib tembus 0ms pada L3 meski Delay Sweep sedang berjalan");
    assert.equal(r.blendDuringPalTimed, true, "applyPosPalette() dengan paletteTiming=true harus membuat liveBuskBlend");
    assert.equal(r.blendAfterPosSnap, null, "applyPosPalette() saat paletteTiming=false (Snap) wajib membuang liveBuskBlend lama");
    assert.equal(r.blendBeforeColSnap, true, "Live Color sebelum Color Palette Snap harus membuat liveBuskBlend");
    assert.equal(r.blendAfterColSnap, null, "applyColPalette() saat paletteTiming=false (Snap) wajib membuang liveBuskBlend lama");
    assert.equal(r.hadBlendBeforeSort, true, "Harus ada liveBuskBlend sebelum sortFixturesLeftToRight()");
    assert.equal(r.blendAfterSort, null, "sortFixturesLeftToRight() wajib membersihkan liveBuskBlend agar indeks lama tidak bentrok");
    assert.equal(r.smoothAfterSort, null, "sortFixturesLeftToRight() wajib membersihkan smoothTrans");
    assert.equal(r.panFiniteAfterSort, true, "Output setelah sortFixturesLeftToRight() wajib finite (bebas NaN)");
    assert.equal(r.sweepBeforeGoNext, 0, "Cue dimulai dengan delaySweepSec=0 harus memiliki sweepMaxDelayMs=0");
    assert.ok(r.sweepAfterGoBackOn > 1000, "cueGoBack() setelah delaySweepSec=1.2s wajib memperbarui sweepMaxDelayMs (>1000ms)");
    assert.equal(r.sweepAfterGoBackOff, 0, "cueGoBack() setelah delaySweepSec=0 wajib mereset sweepMaxDelayMs ke 0 (tidak stale)");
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
