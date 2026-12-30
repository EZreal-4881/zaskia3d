# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (AI LIGHTWEIGHT INDEX)

> **Generated:** 2026-12-30T21:42:22.240Z | **Scanned:** 37 file JS (56,887 baris, 1281 fungsi) + `index.html` (4638 baris, 1385 ID)
> **Aturan AI:** Gunakan file ini + `GEMINI.md` tanpa membaca file JS/HTML ribuan baris utuh. Tarik potongan kode lewat `node scripts/gen-contracts.js --fn <namaFungsi>` atau `node scripts/gen-contracts.js --dom <panelId>`.

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01a-state-profiles.js:L468` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L1018` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L1601` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `04-dmx-layers.js:L2146` — Beam discharge (lockDim255 === true) TIDAK bisa diredupkan 20% fisik (>=15 = 255),
- `05-cue-engine.js:L249` — saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Blind tidak korup!
- `06-live-deck.js:L1719` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
- `07-audio-mic.js:L471` — Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
- `11-artnet-dmx.js:L10` — Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
- `11-artnet-dmx.js:L1108` — Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
- `11-artnet-dmx.js:L1229` — DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
- `11-artnet-dmx.js:L1288` — Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.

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

## 3. Kontrak Global & Fungsi Publik per Modul JS

### `www/js/01a-state-profiles.js` (1010 baris)
- **Globals (29):** `STORAGE_KEY` (string), `THEME_KEY` (string), `ACCENT_KEY` (string), `STAGE3D_DAYLIGHT_KEY` (string), `QUICK_DOCK_KEY` (string), `MAX_FIXTURES` (number), `MAX_TRUSSES` (number), `DEG2RAD` (number), `RAD2DEG` (number), `TYPE_META` ({ beam: { label, short, defaultAngle }, par: { label, short, defaultAngle }, strobe: { label, short, defaultAngle } }), `DEFAULT_BEAM_WHEEL` (Array<{ name, dmx, css, rgb }>), `GOBO_SLOTS` (Array<{ name, dmx }>), `BUILTIN_PRESETS` (Array<{ id, name, type, builtin, footprint, defaultAngle, useColorWheel, lockDim255, ... }>), `CHANNEL_LABELS` ({ pan: string, panFine: string, tilt: string, tiltFine: string, col: string, dim: string, strobe: string, gobo: string, prism: string, prot: string, ...(+17) }), `_LIM_MAX` (MAX_FIXTURES), `_limPanMinLut` (Float32Array), `_limPanMaxLut` (Float32Array), `_limTiltMinLut` (Float32Array), `_limTiltMaxLut` (Float32Array), `_limDimMinLut` (Float32Array), `_limDimMaxLut` (Float32Array), `_limPtEnLut` (Uint8Array), `_limDimEnLut` (Uint8Array), `_limLutDirty` (boolean), `_limLutFxLen` (number), `_limLutAnyPt` (boolean), `_limLutAnyDim` (boolean), `_ptLimRetScratch` ({ pan: number, tilt: number }), `_limPtBoundsScratch` ({ enabled: boolean, panMin: number, panMax: number, tiltMin: number, tiltMax: number })
- **Functions (50):**
  - `getBlockSizeForFootprint(fp)` `[L15-L17]`
  - `getFixtureBlockSize(f)` `[L19-L24]`
  - `getUsedBlockChannels(fxList)` `[L26-L29]`
  - `getRigCapacitySummary(fxList)` `[L31-L37]`
  - `getFixtureDisplayName(f, idx)` `[L39-L46]`
  - `makeDefaultOffsForType(type)` `[L80-L92]`
  - `makeDefaultLocateForType(type)` `[L94-L106]`
  - `shouldCustomChannelBlackout(name)` `[L226-L232]`
  - `normalizeCustomChMap(raw)` `[L234-L246]`
  - `cloneProfileObj(src)` `[L248-L292]`
  - `makeDefaultProfileBank()` `[L294-L296]`
  - `defaultProfileIdForType(type)` `[L298-L302]`
  - `resolveBeamGoboIndex(goboVal)` `[L304-L313]`
  - `makeDefaultProfiles()` `[L316-L323]` — Default Profiles: Redsun Beam 271 (Sharpy 16CH) ready out of the box!
  - `getProfileById(id, fallbackType = "beam")` `[L325-L338]`
  - `getFixtureProfile(f)` `[L340-L345]`
  - `getProfileShortName(prof)` `[L347-L351]`
  - `ensureProfileBankIntegrity()` `[L353-L384]`
  - `applyLocateToFixture(f)` `[L386-L417]`
  - `$(sel)` `[L449-L449]`
  - `$$(sel)` `[L450-L450]`
  - `clamp(v, min, max)` `[L451-L451]`
  - `safeNum(v, min, max, fallback)` `[L452-L455]`
  - `getSoftStrobeHz(logicalVal)` `[L461-L466]` — Konversi nilai Strobe logis (0 = diam/open, 1..255 = pelan..cepat)
  - `evalSoftStrobeOpen(logicalVal, nowSec = activeNowSec)` `[L469-L475]` — GUARD: Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fi...
  - `mapShutterDmx(typeOrFx, logicalVal, modeOverride = null, nowSec = activeNowSec)` `[L477-L498]`
  - `markFixtureLimitsLutDirty()` `[L520-L524]`
  - `_sanitizeSingleLimitEntry(raw, fallback = null)` `[L526-L553]`
  - `_ensureFixtureLimitsLut()` `[L555-L664]`
  - `getFixturePanTiltBounds(f, fxIdx = -1, out = _limPtBoundsScratch)` `[L666-L689]`
  - `hasFixtureDimLimit(i)` `[L691-L694]`
  - `getFixtureDimLimitMinDmx(i)` `[L696-L699]`
  - `getFixtureDimLimitMaxDmx(i)` `[L701-L704]`
  - `applyPanTiltLimiter(f, panVal, tiltVal, fxIdx = -1)` `[L709-L734]` — Terapkan Pan/Tilt Limiter (Global / Per-Grup / Per-Fixture) khusus Beam saat mode Live (Zero...
  - `getBeamHeadYawRad(f)` `[L736-L740]`
  - `applyTiltRaiseDelta(f, tiltVal, deltaDmx)` `[L742-L749]`
  - `sanitizePtLimitObj(rawLim, validCustomGroups = null, maxFxCount = MAX_FIXTURES)` `[L751-L792]`
  - `copyToClipboard(text)` `[L794-L814]`
  - `showToast(message, type = "info", undoCb = null)` `[L816-L835]`
  - `escapeCsvCell(val)` `[L837-L841]`
  - `legacyColToRgbw(colVal)` `[L843-L858]`
  - `resolveBeamWheelSlot(colVal, profOrFx = null)` `[L860-L871]`
  - `rgbToNearestBeamWheelDmx(r, g, b, profOrFx = null)` `[L873-L884]`
  - `mapColorNameToFixtureDmx(name, profOrFx = null, fallback = 0)` `[L886-L901]`
  - `mapColorNameToRgbw(name)` `[L903-L914]`
  - `mapColorDmxBetweenProfiles(srcColDmx, srcProf, dstProf)` `[L916-L924]`
  - `applyFixtureColor(f, targetThreeColor, lightnessBoost = 0)` `[L926-L961]`
  - `fixtureColorToCss(f)` `[L963-L977]`
  - `computePhysicalDmxPanTilt(f, panLogical, tiltLogical)` `[L979-L995]`
  - `sanitizeShutter(raw, fallback)` `[L998-L1009]`

### `www/js/01b-state-defaults.js` (507 baris)
- **Globals (2):** `_initProfBank` (call:makeDefaultProfileBank()), `state` (lihat Bagian 1)
- **Functions (24):**
  - `makeDefaultFixture(i, overrides = {})` `[L8-L67]` — 3. APPLICATION STATE & DATA SANITIZATION (V1, V2, V3 & ZASKIA3D V4)
  - `makeFixtureState(f)` `[L69-L98]`
  - `makeDefaultChase()` `[L100-L122]`
  - `makeDefaultMatricks()` `[L124-L137]`
  - `makeDefaultColorRecipes()` `[L139-L145]`
  - `makeDefaultLayout2d()` `[L147-L153]`
  - `normalizeRecipeColSlot(v)` `[L155-L157]`
  - `normalizeStepRecipeColSlot(v)` `[L159-L161]`
  - `makeDefaultPalettes()` `[L163-L178]`
  - `makeDefaultTrusses(W = 10, D = 8, H = 5.5, templateKey = "box4")` `[L180-L250]`
  - `sanitizeTrussItem(raw, idx = 0)` `[L252-L267]`
  - `makeDefaultStage(overrides = {})` `[L269-L294]`
  - `sanitizeStageData(rawSt)` `[L296-L334]`
  - `makeDefaultEq16Gains()` `[L336-L338]`
  - `makeDefaultAiTuning()` `[L340-L355]`
  - `makeDefaultMibCfg()` `[L357-L359]`
  - `makeDefaultGroupMasters()` `[L360-L366]`
  - `makeDefaultLowlightCfg()` `[L367-L369]`
  - `makeDefaultSceneMaster()` `[L370-L372]`
  - `makeDefaultStlMultiBand()` `[L373-L384]`
  - `makeDefaultSetList()` `[L385-L387]`
  - `makeDefaultMidiMap()` `[L389-L391]`
  - `makeDefaultSuperScene(id = "ss_main", name = "Super Scene 1")` `[L393-L409]`
  - `makeDefaultSuperScenes()` `[L411-L413]`

### `www/js/01c-state-runtime.js` (1192 baris)
- **Globals (186):** `sel` (Set), `blackout` (boolean), `masterDim` (number), `aimMode` (boolean), `aimSurfaceMode` (string), `aimLastHitInfo` ({ valid: boolean, surface: string, label: string, x: number, y: number, z: number }), `activeTab` (string), `activeProfTab` (string), `activeProfEditId` (string), `patTargets` (null), `parPatActive` (boolean), `parPatTargets` (null), `strobePatActive` (boolean), `strobePatTargets` (null), `fxActiveTab` (string), `fxSubCat` ({ beam: string, par: string, strobe: string }), `chaseRunning` (boolean), `phaserRunning` (boolean), `phaserTargets` (null), `pixelMapRunning` (boolean), `fxSoftEnv` ({ beam: number, par: number, strobe: number, chase: number, phaser: number, pixelMap: number }), `fxStopping` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `fxOneShot` ({ beam: null, par: null, strobe: null, phaser: null, pixelMap: null }), `fxKindOriginSec` ({ par: number, strobe: number, chase: number, phaser: number, pixelMap: number, chaseByType: { beam, par, strobe }, phaserByType: { beam, par, strobe }, pixelMapByType: { beam, par, strobe } }), `activeComboFx` (null), `activeSingleFx` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxOverlayCueSlots` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxPendingRestore` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxLast2dDrawMs` (number), `liveLocked` (boolean), `lockMode` (string), `groupBlinderActive` (Object {}), `groupMixerExpanded` (Object {}), `ptLimitEditScope` (string), `cueSlotLiveExpandedId` (string), `cueSubTab` (string), `mibSettingsDirty` (boolean), `matricksBounceFlip` (boolean), `liveMatricksPaneOpen` (boolean), `liveRecipePaneOpen` (boolean), `liveRecipeEditSlot` (string), `layout2dActive` (boolean), `layout2dMoveMode` (boolean), `layout2dSubMode` (string), `parkMibState` ({ active: boolean, t0Ms: number, padMs: number, holdPtByFx: Object {} }), `pause3D` (boolean), `stage3dDaylight` (boolean), `stageMode` (string), `monitorAutoOrbit` (boolean), `monitorLabelsOn` (boolean), `monitorCleanView` (boolean), `edit3dTab` (string), `edit3dDrawerFolded` (boolean), `edit3dSelectedTrussIdx` (number), `edit3dLightingMode` (string), `edit3dWorklight` (boolean), `edit3dSnap` (boolean), `edit3dGestureMode` (string), `edit3dCamPreset` (string), `edit3dMirrorAutoInvertPan` (boolean), `edit3dArrangeTarget` (string), `edit3dBackupSnapshot` (null), `edit3dUndoStack` (Array<empty>), `EDIT3D_MAX_UNDO` (number), `fxSpeedMul` (number), `masterSpeedCross` ({ speedMul: number, crossPct: null, targets: { beam, par, strobe } }), `subSpeedDrawerTab` (null), `fxFrozen` (boolean), `fxPhaseBaseSec` (number), `fxFrozenAtSec` (number), `fxAccumSec` (number), `fxTypeAccumSec` ({ beam: number, par: number, strobe: number, all: number }), `fxClockLastSec` (number), `fxLastAppliedBpm` (number), `fxLastAppliedBpmSync` (boolean), `faderHighlight` (boolean), `LOWLIGHT_PRESETS` ({ blue: { label, r, g, b, w }, warm: { label, r, g, b, w }, cyan: { label, r, g, b, w }, purple: { label, r, g, b, w }, off: { label, r, g, b, w } }), `faderBlind` (boolean), `faderBlindMode` (string), `faderBlindView` (string), `faderBlindFadeSec` (number), `faderRelMode` (boolean), `faderFanMode` (string), `faderFanParts` (number), `faderAlignAttr` (string), `faderViewMode` (string), `faderAttrBank` (string), `faderDeckTab` (string), `faderColorSub` (string), `faderXyFine` (boolean), `faderDragSnap` (null), `faderPrecTarget` (null), `rigCalTest` ({ active: boolean, mode: string }), `testRaw` ({ active: boolean, targetMode: string, scanFootprint: number, customScanMode: boolean, mappedOffs: Object {}, customNames: Object {}, customBo: Object {}, customBoManual: Object {}, mappedSampleSig: string, values: Array<number> }), `flashState` ({ blinder: boolean, strobe: boolean, beamhit: boolean }), `flashHoldUntilMs` ({ blinder: number, strobe: number, beamhit: number }), `smoothTrans` (null), `safeCmdOverride` ({ active: boolean, key: string, value: number, untilMs: number, label: string }), `autoBusk` ({ active: boolean, mood: string, beats: number, lastStepMs: number, stepIdx: number }), `liveImpact` ({ bohold: boolean, buildup: boolean, drophit: boolean }), `liveImpactHoldUntilMs` ({ bohold: number, buildup: number, drophit: number }), `liveImpactStartMs` ({ bohold: number, buildup: number, drophit: number }), `liveOverride` ({ look: null, lookT0Sec: number, color: null, optics: { gobo, prism, spin, frost, strobe } }), `liveBuskBlend` (null), `groupSubDim` ({ beam: number, par: number, strobe: number }), `liveDeckTab` (string), `liveColorSub` (string), `liveAutoTab` (string), `lookRecMode` (boolean), `dmxPark` (Object {}), `dmxParkEditCh` (number), `dmxIdentify` ({ active: boolean, fxIdx: number, untilMs: number }), `dmxPatchSelectedFx` (number), `dmxNetTab` (string), `dmxPatchTab` (string), `dmxProfTab` (string), `dmxMonUniv` (number), `dmxMonShowLabels` (boolean), `indHealthTab` (string), `appPermsCache` (null), `rigEditTab` (string), `cueRunner` (null), `cueSlots` (Array<empty>), `cueReleaseTransitions` (Array<empty>), `mixerPreviewSnap` (null), `cueViewEditMode` (boolean), `cueDraftSteps` (Array<empty>), `lastTimecodeSec` (number), `ATTR_BIT_DIM` (number), `ATTR_BIT_POS` (number), `ATTR_BIT_COL` (number), `ATTR_BIT_BEAM` (number), `ATTR_BIT_FX` (number), `ATTR_BIT_ALL` (number), `STOMP_BIT_MOTION` (number), `STOMP_BIT_COLOR` (number), `STOMP_BIT_DIM` (number), `STOMP_BIT_ALL` (number), `CUE_PRIORITY_RANK` ({ ltp: number, htp: number, high: number, super: number }), `cueSlotSeqCounter` (number), `cueTempValues` (Object {}), `playbackAttrFilterBits` (ATTR_BIT_ALL), `playbackStompBits` (number), `cueExecToolsOpen` (boolean), `BEAT_FRACTION_OPTIONS` (Array<number>), `CUSTOM_TILE_COLORS` (Array<{ key, hex, label }>), `STAGE_TILE_ICONS` (Array<{ key, glyph, label }>), `customPickMode` (boolean), `customEditMode` (boolean), `GEMINI_KEY_STORAGE` (string), `OPENROUTER_KEY_STORAGE` (string), `GEMINI_MODELS_CACHE_KEY` (string), `OPENROUTER_MODELS_CACHE_KEY` (string), `appPlayerAudioBridge` ({ ctx: null, src: null, gainNode: null, eqFilters: null, analyser: null, connected: boolean }), `aiDir` ({ active: boolean, isAppPlayer: boolean, isPhoneSpeaker: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, freqBuf: null, timeBuf: null, ...(+77) }), `stlActiveBandTab` (string), `micBeat` ({ active: boolean, action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean, lastTriggerMs: number, ...(+15) }), `sceneMaster` ({ armed: boolean, xfade: number, committing: boolean, commitStartMs: number, commitFromXfade: number, commitDurMs: number, armedAtMs: number, drawerOpen: boolean }), `autoShowPlaying` (boolean), `autoShowActiveSegIdx` (number), `audioDecodedFile` (null), `undoStack` (Array<empty>), `redoStack` (Array<empty>), `MAX_UNDO` (number), `audioEl` (null), `audioObjectUrl` (null), `play` (null), `lastCueIdx` (number), `dmxTxtCache` (string), `tapTimes` (Array<empty>), `lastUiTick` (number), `lastDmxSignature` (string), `activeNowMs` (number), `activeNowSec` (number), `prevFrameSec` (number), `motorState` (Array<empty>), `_fxIdxCache` ({ fxRef: null, len: number, types: Array<empty>, xs: Array<empty>, beam: Array<empty>, par: Array<empty>, strobe: Array<empty> }), `CARD_COLLAPSE_KEY` (string), `lastBeamNudgeFireMs` (number), `artNetLastOkMs` (number), `artNetFailCount` (number), `batteryLevelPct` (null), `batteryCharging` (boolean), `systemEventLogs` (Array<empty>), `esp32Monitor` ({ enabled: boolean, busy: boolean, lastPollMs: number, lastReplyMs: number, lastErr: string, rttMs: number, status: null }), `aiTelemetry` ({ lastStatus: string, lastProvider: string, lastModel: string, lastFeature: string, lastLatencyMs: number, totalLatencyMs: number, latencyCount: number, okCount: number, failCount: number, fallbackCount: number, ...(+5) })
- **Functions (46):**
  - `normalizeBeatFraction(v, fallback = 2)` `[L202-L206]`
  - `normalizeCuePlayDir(v)` `[L207-L209]`
  - `normalizeCuePriority(v)` `[L210-L212]`
  - `getCuePriorityRank(v)` `[L213-L215]`
  - `normalizeCuePressMode(v)` `[L216-L218]`
  - `normalizeReleaseMaskBits(v)` `[L219-L223]`
  - `normalizeHaloColor(v)` `[L258-L265]`
  - `resolveHaloColorHex(v)` `[L267-L273]`
  - `normalizeStageIconKey(v)` `[L275-L281]`
  - `getStageIconGlyph(iconKey)` `[L283-L287]`
  - `normalizeCueStompMode(v)` `[L288-L290]`
  - `stompModeToBits(mode)` `[L291-L298]`
  - `attrMaskObjToBits(mk)` `[L299-L308]`
  - `attrBitsToMaskObj(bits)` `[L309-L318]`
  - `resolveEffectiveAttrBits(mk, filterBits = ATTR_BIT_ALL)` `[L319-L321]`
  - `formatAttrBitsShort(bits)` `[L322-L333]`
  - `formatStompBitsShort(bits)` `[L334-L343]`
  - `isFlashActive(key)` `[L514-L516]`
  - `isLiveImpactActive(key)` `[L518-L520]`
  - `isMasterTargetTypeEnabled(typeKey)` `[L522-L528]`
  - `isMasterTargetAllEnabled()` `[L530-L533]`
  - `getMasterSpeedMul()` `[L535-L537]`
  - `getMasterSpeedForType(typeKey)` `[L539-L541]`
  - `getMasterCrossPct()` `[L543-L546]`
  - `getMasterCrossForType(typeKey)` `[L548-L550]`
  - `speedMulToSliderPos(mul)` `[L552-L555]`
  - `sliderPosToSpeedMul(pos)` `[L557-L561]`
  - `getMasterSpeedForTargetIndices(indices)` `[L563-L570]`
  - `getFxRelativeTimeSec(fxTime, originSec)` `[L572-L576]`
  - `resetFxPhaseToBeat1(nowSec = activeNowSec)` `[L578-L622]`
  - `nudgeFxPhaseSec(deltaFxSec)` `[L624-L663]`
  - `getFxTimeSec(tmSec)` `[L665-L721]`
  - `getFxTimeSecForType(tmSec, typeKey)` `[L723-L729]`
  - `getActiveIdx()` `[L731-L735]`
  - `snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false)` `[L737-L831]`
  - `captureUndoSnapshot(fxOverride = null, extraOverrides = null)` `[L836-L886]` — UNDO / REDO ENGINE
  - `pushUndo(forceMain = false, fxOverride = null, extraOverrides = null)` `[L888-L899]`
  - `restoreUndoSnapshot(jsonStr)` `[L901-L1044]`
  - `doUndo()` `[L1046-L1056]`
  - `doRedo()` `[L1058-L1068]`
  - `syncUndoButtons()` `[L1070-L1083]`
  - `_ensureFxIdxCache()` `[L1094-L1131]`
  - `getBeamIndicesSorted()` `[L1133-L1133]`
  - `getParIndicesSorted()` `[L1134-L1134]`
  - `getStrobeIndicesSorted()` `[L1135-L1135]`
  - `pushSystemLog(msg, level = "", code = "")` `[L1146-L1163]`

### `www/js/01d-state-sanitizer.js` (1498 baris)
- **Globals (3):** `persistTimer` (null), `persistPending` (boolean), `isFactoryResetting` (boolean)
- **Functions (6):**
  - `sanitizeFixture(raw, i, maxCh, stage)` `[L5-L72]` — Zaskia3D — 01d-state-sanitizer.js: Legacy/v13 Project Data Sanitizer, Fixture/Profile Migrat...
  - `sanitizeProfiles(rawProf, legacyOffs)` `[L74-L126]`
  - `sanitizeProjectData(d)` `[L128-L1410]`
  - `loadLocalStorage()` `[L1412-L1420]`
  - `flushPersistNow()` `[L1425-L1486]`
  - `persist(immediate = false)` `[L1487-L1497]`

### `www/js/02-patterns.js` (2550 baris)
- **Globals (18):** `PATTERNS_DEF` ({ ballyhoo: Array<string>, crowdscan: Array<string>, skysearch: Array<string>, fansweep: Array<string>, crossx: Array<string>, tiltwave: Array<string>, vwing: Array<string>, fig8tilt: Array<string>, beatkick: Array<string>, helix: Array<string>, ...(+50) }), `BEAM_PAT_GROUPS` ({ pop: Array<string>, hype: Array<string>, slow: Array<string>, geo: Array<string> }), `PAR_PATTERNS_DEF` ({ warm_breath: { name, cat }, sunset_fade: { name, cat }, ocean_wave: { name, cat }, pastel_dream: { name, cat }, fire_flicker: { name, cat }, gold_shimmer: { name, cat }, center_pulse: { name, cat }, koplo_bounce: { name, cat }, odd_even_pun: { name, cat }, wings_in: { name, cat }, ...(+35) }), `_matricksTableCache` (Map), `_MATRICKS_CACHE_MAX` (number), `_matricksScratch` ({ phaseRank: number, phaseDenom: number, phaseNorm: number, sweepNorm: number, delayMs: number, wingIdx: number, wingFlip: boolean, panSign: number, wings: number }), `_chaseTargetCache` ({ fxRef: null, fxLen: number, target: string, grpSig: string, types: Array<empty>, profIds: Array<empty>, xs: Array<empty>, list: Array<empty> }), `_patColABuf` (Array<number>), `_patColBBuf` (Array<number>), `_parRetObj` ({ dimMul: number, r: number, g: number, b: number, w: number }), `_strRetObj` ({ dimMul: number, r: number, g: number, b: number, w: number, strobe: number, macro: number }), `_chaseRgbBuf` (Array<number>), `_chaseRgbwOut` (Array<number>), `_chaseRetObj` ({ dimMul: number, rgbw: null, beamCol: null }), `STROBE_PATTERNS_DEF` ({ drop_mgun: { name, cat }, buildup_rise: { name, cat }, oddeven_can: { name, cat }, qbeat_hit: { name, cat }, sync_koplo: { name, cat }, halfbar_stut: { name, cat }, heartbeat2: { name, cat }, wings_out: { name, cat }, wings_in: { name, cat }, bolt_lr: { name, cat }, ...(+35) }), `_inSavedFxTransition` (boolean), `FX_STATE_KEY_MAP` ({ beam: string, par: string, strobe: string, chase: string, phaser: string, pixelMap: string }), `fxLast2dStaticSig` (string)
- **Functions (56):**
  - `tri(x)` `[L9-L9]` — 2. 40 MOVEMENT PATTERNS (30 ORIGINAL + 10 POPULAR CONCERT PATTERNS)
  - `hash01(k)` `[L10-L13]`
  - `phase01(p)` `[L14-L14]`
  - `lerpRgb(c1, c2, t)` `[L106-L113]` — 2B. 20 POPULAR PAR LED PATTERNS (WASH / DANGDUT-PARTY / COLOR EFFECTS)
  - `getParEffectivePeriodSec(cfg = null)` `[L169-L176]`
  - `resolveMatricksWings(cfg)` `[L198-L203]`
  - `_buildMatricksShufflePerm(n, seed)` `[L205-L234]`
  - `getMatricksTable(totalCount, dirMode = "fwd", block = 1, group = 0, wings = 0, shuffle = false, shuffleSeed = 1, delaySweepSec = 0)` `[L236-L350]`
  - `computeMatricksEntry(rank, totalCount, cfg, out = _matricksScratch)` `[L352-L375]`
  - `computeMatricksRank(rank, totalCount, cfg)` `[L377-L379]`
  - `evaluateMatricksForFixtures(fixtureIndices, cfg = null)` `[L382-L405]` — Reusable public API for Recipes, 2D Layout View swipe-order, Phasers, and Delay Sweep
  - `getActiveDelaySweepSec()` `[L407-L414]`
  - `getActiveMatricksOverlapPct()` `[L416-L421]`
  - `hasActiveMatricksTiming()` `[L423-L429]`
  - `getActiveSweepMatricksCfg(consumeBounce = false)` `[L431-L452]`
  - `fillMatricksDelaysByFixture(fixtureIndices, cfg = null, outDelaysArr = null, opts = null)` `[L454-L588]`
  - `computeDirectedCyclePos(rawCycles, dirMode, revFallback = false)` `[L590-L598]`
  - `applyColorPatternWaveMod(dimMul, cyc, spreadOff, cfg, typeKey = null)` `[L600-L615]`
  - `evalParPatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false)` `[L625-L950]`
  - `getStrobeEffectivePeriodSec(cfg = null)` `[L1009-L1016]`
  - `evalStrobePatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false)` `[L1019-L1307]` — GUARD: Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola w...
  - `getEffectivePeriodSec()` `[L1313-L1319]` — 4. KINEMATICS, 40 PATTERNS, FIXED CHASE (BEAM/PAR/STROBE) & STROBE MOD
  - `hexToRgb(hex)` `[L1321-L1325]`
  - `hslToRgb255(h, s, l)` `[L1327-L1340]`
  - `getChasePeriodSec()` `[L1342-L1348]`
  - `tpUsesPerUnitSpread(tp)` `[L1350-L1352]`
  - `resolvePatternTargetsForType(typeKey, targetMode = "all", isLiveBase = false)` `[L1354-L1377]`
  - `getParPatternTargetIndices(isLiveBase = false)` `[L1379-L1381]`
  - `getStrobePatternTargetIndices(isLiveBase = false)` `[L1383-L1385]`
  - `evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec)` `[L1387-L1389]`
  - `getChaseTargetIndices(isLiveBase = false)` `[L1394-L1415]` — FIXED: Chase sekarang mendukung Beam Saja, Semua Lampu, Par+Strobe, Par Saja, dan Strobe Saja!
  - `evalChaseWavePulse(dist01, widthNorm, waveform)` `[L1417-L1424]`
  - `evalChaseForFixture(fxIdx, tmSec, forceActive = false, isLiveBase = false)` `[L1426-L1429]`
  - `strobeMod(val, tmSec, idx)` `[L1431-L1444]`
  - `fillBaseQuaternion(f, outQuat, tmpQuat)` `[L1446-L1453]`
  - `aimFixtureAtPoint(f, tx, ty, tz)` `[L1455-L1580]`
  - `evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg)` `[L1582-L1631]`
  - `_getChaseTargetListCached(targetStr, isLiveBase = false)` `[L1633-L1688]`
  - `evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false, isLiveBase = false)` `[L1690-L1810]`
  - `isFxKindActiveNow(kind)` `[L1818-L1826]`
  - `isFxKindRenderedNow(kind)` `[L1828-L1836]`
  - `captureCueOverlayForKind(kind)` `[L1838-L1844]`
  - `clearActiveComboIfConflicts(kind)` `[L1846-L1851]`
  - `isSavedFxPresetActive(patId)` `[L1853-L1875]`
  - `captureFullFxSnapshot()` `[L1877-L1895]`
  - `captureSingleFxSnapshot(fk)` `[L1897-L1903]`
  - `applyOrDeferCfgRestore(kind, cfgObj, willRun)` `[L1905-L1915]`
  - `restoreFullFxSnapshot(snap, skipKinds = null)` `[L1917-L1946]`
  - `toggleSavedFxPreset(p, autoStart = true)` `[L1948-L2135]`
  - `requestFxStart(kind, isOneShot = false, originSecOverride = null)` `[L2137-L2223]`
  - `requestFxStop(kind, instant = false)` `[L2225-L2270]`
  - `stopAllFxAndChase(instant = false)` `[L2272-L2292]`
  - `tickFxEnvelopesAndOneShot(tmSec, dtSec)` `[L2294-L2359]`
  - `drawFxMiniPath2D(tmSec)` `[L2362-L2471]`
  - `computeFanAlignFactor(mode, rank, totalCount, parts = 1)` `[L2477-L2515]` — 4C. TAB FADER PRO HELPERS: AVOLITES FAN ENGINE PRO (CURVES + PARTS) & FLIP 180° (v14.0.0)
  - `flipBeamHead180(f)` `[L2517-L2549]`

### `www/js/03-stage3d.js` (3126 baris)
- **Globals (66):** `hasWebGL` (boolean), `renderer` (null), `scene` (null), `camera` (null), `stageFog` (null), `stageEnvGroup` (null), `trussHitMeshes` (Array<empty>), `trussGroups` (Array<empty>), `_fxHitMeshes` (Array<empty>), `_appliedBeamDaylightMode` (null), `aimReticleGroup` (null), `aimReticleRing` (null), `aimReticleStem` (null), `aimReticleFloorRing` (null), `aimReticleCross` (null), `aimReticleAlpha` (number), `_appliedAimReticleDaylight` (null), `_aimBoxScratch` ({ xMin: number, xMax: number, yMin: number, yMax: number, zMin: number, zMax: number, deckH: number, halfW: number, halfD: number, cwExtra: number }), `_aimRayOut` ({ hit: boolean, x: number, y: number, z: number, nx: number, ny: number, nz: number, surface: string, label: string, onDeck: boolean, ...(+1) }), `sharedGeo` (null), `sharedTex` (null), `fixtureObjs` (Array<empty>), `activeTelemetry` ({ dist: number, diam: number, hitFloor: boolean }), `_euler` (null), `_vec` (null), `_dirWorld` (null), `_headPos` (null), `_col` (null), `_qBase` (null), `_qTmp` (null), `_qLocal` (null), `_axisY` (null), `_axisZ` (null), `_raycaster` (null), `_ndc` (null), `_aimPlane` (null), `_hitPt` (null), `_camTarget` (null), `_spotMat` (null), `_spotQuat` (null), `_vNorm` (null), `_vMaj` (null), `_vMin` (null), `_camRight` (null), `_camUp` (null), `_dragPlane` (null), `_dragNormal` (null), `_dragStartPt` (null), `_dragCurPt` (null), `_dragObjOrig` (null), `_dragGrabOff` (null), `_hudProjVec` (null), `_rayHit` ({ hit: boolean, dist: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, surface: string }), `_rayHit2` ({ hit: boolean, dist: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, surface: string }), `EDIT3D_MAGNET_ATTACH_DIST` (number), `EDIT3D_MAGNET_DETACH_DIST` (number), `EDIT3D_TRUSS_SHAPE_SHORT` ({ straight: string, arch: string, circle: string, vwing: string, tower: string }), `_magSegA` ({ x: number, y: number, z: number }), `_magSegB` ({ x: number, y: number, z: number }), `_magClosest` ({ x: number, y: number, z: number }), `_magBestOut` ({ found: boolean, trussIdx: number, u: number, dist: number, x: number, y: number, z: number, shape: string }), `_dragBounds` ({ xMin: number, xMax: number, yMin: number, yMax: number, zMin: number, zMax: number, deckH: number }), `_pickScratch` ({ kind: string, idx: number }), `_edit3dDragState` ({ active: boolean, pointerId: number, kind: string, idx: number, axisMode: string, startX: number, startY: number, startZ: number, startMount: string, moved: boolean, ...(+16) }), `cam` ({ th: number, ph: number, r: number, targetTh: number, targetPh: number, targetR: number, lookX: number, lookY: number, lookZ: number, targetLookX: number, ...(+2) }), `STAGE3D_BASE_FOV` (number)
- **Functions (55):**
  - `createBeamCanvasTexture()` `[L126-L141]` — PROCEDURAL CANVAS TEXTURES (BEAM HALO, BEAM CORE, LENS FLARE, SPOT, GOBOS, LED WALL)
  - `createBeamCoreTexture()` `[L143-L157]`
  - `createLensFlareTexture()` `[L159-L173]`
  - `createSpotCanvasTexture()` `[L175-L189]`
  - `createBounceCanvasTexture()` `[L191-L204]`
  - `createGoboTextures()` `[L206-L253]`
  - `createAudienceLabelTexture()` `[L255-L268]`
  - `createLedWallTexture(briPct = 35)` `[L270-L298]`
  - `createFixtureLabelTexture(text, colorCss = "#ffb347", wide = false)` `[L300-L322]`
  - `getFixture3DLabelSpec(f, i)` `[L324-L338]`
  - `refreshFixture3DLabels()` `[L340-L355]`
  - `samplePointOnTruss(tr, u, out = null)` `[L360-L402]` — MODULAR TRUSS GEOMETRY SAMPLER (USED BY BOTH 3D RENDER & AUTO-ARRANGE LAMPS!)
  - `addTrussStrutBetween(group, p1, p2, thick, matSolid, matWire, hitArr, trussIdx)` `[L404-L431]`
  - `isStage3DDaylightActive()` `[L433-L436]`
  - `isEdit3DDaylightMode()` `[L438-L440]`
  - `applyStage3DBeamBlendingMode(force = false)` `[L442-L485]`
  - `compensateDaylightBeamColor(col, isCore = false)` `[L490-L502]` — - Preserves true WHITE for white beams (pure #ffffff core/spot/flare on #d4dde8 neutral-ligh...
  - `buildModularTrussesInto(group)` `[L504-L568]`
  - `disposeGroup(grp)` `[L573-L588]` — DISPOSE & REBUILD STAGE ENVIRONMENT (DECK, CATWALK, ROOF, BACKDROP, PROPS, ENCLOSURE)
  - `getCatwalkDims(st)` `[L590-L594]`
  - `getEnclosureDims(st)` `[L596-L605]`
  - `rebuildStageEnvironment()` `[L607-L903]`
  - `syncStageBoundsToSliders()` `[L905-L915]`
  - `applyQuality3D()` `[L917-L923]`
  - `traceLightRay(ox, oy, oz, dx, dy, dz, out)` `[L928-L1028]` — MULTI-SURFACE RAYCASTER & ELLIPTICAL SPOT ORIENTATION (ZERO ALLOCATIONS)
  - `orientEllipticalSpot(mesh, hit, dx, dy, dz, baseRadius, scaleMul, offsetDist = 0.028)` `[L1030-L1061]`
  - `initThree()` `[L1066-L1213]` — THREE.JS INIT & REALISTIC FIXTURE BUILDER
  - `disposeFixtureObjs()` `[L1215-L1235]`
  - `rebuild3D()` `[L1237-L1462]`
  - `update3D(tmSec, dtSec)` `[L1467-L1782]` — REAL-TIME 3D FRAME UPDATE (DUAL-LAYER BEAM, LENS FLARE, MULTI-SURFACE ELLIPSE & BOUNCE)
  - `clampCameraFocus()` `[L1787-L1796]` — CAMERA CONTROLS (6 PRESETS + AUTO-ORBIT + PNG CAPTURE)
  - `panCameraFocusByScreenDelta(panDx, panDy, viewHeightPx)` `[L1798-L1814]`
  - `updateCamera()` `[L1816-L1861]`
  - `fitCanvas()` `[L1865-L1889]`
  - `setCameraPreset(preset)` `[L1891-L1914]`
  - `captureStage3DPngBase64()` `[L1916-L1926]`
  - `_ensureEdit3DDragMath()` `[L1932-L1941]` — STUDIO EDIT 3D PRO: DIRECT TOUCH DRAG 3D, MAGNET TRUSS SNAP & FLOATING XYZ HUD
  - `getEdit3DDragBounds(kind, out = _dragBounds)` `[L1943-L1977]`
  - `_checkTrussSegmentClosest(px, py, pz, u0, u1, trIdx, trShape, bestOut)` `[L1979-L2005]`
  - `findNearestTrussSnap(px, py, pz, out = _magBestOut)` `[L2007-L2049]`
  - `pickEdit3DDraggable(clientX, clientY, rect)` `[L2051-L2118]`
  - `_formatEdit3DAxisSigned(v)` `[L2120-L2124]`
  - `updateEdit3DDragHud()` `[L2126-L2232]`
  - `showEdit3DManualHud(kind, idx, axis = "xz", autoHideMs = 0)` `[L2234-L2250]`
  - `hideEdit3DDragHud(delayMs = 0)` `[L2252-L2272]`
  - `beginEdit3DDrag(e, pick, rect)` `[L2274-L2369]`
  - `moveEdit3DDrag(e, rect)` `[L2371-L2481]`
  - `finishEdit3DDrag(commit = true)` `[L2483-L2509]`
  - `cancelEdit3DDragIfActive()` `[L2511-L2514]`
  - `setupCanvasInteractions()` `[L2519-L2644]` — CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, DIRECT 3D DRAG, PICK & AIM)
  - `getAimBoxDims(st, floorBaseY = 0, out = _aimBoxScratch)` `[L2646-L2688]`
  - `_isPointOverStageDeck(st, x, z, halfW, halfD)` `[L2690-L2697]`
  - `intersectAimBox6Sided(ray, st, floorBaseY = 0, surfaceMode = "auto", out = _aimRayOut)` `[L2699-L2888]`
  - `_isBeamAimClamped(f, tx, ty, tz)` `[L2890-L2915]`
  - `handleStageTap(e)` `[L2917-L3125]`

### `www/js/04-dmx-layers.js` (2373 baris)
- **Globals (31):** `_effFrameMs` (number), `_effFrameFxTime` (number), `_effFrameCache` (Array<empty>), `_fxCrossBuf` (Array<empty>), `_fxLayerMeta` ({ hit: boolean, refPeriod: number }), `_kindMaskScratch` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `_GM_MAX` (expr), `_gmScaleLut` (Float32Array), `_gmCapLut` (Float32Array), `_gmMuteLut` (Uint8Array), `_gmHueLut` (Float32Array), `_gmSatLut` (Float32Array), `_gmStrobeLut` (Uint8Array), `_gmBlinderLut` (Uint8Array), `_gmRgbTmp` (Int16Array), `_LL_FALLBACK_BLUE` ({ r: number, g: number, b: number, w: number }), `_gmLutDirty` (boolean), `_gmLutFxLen` (number), `_gmLutAnyActive` (boolean), `_gmLutAnyLimit` (boolean), `_gmLutAnyMute` (boolean), `_gmLutAnyColor` (boolean), `_gmLutAnyStrobe` (boolean), `_gmLutAnyBlinder` (boolean), `lastDmxTableSignature` (string), `_aimScratch` ({ type: string, x: number, y: number, z: number, mount: string, baseYaw: number, headYaw: number, panRange: number, tiltRange: number, pan: number, ...(+1) }), `_normCueBuf` (Array<empty>), `_superCueBuf` (Array<empty>), `_rawChPool` (Array<empty>), `_rankCountScratch` ({ rank: number, count: number }), `_mibFlagScratch` ({ dark: boolean })
- **Functions (38):**
  - `mapBeamDimmerDmx(rawDim, fxOrProf = null)` `[L10-L17]` — GUARD: Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 da...
  - `getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null)` `[L19-L159]`
  - `getFixtureFootprint(typeOrFx)` `[L161-L166]`
  - `analyzeDmxChannels(srcArr)` `[L168-L192]`
  - `formatDmxChShort(ch)` `[L194-L200]`
  - `autoPatchDmx(mode = "block16")` `[L202-L258]`
  - `markGroupMasterLutDirty()` `[L287-L292]`
  - `_applyGmEntryToIdx(idx, entry, blinderOn)` `[L294-L332]`
  - `_ensureGroupMasterLut()` `[L334-L391]`
  - `_applyHueSatToRgbScratch(rIn, gIn, bIn, hueDeg, satFac)` `[L393-L435]`
  - `getFixtureGroupMasterScale(i)` `[L437-L440]`
  - `getFixtureGroupMasterCap(i)` `[L442-L445]`
  - `getFixtureGroupMasterMute(i)` `[L447-L450]`
  - `getFixtureGroupMasterHue(i)` `[L452-L455]`
  - `getFixtureGroupMasterSat(i)` `[L457-L460]`
  - `getFixtureGroupMasterStrobe(i)` `[L462-L465]`
  - `getFixtureGroupMasterBlinder(i)` `[L467-L470]`
  - `resetFxCrossSmoother(fxIdx = -1)` `[L472-L486]`
  - `_resolveTypeFxTime(fxTime, typeKey)` `[L488-L495]`
  - `applyFxCrossSmootherForFixture(i, f, out, dimMul, refPeriodSec, allowSmooth)` `[L497-L570]`
  - `invalidateEffFrameCache()` `[L572-L575]`
  - `markDmxDirty()` `[L577-L583]`
  - `renderDMX(force = false, needTxtOnly = false, skipPatchMap = false)` `[L586-L716]`
  - `calcAimScratch(f, tx, ty, tz)` `[L727-L741]`
  - `evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime, mScale = 1, cScale = 1, dScale = 1)` `[L743-L851]`
  - `evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime)` `[L853-L855]`
  - `resolveCueTargetIndices(targetStr)` `[L861-L884]` — Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
  - `getCueTargetShortLabel(targetStr)` `[L886-L902]`
  - `getSlotEffectiveAttrBits(sl)` `[L910-L914]`
  - `getSlotStompBits(sl)` `[L916-L919]`
  - `_compareSlotPriorityOrder(a, b)` `[L921-L929]`
  - `_insertSlotSorted(buf, sl)` `[L931-L939]`
  - `_getFilteredRankCount(sortedArr, targetSet, fxIdx, skipRaw, isLiveBase = false)` `[L941-L987]`
  - `findActiveCueSlotForFixture(fxIdx)` `[L989-L998]`
  - `getActiveCueSlotsForFixture(fxIdx)` `[L1000-L1007]`
  - `applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, kindMask, mScale = 1, cScale = 1, dScale = 1, isLiveBase = false)` `[L1009-L1224]`
  - `_applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, mScale, cScale, dScale, ovBeam, ovPar, ovStrobe, ovChase, mibOutFlag, isLiveBase = false, isBlindPreview = false, ovPhaser = false, ovPixelMap = false)` `[L1228-L1598]` — Zero-allocation di loop DMX 60fps
  - `computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster = false, skipBuskBlend = false, ignoreTempLayers = false, blindModeOpt = null)` `[L1602-L2371]` — GUARD: 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib...

### `www/js/05-cue-engine.js` (3203 baris)
- **Globals (13):** `_momentaryTouchReleaseSet` (Set), `_cueJumpBurstCount` (number), `_cueJumpBurstT0Ms` (number), `_cueJumpBurstVisited` (Set), `MAX_CUE_JUMP_BURST` (number), `lastCueBarSig` (string), `_autoloadOwnersByTarget` (Map), `_manualCueIds` (Set), `_autoloadActiveChain` (Set), `_autoloadDepth` (number), `MAX_AUTOLOAD_DEPTH` (number), `mixerGuide` ({ open: boolean, sourceButtons: Array<empty>, isExternalImport: boolean, selectedIdx: number, stepIdx: number, format: string, hideZero: boolean, deltaOnly: boolean, preview3d: boolean, bakedStepsOverride: null, ...(+1) }), `editStepPreviewKey` (string)
- **Functions (76):**
  - `getActiveCueBank()` `[L11-L21]`
  - `findCueButtonAnywhere(btnId)` `[L23-L30]`
  - `isCueBtnRunning(btnId)` `[L32-L34]`
  - `getCueSlotByBtnId(btnId)` `[L36-L38]`
  - `syncPrimaryCueRunnerRef()` `[L40-L42]`
  - `cloneSnapStateArr(srcArr)` `[L44-L51]`
  - `isCueSlotMibEnabled(btn)` `[L53-L56]`
  - `shouldClearLookForTargets(targetIndices, isFlashOrMomentary, prio = "ltp")` `[L58-L64]`
  - `captureCurrentLiveForCueFrom(targetSet = null)` `[L66-L88]`
  - `prepareCueSlotStepMib(sl, isCueEntry = false)` `[L90-L185]`
  - `rearmCueSlotMibFromPark(sl, nowMs, parkSnap)` `[L187-L206]`
  - `_assignCueSlotSweepDelays(sl)` `[L208-L246]`
  - `latchUnmaskedAttributesOnSlotRelease(slot)` `[L250-L333]` — Blind Guard: saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Bl...
  - `queueSmoothReleaseForSlot(slot, opts = null)` `[L335-L408]`
  - `syncCueRunnerBadges()` `[L410-L422]`
  - `stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true, opts = null)` `[L424-L470]`
  - `stopPlayback(updateStatusMsg = true, useSmoothRelease = true)` `[L472-L507]`
  - `includeCueToProgrammer(btnId, stepIdx = 0, opts = null)` `[L511-L717]` — Berbeda dengan BlindEdit: TIDAK mengikat / mengubah Cue sumber, menghormati target & attrMask!
  - `releaseAllMomentaryTouchAndSlots()` `[L723-L777]`
  - `startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlashOrOpts = false)` `[L779-L1016]`
  - `setCueTempFader(btnId, pct, refNowMs = null)` `[L1018-L1038]`
  - `togglePlaybackAttrFilterBit(bit)` `[L1040-L1048]`
  - `resetPlaybackAttrFilter(showMsg = false)` `[L1050-L1055]`
  - `togglePlaybackStompMode(mode)` `[L1057-L1073]`
  - `clearPlaybackStomp(showMsg = false)` `[L1075-L1082]`
  - `toggleCueButton(btnId, execModeOverride = null)` `[L1084-L1103]`
  - `findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false)` `[L1105-L1119]`
  - `findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true)` `[L1121-L1135]`
  - `startCueBank(startIdx = 0)` `[L1137-L1150]`
  - `startCue(index)` `[L1153-L1155]` — Kompatibilitas pemanggil lama (misal AudioSyncCue)
  - `setCueSlotLiveSpeed(btnId, speedMul)` `[L1163-L1189]`
  - `setCueSlotLiveSize(btnId, sizePct)` `[L1191-L1199]`
  - `setCueSlotLivePhase(btnId, deg)` `[L1201-L1209]`
  - `setCueSlotLiveDir(btnId, dir)` `[L1211-L1219]`
  - `resetCueSlotLiveControls(btnId)` `[L1221-L1242]`
  - `_executeCueJumpToTarget(fromBtn, targetId, carryMs, nowMs)` `[L1244-L1265]`
  - `advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false)` `[L1267-L1393]`
  - `advanceCueRunnerStep(nowMs, carryMs = 0)` `[L1396-L1399]` — Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
  - `pickPreferredCueSlotForGo(bk)` `[L1401-L1428]`
  - `cueGoNext()` `[L1430-L1492]`
  - `cueGoBack()` `[L1494-L1555]`
  - `toggleCuePause()` `[L1557-L1575]`
  - `onCueExternalBeatHit(nowMs)` `[L1577-L1590]`
  - `tickSingleCueSlot(sl, nowMs)` `[L1592-L1939]`
  - `clearAutoloadRuntimeTracking()` `[L1950-L1955]`
  - `exportAutoloadOwnershipSnapshot()` `[L1957-L1966]`
  - `restoreAutoloadOwnershipSnapshot(snap)` `[L1968-L1980]`
  - `isCueOwnedOnlyByAutoload(btnId)` `[L1982-L1985]`
  - `releaseAutoloadsForParent(parentBtnId, useSmoothRelease = true)` `[L1987-L2003]`
  - `syncAutoloadsForParentSlot(slot, nowMs = null)` `[L2005-L2080]`
  - `tickPlayback(nowMs)` `[L2081-L2111]`
  - `tickCueTimecode()` `[L2113-L2125]`
  - `transitionFixturesTo(targetsMap, orderedTargets = null)` `[L2127-L2180]`
  - `tickSmoothTransition(nowMs)` `[L2182-L2212]`
  - `buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0)` `[L2217-L2233]` — 8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
  - `applyCueTemplatePack(packKey)` `[L2235-L2289]`
  - `exportCueJson(scope = "bank", singleBtnId = null)` `[L2291-L2324]`
  - `sanitizeImportedCueButton(rawBtn, fallbackIdx = 0)` `[L2326-L2557]`
  - `parseImportedCueJson(rawText)` `[L2559-L2576]`
  - `appendImportedCueButtonsToActiveBank(buttons)` `[L2578-L2601]`
  - `getMixerGuideActiveCue()` `[L2620-L2622]`
  - `getMixerGuideSteps(btn)` `[L2624-L2630]`
  - `bakeDynamicFxForMixerPreview(btn, stepCount = 8)` `[L2632-L2734]`
  - `getEffectiveMixerCueMask(btn, isBaked = false)` `[L2736-L2747]`
  - `isChannelAllowedByCueMask(f, rowKey, mask, prof)` `[L2749-L2764]`
  - `getMixerChannelHint(f, row, stepState = null)` `[L2766-L2791]`
  - `clearEditStepPreview()` `[L2795-L2799]`
  - `toggleEditStepPreview(btnId, stepIdx)` `[L2801-L2819]`
  - `computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null)` `[L2821-L2870]`
  - `filterMixerGuideItems(items, f, stepDim, isDelta)` `[L2872-L2881]`
  - `formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false)` `[L2883-L2897]`
  - `syncMixerPreviewTo3D()` `[L2899-L2918]`
  - `openMixerGuideModal(initialBtnId = null, externalButtons = null)` `[L2920-L2950]`
  - `closeMixerGuideModal()` `[L2952-L2963]`
  - `buildMixerGuideTextExport()` `[L2965-L3026]`
  - `renderMixerGuideModal()` `[L3028-L3202]`

### `www/js/06-live-deck.js` (1756 baris)
- **Globals (3):** `LOOK_LABELS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `LOOK_DEFAULT_SUBS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `_lastGmCustomSig` (string)
- **Functions (62):**
  - `hasActiveLiveOptics()` `[L28-L32]`
  - `_normalizeGmEntry(cur, fallbackPct = 100)` `[L34-L45]`
  - `ensureGroupMastersState()` `[L47-L63]`
  - `getGroupMasterEntry(key)` `[L65-L73]`
  - `isGroupMixerFxActive(entry)` `[L75-L78]`
  - `getActiveSubDimSummary()` `[L80-L130]`
  - `captureBuskFadeFrom(targetIndices = null, opts = null)` `[L132-L192]`
  - `setLiveMatricksTimingMode(mode, showFeedback = false)` `[L194-L205]`
  - `setLiveDelaySweepSec(sec, showFeedback = false)` `[L207-L218]`
  - `setLiveMatricksOverlapPct(pct, showFeedback = false)` `[L220-L231]`
  - `toggleLivePaletteTiming()` `[L233-L241]`
  - `setLiveMatricksWings(wingsVal, showFeedback = false)` `[L243-L253]`
  - `toggleLiveMatricksShuffle()` `[L255-L262]`
  - `reshuffleLiveMatricks()` `[L264-L270]`
  - `cycleLiveMatricksDir()` `[L272-L279]`
  - `resetLiveMatricks(showMsg = true)` `[L281-L288]`
  - `toggleLiveMatricksPane(forceOpen = null)` `[L290-L293]`
  - `syncLiveMatricksUI()` `[L295-L405]`
  - `syncMomentaryImpactBadge()` `[L407-L409]`
  - `syncLiveDeckProUI()` `[L411-L593]`
  - `syncLiveOverrideUI()` `[L595-L640]`
  - `clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false)` `[L642-L678]`
  - `applyQuickLook(lookKey)` `[L680-L776]`
  - `resetAllCustomLooks()` `[L778-L788]`
  - `renderLiveColorGrid()` `[L790-L807]`
  - `applyLiveSingleColor(colorName)` `[L809-L829]`
  - `applyContrastPair(pairKey)` `[L831-L859]`
  - `getSplitTargetIndices()` `[L861-L878]`
  - `applyBeamColorSplit(splitMode)` `[L880-L912]`
  - `applyLiveOpticOverride(kind, val = null)` `[L915-L941]` — Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
  - `clearLiveOpticsOverride(skipSweep = false)` `[L943-L954]`
  - `releaseAllLiveOverrides()` `[L956-L971]`
  - `reconcileGroupMasters()` `[L976-L990]`
  - `setGroupMaster(key, pct = null, mode = null, skipPersist = false)` `[L992-L1010]`
  - `setGroupMasterFx(key, patch, skipPersist = false)` `[L1012-L1036]`
  - `toggleGroupMute(key)` `[L1038-L1044]`
  - `setGroupBlinder(key, active)` `[L1046-L1055]`
  - `toggleGroupMixerExpand(key)` `[L1057-L1061]`
  - `resetSingleGroupMixerFx(key)` `[L1063-L1065]`
  - `toggleGroupMasterMode(key)` `[L1067-L1078]`
  - `setGroupSubDim(type, pct)` `[L1080-L1083]`
  - `resetGroupSubDims(showMsg = true)` `[L1085-L1106]`
  - `_bindGroupBlinderButton(btn, key)` `[L1108-L1121]`
  - `renderCustomGroupMasterRows()` `[L1123-L1314]`
  - `formatMasterSpeedLabel(mul)` `[L1317-L1321]` — Master Speed & Master Cross (Gaya Mixer DMX Fisik · Runtime Persisten Non-Destruktif)
  - `getMasterSpeedCrossSummary()` `[L1323-L1352]`
  - `syncSubSpeedDrawerUI()` `[L1354-L1368]`
  - `toggleSubSpeedDrawer(tabKey)` `[L1370-L1379]`
  - `syncMasterSpeedCrossUI()` `[L1381-L1459]`
  - `setMasterFxSizeMul(pct, skipPersist = false)` `[L1461-L1479]`
  - `toggleFxFreeze(forceState = null)` `[L1481-L1492]`
  - `setMasterSpeedMul(mul)` `[L1494-L1503]`
  - `setMasterSpeedFromSlider(pos)` `[L1505-L1508]`
  - `setMasterCrossPct(pct)` `[L1510-L1523]`
  - `toggleMasterSpeedCrossTarget(tgtKey)` `[L1525-L1540]`
  - `resetMasterSpeedCross(showMsg = true)` `[L1542-L1565]`
  - `renderSplitColorSelects()` `[L1567-L1591]`
  - `syncAutoBuskUI()` `[L1594-L1603]` — Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
  - `triggerAutoBuskNextNow()` `[L1605-L1609]`
  - `tickAutoBusk(nowMs, forceNow = false)` `[L1611-L1716]`
  - `triggerSafeBeamCmd(cmd)` `[L1720-L1739]` — GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak res...
  - `tickSafeCmd(nowMs)` `[L1741-L1755]`

### `www/js/07-audio-mic.js` (1523 baris)
- **Globals (22):** `micLiveStats` ({ owner: string, active: boolean, isPhoneSpeaker: boolean, ctxState: string, deviceLabel: string, volume: number, bass: number, mid: number, high: number, eqBands: Float32Array, ...(+3) }), `EQ16_EDGES_HZ` (Array<number>), `EQ16_CENTERS_HZ` (Array<number>), `EQ16_LABELS` (Array<string>), `EQ16_PRESETS` ({ flat: { label, gains }, kick: { label, gains }, cut50: { label, gains }, speaker: { label, gains } }), `micMonitor` ({ active: boolean, isAppPlayer: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, silentGain: null, freqBuf: null, timeBuf: null }), `micMonitorStarting` (boolean), `micBeatStarting` (boolean), `_STL_BAND_KEYS` (Array<string>), `_stlRaw` (Float32Array), `_stlNorm` (Float32Array), `_stlAvg` (Float32Array), `_stlPeak` (Float32Array), `_stlEnv` (Float32Array), `_stlLastTrigMs` (Float64Array), `_stlFlashUntilMs` (Float64Array), `_stlHitCount` (Int32Array), `_stlBpmRing` (Float64Array), `_stlBpmSort` (Float64Array), `_stlBpmLen` (number), `_stlBpmHead` (number), `_stlMidColIdx` (number)
- **Functions (40):**
  - `fmtAudioSec(sec)` `[L6-L10]`
  - `loadAudioFile(file)` `[L12-L42]`
  - `initAudioPlayer()` `[L44-L99]`
  - `ensureAppPlayerAudioGraph()` `[L102-L139]`
  - `ensureStlMultiBandState()` `[L142-L156]`
  - `loadMicConfigIntoRuntime()` `[L158-L170]`
  - `saveMicConfigFromRuntime()` `[L172-L197]`
  - `updateMicFilterRouting()` `[L199-L204]`
  - `getEq16GainsArray()` `[L246-L252]`
  - `buildEq16FilterChain(ctx, inputNode)` `[L254-L269]`
  - `syncFilterChainGains(filters, ctx)` `[L271-L282]`
  - `syncAllActiveEq16Filters()` `[L284-L289]`
  - `formatEqDb(v)` `[L291-L295]`
  - `syncEq16ControlsUI()` `[L297-L320]`
  - `setEq16BandGainRealtime(bandIdx, dbVal, skipPersist = false)` `[L322-L331]`
  - `applyEq16Preset(presetKey, silent = false)` `[L333-L341]`
  - `renderEq16ControlsUI()` `[L343-L385]`
  - `extractEq16Bands(freqBuf, sr, fftSize, outArr)` `[L387-L407]`
  - `applyAudioInputGainRealtime(rawVal)` `[L409-L421]`
  - `resetMicLiveStatsIfIdle()` `[L436-L450]`
  - `acquireMicOwner(nextOwner)` `[L452-L469]`
  - `async openWebViewMicAudio(deviceId = "")` `[L472-L544]` — GUARD: Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dib...
  - `updateSpectrumToMicStats(analyser, freqBuf, timeBuf, ctx, owner, nowMs, bpmVal = 0)` `[L546-L592]`
  - `async toggleMicMonitor()` `[L595-L659]`
  - `stopMicMonitor(silent = false)` `[L661-L674]`
  - `tickMicMonitor(nowMs)` `[L676-L680]`
  - `syncIndikatorMicButtons()` `[L682-L688]`
  - `resetStlBandTrackers()` `[L708-L721]`
  - `getStlActiveBandsShortSummary()` `[L723-L730]`
  - `executeStlBandAction(bandIdx, action, cueId, nowMs)` `[L732-L878]`
  - `evaluateStlBandsFromEq(eqBands, nowMs, isPhoneSpk = false)` `[L884-L995]` — ZERO-ALLOCATION 3-Band Sound-to-Light Evaluator dari micLiveStats.eqBands (Float32Array 16-b...
  - `populateStlCueSelectOptions()` `[L997-L1012]`
  - `async toggleMicBeat()` `[L1014-L1120]`
  - `stopMicBeat(silent = false)` `[L1122-L1158]`
  - `syncMicBeatUI()` `[L1160-L1217]`
  - `tickMicBeat(nowMs)` `[L1219-L1265]`
  - `async analyzeLoadedAudioFile()` `[L1269-L1375]` — Music Analyzer -> Auto-Generate Timeline Show (Editable Tipis-Tipis!)
  - `renderAutoShowTimeline()` `[L1377-L1459]`
  - `applyAutoShowSegment(seg)` `[L1461-L1505]`
  - `tickAutoShowPlayback()` `[L1507-L1521]`

### `www/js/08-ai-director.js` (1791 baris)
- **Globals (5):** `HYBRID_HINT_TTL_MS` (number), `AI_TUNING_PRESETS` ({ indoor: { label, audioGain, dropBassMin, dropRatio, calmRelease, phaseLockSec, patternLockSec, standbySec, ... }, lapangan: { label, audioGain, dropBassMin, dropRatio, calmRelease, phaseLockSec, patternLockSec, standbySec, ... }, mp3: { label, audioGain, dropBassMin, dropRatio, calmRelease, phaseLockSec, patternLockSec, standbySec, ... } }), `AI_DNA_PROFILES` ({ formal: { label, speedMul, sizeScale, allowStrobe, allowDropFlash, prismChance, mcHoldMs, mcRatioMul, ... }, akustik: { label, speedMul, sizeScale, allowStrobe, allowDropFlash, prismChance, mcHoldMs, mcRatioMul, ... }, koplo: { label, speedMul, sizeScale, allowStrobe, allowDropFlash, prismChance, mcHoldMs, mcRatioMul, ... }, party: { label, speedMul, sizeScale, allowStrobe, allowDropFlash, prismChance, mcHoldMs, mcRatioMul, ... } }), `AI_MARKOV_MAP` ({ tiltwave: { fansweep, skysearch, circle }, skysearch: { tiltwave, fansweep, circle }, fansweep: { ballyhoo, fig8tilt, tiltwave }, circle: { fansweep, helix, ballyhoo }, helix: { vwing, crossx, crowdscan }, crossx: { fansweep, fig8tilt, vwing }, vwing: { ballyhoo, flyout, crossx }, ballyhoo: { flyout, fig8tilt, cancan }, fig8tilt: { ballyhoo, dropslam, crowdscan }, flyout: { dropslam, cancan, beatkick }, ...(+5) }), `aiDirStarting` (boolean)
- **Functions (42):**
  - `getAiTuning()` `[L178-L183]`
  - `getActiveHybridHint(nowMs = activeNowMs || performance.now())` `[L185-L193]`
  - `mapHybridGenreToProfile(genreRaw)` `[L195-L202]`
  - `getAiDna()` `[L204-L212]`
  - `getAiTempoZone()` `[L214-L217]`
  - `isAiSlowBalladOverride()` `[L219-L227]`
  - `getAiWheelDmxByName(name, fallback = 0, profOrFx = null)` `[L229-L231]`
  - `getAiRlScore(profile, phase, key)` `[L233-L240]`
  - `adjustAiRlScore(profile, phase, key, delta)` `[L242-L256]`
  - `rewardOrPenalizeCurrentAiBundle(delta)` `[L258-L264]`
  - `countAiRlEntries()` `[L266-L276]`
  - `updateAiRlStatsUI()` `[L278-L284]`
  - `notifyAiOperatorOverride(actionTag)` `[L286-L295]`
  - `getTaggedCueButtonsForPhase(phase)` `[L297-L305]`
  - `getPaletteMoodBonus(pal)` `[L307-L322]`
  - `pickWeightedCandidate(candidates, profile, phase, prevKey)` `[L324-L342]`
  - `snapshotAiCrossfadeFrom(nowMs, durMs)` `[L344-L352]`
  - `applyAiDirectorChoice(phase, nowMs, instant = false, forceBypassLock = false)` `[L354-L404]`
  - `enterAiPhase(newPhase, nowMs, instant = false)` `[L406-L461]`
  - `setAiManualPhase(targetPhase)` `[L463-L492]`
  - `applyAiTuningPreset(presetKey)` `[L494-L514]`
  - `resetAiTuningToDefault()` `[L516-L523]`
  - `getActiveParDarkColorBias()` `[L525-L534]`
  - `evalAiDirectorForFixture(i, f, fxTime, mScale = 1, cScale = 1, dScale = 1)` `[L536-L865]`
  - `async refreshAiAudioDevices()` `[L867-L888]`
  - `finalizeAiCalibration(manualFinish = false)` `[L890-L927]`
  - `async toggleAiCalibration()` `[L929-L951]`
  - `async toggleAiDirector()` `[L955-L1061]`
  - `stopAiDirector(silent = false)` `[L1063-L1089]`
  - `syncAiPhaseBadges()` `[L1091-L1107]`
  - `syncAiHybridUI()` `[L1109-L1121]`
  - `syncAiTuningUI()` `[L1123-L1148]`
  - `syncAiDirectorUI()` `[L1150-L1177]`
  - `setAiDirectorProfile(dnaKey)` `[L1179-L1189]`
  - `advanceAiBeatGrid(nowMs, isRealHit)` `[L1191-L1221]`
  - `tickAiDirector(nowMs)` `[L1223-L1543]`
  - `updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux)` `[L1545-L1584]`
  - `toggleAiHybridMode()` `[L1589-L1615]`
  - `maybeTriggerAiHybrid(reason, nowMs)` `[L1617-L1627]`
  - `encodeMonoWavBase64(floatSamples, srcRate, targetRate = 8000)` `[L1629-L1665]`
  - `captureAiClipWavBase64(durMs = 4500)` `[L1667-L1715]`
  - `async runAiHybridCheck(reason = "manual")` `[L1717-L1790]`

### `www/js/09-ai-cuegen.js` (1316 baris)
- **Globals (6):** `geminiDiscoveredModels` (Array<empty>), `openrouterDiscoveredModels` (Array<empty>), `geminiLastWorkingModel` (string), `openrouterLastWorkingModel` (string), `aiModelSearchQuery` (string), `aiHubTesting` (boolean)
- **Functions (32):**
  - `buildStepStatesFromAiSpec(spec)` `[L9-L75]` — BAGIAN 2: AI CUE GENERATOR (OFFLINE PARSER BAHASA INDONESIA + GEMINI API + TERMUX)
  - `materializeAiCueSpecsToButtons(specs)` `[L77-L164]`
  - `parseSingleCueClauseOffline(clause, fallbackName = "AI Cue")` `[L166-L305]`
  - `generateCueSpecsOffline(promptText)` `[L307-L365]`
  - `buildLlmCueSystemPrompt()` `[L367-L396]`
  - `extractJsonArrayFromLlmText(txt)` `[L398-L417]`
  - `getAiTimeoutMs(minFloorMs = 0)` `[L433-L437]`
  - `getAiProviderKey(provider)` `[L439-L451]`
  - `getAiProviderLabel(provider)` `[L453-L458]`
  - `loadCachedAiModels()` `[L460-L482]`
  - `saveCachedAiModels(provider, list)` `[L484-L489]`
  - `getDefaultModelMetaList(provider)` `[L491-L506]`
  - `getScannedModelsForProvider(provider)` `[L508-L511]`
  - `getActiveOnlineProvider()` `[L513-L520]`
  - `getSelectedModelIdForProvider(provider)` `[L522-L527]`
  - `findModelMeta(provider, modelId)` `[L529-L533]`
  - `getActiveAiCapabilities(overrideProvider = null)` `[L535-L579]`
  - `recordAiTelemetry(ev)` `[L581-L614]`
  - `formatHttpErrorHuman(status, provider, modelId, rawBody = "")` `[L616-L624]`
  - `scoreGeminiModelName(id)` `[L626-L638]`
  - `scoreOpenRouterModel(m)` `[L640-L653]`
  - `populateUniversalModelSelect()` `[L655-L702]`
  - `async scanModelsForActiveProvider(showMsg = true)` `[L704-L710]`
  - `async fetchAvailableGeminiModels(apiKey, showMsg = false)` `[L712-L759]`
  - `async fetchAvailableOpenRouterModels(showMsg = false)` `[L761-L819]`
  - `async callSingleGeminiUniversal(apiKey, modelId, opts, useJsonMime)` `[L825-L871]` — UNIFIED AI CALLER: callUniversalAiChat(opts)
  - `async callSingleOpenRouterUniversal(apiKey, modelId, opts)` `[L873-L954]`
  - `async callTermuxUniversal(opts)` `[L956-L992]`
  - `async callUniversalAiChat(opts)` `[L994-L1174]`
  - `async testActiveAiModelConnection()` `[L1176-L1216]`
  - `syncAiGenUI()` `[L1218-L1257]`
  - `async runAiCueGenerator()` `[L1259-L1315]`

### `www/js/10-rig-preset-io.js` (2450 baris)
- **Globals (1):** `testRawUiDirty` (boolean)
- **Functions (53):**
  - `getAllPresets()` `[L9-L12]` — 9. PRESET LIBRARY & OFFLINE PARSER (.R20 AVOLITES / .QXF QLC+ / .JSON OFL)
  - `addProfileToBank(rawProf)` `[L14-L23]`
  - `mergeProfileIntoBankNonDestructive(rawProf)` `[L25-L43]`
  - `parseImportedPresetList(filename, text)` `[L45-L71]`
  - `importPresetTextsNonDestructive(fileEntries, typeFilter = "auto")` `[L73-L121]`
  - `exportPresetsByScope(scope = "active")` `[L123-L148]`
  - `duplicateProfileById(id)` `[L150-L170]`
  - `guessChannelKey(rawName)` `[L172-L202]`
  - `buildPresetFromChannelList(name, chNames)` `[L204-L239]`
  - `parseImportedPresetFile(filename, text)` `[L247-L329]` — Parser offline untuk file preset lampu dari internet:
  - `renderPresetLibraryUI()` `[L331-L343]`
  - `autoConvertFixtureCuesAndPalettes(fxIdx, oldProf, newProf)` `[L345-L376]`
  - `assignProfileToSelectedFixtures(profileId, autoConvert = true, targetIndices = null)` `[L378-L425]`
  - `applyPresetById(id)` `[L427-L429]`
  - `async saveToZaskiaFolder(subfolder, filename, content, mimeType, isBase64 = false)` `[L434-L458]` — 10. DEDICATED FOLDER STORAGE (Documents/Zaskia3D/Proyek | Preset | Denah)
  - `downloadBlob(blob, filename)` `[L460-L474]`
  - `async refreshZaskiaFolderList(subfolder, containerSel)` `[L476-L529]`
  - `getLockMode()` `[L534-L536]` — 11. MANUAL LIVE LOCK (OFF / PARTIAL SHOW LOCK / FULL SCREEN LOCK) & TEST RAW
  - `guardLiveLocked(actionName = "Edit ini")` `[L538-L543]`
  - `setLockMode(nextMode = "off")` `[L545-L599]`
  - `setLiveLocked(locked)` `[L601-L606]`
  - `syncLiveLockUI()` `[L608-L652]`
  - `getTestTargetFixtureSample()` `[L654-L658]`
  - `getTestTargetIndices()` `[L660-L666]`
  - `getTestScanFootprint(sampleFx)` `[L668-L671]`
  - `syncTestMapperFromSample(sampleFx, force = false)` `[L673-L695]`
  - `saveLiveMappedProfileFromTest()` `[L697-L774]`
  - `syncTestRawValuesUI()` `[L777-L810]`
  - `renderTestRawUI()` `[L812-L1008]`
  - `findNextFreeDmxAddr(fp, align = 1, maxCh = state.maxCh)` `[L1014-L1042]` — 14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
  - `findNextContiguousDmxRange(totalChannels, align = 1, maxCh = state.maxCh)` `[L1044-L1068]`
  - `addMultiCellFixtureArray(opts = null)` `[L1070-L1214]`
  - `addFixture(cloneFromActive = false, cloneCueFromIdx = -1)` `[L1216-L1287]`
  - `deleteActiveFixture()` `[L1289-L1341]`
  - `addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss")` `[L1343-L1419]`
  - `swapFixtures(idxA, idxB, mode = "addr")` `[L1421-L1444]`
  - `sortFixturesLeftToRight()` `[L1446-L1511]`
  - `autoArrangeFixtures(mode, opts = null)` `[L1513-L1663]`
  - `applyBatchRigEdit(scope, opts)` `[L1665-L1718]`
  - `buildRigTemplatePayload(name)` `[L1724-L1738]`
  - `saveRigTemplateLocal()` `[L1740-L1760]`
  - `applyRigTemplateObject(tpl, sourceLabel = "")` `[L1762-L1880]`
  - `loadRigTemplateById(id)` `[L1882-L1887]`
  - `deleteRigTemplateById(id)` `[L1889-L1899]`
  - `exportRigTemplateToFolder()` `[L1901-L1907]`
  - `importRigTemplateText(text, filename = "Rig")` `[L1909-L1936]`
  - `applyStagePreset(presetKey)` `[L1938-L2018]`
  - `buildExportText(format)` `[L2020-L2057]`
  - `importProjectJson(rawText)` `[L2059-L2124]`
  - `applyPosPalette(pal, forceAllBeams = false)` `[L2126-L2199]`
  - `applyColPalette(pal)` `[L2201-L2270]`
  - `renderPalettes()` `[L2272-L2318]`
  - `renderRigPlot2D()` `[L2321-L2448]`

### `www/js/11-artnet-dmx.js` (2595 baris)
- **Globals (59):** `beamNudgeState` (Array<empty>), `dmxUniverse` (Uint8Array), `blindHoldUniverse` (Uint8Array), `artNetUnivHadData` (Array), `BLIND_FADER_KEYS` (Array<string>), `blindBaseFx` (null), `blindHoldEff` (null), `blindBaseRecipes` (null), `blindBaseLayoutOrder` (null), `blindBaseLayoutManualPos` (null), `blindBasePhaser` (null), `blindBaseCustomPhasers` (null), `blindBasePhaserRunning` (boolean), `blindBasePhaserTargets` (null), `blindBasePhaserOrigin` (number), `blindBasePhaserOriginByType` (null), `blindBasePhaserSoftEnv` (number), `blindBasePhaserOverlay` (null), `blindBasePixelMap` (null), `blindBaseCustomPixelMaps` (null), `blindBasePixelMapRunning` (boolean), `blindBasePixelMapOrigin` (number), `blindBasePixelMapOriginByType` (null), `blindBasePixelMapSoftEnv` (number), `blindBasePixelMapOverlay` (null), `blindPrevHighlight` (boolean), `blindEnteredAtMs` (number), `blindCueTarget` (null), `blindCueBaseline` (null), `blindUndoStack` (Array<empty>), `blindRedoStack` (Array<empty>), `BLIND_FADE_PRESETS` (Array<number>), `artNetPacket` (Uint8Array), `artNetSeq` (number), `artNetLastSendMs` (number), `artNetLastFlushMs` (number), `artNetFlushPending` (boolean), `artNetSentCount` (number), `artNetPps` (number), `artNetInFlight` (boolean), `artNetLastErr` (string), `artNetNativeReady` (boolean), `artNetWifiBound` (boolean), `artNetBgRunning` (boolean), `webWakeLockSentinel` (null), `lastMonTickMs` (number), `lastDmxComputeMs` (number), `lastActiveChCount` (number), `bgFallbackTimer` (null), `lastFsCfgSendMs` (number), `artNetDropLogged` (boolean), `artNetToggling` (boolean), `bgWorker` (null), `bgWorkerUrl` (null), `silentKeepAliveCtx` (null), `lastRafNowMs` (number), `_dmxLabelMapCache` (null), `_dmxLabelMapSig` (string), `ESP32_TX_LABELS` (Array<string>)
- **Functions (75):**
  - `triggerBeamFxRefresh(indices = null, delayMs = 0)` `[L11-L25]` — GUARD: Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MC...
  - `clearBlindUndoHistory()` `[L65-L68]`
  - `captureBlindFxSnapshot()` `[L70-L86]`
  - `pushBlindUndo()` `[L88-L97]`
  - `_applyBlindUndoSnapshot(jsonStr, label)` `[L99-L151]`
  - `doBlindUndo()` `[L153-L158]`
  - `doBlindRedo()` `[L160-L165]`
  - `cloneBlindFx(f)` `[L167-L171]`
  - `resetBlindRuntimeState()` `[L173-L203]`
  - `getBlindDiffBaseline()` `[L205-L210]`
  - `isBlindFixtureDirty(i, baseList = null)` `[L212-L231]`
  - `getBlindDirtyFixtureMask()` `[L233-L241]`
  - `countBlindDirtyFixtures()` `[L243-L251]`
  - `computeBlindFrozenFixtureEff(i, fBase, held)` `[L253-L318]`
  - `resolveStagePreviewFixtureOutput(i, f, fxTime)` `[L320-L330]`
  - `captureBlindStageOutputs(tmSec, ignoreMaster = true)` `[L332-L342]`
  - `setFaderBlindMode(mode)` `[L344-L372]`
  - `setFaderBlindView(view)` `[L374-L379]`
  - `setFaderBlindFadeSec(sec)` `[L381-L385]`
  - `cycleFaderBlindFade()` `[L387-L392]`
  - `clearBlindSelectedFixtures()` `[L394-L423]`
  - `startBlindEditCueStep(btnId, stepIdx = 0)` `[L425-L534]`
  - `grabLiveToBlind()` `[L536-L557]`
  - `_restoreStateFxFromBase(baseArr)` `[L559-L572]`
  - `commitFaderBlind(fadeSecOverride = null)` `[L574-L882]`
  - `revertFaderBlind()` `[L884-L998]`
  - `toggleFaderBlind(forceState = null)` `[L1000-L1062]`
  - `getArtNetPhysicalFlag(isStopResmi = false)` `[L1084-L1091]`
  - `initArtNetHeader(isStopResmi = false, univOffset = 0)` `[L1093-L1106]`
  - `buildStopResmiPayloadBase64()` `[L1109-L1126]` — GUARD: Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah men...
  - `buildFailsafeConfigPayloadBase64()` `[L1128-L1191]`
  - `sendFailsafeConfigToEsp32()` `[L1193-L1205]`
  - `uint8ToBase64(bytes)` `[L1207-L1216]`
  - `getNativeArtNetPlugin()` `[L1218-L1222]`
  - `applyDmxParkLayer()` `[L1230-L1239]` — GUARD: DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak ma...
  - `_applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs)` `[L1241-L1286]`
  - `computeLiveDmxUniverse(tmSec)` `[L1289-L1417]` — GUARD: Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind t...
  - `_dispatchArtNetFrame(nowMs, computeFresh = false)` `[L1419-L1487]`
  - `tickArtNetOutput(nowMs, computeFresh = false)` `[L1489-L1498]`
  - `flushArtNetNow()` `[L1500-L1523]`
  - `async toggleArtNetEnabled()` `[L1526-L1605]`
  - `startSilentAudioKeepAlive()` `[L1612-L1627]`
  - `stopSilentAudioKeepAlive()` `[L1629-L1634]`
  - `runBackgroundDmxStep()` `[L1636-L1656]`
  - `startBackgroundJsFallback()` `[L1658-L1679]`
  - `stopBackgroundJsFallback()` `[L1681-L1695]`
  - `async applyWakeLock(enabled)` `[L1697-L1713]`
  - `checkNativeArtNetStatus()` `[L1715-L1728]`
  - `syncArtNetUI(statusOnly = false)` `[L1730-L1785]`
  - `invalidateDmxLabelCache()` `[L1789-L1791]`
  - `buildChannelLabelMap()` `[L1793-L1814]`
  - `renderLiveDmxMonitor()` `[L1816-L1921]`
  - `openDmxParkModal(ch, lbl = "")` `[L1923-L1940]`
  - `closeDmxParkModal()` `[L1942-L1945]`
  - `applyDmxPark(ch, val)` `[L1947-L1959]`
  - `releaseDmxPark(ch)` `[L1961-L1972]`
  - `clearAllDmxParks(showMsg = true)` `[L1974-L1983]`
  - `triggerDmxUnitIdentify(fxIdx)` `[L1985-L1990]`
  - `renderDmxPatchMap()` `[L1992-L2081]`
  - `renderDipSwitchCalculator(explicitAddr = null)` `[L2083-L2140]`
  - `syncDmxProUI()` `[L2142-L2181]`
  - `base64ToUint8(b64)` `[L2195-L2200]`
  - `buildEsp32PingPayloadBase64()` `[L2202-L2205]`
  - `buildEsp32WifiCfgPayloadBase64(flags, opts = {})` `[L2207-L2247]`
  - `parseEsp32StatusPacket(bytes)` `[L2249-L2301]`
  - `fmtEsp32Uptime(sec)` `[L2303-L2311]`
  - `describeRssi(rssi)` `[L2313-L2319]`
  - `async queryEsp32Once(payloadB64, timeoutMs = 480)` `[L2321-L2362]`
  - `async pollEsp32StatusNow(manual = false)` `[L2364-L2385]`
  - `toggleEsp32Monitor()` `[L2387-L2398]`
  - `tickEsp32Monitor(nowMs)` `[L2400-L2407]`
  - `async sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32")` `[L2409-L2455]`
  - `async openEsp32OtaBrowser()` `[L2457-L2473]`
  - `syncEsp32ControlUI()` `[L2475-L2497]`
  - `renderEsp32StatusBlocks()` `[L2499-L2594]`

### `www/js/12a-ui-shell.js` (1822 baris)
- **Globals (22):** `renderedFaderMode` (string), `_rigDmxSig` (string), `_rigConflictSet` (Set), `_rigOverflowSet` (Set), `faderUiDirty` (boolean), `rigUiDirty` (boolean), `headerMenuOpen` (boolean), `masterBarCollapsed` (boolean), `MASTER_BAR_COLLAPSE_CARD_KEY` (string), `_lastHoldStripSig` (string), `_holdStripDownX` (number), `_holdStripDragged` (boolean), `QUICK_DOCK_CATALOG` (Array<{ id, icon, name, permanent, editOnly }>), `QUICK_DOCK_VALID_PINS` (Set), `QUICK_DOCK_SWATCHES` (Array<{ key, bg, fg }>), `quickDockState` ({ widthMode: string, collapsedWhenNo3d: boolean, pinnedIds: Array<empty>, activeId: string, pinPickerOpen: boolean }), `_qdLastRgbKey` (Int32Array), `_qdDotEls` (Array<empty>), `_qdLastDotMs` (number), `_qdBodySig` (string), `_qdTabsSig` (string), `_qdEventsBound` (boolean)
- **Functions (48):**
  - `isHeaderMenuOpen()` `[L18-L20]`
  - `syncHeaderMenuIndicator()` `[L22-L29]`
  - `setHeaderMenuOpen(open)` `[L31-L44]`
  - `closeHeaderMenu()` `[L46-L51]`
  - `toggleHeaderMenu()` `[L53-L55]`
  - `isMasterBarCollapsed()` `[L57-L59]`
  - `syncMasterBarMiniSummary()` `[L61-L73]`
  - `setMasterBarCollapsed(collapsed, save = true)` `[L75-L106]`
  - `toggleMasterBarCollapsed()` `[L108-L111]`
  - `initMasterBarCollapse()` `[L113-L127]`
  - `switchTab(tabName)` `[L132-L208]` — 13. UI BUILDERS & SYNCHRONIZERS
  - `updateHeaderMeta()` `[L210-L221]`
  - `buildStaticUI()` `[L223-L228]`
  - `syncSelectionUI()` `[L230-L374]`
  - `syncTelemetryUI()` `[L376-L416]`
  - `syncSpeedMulUI()` `[L418-L425]`
  - `syncLiveQuickButtons()` `[L427-L438]`
  - `syncMasterBarUI()` `[L440-L491]`
  - `isAimPtBarVisible()` `[L493-L499]`
  - `syncAimPtBarUI()` `[L501-L565]`
  - `_bindHoldStripDragGuard(host)` `[L572-L582]`
  - `_focusBlindControlBarFromChip()` `[L584-L596]`
  - `syncActiveHoldStatusStrip()` `[L598-L928]`
  - `updateFaderTrackFill(inp)` `[L930-L948]`
  - `updateAllFaderTracks()` `[L950-L952]`
  - `syncRigStageSummaryUI()` `[L954-L963]`
  - `_sanitizeQuickDockState(raw)` `[L1005-L1022]`
  - `loadQuickDockPrefs()` `[L1024-L1031]`
  - `saveQuickDockPrefs()` `[L1033-L1043]`
  - `isQuickDockSuppressedByOverlay()` `[L1045-L1049]`
  - `isQuickDockVisibleNow()` `[L1051-L1053]`
  - `isQuickDockSplitActive()` `[L1055-L1057]`
  - `cycleQuickDockWidth()` `[L1059-L1073]`
  - `toggleQuickDockOpenFromBackup()` `[L1075-L1092]`
  - `toggleQuickDockFoldNo3d()` `[L1094-L1101]`
  - `setQuickDockActiveTab(modId)` `[L1103-L1110]`
  - `toggleQuickDockPinModule(modId)` `[L1112-L1130]`
  - `toggleQuickDockPinPicker(force = null)` `[L1132-L1145]`
  - `applyQuickDockLayout()` `[L1147-L1203]`
  - `renderQuickDockTabs()` `[L1205-L1237]`
  - `renderQuickDockPinPicker()` `[L1239-L1267]`
  - `_qdMakeBtn(text, act, val, extraCls = "", pressed = null, disabled = false, title = "")` `[L1269-L1280]`
  - `_computeQuickDockBodySig(modId, locked)` `[L1282-L1329]`
  - `renderQuickDockBody(force = false)` `[L1331-L1535]`
  - `syncQuickDockUI(force = false)` `[L1537-L1542]`
  - `tickQuickDockLiveDots(tmSec, nowMs)` `[L1545-L1597]` — 60fps-safe in-place ~10fps live color dot updater (0 allocations, 0 DOM rebuilds, only runs ...
  - `_executeQuickDockAction(act, val)` `[L1599-L1699]`
  - `initQuickDock()` `[L1701-L1821]`

### `www/js/12b-ui-fader.js` (1131 baris)
- **Globals (1):** `FADER_MASTER_ORDER` (Array)
- **Functions (14):**
  - `renderColorSwatches()` `[L5-L44]` — Zaskia3D — 12b-ui-fader.js: Context Faders, Track Widgets, Color Swatches & Fader/Rig Sync
  - `isFanSupportedKey(key)` `[L74-L76]`
  - `getChannelTargetsSorted(key)` `[L78-L94]`
  - `getPrimaryFixtureForChannel(key)` `[L96-L101]`
  - `getFixtureMirrorSide(f)` `[L103-L109]`
  - `captureFaderDragBaseline(key, startSliderVal)` `[L111-L126]`
  - `applyFaderChannelValue(key, rawVal, forceAbsolute = false)` `[L128-L192]`
  - `setVerticalTrackVisual(trackEl, val)` `[L194-L205]`
  - `bindVerticalFaderTrack(trackEl, stepFine, onStart, onMove, onEnd)` `[L207-L248]`
  - `setHorizontalTrackVisual(trackEl, val, maxVal = 255)` `[L250-L263]`
  - `bindHorizontalFaderTrack(trackEl, maxVal, stepFine, onStart, onMove, onEnd, opts = null)` `[L265-L380]`
  - `getPrimaryFixtureForCustomCh(chNum)` `[L382-L396]`
  - `buildContextFaders(fxType)` `[L398-L863]`
  - `syncFadersAndRig()` `[L865-L1130]`

### `www/js/12c-ui-fader-pro.js` (991 baris)
- **Functions (26):**
  - `isFaderLowlightActive()` `[L9-L12]` — 13D. ZASKIA3D v7.7.0: TAB FADER PRO (HL · BLIND · STEP ‹/› · X-Y PAD ·
  - `toggleFaderHighlight(forceState = null)` `[L14-L25]`
  - `toggleFaderLowlight(forceState = null)` `[L27-L37]`
  - `setFaderLowlightPreset(colorKey, levelPct = null)` `[L39-L53]`
  - `setFaderFanMode(mode)` `[L55-L59]`
  - `setFaderFanParts(parts)` `[L61-L64]`
  - `cycleFaderFanParts()` `[L66-L69]`
  - `_extractFixtureRgbwForAlign(f)` `[L71-L84]`
  - `applyAlignSelectedFixtures(alignMode = "gradient", attrOverride = null)` `[L87-L182]` — Fase 2 v14.0 (Avolites Align): Salin Nilai Awal/Akhir atau Gradien Mulus (First -> Last) · B...
  - `stepFixtureSelection(delta)` `[L184-L193]`
  - `syncBlindDirtyChips()` `[L195-L207]`
  - `syncBlindBarUI()` `[L209-L283]`
  - `clearSelectedFixtureAttrs(attrKey = "all")` `[L286-L353]` — Fase 1 v14.0 (Clear Mask Programmer): Reset selektif DIM · POS · COL · BEAM · ALL pada lampu...
  - `syncFaderProUI()` `[L355-L426]`
  - `drawFaderXyPad()` `[L429-L548]` — --- 2D PAN/TILT X-Y PAD ---
  - `setupFaderXyPadEvents()` `[L550-L653]`
  - `drawFaderHsiCanvas()` `[L656-L692]` — --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
  - `applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "")` `[L694-L713]`
  - `applyKelvinPreset(kelvin)` `[L715-L729]`
  - `setupFaderHsiEvents()` `[L731-L768]`
  - `openFaderPrecisionPopover(target)` `[L771-L805]` — --- PRECISION NUMERIC POPOVER ---
  - `closeFaderPrecisionPopover()` `[L807-L810]`
  - `commitFaderPrecisionValue(rawVal, closeAfter = false)` `[L812-L858]`
  - `openCopyAttrModal()` `[L861-L880]` — --- COPY ATTRIBUTES BETWEEN FIXTURES ---
  - `closeCopyAttrModal()` `[L882-L884]`
  - `executeCopyAttributes()` `[L886-L990]`

### `www/js/12d-ui-rig-profile.js` (902 baris)
- **Functions (17):**
  - `renderProfileEditor()` `[L5-L447]` — Zaskia3D — 12d-ui-rig-profile.js: Profile Editor & Tab Rig Pro UI (Templates, 2D P/T Limiter...
  - `syncRigArrangeScopeOptions()` `[L452-L466]` — TAB RIG PRO FINAL BUILD UI (v8.0.0 — Flip 3-in-1 · Visual 2D Limiter · Modals)
  - `syncRigProUI()` `[L468-L479]`
  - `renderRigTemplatesUI()` `[L481-L516]`
  - `_ensurePtLimitMaps()` `[L518-L527]`
  - `getPtLimitEntryForScope(scopeKey = null, createIfMissing = false)` `[L529-L574]`
  - `setPtLimitEntryForScope(scopeKey, patch)` `[L576-L607]`
  - `reconcileFixtureLimitsAfterRigChange(op = "sync", payload = null)` `[L609-L647]`
  - `countActiveFixtureLimitScopes()` `[L649-L655]`
  - `syncPtLimitControlsUI()` `[L657-L711]`
  - `drawPtLimiterCanvas()` `[L713-L793]`
  - `populateRigAddProfiles()` `[L795-L811]`
  - `setRigAddModalTab(tabKey = "single")` `[L813-L827]`
  - `populateRigCellProfiles()` `[L829-L861]`
  - `openRigAddModal()` `[L863-L870]`
  - `openRigSwapModal()` `[L872-L887]`
  - `openRigBatchModal(defaultCalOnly = false)` `[L889-L901]`

### `www/js/12e-ui-fx-chase.js` (575 baris)
- **Globals (1):** `FX_SUBCAT_DEFS` ({ beam: Array, par: Array, strobe: Array })
- **Functions (4):**
  - `getPatternListForFxTab(typeKey, catKey)` `[L30-L46]`
  - `applySavedFxPreset(p, autoStart = false)` `[L48-L53]`
  - `syncPatternUI()` `[L55-L469]`
  - `syncChaseUI()` `[L471-L574]`

### `www/js/12f-ui-cue.js` (1285 baris)
- **Globals (1):** `cueEditSelectedStepMap` (Object {})
- **Functions (14):**
  - `syncCueBuilderTargetOptions()` `[L5-L33]` — Zaskia3D — 12f-ui-cue.js: Cue Builder, Playback Executor, MIB UI & Cue List Renderer
  - `syncCueBuilderTriggerFields()` `[L35-L39]`
  - `renderCueDraftUI()` `[L41-L61]`
  - `bindCueFlashButtonEvents(el, btnId, isTimed = false)` `[L65-L114]`
  - `bindCueTimedFlashButtonEvents(el, btnId)` `[L116-L118]`
  - `bindCueSwopButtonEvents(el, btnId)` `[L120-L169]`
  - `syncCueTempFaderUI(btnId)` `[L171-L188]`
  - `syncPlaybackExecUI()` `[L190-L226]`
  - `syncCueListRunningStates()` `[L228-L287]`
  - `syncCueMibUI(forcePopulate = false)` `[L289-L311]`
  - `renderCueList()` `[L313-L1214]`
  - `captureCurrentDynamicFxRecipe(targetStr = "all")` `[L1216-L1261]`
  - `moveCue(idx, delta)` `[L1263-L1271]`
  - `deleteCue(idx)` `[L1273-L1284]`

### `www/js/12g-ui-stage3d.js` (1362 baris)
- **Globals (5):** `lastPausedStripMs` (number), `EDIT3D_CAM_ORDER` (Array<string>), `EDIT3D_CAM_LABELS` ({ foh: string, top: string, side: string, 3d: string }), `EDIT3D_LIGHTING_CYCLE` (Array<string>), `edit3dLiveSliderRefs` ({ kind: string, idx: number, xInp: null, xOut: null, xFmt: null, yInp: null, yOut: null, yFmt: null, zInp: null, zOut: null, ...(+2) })
- **Functions (32):**
  - `renderPausedFixtureStrip(tmSec)` `[L12-L55]`
  - `isLandscapeEditSplit()` `[L60-L62]` — FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D
  - `syncEdit3DFoldUI()` `[L64-L75]`
  - `setStageWrapFullscreen(on, isEdit = false)` `[L77-L94]`
  - `openMonitor3D()` `[L96-L105]`
  - `clearEdit3DLiveSliderRefs()` `[L119-L126]`
  - `syncEdit3DLiveSlidersInPlace(kind, idx)` `[L128-L156]`
  - `_reconcileAllAfterEdit3DRigCountChange()` `[L158-L168]`
  - `_notifyEdit3DPosCommit()` `[L170-L176]`
  - `syncStage3DDaylightUI()` `[L178-L196]`
  - `setStage3DDaylight(on, persistPref = true, toastIt = false)` `[L198-L213]`
  - `syncEdit3DWorklightButton()` `[L215-L237]`
  - `setEdit3DLightingMode(mode)` `[L239-L248]`
  - `cycleEdit3DLightingMode()` `[L250-L257]`
  - `syncEdit3DGestureButtons()` `[L259-L263]`
  - `setEdit3DGestureMode(mode)` `[L265-L269]`
  - `syncEdit3DCamButton()` `[L271-L275]`
  - `cycleEdit3DCameraPreset()` `[L277-L283]`
  - `captureEdit3DLocalSnapshot()` `[L285-L298]`
  - `syncEdit3DUndoButton()` `[L300-L306]`
  - `pushEdit3DUndoCheckpoint()` `[L308-L317]`
  - `doEdit3DLocalUndo()` `[L319-L361]`
  - `openEdit3D()` `[L363-L386]`
  - `closeStage3DMode(saveEdit = true)` `[L388-L476]`
  - `mountMonitor3DOverlay()` `[L478-L539]`
  - `syncMonitor3DOverlayUI()` `[L541-L556]`
  - `mountEdit3DOverlay()` `[L561-L650]` — STUDIO EDIT 3D PRO (2-ROW TOP BAR + DIRECT DRAG + FLOATING XYZ HUD + LOCAL UNDO + DAYLIGHT CAD)
  - `syncEdit3DTabButtons()` `[L652-L656]`
  - `makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false, opts = null)` `[L658-L715]`
  - `resolveEdit3DArrangeTargets(targetKey)` `[L717-L743]`
  - `arrangeFixturesOnTruss(trussIdx, targetIndices)` `[L745-L783]`
  - `renderEdit3DDrawerBody()` `[L785-L1361]`

### `www/js/13-custom-board.js` (3105 baris)
- **Globals (12):** `PINNABLE_PANEL_IDS` (Array<string>), `customPickTargetDividerId` (null), `customEditSelectedId` (null), `customMoveSourceId` (null), `customItemEditModalId` (null), `_customWidgetAddKind` (string), `CUSTOM_TILE_SIZES` (Array<{ key, label }>), `kbdRuntime` ({ nativeSupported: boolean, nativeConnected: boolean, browserFallbackConnected: boolean, deviceName: string, lastKeyActivityMs: number, learnTarget: null, pendingConflict: null, activeHeldCodes: Map, testerMounted: boolean, testerSafeBypass: boolean, ...(+4) }), `kbdBridgeInited` (boolean), `kbdWakeFlashTimer` (null), `GLOBAL_SYSTEM_SHORTCUTS` ({ ShiftLeft: string, ShiftRight: string, ControlLeft: string, ControlRight: string, AltLeft: string, AltRight: string, MetaLeft: string, MetaRight: string, OSLeft: string, OSRight: string, ...(+4) }), `KBD_TESTER_LAYOUT` (Array)
- **Functions (83):**
  - `getActiveCustomPage()` `[L11-L21]`
  - `setCustomPickMode(on)` `[L28-L47]`
  - `getCustomColorHex(colorKey)` `[L49-L52]`
  - `getCustomDividerDisplayLabel(item, divNumber = 1)` `[L54-L57]`
  - `getCustomItemDisplayLabel(item)` `[L59-L74]`
  - `getDividerGroupInsertIndex(items, dividerId)` `[L76-L85]`
  - `renderCustomPickTargetChips()` `[L87-L137]`
  - `showPinMapToast(itemId, itemLabel, targetName)` `[L139-L164]`
  - `pinInfoToActiveCustomPage(info)` `[L166-L208]`
  - `extractPinInfoFromButton(btnEl)` `[L210-L260]`
  - `bindFastLiveTap(el, handler, opts = {})` `[L262-L323]`
  - `bindLiveImpactButtonEvents(el, impactKey)` `[L325-L369]`
  - `syncFlashBadge()` `[L371-L373]`
  - `bindFlashButtonEvents(el, flashKey)` `[L375-L418]`
  - `executeCustomPin(pinKey)` `[L420-L661]`
  - `isCustomPinToggleable(pinKey)` `[L663-L677]`
  - `isCustomPinActive(pinKey)` `[L679-L816]`
  - `resolveCustomCueExecMode(item, btn)` `[L818-L821]`
  - `syncCustomBoardActiveStates()` `[L823-L838]`
  - `isCustomWidgetItem(item)` `[L846-L848]`
  - `getCustomWidgetTargetOptions(kind)` `[L850-L901]`
  - `getDefaultCustomWidgetLabel(kind, targetStr)` `[L903-L910]`
  - `readCustomWidgetFaderState(targetStr)` `[L912-L979]`
  - `applyCustomWidgetFaderValue(targetStr, norm01, opts = null)` `[L981-L1021]`
  - `_resolveCustomWidgetXyTargets(targetStr)` `[L1023-L1046]`
  - `applyCustomWidgetXyValue(targetStr, panDmx, tiltDmx, opts = null)` `[L1048-L1080]`
  - `drawCustomWidgetXyCanvas(cvEl, targetStr)` `[L1082-L1143]`
  - `_rgbToHexStr(r, g, b)` `[L1145-L1148]`
  - `applyCustomWidgetColorValue(targetStr, hueDeg, satPct, lightPct = 50, opts = null)` `[L1150-L1188]`
  - `drawCustomWidgetColorCanvas(cvEl, selX = -1, selY = -1)` `[L1190-L1242]`
  - `syncSingleCustomWidgetTile(tile)` `[L1244-L1264]`
  - `addCustomWidgetItem(kind, opts = null)` `[L1266-L1307]`
  - `populateCustomWidgetAddModal(kind = null)` `[L1309-L1330]`
  - `openCustomWidgetAddModal()` `[L1332-L1338]`
  - `closeCustomWidgetAddModal()` `[L1340-L1343]`
  - `resolveCustomTileSize(item)` `[L1355-L1358]`
  - `isCustomDividerItem(item)` `[L1360-L1362]`
  - `syncCustomBarFoldUI()` `[L1364-L1373]`
  - `resetCustomEditSelection(keepModal = false)` `[L1375-L1381]`
  - `resetCustomPickTarget()` `[L1383-L1386]`
  - `onLeaveCustomTab()` `[L1388-L1392]`
  - `syncCustomEditTileHighlights()` `[L1394-L1407]`
  - `syncCustomEditFloatingBar()` `[L1409-L1466]`
  - `startCustomTwoTapMove()` `[L1468-L1476]`
  - `cancelCustomTwoTapMove()` `[L1478-L1483]`
  - `moveCustomSourceToTop()` `[L1485-L1503]`
  - `executeCustomTwoTapMove(targetItemId)` `[L1505-L1547]`
  - `deleteSelectedCustomItem()` `[L1549-L1565]`
  - `openCustomItemEditModal(itemId)` `[L1567-L1777]`
  - `saveCustomItemEditModalName()` `[L1779-L1795]`
  - `closeCustomItemEditModal(saveName = true)` `[L1797-L1804]`
  - `renderCustomBoard()` `[L1806-L2256]`
  - `ensureCustomKbdState()` `[L2280-L2285]`
  - `normalizeKbdCode(e)` `[L2287-L2304]`
  - `formatKbdShortLabel(code, rawKey = "")` `[L2306-L2328]`
  - `isPhysicalKeyboardConnected()` `[L2330-L2332]`
  - `updateKeyboardTesterConnStatus()` `[L2334-L2346]`
  - `applyNativeKeyboardState(st)` `[L2348-L2373]`
  - `async refreshCustomKeyboardStatus()` `[L2375-L2385]`
  - `initCustomKeyboardBridge()` `[L2387-L2400]`
  - `isCustomKbdIdleNow()` `[L2402-L2408]`
  - `syncCustomKbdStatusUI()` `[L2410-L2478]`
  - `getGlobalSystemShortcutConflict(code, ev = null)` `[L2497-L2510]`
  - `getLearnTargetItem(tgt)` `[L2512-L2517]`
  - `findCustomKeyConflict(code, tgt)` `[L2519-L2552]`
  - `syncCustomKbdMapModalUI()` `[L2554-L2617]`
  - `startKbdLearn(targetObj)` `[L2619-L2633]`
  - `cancelKbdLearn()` `[L2635-L2642]`
  - `clearCurrentLearnTargetKey()` `[L2644-L2676]`
  - `commitKbdLearnKey(code, shortLabel, takeoverConflict = null)` `[L2678-L2747]`
  - `confirmKbdConflictTakeover()` `[L2749-L2753]`
  - `handleKbdLearnKey(code, shortLabel, ev = null)` `[L2755-L2786]`
  - `triggerCustomWakeKeyFeedback()` `[L2788-L2801]`
  - `findCustomItemByHotkey(code)` `[L2803-L2807]`
  - `setCustomTileHeldVisual(itemId, held)` `[L2809-L2813]`
  - `executeCustomPinKeyDown(code)` `[L2815-L2895]`
  - `executeCustomPinKeyUp(code)` `[L2897-L2933]`
  - `releaseAllHeldKeyboardPins()` `[L2935-L2938]`
  - `getCustomMappingLabelForCode(code)` `[L2970-L2976]`
  - `updateKeyboardTesterReadout()` `[L2978-L2983]`
  - `mountKeyboardTesterUI()` `[L2985-L3075]`
  - `unmountKeyboardTesterUI()` `[L3077-L3083]`
  - `handleKeyboardTesterEvent(e, isDown)` `[L3085-L3103]`

### `www/js/14-indikator.js` (1604 baris)
- **Globals (16):** `collapsedCardsMap` (Object {}), `indLogFilter` (string), `lastIndikatorTickMs` (number), `lastIndikatorSlowMs` (number), `indBeamCardCache` (Array<empty>), `indBeamCardSig` (string), `customLayerDrawerOpen` (boolean), `customLayerOffFoldOpen` (boolean), `lastCustomLayerTickMs` (number), `ramMonitorActive` (boolean), `ramMonitorLastPollMs` (number), `indEqPeaks` (Float32Array), `indEqDrawMode` (boolean), `indEqHoverBand` (number), `indEqGradCache` ({ key: string, map: null }), `indEqIdleSig` (string)
- **Functions (30):**
  - `loadCollapsedCards()` `[L10-L15]`
  - `saveCollapsedCards()` `[L16-L18]`
  - `setCardCollapsed(cardEl, collapsed, save = true)` `[L20-L36]`
  - `initCollapsibleCards()` `[L38-L101]`
  - `initBatteryMonitor()` `[L103-L114]`
  - `normalizeSystemLogEntry(entry)` `[L118-L135]`
  - `syncIndLogErrBadge()` `[L137-L146]`
  - `renderIndikatorLogs()` `[L148-L192]`
  - `runLampConnectionDiagnostic()` `[L194-L361]`
  - `renderIndikatorTab(force = false)` `[L367-L635]`
  - `getPriorityLayerSnapshot()` `[L637-L668]`
  - `setCustomLayerDrawerOpen(open)` `[L674-L687]`
  - `syncCustomLayerBadgeAndDrawer(force = false)` `[L689-L800]`
  - `syncRamMonitorUI()` `[L805-L813]`
  - `stopRamMonitor(silent = false)` `[L815-L819]`
  - `toggleRamMonitor()` `[L821-L830]`
  - `async pollRamStatsNow()` `[L832-L882]`
  - `bindCountdownHoldReset(btn, holdMs, onComplete)` `[L884-L928]`
  - `async performUniversalFactoryReset()` `[L930-L963]`
  - `renderAiDiagnosticCard()` `[L965-L1043]`
  - `resetAiTelemetryStats()` `[L1045-L1063]`
  - `drawIndikatorEq16(nowMs)` `[L1071-L1278]`
  - `setupIndikatorEqCanvasTouch()` `[L1280-L1330]`
  - `renderIndikatorRigSpecCard()` `[L1333-L1390]`
  - `syncIndHealthFlipUI()` `[L1396-L1412]` — 18E. TAB INDIKATOR FLIP: 🔐 IZIN APLIKASI ANDROID (CEK & MINTA 1-KETUK)
  - `renderAppPermissionsList(st)` `[L1414-L1504]`
  - `async checkAppPermissionsUI(showFeedback = false)` `[L1506-L1531]`
  - `async requestSingleAppPermission(permKey)` `[L1533-L1568]`
  - `async requestAllAppPermissions()` `[L1570-L1590]`
  - `async openNativeAppSettings()` `[L1592-L1603]`

### `www/js/15a-events-shell-live.js` (1043 baris)
- **Functions (4):**
  - `bindHoldAction(btn, holdMs, onComplete, fillEl = null)` `[L9-L36]` — 16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
  - `bindEventsShell()` `[L38-L398]`
  - `bindEventsLive()` `[L400-L835]`
  - `bindEventsAi()` `[L837-L1042]`

### `www/js/15b-events-custom-fader-fx.js` (1028 baris)
- **Functions (3):**
  - `bindEventsCustom()` `[L6-L302]`
  - `bindEventsFader()` `[L304-L514]`
  - `bindEventsFxChase()` `[L516-L1027]`

### `www/js/15c-events-cue-test-rig.js` (981 baris)
- **Functions (3):**
  - `bindEventsCue()` `[L6-L394]`
  - `bindEventsTestRaw()` `[L396-L497]`
  - `bindEventsRig()` `[L499-L980]`

### `www/js/15d-events-dmx-net-io.js` (487 baris)
- **Functions (2):**
  - `bindEventsDmx()` `[L6-L208]`
  - `bindEventsAuxAndNet()` `[L210-L486]`

### `www/js/15e-events-system-boot.js` (531 baris)
- **Globals (6):** `fpsFrames` (number), `fps3dFrames` (number), `last3dRenderMs` (number), `fpsLastTime` (number), `telemetryTick` (number), `lastAnimateErrLogMs` (number)
- **Functions (4):**
  - `bindEventsSystem()` `[L6-L322]`
  - `bindEvents()` `[L324-L337]`
  - `animateLoop(nowMs)` `[L349-L449]`
  - `window.onload()` `[L451-L530]`

### `www/js/16-encyclopedia.js` (882 baris)
- **Globals (17):** `ENCY_FAV_KEY` (string), `ENCY_COLLAPSE_KEY` (string), `ENCY_SPLIT_KEY` (string), `ENCY_CATS` (Array<{ id, label, accent }>), `ENCY_CAT_MAP` (Object), `ENCY_CARDS` (Array<empty>), `ENCY_INDEX` (Array<empty>), `encyOpen` (boolean), `encyCat` (string), `encyQuery` (string), `encyViewMode` (string), `encyListMode` (string), `encyTopCollapsed` (boolean), `encyActiveIdx` (number), `encyFiltered` (Array<empty>), `encyFavs` (Set), `encyScrollTimer` (null)
- **Functions (34):**
  - `escapeEncyHtml(str)` `[L40-L46]` — SAFE HTML ESCAPE + 4-COLOR ADAPTIVE HIGHLIGHT RENDERER
  - `renderEncyMarkup(text)` `[L48-L53]`
  - `stripEncyMarkup(text)` `[L55-L57]`
  - `normSearchText(s)` `[L62-L68]` — FLEXIBLE SEARCH ENGINE (CASE/SYMBOL INSENSITIVE, 1-CHAR TYPO & SYNONYMS)
  - `compactSearchText(s)` `[L70-L72]`
  - `isWithinEditDist1(a, b)` `[L74-L89]`
  - `registerEncyGroup(cardsArr)` `[L91-L105]`
  - `scoreEncyCard(idxEntry, rawQuery)` `[L107-L143]`
  - `findTopEncyCardsForQuery(rawQuery, limit = 5)` `[L145-L168]`
  - `loadEncyPrefs()` `[L184-L196]`
  - `saveEncyFavs()` `[L198-L200]`
  - `saveEncyTopCollapsed()` `[L202-L204]`
  - `saveEncyListMode()` `[L206-L212]`
  - `toggleEncyFav(cardId)` `[L214-L218]`
  - `getFilteredEncyCards()` `[L220-L237]`
  - `highlightMatchInTitle(title, rawQuery)` `[L239-L253]`
  - `syncEncyTopBarUI()` `[L258-L280]` — OVERLAY OPEN / CLOSE, 3-MODE SPLIT LAYOUT & ADAPTIVE PROPORTIONS
  - `setEncyListMode(nextListMode, persistPref = true)` `[L282-L289]`
  - `setEncyViewMode(nextMode, jumpCardId = null)` `[L291-L309]`
  - `openEncyclopedia(jumpCardId = null, presetCat = null)` `[L311-L331]`
  - `closeEncyclopedia()` `[L333-L346]`
  - `syncEncySearchClearBtn()` `[L348-L351]`
  - `hideEncySuggestions()` `[L353-L356]`
  - `renderEncySuggestions()` `[L358-L399]`
  - `renderEncyCats()` `[L401-L425]`
  - `updateEncyViewToggleUI()` `[L427-L458]`
  - `syncActiveRowInEncyList()` `[L460-L474]`
  - `jumpToEncyCardById(cardId)` `[L476-L489]`
  - `scrollEncyCarouselTo(idx, smooth = true)` `[L491-L503]`
  - `syncEncyCounterUI()` `[L505-L511]`
  - `resetNonActiveFlippedCards()` `[L513-L524]`
  - `createEncyFlipSlide(card, idx)` `[L526-L691]`
  - `renderEncyContent(jumpCardId = null)` `[L693-L763]`
  - `bindEncyclopediaEvents()` `[L765-L881]`

### `www/js/17-recipes-layout2d.js` (1483 baris)
- **Globals (38):** `RECIPE_COLOR_PRESETS` (Array<{ key, label, colA, colB }>), `RECIPE_QUICK_SWATCHES` (Array<{ name, hex }>), `_recipeRgbCacheLive` ({ hexA: string, hexB: string, rA: number, gA: number, bA: number, wA: number, rB: number, gB: number, bB: number, wB: number }), `_recipeRgbCacheBlind` ({ hexA: string, hexB: string, rA: number, gA: number, bA: number, wA: number, rB: number, gB: number, bB: number, wB: number }), `_recipeBeamProfCache` (Object), `_rgbBeamLookupCache` (Map), `_RGB_BEAM_CACHE_MAX` (number), `_tmpParseRgb3` (Array<number>), `_L2D_MAX` (typeof), `_l2dPxX` (Float32Array), `_l2dPxY` (Float32Array), `_l2dHitR` (Float32Array), `_l2dOrderMap` (Int16Array), `_l2dSwipeBuf` (Int16Array), `_l2dSwipeSeen` (Uint8Array), `_l2dTrailX` (Float32Array), `_l2dTrailY` (Float32Array), `_l2dPrevX` (Float32Array), `_l2dPrevY` (Float32Array), `_l2dPrevZ` (Float32Array), `_l2dLastRgbKey` (Int32Array), `_l2dLastRgbCss` (Array), `_l2dSwipeLen` (number), `_l2dTrailLen` (number), `_l2dDrawLastMs` (number), `_l2dPosDirty` (boolean), `_l2dLastFxLen` (number), `_l2dLastProj` (string), `_l2dLastStageW` (number), `_l2dLastStageD` (number), `_l2dLastStageH` (number), `_l2dLastCssW` (number), `_l2dLastCssH` (number), `_l2dCssW` (number), `_l2dCssH` (number), `_l2dDpr` (number), `_l2dOrderVersion` (number), `layout2dGesture` ({ active: boolean, pointerId: number, mode: string, dragFxIdx: number, moved: boolean, startX: number, startY: number, lastX: number, lastY: number })
- **Functions (45):**
  - `_hexDigitVal(code)` `[L37-L42]`
  - `parseHexRgbToBuf(hex, outBuf, off = 0)` `[L44-L58]`
  - `normalizeRecipeHex(hex, fallback = "#ffffff")` `[L60-L65]`
  - `computeRecipeWhiteChannel(r, g, b)` `[L67-L71]`
  - `invalidateRecipeCaches()` `[L73-L80]`
  - `getActiveColorRecipesObj(isLiveBase = false)` `[L82-L88]`
  - `getRecipeRgbwCached(isLiveBase = false)` `[L91-L114]`
  - `_rgbToContinuousBeamColDmx(r, g, b)` `[L116-L133]`
  - `rgbToBeamColDmxSmart(r, g, b, profOrFx = null)` `[L135-L168]`
  - `getRecipeBeamColDmx(slotNum, profOrFx = null, isLiveBase = false)` `[L171-L213]` — O(1) zero-allocation Beam DMX lookup for Recipe A (slotNum=1) or Recipe B (slotNum=2)
  - `resolvePatternColorIntoBuf(hexStr, recipeSlot, isLiveBase, outBuf)` `[L216-L228]` — Zero-allocation pattern color resolver (writes [r, g, b] directly into caller's pre-allocate...
  - `resolveCueRecipeSlotForFixture(btn, step, fxIdx, f, rankInSlot, hasMixedTypes)` `[L231-L251]` — Resolves effective Recipe slot (0 = static, 1 = Recipe A, 2 = Recipe B) for a Cue / Step + f...
  - `_refreshLiveRecipeOverrideIfActive()` `[L253-L277]`
  - `setLiveRecipeColors(nextA, nextB, opts = null)` `[L279-L321]`
  - `swapLiveRecipeColors()` `[L323-L327]`
  - `applyRecipePresetPair(presetKey)` `[L329-L335]`
  - `applyLiveRecipeOverride(mode = "A")` `[L337-L363]`
  - `getRecipeBindingSummary()` `[L365-L392]`
  - `toggleLiveRecipePane(forceOpen = null)` `[L394-L397]`
  - `renderLiveRecipeStaticGrids()` `[L399-L438]`
  - `syncLiveRecipeUI()` `[L440-L524]`
  - `getActiveLayoutOrder(isLiveBase = false)` `[L575-L580]`
  - `hasActiveLayoutOrder(isLiveBase = false)` `[L582-L585]`
  - `getLayoutOrderSignature(isLiveBase = false)` `[L587-L590]`
  - `orderFixtureIndicesByLayout(indices, isLiveBase = false)` `[L593-L613]` — Orders any fixture index list by active 2D Layout swipe order (or returns original list if n...
  - `getOrderedAllFixtureIndices(isLiveBase = false)` `[L615-L621]`
  - `invalidateLayout2dCache()` `[L623-L631]`
  - `refreshRunningFxTargetsForLayoutOrder()` `[L633-L658]`
  - `setLayout2dOrder(newOrder, opts = null)` `[L660-L693]`
  - `reverseLayout2dOrder()` `[L695-L708]`
  - `resetLayout2dOrder(showMsg = true)` `[L710-L718]`
  - `selectLayout2dQuick(kind)` `[L720-L742]`
  - `reconcileLayout2dAfterRigChange(op, payload = null)` `[L744-L794]`
  - `toggleLayout2dProjection()` `[L796-L803]`
  - `resetLayout2dManualPositions()` `[L805-L814]`
  - `cancelLayout2dGesture()` `[L816-L831]`
  - `toggleLayout2dMode(forceState = null)` `[L833-L869]`
  - `fitLayout2dCanvas()` `[L871-L887]`
  - `_computeLayout2dPositions()` `[L889-L997]`
  - `_distPtToSegSq(px, py, x1, y1, x2, y2)` `[L999-L1010]`
  - `_hitTestLayout2dSegment(x1, y1, x2, y2)` `[L1012-L1022]`
  - `_hitTestLayout2dPoint(px, py)` `[L1024-L1037]`
  - `drawLayout2D(tmSec, nowMs = 0, force = false)` `[L1039-L1269]`
  - `setupLayout2dInteractions()` `[L1271-L1428]`
  - `syncLayout2dUI()` `[L1430-L1482]`

### `www/js/18-phasers.js` (2595 baris)
- **Globals (33):** `PHASER_MAX_STEPS` (number), `PHASER_MIN_STEPS` (number), `PHASER_OPT_SNAP_LABELS` (Array<string>), `PHASER_BUILTIN_PRESETS` (Array<{ id, name, cat, target, attrs, ptMode, period, beats, ... }>), `_phaserMatricksOut` ({ phaseRank: number, phaseDenom: number, phaseNorm: number, sweepNorm: number, delayMs: number, wingIdx: number, wingFlip: boolean, panSign: number, wings: number }), `_phaserCurveOut` ({ stepIdx: number, nextIdx: number, localP: number, blend: number, snapToNext: boolean }), `_phaserEvalOut` ({ valid: boolean, dimNorm: number, panVal: number, tiltVal: number, r: number, g: number, b: number, w: number, beamColDmx: number, zoomDmx: number, ...(+4) }), `_phColABuf` (Array<number>), `_phColBBuf` (Array<number>), `_phaserTargetCaches` (Array<{ fxRef, fxLen, target, extraIds, extraLen, l2dSig, types, profIds, ... }>), `_phaserSlotListScratch` (Array<empty>), `_phaserActiveStepIdx` (number), `_phaserLastCanvasDrawMs` (number), `_phaserViewMode` (string), `_phaserXyDragIdx` (number), `_phaserXyDragUndoDone` (boolean), `_PH_CURVE_SAMPLES` (number), `_phCurveDimY` (Float32Array), `_phCurveTiltY` (Float32Array), `_phCurveStepAt` (Uint8Array), `_phStepBounds` (Float32Array), `_phStepRgbKey` (Int32Array), `_phStepRgbCss` (Array<string>), `_PH_STEP_LABELS` (Array<string>), `_PH_XY_SAMPLES` (number), `_phXyPanBuf` (Float32Array), `_phXyTiltBuf` (Float32Array), `_phXyStepPxX` (Float32Array), `_phXyStepPxY` (Float32Array), `_phXyBoundsScratch` ({ enabled: boolean, panMin: number, panMax: number, tiltMin: number, tiltMax: number }), `_phXyRefScratch` ({ pan: number, tilt: number, tiltDir: number, fx: null }), `_PH_XY_WP_LABELS` (Array<string>), `_phSliderRefs` (Object {})
- **Functions (55):**
  - `makeDefaultPhaserStep(overrides = null)` `[L17-L32]`
  - `_phWrap01(c)` `[L265-L265]` — Wrap siklus (satuan CYCLE, bukan radian seperti phase01 di 02-patterns.js)
  - `clonePhaserStep(st)` `[L267-L282]`
  - `clonePhaserObj(src)` `[L284-L313]`
  - `makeDefaultPhaser()` `[L315-L317]`
  - `sanitizePhaserStep(raw, ptMode = "rel", fallbackIdx = 0)` `[L319-L339]`
  - `sanitizePhaserObj(raw, validGroups = null)` `[L341-L387]`
  - `invalidatePhaserTargetCaches()` `[L459-L464]`
  - `evalPhaserHermite(x, accelPct, decelPct)` `[L472-L485]` — and arrival tangent m1 (Decel). Guaranteed strictly bounded in [0, 1] with 0 overshoot!
  - `evalPhaserCurveAtPhase(phCfg, phiRaw, masterCrossPct = null, out = _phaserCurveOut)` `[L489-L553]` — Writes result into pre-allocated `out` object (0 allocations!).
  - `applyPhaserTiltOffset(f, baseTilt, tiltDeltaDmx)` `[L559-L581]`
  - `getPhaserEffectivePeriodSec(phCfg = null)` `[L587-L595]`
  - `resolvePhaserTargetIndices(phCfg = null, isLiveBase = false)` `[L597-L725]`
  - `getPhaserMatricksMap(phCfg = null, isLiveBase = false)` `[L728-L735]` — Public MAtricks helper for UI, tests, and diagnostics (delegates directly to Fase 1 evaluate...
  - `_resolvePhaserStepColorToBuf(step, isLiveBase, outBuf)` `[L741-L752]`
  - `_resolvePhaserStepBeamColDmx(step, prof, isLiveBase)` `[L754-L767]`
  - `evalPhaserForFixture(fxIdx, rank, totalCount, relTimeSec, phCfg, isLiveBase = false, out = _phaserEvalOut)` `[L770-L862]` — Evaluates Phaser for a single fixture with explicit rank & totalCount (0 allocations!).
  - `applyPhaserToOutput(i, f, prof, out, dimMul, relTimeSec, phCfg, rank, totalCount, ampM, ampC, ampD, ampO, isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false)` `[L866-L976]` — Zero-allocation: used by BOTH Layer 1 Live Phaser AND Layer 2/4.3 Cue Phaser!
  - `resolvePhaserCueSlotRank(phCfg, slotTargetSet, fxIdx, isLiveBase = false, outRankCount = _rankCountScratch)` `[L979-L992]` — Helper for Cue Slot Phaser evaluation (filters target list by slot's targetSet with 0 alloca...
  - `getAllPhaserPresets()` `[L998-L1001]`
  - `findPhaserPresetById(id)` `[L1003-L1013]`
  - `_recordPhaserUndoPoint()` `[L1015-L1021]`
  - `loadPhaserPresetById(presetId, autoToggleIfSame = false)` `[L1023-L1058]`
  - `createNewCustomPhaser()` `[L1060-L1081]`
  - `duplicateCurrentPhaser()` `[L1083-L1097]`
  - `saveCurrentPhaserToCustom()` `[L1099-L1119]`
  - `deleteCustomPhaserById(presetId)` `[L1121-L1141]`
  - `_syncActiveCustomPhaserInPlace()` `[L1143-L1149]`
  - `saveCurrentPhaserAsCue(pressMode = "toggle")` `[L1151-L1208]`
  - `reconcilePhaserTargetsAfterRigChange()` `[L1210-L1226]`
  - `_computePhaserCurveSamples(phCfg)` `[L1232-L1262]`
  - `drawPhaserCurveCanvas(tmSec = activeNowSec, force = false)` `[L1264-L1395]`
  - `_resolvePhaserXyContext(phCfg, outBounds = _phXyBoundsScratch, outRef = _phXyRefScratch)` `[L1401-L1471]`
  - `clampPhaserStepToSafeBounds(step, phCfg = null)` `[L1473-L1508]`
  - `_phaserStepToDmxPan(stepPan, isAbs)` `[L1510-L1512]`
  - `_phaserStepToDmxTilt(stepTilt, isAbs)` `[L1514-L1517]`
  - `_dmxToPhaserStepPan(dmxPan, isAbs)` `[L1519-L1521]`
  - `_dmxToPhaserStepTilt(dmxTilt, isAbs)` `[L1523-L1529]`
  - `_computePhaserXySamples(phCfg)` `[L1531-L1551]`
  - `drawPhaserXyCanvas(tmSec = activeNowSec, force = false)` `[L1553-L1735]`
  - `setPhaserViewMode(mode)` `[L1737-L1757]`
  - `movePhaserXyWaypoint(stepIdx, panVal, tiltVal, opts = null)` `[L1759-L1786]`
  - `addPhaserXyWaypoint(panVal = null, tiltVal = null)` `[L1788-L1813]`
  - `removePhaserXyWaypoint(stepIdx = null)` `[L1815-L1833]`
  - `applyPhaserXyShapeStamp(shapeKey)` `[L1835-L1886]`
  - `_bindPhaserXyCanvasEvents()` `[L1888-L1956]`
  - `_setPhaserSliderTrack(key, val, minVal, maxVal, outText)` `[L1964-L1973]`
  - `_bindPhaserTouchSlider(key, trackId, outId, getRange, onChangeVal)` `[L1975-L2009]`
  - `syncPhaserTargetSelectOptions()` `[L2011-L2034]`
  - `renderPhaserPresetGrid()` `[L2036-L2070]`
  - `syncPhaserStepControlsUI()` `[L2072-L2147]`
  - `_syncPhaserTimingSummaryUI()` `[L2149-L2157]`
  - `syncPhaserUI()` `[L2159-L2244]`
  - `bindPhaserUIEvents()` `[L2246-L2580]`
  - `initPhaserUI()` `[L2582-L2589]`

### `www/js/19-pixel-mapper.js` (1846 baris)
- **Globals (50):** `PIXELMAP_GENERATORS` (Array<{ id, icon, name, short }>), `_PM_VALID_GENS` (Set), `_PM_VALID_BLENDS` (Set), `_PM_VALID_BEAM_MODES` (Set), `_PM_VALID_COLOR_MODES` (Set), `_PM_VALID_DIRS` (Set), `_PM_TWO_PI` (number), `PIXELMAP_BUILTIN_PRESETS` (Array<{ id, name, cat, builtin, blendMode, beamMode, layers }>), `_PM_MAX` (typeof), `_pxMapU` (Float32Array), `_pxMapV` (Float32Array), `_pxMapU_Live` (Float32Array), `_pxMapV_Live` (Float32Array), `_pxMapPrevX` (Float32Array), `_pxMapPrevY` (Float32Array), `_pxMapPrevZ` (Float32Array), `_pxMapPrevX_Live` (Float32Array), `_pxMapPrevY_Live` (Float32Array), `_pxMapPrevZ_Live` (Float32Array), `_pxMapUvDirty` (boolean), `_pxMapUvLiveDirty` (boolean), `_pxMapUvCount` (number), `_pxMapUvLiveCount` (number), `_pxMapLastProj` (string), `_pxMapLastStageW` (number), `_pxMapLastStageD` (number), `_pxMapLastStageH` (number), `_pxMapLastProjLive` (string), `_pxMapLastStageWLive` (number), `_pxMapLastStageDLive` (number), `_pxMapLastStageHLive` (number), `_pmUvScratch` ({ u: number, v: number }), `_pmSampleScratch` ({ intensity: number, colorT: number }), `_pmLay1Rgb` (Array<number>), `_pmLay2Rgb` (Array<number>), `_pmColTmpA` (Array<number>), `_pmColTmpB` (Array<number>), `_pmEvalOut` ({ valid: boolean, alpha: number, r: number, g: number, b: number }), `_pmTargetListScratch` (Array<empty>), `_PM_PREV_W` (number), `_PM_PREV_H` (number), `_pmPreviewCvs` (null), `_pmPreviewCtx` (null), `_pmPreviewImg` (null), `_pmPreviewData` (null), `_pmLastBackdropMs` (number), `_pmLastBackdropIsLive` (boolean), `_pmPreviewSampleOut` ({ valid: boolean, alpha: number, r: number, g: number, b: number }), `_pmActiveLayerIdx` (number), `_pmSliderRefs` (Object {})
- **Functions (46):**
  - `makeDefaultPixelMapLayer(overrides = null)` `[L26-L47]`
  - `clonePixelMapLayer(src)` `[L172-L192]`
  - `clonePixelMapObj(src)` `[L194-L208]`
  - `makeDefaultPixelMap()` `[L210-L212]`
  - `sanitizePixelMapLayer(raw, fallbackIdx = 0, validGroups = null)` `[L214-L246]`
  - `sanitizePixelMapObj(raw, validGroups = null)` `[L248-L264]`
  - `markPixelMapUvDirty()` `[L295-L299]`
  - `_rebuildPixelMapUvLutInto(fxArr, l2dProj, manualPos, st, outU, outV, prevX, prevY, prevZ)` `[L301-L363]`
  - `ensurePixelMapUvLut(isLiveBase = false)` `[L365-L425]`
  - `getPixelMapUvForFixture(i, isLiveBase = false, out = _pmUvScratch)` `[L427-L442]`
  - `_pmFrac(x)` `[L455-L458]`
  - `_pmHash01(seed)` `[L460-L463]`
  - `_pmSmoothstep(edge0, edge1, x)` `[L465-L470]`
  - `_pmHslToBuf(hRaw, outBuf)` `[L472-L487]`
  - `_pmResolveLayerColorToBuf(lay, colorT, tCyc, isLiveBase, outBuf)` `[L489-L525]`
  - `getPixelMapLayerPeriodSec(lay)` `[L527-L534]`
  - `getPixelMapEffectivePeriodSec(pmCfg = null)` `[L536-L544]`
  - `_evalPixelLayerSample(u, v, tCyc, lay, out)` `[L548-L763]` — ZERO allocations, 100% deterministic for any (u, v, tCyc, lay).
  - `_pmFixtureMatchesTarget(i, f, targetStr, slotTargetSet = null)` `[L766-L789]` — Fast O(1) target check without allocating arrays or Sets
  - `isFixtureTargetedByPixelMap(i, f, pmCfg)` `[L791-L799]`
  - `resolvePixelMapTargetIndices(pmCfg = null, isLiveBase = false)` `[L801-L822]`
  - `evalPixelMapAtUV(u, v, relTimeSec, pmCfg, fxIdx = -1, f = null, slotTargetSet = null, isLiveBase = false, out = _pmEvalOut)` `[L826-L907]` — `fxIdx` & `f` optional (pass -1 / null for 2D canvas backdrop preview where all enabled laye...
  - `evalPixelMapForFixture(i, f, relTimeSec, pmCfg, slotTargetSet = null, isLiveBase = false, out = _pmEvalOut)` `[L909-L924]`
  - `applyPixelMapToOutput(i, f, prof, out, dimMul, relTimeSec, pmCfg, ampC, ampD, slotTargetSet = null, isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false)` `[L929-L1028]` — 3. LAYER APPLICATION TO DMX PIPELINE (HARDWARE SAFETY + 0-ALLOCATION)
  - `_ensurePixelMapPreviewBuffers()` `[L1043-L1058]`
  - `drawPixelMapBackdrop2D(ctx, w, h, fxTime, nowMs = 0, isLiveBase = false)` `[L1060-L1138]`
  - `handleLayout2dPixelTouch(localX, localY, cssW, cssH, isStart = false)` `[L1141-L1164]` — Handles touch/drag directly on the 2D canvas when in Pixel FX mode (aims cx/cy or angle!)
  - `getAllPixelMapPresets()` `[L1172-L1175]`
  - `findPixelMapPresetById(id)` `[L1177-L1187]`
  - `_recordPixelMapUndoPoint()` `[L1189-L1195]`
  - `_syncActiveCustomPixelMapInPlace()` `[L1197-L1201]`
  - `loadPixelMapPresetById(presetId, autoToggleIfSame = false)` `[L1203-L1230]`
  - `cyclePixelMapPreset(delta = 1)` `[L1232-L1239]`
  - `saveCurrentPixelMapToCustom()` `[L1241-L1268]`
  - `deleteCustomPixelMapById(presetId)` `[L1270-L1284]`
  - `saveCurrentPixelMapAsCue(pressMode = "toggle")` `[L1286-L1369]`
  - `reconcilePixelMapTargetsAfterRigChange()` `[L1371-L1384]`
  - `setLayout2dSubMode(mode, open2dIfClosed = false)` `[L1389-L1402]` — 6. 2D LAYOUT MODE SWITCHER & ERGONOMIC 6-INCH UI CONTROLLER
  - `_setPmSliderTrack(key, val, minVal, maxVal, outText)` `[L1404-L1411]`
  - `_bindPmTouchSlider(key, trackId, outId, getRange, onChangeVal)` `[L1413-L1478]`
  - `syncPixelMapTargetSelectOptions()` `[L1480-L1504]`
  - `renderPixelMapPresetGrid()` `[L1506-L1536]`
  - `syncPixelMapLayerControlsUI()` `[L1538-L1623]`
  - `syncPixelMapUI()` `[L1625-L1673]`
  - `bindPixelMapUIEvents()` `[L1675-L1837]`
  - `initPixelMapUI()` `[L1839-L1845]`

### `www/js/20-scene-master.js` (722 baris)
- **Globals (5):** `_smHoldPool` (Array<empty>), `_smEffPool` (Array<empty>), `_smHoldCount` (number), `_smCancelSnapshot` (null), `_smXfadeSliderBound` (boolean)
- **Functions (19):**
  - `_smMakeEffSlot()` `[L18-L31]`
  - `_smEnsurePools(count)` `[L33-L36]`
  - `_smCopyEffInto(dst, src)` `[L38-L79]`
  - `isSceneMasterArmed()` `[L81-L83]`
  - `isSceneMasterHoldReady()` `[L85-L87]`
  - `getSceneMasterSafePersistOverlay()` `[L89-L97]`
  - `resetSceneMasterRuntimeState()` `[L99-L112]`
  - `_captureSceneMasterCancelSnapshot()` `[L114-L148]`
  - `armSceneMaster()` `[L150-L195]`
  - `setSceneMasterXfade(pct, fromUserEnd = false)` `[L197-L213]`
  - `commitSceneMaster(fadeSecOverride = null)` `[L215-L252]`
  - `cancelSceneMaster(silent = false)` `[L254-L341]`
  - `toggleSceneMasterArm()` `[L343-L346]`
  - `toggleSceneMasterPane(forceOpen = null)` `[L348-L351]`
  - `tickSceneMaster(nowMs)` `[L353-L382]`
  - `computeSceneMasterFixtureEff(i, f, fxTime, nowMs)` `[L388-L603]` — ZERO-ALLOCATION 60fps Scene Master Hardware-Safe Blend + Live Safety Layer Bypass.
  - `syncSceneMasterUI()` `[L608-L664]` — SCENE MASTER UI SYNC & EVENTS (0px saat dilipat · ramah jempol layar 6 inci)
  - `bindSceneMasterUIEvents()` `[L666-L716]`
  - `initSceneMasterUI()` `[L718-L721]`

### `www/js/21-macros-setlist.js` (854 baris)
- **Globals (8):** `MAX_MACRO_DEPTH` (number), `_macroTimers` (Set), `_macroPendingCount` (Map), `_macroPulseUntil` (Map), `_macroEditId` (null), `_inMacroStepExecDepth` (number), `MACRO_STEP_TYPE_OPTIONS` (Array<{ type, label, argMode }>), `_setListEditIdx` (number)
- **Functions (26):**
  - `findLiveMacroById(macroId)` `[L40-L46]`
  - `getActiveMacroTimerCount()` `[L48-L50]`
  - `isLiveMacroActive(macroId)` `[L52-L57]`
  - `cancelAllLiveMacros(silent = false)` `[L59-L71]`
  - `executeMacroStepAction(step, ctx = null)` `[L73-L81]`
  - `_executeMacroStepActionInner(step, ctx = null)` `[L83-L207]`
  - `runLiveMacro(macroId, _internalCtx = null)` `[L209-L272]`
  - `pinMacroToCustomBoard(macroId)` `[L274-L288]`
  - `_buildMacroArgControl(step, onChangeArg)` `[L291-L345]` — --- LIVE MACRO MANAGER MODAL UI ---
  - `openMacroMgrModal(editId = null)` `[L347-L354]`
  - `closeMacroMgrModal()` `[L356-L359]`
  - `renderMacroMgrModal()` `[L361-L513]`
  - `ensureSetListState()` `[L520-L526]`
  - `activateSetListSong(idx, opts = null)` `[L528-L587]`
  - `setListPrev()` `[L589-L594]`
  - `setListNext()` `[L596-L601]`
  - `setSetListBarVisible(vis)` `[L603-L608]`
  - `syncSetListNavBarUI()` `[L610-L632]`
  - `openSetListModal()` `[L635-L641]` — --- SET LIST CRUD MODAL UI ---
  - `closeSetListModal()` `[L643-L646]`
  - `_populateSetListFormSelects()` `[L648-L670]`
  - `_fillSetListForm(song)` `[L672-L681]`
  - `renderSetListModal()` `[L683-L779]`
  - `saveSetListFormSong()` `[L781-L812]`
  - `bindFase4MacroSetListEvents()` `[L814-L848]`
  - `initFase4MacroSetListUI()` `[L850-L853]`

### `www/js/22-midi-mapping.js` (1292 baris)
- **Globals (16):** `MIDI_MAX_ENTRIES` (number), `midiRuntime` ({ supported: boolean, access: null, inputs: Array<empty>, outputs: Array<empty>, statusText: string, connectedName: string, mappingMode: boolean, learnTarget: null, pendingConflict: null, lastSignalText: string, ...(+1) }), `_midiNoteIdx` (Int16Array), `_midiCcIdx` (Int16Array), `_midiPendingCcVal` (Int16Array), `_midiPendingCcQueue` (Int16Array), `_midiPendingCcCount` (number), `_midiLastPhysNorm` (Float32Array), `_midiLastAppliedNorm` (Float32Array), `_midiPickupLatched` (Uint8Array), `_midiLedLastSent` (Int16Array), `_midiTxBuf` (Uint8Array), `_midiLastLedTickMs` (number), `_midiKbdMap` (Map), `_midiMapEventsBound` (boolean), `_MIDI_MAPPABLE_SELECTOR` (Array<string>)
- **Functions (38):**
  - `_resetMidiTypedTables()` `[L39-L49]`
  - `ensureMidiMapState()` `[L52-L61]`
  - `rebuildMidiLookupTables()` `[L63-L84]`
  - `isOneClickMappingModeActive()` `[L86-L88]`
  - `formatMidiEntryShortBadge(en)` `[L90-L104]`
  - `_isContinuousMidiAction(actionType)` `[L110-L124]`
  - `_buildWidgetTargetKeyForMidi(actionType, actionId)` `[L126-L131]`
  - `readMidiEntryNorm(entry)` `[L133-L147]`
  - `isMidiActionActive(entry)` `[L149-L172]`
  - `applyMidiContinuousNorm(entry, norm01)` `[L174-L199]`
  - `executeMidiActionDown(entry)` `[L201-L345]`
  - `executeMidiActionUp(entry, forceRelease = false)` `[L347-L434]`
  - `releaseAllHeldMidiActions()` `[L436-L446]`
  - `_lookupNoteEntryIdx(ch, noteNum)` `[L449-L453]`
  - `_lookupCcEntryIdx(ch, ccNum)` `[L455-L459]`
  - `handleMidiMessageBytes(status, data1, data2)` `[L461-L518]`
  - `flushPendingMidiCc()` `[L520-L590]`
  - `tickMidiLedFeedback(nowMs = 0, force = false)` `[L596-L633]`
  - `tickMidiEngine(nowMs = 0)` `[L635-L638]`
  - `_onMidiPortMessage(ev)` `[L644-L648]`
  - `_refreshMidiPortsFromAccess()` `[L650-L693]`
  - `syncMidiStatusUI()` `[L695-L720]`
  - `async initMidiEngine(isManualRescan = false)` `[L722-L771]`
  - `findMidiMappingEntryForTarget(actionType, actionId)` `[L777-L782]`
  - `resolveMidiTargetFromElement(rawEl)` `[L805-L893]`
  - `findMidiMappingConflict(signal, target)` `[L895-L935]`
  - `commitMidiMapping(signal, target, takeoverConflict = null)` `[L937-L994]`
  - `captureMidiLearnSignal(signal)` `[L996-L1013]`
  - `confirmMidiConflictTakeover()` `[L1015-L1019]`
  - `clearCurrentMidiLearnTarget()` `[L1021-L1039]`
  - `selectMidiLearnTarget(targetObj)` `[L1041-L1054]`
  - `refreshMidiMapBadges()` `[L1056-L1079]`
  - `syncMidiMapOverlayBarUI()` `[L1081-L1133]`
  - `setOneClickMappingMode(on, silent = false)` `[L1135-L1168]`
  - `handleMidiMapModeKeyDown(e)` `[L1174-L1195]`
  - `executeMidiKbdKeyDown(code)` `[L1197-L1206]`
  - `executeMidiKbdKeyUp(code)` `[L1208-L1217]`
  - `_bindMidiUiAndMappingEvents()` `[L1219-L1291]`

### `www/js/23-super-scene.js` (2392 baris)
- **Globals (48):** `SS_MAX_SCENES` (number), `SS_MAX_TRACKS` (number), `SS_MAX_BLOCKS_PER_TRACK` (number), `SS_MIN_BLOCK_DUR` (number), `SS_WAVE_BINS` (number), `SS_GUTTER_PX` (number), `SS_RULER_H` (number), `SS_TRACK_H` (number), `SS_MAX_ACTIVE_BUF` (number), `SS_MAX_MIXER_BUF` (number), `SS_BLOCK_KIND_META` ({ cue: { label, icon, color }, fx: { label, icon, color }, phaser: { label, icon, color }, pixelmap: { label, icon, color }, recipe: { label, icon, color }, mixer: { label, icon, color }, look: { label, icon, color }, macro: { label, icon, color } }), `superSceneRt` ({ playing: boolean, playheadSec: number, prevPlayheadSec: number, lastClockMs: number, clockMode: string, firstForwardTick: boolean, zoomPxPerSec: number, scrollLeftSec: number, selectedTrackId: string, selectedBlockId: string, ...(+6) }), `_ssWaveMin` (Float32Array), `_ssWaveMax` (Float32Array), `_ssWaveReady` (boolean), `_ssWaveDurationSec` (number), `_ssWaveTrackName` (string), `_ssWaveDecoding` (boolean), `_ssWaveReqSeq` (number), `_ssOwnedCueIds` (Set), `_ssWantCueIds` (Array), `_ssWantCueLen` (number), `_ssDropCueBuf` (Array), `_ssDropCueLen` (number), `_SS_FX_KINDS` (Array<string>), `_ssWantFxBlock` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `_ssActiveFxBlockId` ({ beam: string, par: string, strobe: string, chase: string, phaser: string, pixelMap: string }), `_ssOwnedFx` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `_ssFxBase` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `_ssWantRecipeBlock` (null), `_ssActiveRecipeBlockId` (string), `_ssOwnedRecipe` (boolean), `_ssRecipeBase` ({ colA: string, colB: string, presetKey: string }), `_ssWantLookBlock` (null), `_ssActiveLookBlockId` (string), `_ssOwnedLook` (boolean), `_ssLookBase` (null), `_ssActiveLookKey` (string), `_ssOwnedMixerKeys` (Set), `_ssMixerBase` (Object), `_ssActiveMixerBlockId` (Object), `_ssWantMixerKeys` (Array), `_ssWantMixerBlocks` (Array), `_ssWantMixerLen` (number), `_ssDropMixerBuf` (Array), `_ssDropMixerLen` (number), `_ssFiredMacroIds` (Set), `_ssGesture` ({ active: boolean, pointerId: number, mode: string, blockId: string, trackId: string, startClientX: number, startClientY: number, origStartSec: number, origDurSec: number, origScrollSec: number, ...(+2) })
- **Functions (58):**
  - `getActiveSuperScene()` `[L120-L140]`
  - `isSuperScenePlaying()` `[L142-L144]`
  - `getSuperScenePlayheadSec()` `[L146-L148]`
  - `getSuperSceneNormProgress()` `[L150-L154]`
  - `_ssFindBlockAndTrack(sc, blockId)` `[L156-L168]`
  - `_ssFormatTime(sec)` `[L170-L177]`
  - `_ssFormatTimeShort(sec)` `[L179-L184]`
  - `snapSuperSceneTime(sec, sc = null)` `[L186-L195]`
  - `isSuperSceneBlockOrphan(block)` `[L197-L226]`
  - `_ssResolveBlockDisplayLabel(block)` `[L228-L272]`
  - `getSuperSceneWaveformInfo()` `[L278-L288]`
  - `buildSuperSceneWaveformFromPcm(pcmFloat32, durationSec, trackName = "")` `[L290-L329]`
  - `async decodeAudioFileWaveformLazy(file)` `[L331-L358]`
  - `getSuperSceneSafePersistOverlay()` `[L364-L397]`
  - `_ssReleaseFxKind(kind, instant)` `[L399-L425]`
  - `_ssReleaseRecipe(instant)` `[L427-L443]`
  - `_ssReleaseLook()` `[L445-L463]`
  - `_ssReleaseSingleMixerKey(gk)` `[L465-L477]`
  - `_ssHasAnyOwned()` `[L479-L485]`
  - `_ssInvalidateActiveBlockId(blockId)` `[L487-L498]`
  - `_ssReevalIfActiveNow(sc)` `[L500-L505]`
  - `_ssReleaseAllOwned(instant = false)` `[L507-L545]`
  - `_ssSyncMacroFiredSetForScrub(sc, targetSec)` `[L551-L564]`
  - `_ssApplyFxBlock(kind, blk)` `[L566-L630]`
  - `_ssApplyRecipeBlock(blk, instant)` `[L632-L661]`
  - `_ssApplyLookBlock(blk)` `[L663-L677]`
  - `_ssApplyMixerBlock(gk, blk)` `[L679-L698]`
  - `_evaluateSuperSceneAt(sc, prevSec, curSec, nowMs, allowEdgeMacros, isScrubbing)` `[L701-L910]` — Inti Evaluasi Deterministik — 0 alokasi di kondisi steady-state 60fps!
  - `playSuperScene(fromStart = false)` `[L912-L959]`
  - `pauseSuperScene()` `[L961-L972]`
  - `toggleSuperScenePlay()` `[L974-L978]`
  - `stopSuperScene(syncUi = true, instant = false)` `[L980-L1003]`
  - `scrubSuperSceneTo(sec, opts = null)` `[L1005-L1034]`
  - `scrubSuperSceneNorm(norm01)` `[L1036-L1041]`
  - `tickSuperScene(nowMs)` `[L1044-L1121]` — HOT-LOOP 60FPS — dipanggil dari animateLoop(nowMs) & runBackgroundDmxStep()
  - `populateSuperSceneFromAudioAnalysis(estBpm, segments, trackName = "", durationSec = 0)` `[L1127-L1267]`
  - `createSuperScene(name = "")` `[L1273-L1297]`
  - `renameActiveSuperScene()` `[L1299-L1310]`
  - `deleteActiveSuperScene()` `[L1312-L1329]`
  - `addSuperSceneTrack(name = "")` `[L1331-L1352]`
  - `toggleSuperSceneTrackMute(trackId)` `[L1354-L1365]`
  - `toggleSuperSceneTrackSolo(trackId)` `[L1367-L1378]`
  - `_ssDefaultRefForKind(kind)` `[L1380-L1415]`
  - `addSuperSceneBlock(kind = "cue", opts = null)` `[L1417-L1456]`
  - `moveSuperSceneBlock(blockId, newStartSec, opts = null)` `[L1458-L1476]`
  - `trimSuperSceneBlock(blockId, newStartSec, newDurSec, opts = null)` `[L1478-L1498]`
  - `duplicateSelectedSuperSceneBlock()` `[L1500-L1515]`
  - `deleteSelectedSuperSceneBlock()` `[L1517-L1529]`
  - `_ssSyncTransportReadoutOnly()` `[L1535-L1544]`
  - `drawSuperSceneTimeline(force = false)` `[L1546-L1799]`
  - `_ssCanvasCoordsFromEvent(cv, e)` `[L1801-L1808]`
  - `_ssHandleCanvasPointerDown(e)` `[L1810-L1921]`
  - `_ssHandleCanvasPointerMove(e)` `[L1923-L1969]`
  - `_ssEndCanvasGesture(e)` `[L1971-L1990]`
  - `_ssPopulateTargetOptions(selEl, block)` `[L1996-L2056]`
  - `renderSuperSceneInspector()` `[L2058-L2102]`
  - `syncSuperSceneUI(forceCanvas = true)` `[L2104-L2156]`
  - `initSuperSceneUI()` `[L2162-L2391]`

### `www/js/ency/14-ai-helper.js` (1084 baris)
- **Globals (11):** `encyAiMessages` (Array<empty>), `encyAiStyle` (string), `encyAiBusy` (boolean), `encyAiAbortCtrl` (null), `encyAiReqSeq` (number), `encyAiCardContext` (null), `encyAiStepText` (string), `encyAiStartedAtMs` (number), `encyAiTimerHandle` (null), `ENCY_AI_QUICK_CHIPS` (Array<string>), `ENCY_QUIZ_BANK` (Array<{ q, opts, ans, why, cardId }>)
- **Functions (21):**
  - `startEncyAiLoadingTicker(initialStep)` `[L118-L135]` — LIVE STEPPER & TIMER FOR THINKING ANIMATION (PURE CSS + LIGHTWEIGHT TIMER)
  - `updateEncyAiStep(stepMsg)` `[L137-L141]`
  - `stopEncyAiLoadingTicker()` `[L143-L148]`
  - `buildEncyLiveSnapshot()` `[L153-L196]` — REAL-TIME LIVE SNAPSHOT & 1-CLICK SETUP AUDIT (100% OFFLINE ENGINE)
  - `buildContextSummaryNote(topCards, liveSnap)` `[L198-L201]`
  - `runLocalSetupAudit()` `[L203-L319]`
  - `buildOfflineEncyAiAnswer(question, reasonNote = "")` `[L324-L396]` — OFFLINE FALLBACK ANSWER ENGINE (INSTAN, 0% ERROR SAAT OFFLINE / TIMEOUT)
  - `buildEncyAiSystemInstruction(topCards, liveSnap)` `[L401-L417]` — ONLINE AI INTEGRATION VIA UNIVERSAL AI HUB (GEMINI / OPENROUTER / TERMUX)
  - `buildEncyRecentHistoryText()` `[L419-L427]`
  - `abortEncyAiRequest(silent = false)` `[L429-L442]`
  - `async sendEncyAiQuestion(rawText)` `[L444-L535]`
  - `startEncyCrewQuiz()` `[L540-L555]` — INTERACTIVE 3-QUESTION QUIZ FOR NEW CREW (100% OFFLINE)
  - `compressImageFileToJpegBase64(file, maxDim = 1280, quality = 0.78)` `[L560-L592]` — FOTO MANUAL DMX -> KOMPRESI CANVAS -> UNIVERSAL AI HUB -> PRATINJAU & SIMPAN
  - `async handleEncyManualPhotoUpload(file)` `[L594-L707]`
  - `saveManualPreviewAsProfile(preview)` `[L709-L738]`
  - `executeEncyAiAction(act)` `[L743-L780]` — UI RENDERER & SAFE ACTION DISPATCHER
  - `syncEncyAiControls()` `[L782-L812]`
  - `renderEncyAiChat()` `[L814-L1005]`
  - `renderEncyAiPanel()` `[L1007-L1021]`
  - `askEncyAiAboutCard(card)` `[L1023-L1030]`
  - `bindEncyAiEvents()` `[L1032-L1083]`
