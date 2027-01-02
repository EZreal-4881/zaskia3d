# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (CORE LIGHTWEIGHT INDEX)

> **Generated:** 2027-01-02T12:23:56.782Z | **Scanned:** 37 file JS (58,500 baris, 1294 fungsi) + `index.html` (4638 baris, 1385 ID)
> **Aturan AI:** File ini memuat kontrak inti (Bagian 0–2 + Indeks Modul). Tarik detail fungsi/DOM/pemanggil on-demand lewat `node scripts/gen-contracts.js` (`--list`, `--find`, `--fn`, `--dom`, `--callers`) atau `graphify` (`query`, `explain`, `path`, `outline`, `callers`).

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01a-state-profiles.js:L468` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L1018` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L1643` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `04-dmx-layers.js:L2233` — Beam discharge (lockDim255 === true) TIDAK bisa diredupkan 20% fisik (>=15 = 255),
- `05-cue-engine.js:L264` — saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Blind tidak korup!
- `06-live-deck.js:L1758` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
- `07-audio-mic.js:L517` — Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
- `11-artnet-dmx.js:L10` — Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
- `11-artnet-dmx.js:L1383` — Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
- `11-artnet-dmx.js:L1504` — DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
- `11-artnet-dmx.js:L1563` — Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.

## 1. Skema Objek `state` Utama

Sumber terdeteksi: `01b-state-defaults.js:state [L416]`

```text
state.stage: call:makeDefaultStage()
state.stagePresets: Array<empty>
state.fx: Array<makeDefaultFixture()>
state.cues: Array<empty>
state.profileBank: _initProfBank
state.profiles: { beam: _initProfBank, par: _initProfBank, strobe: _initProfBank }
state.customPresets: Array<empty>
state.customGroups: Array<empty>
state.patterns: Array<empty>
state.pp: { type: string, size: number, panSize: number, tiltSize: number, rotate: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, wings: number, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string }
state.ppPar: { type: string, intensity: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, wings: number, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string, colA: string, colB: string, useRecipeA: boolean, useRecipeB: boolean, waveform: string, width: number, floor: number }
state.ppStrobe: { type: string, intensity: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, wings: number, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string, colA: string, colB: string, useRecipeA: boolean, useRecipeB: boolean, waveform: string, width: number, floor: number }
state.fxMaster: { sizeMul: number, softSec: number }
state.chase: call:makeDefaultChase()
state.phaser: null
state.customPhasers: Array<empty>
state.pixelMap: null
state.customPixelMaps: Array<empty>
state.matricks: call:makeDefaultMatricks()
state.colorRecipes: call:makeDefaultColorRecipes()
state.layout2d: call:makeDefaultLayout2d()
state.palettes: call:makeDefaultPalettes()
state.ptLimit: { enabled: boolean, panMin: number, panMax: number, tiltMin: number, tiltMax: number, dimMin: number, dimMax: number, byGroup: Object {}, byFixture: Object {} }
state.cueBanks: Array<{ id, name, buttons }>
state.activeCueBankId: string
state.customPages: Array<{ id, name, items }>
state.activeCustomPageId: string
state.customBarFolded: boolean
state.micConfig: { action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean }
state.aiDirector: { profile: string, auth: { motion: boolean, color: boolean, dim: boolean, gobo: boolean }, autoFreeze: boolean, autoStandby: boolean, autoBpm: boolean, autoDropFlash: boolean, bypassMc: boolean, sens: number, audioGain: number, eq16Gains: call:makeDefaultEq16Gains(), noiseFloor: number, vocalBaseRatio: number, deviceId: string, hybridEnabled: boolean, hybridTrigger: string, hybridApplyProfile: boolean, tuning: call:makeDefaultAiTuning(), rlScores: Object {} }
state.aiGen: { engine: string, geminiModel: string, openrouterModel: string, timeoutSec: number, modelFilter: string, termuxUrl: string, termuxModel: string }
state.autoShow: { trackName: string, bpm: number, segments: Array<empty> }
state.artnet: { enabled: boolean, autoStart: boolean, ip: string, port: number, universe: number, hz: number, wakeLock: boolean, failsafeEnabled: boolean, failsafeTimeoutSec: number, failsafeMode: number }
state.esp32Cfg: { txMode: number, wifiChannel: number, dmxTiming: number, wifiMode: number, apHidden: boolean, apSsid: string, apPass: string, staSsid: string, staPass: string }
state.maxCh: number
state.bpm: number
state.bpmSync: boolean
state.simMotor: boolean
state.haze: number
state.mirrorPan: boolean
state.aimY: number
state.tapAimY: number
state.transFadeSec: number
state.buskFadeSec: number
state.customLooks: Object {}
state.autoBuskFilter: { pat: boolean, col: boolean, opt: boolean, chase: boolean }
state.rigTemplates: Array<empty>
state.customKbd: { enabled: boolean, wakeKeyCode: string, wakeKeyLabel: string, idleWarnSec: number }
state.mibCfg: call:makeDefaultMibCfg()
state.groupMasters: call:makeDefaultGroupMasters()
state.lowlightCfg: call:makeDefaultLowlightCfg()
state.sceneMaster: call:makeDefaultSceneMaster()
state.stlMultiBand: call:makeDefaultStlMultiBand()
state.macros: Array<empty>
state.setList: call:makeDefaultSetList()
state.midiMap: call:makeDefaultMidiMap()
state.superScenes: call:makeDefaultSuperScenes()
state.activeSuperSceneId: string
```

### Sub-Skema Factory (`01b-state-defaults.js`)

```text
makeDefaultFixture() -> { type: var, profileId: profId, label: typeof, x: call:clamp(), y: number, z: call:clamp(), addr: number, mount: string, baseYaw: number, headYaw: number, invertPan: boolean, invertTilt: boolean, panRange: number, tiltRange: number, panTrim: number, tiltTrim: number, beamAngle: TYPE_META, dim: type, pan: number, tilt: number, col: wheelDefaults, r: isStrobe, g: isStrobe, b: isStrobe, w: type, strobe: number, prism: number, prot: number, prism2: number, fx: number, zoom: number, gobo: number, focus: number, ptSpeed: number, reset: number, lamp: number, ringDim: number, ringCol: number, ringFx: number, macro: number, speed: number, aux1: number, rawCh: Array<number> }
makeDefaultStage() -> { width: W, depth: D, trussH: H, deckH: number, catwalk: boolean, floorStyle: string, roofType: string, backdrop: string, backdropBri: number, wings: boolean, speakers: boolean, propMode: string, humanCount: number, showHuman: boolean, trussColor: string, trusses: call:makeDefaultTrusses(), enclosure: { enabled: boolean, pad: number, height: number }, quality3d: string, labelShowCh: boolean }
makeDefaultChase() -> { target: string, dimMode: string, waveform: string, width: number, floor: number, dirMode: string, block: number, wings: number, shuffle: boolean, shuffleSeed: number, colMode: string, colA: string, colB: string, colC: string, colD: string, useRecipeA: boolean, useRecipeB: boolean, period: number, beats: number }
makeDefaultPalettes() -> { pos: Array<{ id, name, preset }>, col: Array<{ id, name, col, rgbw }> }
makeDefaultAiTuning() -> { dropBassMin: number, dropRatio: number, calmRelease: number, phaseLockSec: number, patternLockSec: number, standbySec: number, mcHoldSec: number, speedScale: number, sizeScale: number, crossfadeMs: number, slowBalladOverride: boolean, fatigueAutoRest: boolean }
makeDefaultMibCfg() -> { enabled: boolean, scope: string, mode: string, timeMode: string, fixedSec: number, shutterPadMs: number, includeOptics: boolean }
makeDefaultMatricks() -> { timingMode: string, delaySweepSec: number, overlapPct: number, paletteTiming: boolean, wings: number, dirMode: string, block: number, group: number, shuffle: boolean, shuffleSeed: number }
makeDefaultColorRecipes() -> { colA: string, colB: string, presetKey: string }
makeDefaultLayout2d() -> { proj: string, order: Array<empty>, manualPos: Object {} }
makeDefaultGroupMasters() -> { beam: { pct: number, mode: string, mute: boolean, hue: number, sat: number, strobe: number }, par: { pct: number, mode: string, mute: boolean, hue: number, sat: number, strobe: number }, strobe: { pct: number, mode: string, mute: boolean, hue: number, sat: number, strobe: number } }
makeDefaultLowlightCfg() -> { enabled: boolean, levelPct: number, colorKey: string }
makeDefaultSceneMaster() -> { fadeSec: null, autoCommit: boolean, snapAt: number }
makeDefaultStlMultiBand() -> { autoGain: boolean, silentHold: boolean, autoBpm: boolean, bands: { bass: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string }, mid: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string }, high: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string } } }
makeDefaultSetList() -> { visible: boolean, activeIdx: number, songs: Array<empty> }
makeDefaultMidiMap() -> { enabled: boolean, softTakeover: boolean, ledFeedback: boolean, entries: Array<empty> }
makeDefaultSuperScene() -> { id: var, name: var, audioName: string, bpm: number, durationSec: number, loop: boolean, snapBeat: boolean, tracks: Array<{ id, name, muted, solo, blocks }> }
```

## 2. Kontrak DOM, Native Android, ESP32 & Storage

- **localStorage Keys (14):** `STORAGE_KEY="previs3d"`, `THEME_KEY="previs3d_theme"`, `ACCENT_KEY="zaskia3d_accent"`, `STAGE3D_DAYLIGHT_KEY="zaskia3d_stage3d_daylight"`, `QUICK_DOCK_KEY="zaskia3d_quick_dock_v1"`, `GEMINI_KEY_STORAGE="zaskia3d_gemini_key"`, `OPENROUTER_KEY_STORAGE="zaskia3d_openrouter_key"`, `GEMINI_MODELS_CACHE_KEY="zaskia3d_gemini_models_cache"`, `OPENROUTER_MODELS_CACHE_KEY="zaskia3d_openrouter_models_cache"`, `CARD_COLLAPSE_KEY="zaskia3d_cards_v65"`, `MASTER_BAR_COLLAPSE_CARD_KEY="__masterBar__"`, `ENCY_FAV_KEY="zaskia3d_ency_favs"`, `ENCY_COLLAPSE_KEY="zaskia3d_ency_collapsed"`, `ENCY_SPLIT_KEY="zaskia3d_ency_list_mode"`
- **Android Native `window.Capacitor.Plugins.ArtNet` (`android-overlay/ArtNetPlugin.java`, 18 methods):** `getKeyboardStatus`, `getStatus`, `startBackground`, `requestNotifPermission`, `stopBackground`, `sendRaw`, `queryEsp32`, `openExternalUrl`, `send`, `setWakeLock`, `requestMicPermission`, `checkAppPermissions`, `requestAppPermission`, `openAppSettings`, `saveFile`, `listFiles`, `readFile`, `getMemoryStats`
- **ESP32 UDP 6454 (`esp32_artnet_node/esp32_artnet_node.ino`, 1128 baris):** Headers `Z3DSTAT1`, `Z3DPING!`, `Z3DWIFIC`, `Z3DFSCFG`
- **Peta Seksi `www/index.html` (4638 baris, 1385 ID — gunakan `--dom <nama>` untuk cek ID detail):**
  - `#header-viewport` `[L1-L176]` (61 ID)
  - `#stage3DOverlayHost` `[L177-L377]` (71 ID)
  - `#panel-custom` `[L378-L547]` (92 ID)
  - `#panel-ai` `[L548-L896]` (92 ID)
  - `#panel-live` `[L897-L1414]` (181 ID)
  - `#panel-indikator` `[L1415-L1753]` (108 ID)
  - `#panel-ctrl` `[L1754-L1951]` (56 ID)
  - `#panel-fx` `[L1952-L2643]` (211 ID)
  - `#panel-cue` `[L2644-L3093]` (112 ID)
  - `#panel-test` `[L3094-L3152]` (15 ID)
  - `#panel-rig` `[L3153-L3465]` (78 ID)
  - `#panel-dmx` `[L3466-L3913]` (101 ID)
  - `#toastHost` `[L3914-L3916]` (1 ID)
  - `#plotModal` `[L3917-L3935]` (4 ID)
  - `#mixerGuideModal` `[L3936-L4009]` (19 ID)
  - `#encyOverlay` `[L4010-L4095]` (38 ID)
  - `#faderPrecModal` `[L4096-L4125]` (6 ID)
  - `#copyAttrModal` `[L4126-L4156]` (11 ID)
  - `#rigAddModal` `[L4157-L4237]` (18 ID)
  - `#rigSwapModal` `[L4238-L4268]` (6 ID)
  - `#rigBatchModal` `[L4269-L4302]` (9 ID)
  - `#dmxParkModal` `[L4303-L4353]` (20 ID)
  - `#customItemEditModal` `[L4354-L4415]` (24 ID)
  - `#customWidgetAddModal` `[L4416-L4463]` (8 ID)
  - `#customKbdMapModal` `[L4464-L4499]` (13 ID)
  - `#macroMgrModal` `[L4500-L4520]` (6 ID)
  - `#setListModal` `[L4521-L4638]` (24 ID)

## 3. Indeks Modul JS (Ringkas — Detail Fungsi On-Demand)

| File | Baris | Fungsi | Regions (`@region`) |
|---|---:|---:|---|
| `www/js/01a-state-profiles.js` | 1010 | 50 | — |
| `www/js/01b-state-defaults.js` | 507 | 24 | — |
| `www/js/01c-state-runtime.js` | 1205 | 46 | — |
| `www/js/01d-state-sanitizer.js` | 1523 | 6 | — |
| `www/js/02-patterns.js` | 2554 | 56 | — |
| `www/js/03-stage3d.js` | 3126 | 55 | — |
| `www/js/04-dmx-layers.js` | 2460 | 38 | — |
| `www/js/05-cue-engine.js` | 3286 | 76 | — |
| `www/js/06-live-deck.js` | 1795 | 62 | — |
| `www/js/07-audio-mic.js` | 1588 | 41 | — |
| `www/js/08-ai-director.js` | 1791 | 42 | — |
| `www/js/09-ai-cuegen.js` | 1319 | 32 | — |
| `www/js/10-rig-preset-io.js` | 2581 | 53 | — |
| `www/js/11-artnet-dmx.js` | 2873 | 79 | — |
| `www/js/12a-ui-shell.js` | 1843 | 48 | — |
| `www/js/12b-ui-fader.js` | 1160 | 14 | — |
| `www/js/12c-ui-fader-pro.js` | 1013 | 26 | — |
| `www/js/12d-ui-rig-profile.js` | 902 | 17 | — |
| `www/js/12e-ui-fx-chase.js` | 576 | 4 | — |
| `www/js/12f-ui-cue.js` | 1369 | 14 | — |
| `www/js/12g-ui-stage3d.js` | 1377 | 32 | — |
| `www/js/13-custom-board.js` | 3114 | 83 | — |
| `www/js/14-indikator.js` | 1616 | 30 | — |
| `www/js/15a-events-shell-live.js` | 1043 | 4 | — |
| `www/js/15b-events-custom-fader-fx.js` | 1032 | 3 | — |
| `www/js/15c-events-cue-test-rig.js` | 1046 | 3 | — |
| `www/js/15d-events-dmx-net-io.js` | 506 | 2 | — |
| `www/js/15e-events-system-boot.js` | 544 | 4 | — |
| `www/js/16-encyclopedia.js` | 885 | 34 | — |
| `www/js/17-recipes-layout2d.js` | 1500 | 45 | — |
| `www/js/18-phasers.js` | 2699 | 56 | — |
| `www/js/19-pixel-mapper.js` | 1949 | 46 | — |
| `www/js/20-scene-master.js` | 873 | 19 | — |
| `www/js/21-macros-setlist.js` | 888 | 26 | — |
| `www/js/22-midi-mapping.js` | 1352 | 39 | — |
| `www/js/23-super-scene.js` | 2500 | 64 | — |
| `www/js/ency/14-ai-helper.js` | 1095 | 21 | — |
