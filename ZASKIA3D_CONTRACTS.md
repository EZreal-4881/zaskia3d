# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (AI LIGHTWEIGHT INDEX)

> **Generated:** 2026-12-29T20:32:21.401Z | **Scanned:** 37 file JS (53,861 baris, 1206 fungsi) + `index.html` (4567 baris, 1376 ID)
> **Aturan AI:** Gunakan file ini + `GEMINI.md` tanpa membaca file JS/HTML ribuan baris utuh. Tarik potongan kode lewat `node scripts/gen-contracts.js --fn <namaFungsi>` atau `node scripts/gen-contracts.js --dom <panelId>`.

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01a-state-profiles.js:L466` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L1018` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L1601` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `04-dmx-layers.js:L2146` — Beam discharge (lockDim255 === true) TIDAK bisa diredupkan 20% fisik (>=15 = 255),
- `05-cue-engine.js:L249` — saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Blind tidak korup!
- `06-live-deck.js:L1743` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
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

- **localStorage Keys (11):** `STORAGE_KEY="previs3d"`, `THEME_KEY="previs3d_theme"`, `ACCENT_KEY="zaskia3d_accent"`, `GEMINI_KEY_STORAGE="zaskia3d_gemini_key"`, `OPENROUTER_KEY_STORAGE="zaskia3d_openrouter_key"`, `GEMINI_MODELS_CACHE_KEY="zaskia3d_gemini_models_cache"`, `OPENROUTER_MODELS_CACHE_KEY="zaskia3d_openrouter_models_cache"`, `CARD_COLLAPSE_KEY="zaskia3d_cards_v65"`, `ENCY_FAV_KEY="zaskia3d_ency_favs"`, `ENCY_COLLAPSE_KEY="zaskia3d_ency_collapsed"`, `ENCY_SPLIT_KEY="zaskia3d_ency_list_mode"`
- **Android Native `window.Capacitor.Plugins.ArtNet` (`android-overlay/ArtNetPlugin.java`, 18 methods):** `getKeyboardStatus`, `getStatus`, `startBackground`, `requestNotifPermission`, `stopBackground`, `sendRaw`, `queryEsp32`, `openExternalUrl`, `send`, `setWakeLock`, `requestMicPermission`, `checkAppPermissions`, `requestAppPermission`, `openAppSettings`, `saveFile`, `listFiles`, `readFile`, `getMemoryStats`
- **ESP32 UDP 6454 (`esp32_artnet_node/esp32_artnet_node.ino`, 1128 baris):** Headers `Z3DSTAT1`, `Z3DPING!`, `Z3DWIFIC`, `Z3DFSCFG`
- **Peta Seksi `www/index.html` (4567 baris, 1376 ID — gunakan `--dom <nama>` untuk cek ID detail):**
  - `#header-viewport` `[L1-L158]` (73 ID)
  - `#stage3DOverlayHost` `[L159-L306]` (50 ID)
  - `#panel-custom` `[L307-L476]` (92 ID)
  - `#panel-ai` `[L477-L825]` (92 ID)
  - `#panel-live` `[L826-L1343]` (181 ID)
  - `#panel-indikator` `[L1344-L1682]` (108 ID)
  - `#panel-ctrl` `[L1683-L1880]` (56 ID)
  - `#panel-fx` `[L1881-L2572]` (211 ID)
  - `#panel-cue` `[L2573-L3022]` (112 ID)
  - `#panel-test` `[L3023-L3081]` (15 ID)
  - `#panel-rig` `[L3082-L3394]` (78 ID)
  - `#panel-dmx` `[L3395-L3842]` (101 ID)
  - `#toastHost` `[L3843-L3845]` (1 ID)
  - `#plotModal` `[L3846-L3864]` (4 ID)
  - `#mixerGuideModal` `[L3865-L3938]` (19 ID)
  - `#encyOverlay` `[L3939-L4024]` (38 ID)
  - `#faderPrecModal` `[L4025-L4054]` (6 ID)
  - `#copyAttrModal` `[L4055-L4085]` (11 ID)
  - `#rigAddModal` `[L4086-L4166]` (18 ID)
  - `#rigSwapModal` `[L4167-L4197]` (6 ID)
  - `#rigBatchModal` `[L4198-L4231]` (9 ID)
  - `#dmxParkModal` `[L4232-L4282]` (20 ID)
  - `#customItemEditModal` `[L4283-L4344]` (24 ID)
  - `#customWidgetAddModal` `[L4345-L4392]` (8 ID)
  - `#customKbdMapModal` `[L4393-L4428]` (13 ID)
  - `#macroMgrModal` `[L4429-L4449]` (6 ID)
  - `#setListModal` `[L4450-L4567]` (24 ID)

## 3. Kontrak Global & Fungsi Publik per Modul JS

### `www/js/01a-state-profiles.js` (1008 baris)
- **Globals (27):** `STORAGE_KEY` (string), `THEME_KEY` (string), `ACCENT_KEY` (string), `MAX_FIXTURES` (number), `MAX_TRUSSES` (number), `DEG2RAD` (number), `RAD2DEG` (number), `TYPE_META` ({ beam: { label, short, defaultAngle }, par: { label, short, defaultAngle }, strobe: { label, short, defaultAngle } }), `DEFAULT_BEAM_WHEEL` (Array<{ name, dmx, css, rgb }>), `GOBO_SLOTS` (Array<{ name, dmx }>), `BUILTIN_PRESETS` (Array<{ id, name, type, builtin, footprint, defaultAngle, useColorWheel, lockDim255, ... }>), `CHANNEL_LABELS` ({ pan: string, panFine: string, tilt: string, tiltFine: string, col: string, dim: string, strobe: string, gobo: string, prism: string, prot: string, ...(+17) }), `_LIM_MAX` (MAX_FIXTURES), `_limPanMinLut` (Float32Array), `_limPanMaxLut` (Float32Array), `_limTiltMinLut` (Float32Array), `_limTiltMaxLut` (Float32Array), `_limDimMinLut` (Float32Array), `_limDimMaxLut` (Float32Array), `_limPtEnLut` (Uint8Array), `_limDimEnLut` (Uint8Array), `_limLutDirty` (boolean), `_limLutFxLen` (number), `_limLutAnyPt` (boolean), `_limLutAnyDim` (boolean), `_ptLimRetScratch` ({ pan: number, tilt: number }), `_limPtBoundsScratch` ({ enabled: boolean, panMin: number, panMax: number, tiltMin: number, tiltMax: number })
- **Functions (50):**
  - `getBlockSizeForFootprint(fp)` `[L13-L15]`
  - `getFixtureBlockSize(f)` `[L17-L22]`
  - `getUsedBlockChannels(fxList)` `[L24-L27]`
  - `getRigCapacitySummary(fxList)` `[L29-L35]`
  - `getFixtureDisplayName(f, idx)` `[L37-L44]`
  - `makeDefaultOffsForType(type)` `[L78-L90]`
  - `makeDefaultLocateForType(type)` `[L92-L104]`
  - `shouldCustomChannelBlackout(name)` `[L224-L230]`
  - `normalizeCustomChMap(raw)` `[L232-L244]`
  - `cloneProfileObj(src)` `[L246-L290]`
  - `makeDefaultProfileBank()` `[L292-L294]`
  - `defaultProfileIdForType(type)` `[L296-L300]`
  - `resolveBeamGoboIndex(goboVal)` `[L302-L311]`
  - `makeDefaultProfiles()` `[L314-L321]` — Default Profiles: Redsun Beam 271 (Sharpy 16CH) ready out of the box!
  - `getProfileById(id, fallbackType = "beam")` `[L323-L336]`
  - `getFixtureProfile(f)` `[L338-L343]`
  - `getProfileShortName(prof)` `[L345-L349]`
  - `ensureProfileBankIntegrity()` `[L351-L382]`
  - `applyLocateToFixture(f)` `[L384-L415]`
  - `$(sel)` `[L447-L447]`
  - `$$(sel)` `[L448-L448]`
  - `clamp(v, min, max)` `[L449-L449]`
  - `safeNum(v, min, max, fallback)` `[L450-L453]`
  - `getSoftStrobeHz(logicalVal)` `[L459-L464]` — Konversi nilai Strobe logis (0 = diam/open, 1..255 = pelan..cepat)
  - `evalSoftStrobeOpen(logicalVal, nowSec = activeNowSec)` `[L467-L473]` — GUARD: Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fi...
  - `mapShutterDmx(typeOrFx, logicalVal, modeOverride = null, nowSec = activeNowSec)` `[L475-L496]`
  - `markFixtureLimitsLutDirty()` `[L518-L522]`
  - `_sanitizeSingleLimitEntry(raw, fallback = null)` `[L524-L551]`
  - `_ensureFixtureLimitsLut()` `[L553-L662]`
  - `getFixturePanTiltBounds(f, fxIdx = -1, out = _limPtBoundsScratch)` `[L664-L687]`
  - `hasFixtureDimLimit(i)` `[L689-L692]`
  - `getFixtureDimLimitMinDmx(i)` `[L694-L697]`
  - `getFixtureDimLimitMaxDmx(i)` `[L699-L702]`
  - `applyPanTiltLimiter(f, panVal, tiltVal, fxIdx = -1)` `[L707-L732]` — Terapkan Pan/Tilt Limiter (Global / Per-Grup / Per-Fixture) khusus Beam saat mode Live (Zero...
  - `getBeamHeadYawRad(f)` `[L734-L738]`
  - `applyTiltRaiseDelta(f, tiltVal, deltaDmx)` `[L740-L747]`
  - `sanitizePtLimitObj(rawLim, validCustomGroups = null, maxFxCount = MAX_FIXTURES)` `[L749-L790]`
  - `copyToClipboard(text)` `[L792-L812]`
  - `showToast(message, type = "info", undoCb = null)` `[L814-L833]`
  - `escapeCsvCell(val)` `[L835-L839]`
  - `legacyColToRgbw(colVal)` `[L841-L856]`
  - `resolveBeamWheelSlot(colVal, profOrFx = null)` `[L858-L869]`
  - `rgbToNearestBeamWheelDmx(r, g, b, profOrFx = null)` `[L871-L882]`
  - `mapColorNameToFixtureDmx(name, profOrFx = null, fallback = 0)` `[L884-L899]`
  - `mapColorNameToRgbw(name)` `[L901-L912]`
  - `mapColorDmxBetweenProfiles(srcColDmx, srcProf, dstProf)` `[L914-L922]`
  - `applyFixtureColor(f, targetThreeColor, lightnessBoost = 0)` `[L924-L959]`
  - `fixtureColorToCss(f)` `[L961-L975]`
  - `computePhysicalDmxPanTilt(f, panLogical, tiltLogical)` `[L977-L993]`
  - `sanitizeShutter(raw, fallback)` `[L996-L1007]`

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

### `www/js/01c-state-runtime.js` (1174 baris)
- **Globals (176):** `sel` (Set), `blackout` (boolean), `masterDim` (number), `aimMode` (boolean), `activeTab` (string), `activeProfTab` (string), `activeProfEditId` (string), `patTargets` (null), `parPatActive` (boolean), `parPatTargets` (null), `strobePatActive` (boolean), `strobePatTargets` (null), `fxActiveTab` (string), `fxSubCat` ({ beam: string, par: string, strobe: string }), `chaseRunning` (boolean), `phaserRunning` (boolean), `phaserTargets` (null), `pixelMapRunning` (boolean), `fxSoftEnv` ({ beam: number, par: number, strobe: number, chase: number, phaser: number, pixelMap: number }), `fxStopping` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `fxOneShot` ({ beam: null, par: null, strobe: null, phaser: null, pixelMap: null }), `fxKindOriginSec` ({ par: number, strobe: number, chase: number, phaser: number, pixelMap: number, chaseByType: { beam, par, strobe }, phaserByType: { beam, par, strobe }, pixelMapByType: { beam, par, strobe } }), `activeComboFx` (null), `activeSingleFx` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxOverlayCueSlots` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxPendingRestore` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxLast2dDrawMs` (number), `liveLocked` (boolean), `lockMode` (string), `groupBlinderActive` (Object {}), `groupMixerExpanded` (Object {}), `ptLimitEditScope` (string), `cueSlotLiveExpandedId` (string), `cueSubTab` (string), `mibSettingsDirty` (boolean), `matricksBounceFlip` (boolean), `liveMatricksPaneOpen` (boolean), `liveRecipePaneOpen` (boolean), `liveRecipeEditSlot` (string), `layout2dActive` (boolean), `layout2dMoveMode` (boolean), `layout2dSubMode` (string), `parkMibState` ({ active: boolean, t0Ms: number, padMs: number, holdPtByFx: Object {} }), `pause3D` (boolean), `stageMode` (string), `monitorAutoOrbit` (boolean), `monitorLabelsOn` (boolean), `monitorCleanView` (boolean), `edit3dTab` (string), `edit3dDrawerFolded` (boolean), `edit3dSelectedTrussIdx` (number), `edit3dWorklight` (boolean), `edit3dSnap` (boolean), `edit3dBackupSnapshot` (null), `fxSpeedMul` (number), `masterSpeedCross` ({ speedMul: number, crossPct: null, targets: { beam, par, strobe } }), `subSpeedDrawerTab` (null), `fxFrozen` (boolean), `fxPhaseBaseSec` (number), `fxFrozenAtSec` (number), `fxAccumSec` (number), `fxTypeAccumSec` ({ beam: number, par: number, strobe: number, all: number }), `fxClockLastSec` (number), `fxLastAppliedBpm` (number), `fxLastAppliedBpmSync` (boolean), `faderHighlight` (boolean), `LOWLIGHT_PRESETS` ({ blue: { label, r, g, b, w }, warm: { label, r, g, b, w }, cyan: { label, r, g, b, w }, purple: { label, r, g, b, w }, off: { label, r, g, b, w } }), `faderBlind` (boolean), `faderBlindMode` (string), `faderBlindView` (string), `faderBlindFadeSec` (number), `faderRelMode` (boolean), `faderFanMode` (string), `faderFanParts` (number), `faderAlignAttr` (string), `faderViewMode` (string), `faderAttrBank` (string), `faderDeckTab` (string), `faderColorSub` (string), `faderXyFine` (boolean), `faderDragSnap` (null), `faderPrecTarget` (null), `rigCalTest` ({ active: boolean, mode: string }), `testRaw` ({ active: boolean, targetMode: string, scanFootprint: number, customScanMode: boolean, mappedOffs: Object {}, customNames: Object {}, customBo: Object {}, customBoManual: Object {}, mappedSampleSig: string, values: Array<number> }), `flashState` ({ blinder: boolean, strobe: boolean, beamhit: boolean }), `flashHoldUntilMs` ({ blinder: number, strobe: number, beamhit: number }), `smoothTrans` (null), `safeCmdOverride` ({ active: boolean, key: string, value: number, untilMs: number, label: string }), `autoBusk` ({ active: boolean, mood: string, beats: number, lastStepMs: number, stepIdx: number }), `liveImpact` ({ bohold: boolean, buildup: boolean, drophit: boolean }), `liveImpactHoldUntilMs` ({ bohold: number, buildup: number, drophit: number }), `liveImpactStartMs` ({ bohold: number, buildup: number, drophit: number }), `liveOverride` ({ look: null, lookT0Sec: number, color: null, optics: { gobo, prism, spin, frost, strobe } }), `liveBuskBlend` (null), `groupSubDim` ({ beam: number, par: number, strobe: number }), `liveDeckTab` (string), `liveColorSub` (string), `liveAutoTab` (string), `lookRecMode` (boolean), `dmxPark` (Object {}), `dmxParkEditCh` (number), `dmxIdentify` ({ active: boolean, fxIdx: number, untilMs: number }), `dmxPatchSelectedFx` (number), `dmxNetTab` (string), `dmxPatchTab` (string), `dmxProfTab` (string), `dmxMonUniv` (number), `dmxMonShowLabels` (boolean), `indHealthTab` (string), `appPermsCache` (null), `rigEditTab` (string), `cueRunner` (null), `cueSlots` (Array<empty>), `cueReleaseTransitions` (Array<empty>), `mixerPreviewSnap` (null), `cueViewEditMode` (boolean), `cueDraftSteps` (Array<empty>), `lastTimecodeSec` (number), `ATTR_BIT_DIM` (number), `ATTR_BIT_POS` (number), `ATTR_BIT_COL` (number), `ATTR_BIT_BEAM` (number), `ATTR_BIT_FX` (number), `ATTR_BIT_ALL` (number), `STOMP_BIT_MOTION` (number), `STOMP_BIT_COLOR` (number), `STOMP_BIT_DIM` (number), `STOMP_BIT_ALL` (number), `CUE_PRIORITY_RANK` ({ ltp: number, htp: number, high: number, super: number }), `cueSlotSeqCounter` (number), `cueTempValues` (Object {}), `playbackAttrFilterBits` (ATTR_BIT_ALL), `playbackStompBits` (number), `cueExecToolsOpen` (boolean), `BEAT_FRACTION_OPTIONS` (Array<number>), `CUSTOM_TILE_COLORS` (Array<{ key, hex, label }>), `STAGE_TILE_ICONS` (Array<{ key, glyph, label }>), `customPickMode` (boolean), `customEditMode` (boolean), `GEMINI_KEY_STORAGE` (string), `OPENROUTER_KEY_STORAGE` (string), `GEMINI_MODELS_CACHE_KEY` (string), `OPENROUTER_MODELS_CACHE_KEY` (string), `appPlayerAudioBridge` ({ ctx: null, src: null, gainNode: null, eqFilters: null, analyser: null, connected: boolean }), `aiDir` ({ active: boolean, isAppPlayer: boolean, isPhoneSpeaker: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, freqBuf: null, timeBuf: null, ...(+77) }), `stlActiveBandTab` (string), `micBeat` ({ active: boolean, action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean, lastTriggerMs: number, ...(+15) }), `sceneMaster` ({ armed: boolean, xfade: number, committing: boolean, commitStartMs: number, commitFromXfade: number, commitDurMs: number, armedAtMs: number, drawerOpen: boolean }), `autoShowPlaying` (boolean), `autoShowActiveSegIdx` (number), `audioDecodedFile` (null), `undoStack` (Array<empty>), `redoStack` (Array<empty>), `MAX_UNDO` (number), `audioEl` (null), `audioObjectUrl` (null), `play` (null), `lastCueIdx` (number), `dmxTxtCache` (string), `tapTimes` (Array<empty>), `lastUiTick` (number), `lastDmxSignature` (string), `activeNowMs` (number), `activeNowSec` (number), `prevFrameSec` (number), `motorState` (Array<empty>), `_fxIdxCache` ({ fxRef: null, len: number, types: Array<empty>, xs: Array<empty>, beam: Array<empty>, par: Array<empty>, strobe: Array<empty> }), `CARD_COLLAPSE_KEY` (string), `lastBeamNudgeFireMs` (number), `artNetLastOkMs` (number), `artNetFailCount` (number), `batteryLevelPct` (null), `batteryCharging` (boolean), `systemEventLogs` (Array<empty>), `esp32Monitor` ({ enabled: boolean, busy: boolean, lastPollMs: number, lastReplyMs: number, lastErr: string, rttMs: number, status: null }), `aiTelemetry` ({ lastStatus: string, lastProvider: string, lastModel: string, lastFeature: string, lastLatencyMs: number, totalLatencyMs: number, latencyCount: number, okCount: number, failCount: number, fallbackCount: number, ...(+5) })
- **Functions (46):**
  - `normalizeBeatFraction(v, fallback = 2)` `[L192-L196]`
  - `normalizeCuePlayDir(v)` `[L197-L199]`
  - `normalizeCuePriority(v)` `[L200-L202]`
  - `getCuePriorityRank(v)` `[L203-L205]`
  - `normalizeCuePressMode(v)` `[L206-L208]`
  - `normalizeReleaseMaskBits(v)` `[L209-L213]`
  - `normalizeHaloColor(v)` `[L248-L255]`
  - `resolveHaloColorHex(v)` `[L257-L263]`
  - `normalizeStageIconKey(v)` `[L265-L271]`
  - `getStageIconGlyph(iconKey)` `[L273-L277]`
  - `normalizeCueStompMode(v)` `[L278-L280]`
  - `stompModeToBits(mode)` `[L281-L288]`
  - `attrMaskObjToBits(mk)` `[L289-L298]`
  - `attrBitsToMaskObj(bits)` `[L299-L308]`
  - `resolveEffectiveAttrBits(mk, filterBits = ATTR_BIT_ALL)` `[L309-L311]`
  - `formatAttrBitsShort(bits)` `[L312-L323]`
  - `formatStompBitsShort(bits)` `[L324-L333]`
  - `isFlashActive(key)` `[L504-L506]`
  - `isLiveImpactActive(key)` `[L508-L510]`
  - `isMasterTargetTypeEnabled(typeKey)` `[L512-L518]`
  - `isMasterTargetAllEnabled()` `[L520-L523]`
  - `getMasterSpeedMul()` `[L525-L527]`
  - `getMasterSpeedForType(typeKey)` `[L529-L531]`
  - `getMasterCrossPct()` `[L533-L536]`
  - `getMasterCrossForType(typeKey)` `[L538-L540]`
  - `speedMulToSliderPos(mul)` `[L542-L545]`
  - `sliderPosToSpeedMul(pos)` `[L547-L551]`
  - `getMasterSpeedForTargetIndices(indices)` `[L553-L560]`
  - `getFxRelativeTimeSec(fxTime, originSec)` `[L562-L566]`
  - `resetFxPhaseToBeat1(nowSec = activeNowSec)` `[L568-L612]`
  - `nudgeFxPhaseSec(deltaFxSec)` `[L614-L653]`
  - `getFxTimeSec(tmSec)` `[L655-L711]`
  - `getFxTimeSecForType(tmSec, typeKey)` `[L713-L719]`
  - `getActiveIdx()` `[L721-L725]`
  - `snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false)` `[L727-L821]`
  - `captureUndoSnapshot(fxOverride = null, extraOverrides = null)` `[L826-L876]` — UNDO / REDO ENGINE
  - `pushUndo(forceMain = false, fxOverride = null, extraOverrides = null)` `[L878-L889]`
  - `restoreUndoSnapshot(jsonStr)` `[L891-L1032]`
  - `doUndo()` `[L1034-L1044]`
  - `doRedo()` `[L1046-L1056]`
  - `syncUndoButtons()` `[L1058-L1065]`
  - `_ensureFxIdxCache()` `[L1076-L1113]`
  - `getBeamIndicesSorted()` `[L1115-L1115]`
  - `getParIndicesSorted()` `[L1116-L1116]`
  - `getStrobeIndicesSorted()` `[L1117-L1117]`
  - `pushSystemLog(msg, level = "", code = "")` `[L1128-L1145]`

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

### `www/js/03-stage3d.js` (1981 baris)
- **Globals (40):** `hasWebGL` (boolean), `renderer` (null), `scene` (null), `camera` (null), `stageFog` (null), `stageEnvGroup` (null), `trussHitMeshes` (Array<empty>), `aimReticleGroup` (null), `aimReticleRing` (null), `aimReticleStem` (null), `aimReticleAlpha` (number), `sharedGeo` (null), `sharedTex` (null), `fixtureObjs` (Array<empty>), `activeTelemetry` ({ dist: number, diam: number, hitFloor: boolean }), `_euler` (null), `_vec` (null), `_dirWorld` (null), `_headPos` (null), `_col` (null), `_qBase` (null), `_qTmp` (null), `_qLocal` (null), `_axisY` (null), `_axisZ` (null), `_raycaster` (null), `_ndc` (null), `_aimPlane` (null), `_hitPt` (null), `_camTarget` (null), `_spotMat` (null), `_spotQuat` (null), `_vNorm` (null), `_vMaj` (null), `_vMin` (null), `_camRight` (null), `_camUp` (null), `_rayHit` ({ hit: boolean, dist: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, surface: string }), `_rayHit2` ({ hit: boolean, dist: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, surface: string }), `cam` ({ th: number, ph: number, r: number, targetTh: number, targetPh: number, targetR: number, lookX: number, lookY: number, lookZ: number, targetLookX: number, ...(+2) })
- **Functions (34):**
  - `createBeamCanvasTexture()` `[L72-L87]` — PROCEDURAL CANVAS TEXTURES (BEAM HALO, BEAM CORE, LENS FLARE, SPOT, GOBOS, LED WALL)
  - `createBeamCoreTexture()` `[L89-L103]`
  - `createLensFlareTexture()` `[L105-L119]`
  - `createSpotCanvasTexture()` `[L121-L135]`
  - `createBounceCanvasTexture()` `[L137-L150]`
  - `createGoboTextures()` `[L152-L199]`
  - `createAudienceLabelTexture()` `[L201-L214]`
  - `createLedWallTexture(briPct = 35)` `[L216-L244]`
  - `createFixtureLabelTexture(text, colorCss = "#ffb347", wide = false)` `[L246-L268]`
  - `getFixture3DLabelSpec(f, i)` `[L270-L284]`
  - `refreshFixture3DLabels()` `[L286-L301]`
  - `samplePointOnTruss(tr, u)` `[L306-L344]` — MODULAR TRUSS GEOMETRY SAMPLER (USED BY BOTH 3D RENDER & AUTO-ARRANGE LAMPS!)
  - `addTrussStrutBetween(group, p1, p2, thick, matSolid, matWire, hitArr, trussIdx)` `[L346-L373]`
  - `buildModularTrussesInto(group)` `[L375-L429]`
  - `disposeGroup(grp)` `[L434-L449]` — DISPOSE & REBUILD STAGE ENVIRONMENT (DECK, CATWALK, ROOF, BACKDROP, PROPS, ENCLOSURE)
  - `getCatwalkDims(st)` `[L451-L455]`
  - `getEnclosureDims(st)` `[L457-L466]`
  - `rebuildStageEnvironment()` `[L468-L760]`
  - `syncStageBoundsToSliders()` `[L762-L772]`
  - `applyQuality3D()` `[L774-L780]`
  - `traceLightRay(ox, oy, oz, dx, dy, dz, out)` `[L785-L885]` — MULTI-SURFACE RAYCASTER & ELLIPTICAL SPOT ORIENTATION (ZERO ALLOCATIONS)
  - `orientEllipticalSpot(mesh, hit, dx, dy, dz, baseRadius, scaleMul, offsetDist = 0.028)` `[L887-L918]`
  - `initThree()` `[L923-L1048]` — THREE.JS INIT & REALISTIC FIXTURE BUILDER
  - `disposeFixtureObjs()` `[L1050-L1069]`
  - `rebuild3D()` `[L1071-L1294]`
  - `update3D(tmSec, dtSec)` `[L1299-L1588]` — REAL-TIME 3D FRAME UPDATE (DUAL-LAYER BEAM, LENS FLARE, MULTI-SURFACE ELLIPSE & BOUNCE)
  - `clampCameraFocus()` `[L1593-L1602]` — CAMERA CONTROLS (6 PRESETS + AUTO-ORBIT + PNG CAPTURE)
  - `panCameraFocusByScreenDelta(panDx, panDy, viewHeightPx)` `[L1604-L1620]`
  - `updateCamera()` `[L1622-L1667]`
  - `fitCanvas()` `[L1669-L1682]`
  - `setCameraPreset(preset)` `[L1684-L1707]`
  - `captureStage3DPngBase64()` `[L1709-L1719]`
  - `setupCanvasInteractions()` `[L1724-L1822]` — CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, PICK FIXTURE/TRUSS & AIM)
  - `handleStageTap(e)` `[L1824-L1980]`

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

### `www/js/05-cue-engine.js` (3211 baris)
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
  - `syncCueRunnerBadges()` `[L410-L430]`
  - `stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true, opts = null)` `[L432-L478]`
  - `stopPlayback(updateStatusMsg = true, useSmoothRelease = true)` `[L480-L515]`
  - `includeCueToProgrammer(btnId, stepIdx = 0, opts = null)` `[L519-L725]` — Berbeda dengan BlindEdit: TIDAK mengikat / mengubah Cue sumber, menghormati target & attrMask!
  - `releaseAllMomentaryTouchAndSlots()` `[L731-L785]`
  - `startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlashOrOpts = false)` `[L787-L1024]`
  - `setCueTempFader(btnId, pct, refNowMs = null)` `[L1026-L1046]`
  - `togglePlaybackAttrFilterBit(bit)` `[L1048-L1056]`
  - `resetPlaybackAttrFilter(showMsg = false)` `[L1058-L1063]`
  - `togglePlaybackStompMode(mode)` `[L1065-L1081]`
  - `clearPlaybackStomp(showMsg = false)` `[L1083-L1090]`
  - `toggleCueButton(btnId, execModeOverride = null)` `[L1092-L1111]`
  - `findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false)` `[L1113-L1127]`
  - `findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true)` `[L1129-L1143]`
  - `startCueBank(startIdx = 0)` `[L1145-L1158]`
  - `startCue(index)` `[L1161-L1163]` — Kompatibilitas pemanggil lama (misal AudioSyncCue)
  - `setCueSlotLiveSpeed(btnId, speedMul)` `[L1171-L1197]`
  - `setCueSlotLiveSize(btnId, sizePct)` `[L1199-L1207]`
  - `setCueSlotLivePhase(btnId, deg)` `[L1209-L1217]`
  - `setCueSlotLiveDir(btnId, dir)` `[L1219-L1227]`
  - `resetCueSlotLiveControls(btnId)` `[L1229-L1250]`
  - `_executeCueJumpToTarget(fromBtn, targetId, carryMs, nowMs)` `[L1252-L1273]`
  - `advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false)` `[L1275-L1401]`
  - `advanceCueRunnerStep(nowMs, carryMs = 0)` `[L1404-L1407]` — Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
  - `pickPreferredCueSlotForGo(bk)` `[L1409-L1436]`
  - `cueGoNext()` `[L1438-L1500]`
  - `cueGoBack()` `[L1502-L1563]`
  - `toggleCuePause()` `[L1565-L1583]`
  - `onCueExternalBeatHit(nowMs)` `[L1585-L1598]`
  - `tickSingleCueSlot(sl, nowMs)` `[L1600-L1947]`
  - `clearAutoloadRuntimeTracking()` `[L1958-L1963]`
  - `exportAutoloadOwnershipSnapshot()` `[L1965-L1974]`
  - `restoreAutoloadOwnershipSnapshot(snap)` `[L1976-L1988]`
  - `isCueOwnedOnlyByAutoload(btnId)` `[L1990-L1993]`
  - `releaseAutoloadsForParent(parentBtnId, useSmoothRelease = true)` `[L1995-L2011]`
  - `syncAutoloadsForParentSlot(slot, nowMs = null)` `[L2013-L2088]`
  - `tickPlayback(nowMs)` `[L2089-L2119]`
  - `tickCueTimecode()` `[L2121-L2133]`
  - `transitionFixturesTo(targetsMap, orderedTargets = null)` `[L2135-L2188]`
  - `tickSmoothTransition(nowMs)` `[L2190-L2220]`
  - `buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0)` `[L2225-L2241]` — 8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
  - `applyCueTemplatePack(packKey)` `[L2243-L2297]`
  - `exportCueJson(scope = "bank", singleBtnId = null)` `[L2299-L2332]`
  - `sanitizeImportedCueButton(rawBtn, fallbackIdx = 0)` `[L2334-L2565]`
  - `parseImportedCueJson(rawText)` `[L2567-L2584]`
  - `appendImportedCueButtonsToActiveBank(buttons)` `[L2586-L2609]`
  - `getMixerGuideActiveCue()` `[L2628-L2630]`
  - `getMixerGuideSteps(btn)` `[L2632-L2638]`
  - `bakeDynamicFxForMixerPreview(btn, stepCount = 8)` `[L2640-L2742]`
  - `getEffectiveMixerCueMask(btn, isBaked = false)` `[L2744-L2755]`
  - `isChannelAllowedByCueMask(f, rowKey, mask, prof)` `[L2757-L2772]`
  - `getMixerChannelHint(f, row, stepState = null)` `[L2774-L2799]`
  - `clearEditStepPreview()` `[L2803-L2807]`
  - `toggleEditStepPreview(btnId, stepIdx)` `[L2809-L2827]`
  - `computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null)` `[L2829-L2878]`
  - `filterMixerGuideItems(items, f, stepDim, isDelta)` `[L2880-L2889]`
  - `formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false)` `[L2891-L2905]`
  - `syncMixerPreviewTo3D()` `[L2907-L2926]`
  - `openMixerGuideModal(initialBtnId = null, externalButtons = null)` `[L2928-L2958]`
  - `closeMixerGuideModal()` `[L2960-L2971]`
  - `buildMixerGuideTextExport()` `[L2973-L3034]`
  - `renderMixerGuideModal()` `[L3036-L3210]`

### `www/js/06-live-deck.js` (1780 baris)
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
  - `syncMomentaryImpactBadge()` `[L407-L419]`
  - `syncLiveDeckProUI()` `[L421-L613]`
  - `syncLiveOverrideUI()` `[L615-L663]`
  - `clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false)` `[L665-L701]`
  - `applyQuickLook(lookKey)` `[L703-L799]`
  - `resetAllCustomLooks()` `[L801-L811]`
  - `renderLiveColorGrid()` `[L813-L830]`
  - `applyLiveSingleColor(colorName)` `[L832-L852]`
  - `applyContrastPair(pairKey)` `[L854-L882]`
  - `getSplitTargetIndices()` `[L884-L901]`
  - `applyBeamColorSplit(splitMode)` `[L903-L935]`
  - `applyLiveOpticOverride(kind, val = null)` `[L938-L964]` — Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
  - `clearLiveOpticsOverride(skipSweep = false)` `[L966-L977]`
  - `releaseAllLiveOverrides()` `[L979-L994]`
  - `reconcileGroupMasters()` `[L999-L1013]`
  - `setGroupMaster(key, pct = null, mode = null, skipPersist = false)` `[L1015-L1033]`
  - `setGroupMasterFx(key, patch, skipPersist = false)` `[L1035-L1059]`
  - `toggleGroupMute(key)` `[L1061-L1067]`
  - `setGroupBlinder(key, active)` `[L1069-L1078]`
  - `toggleGroupMixerExpand(key)` `[L1080-L1084]`
  - `resetSingleGroupMixerFx(key)` `[L1086-L1088]`
  - `toggleGroupMasterMode(key)` `[L1090-L1101]`
  - `setGroupSubDim(type, pct)` `[L1103-L1106]`
  - `resetGroupSubDims(showMsg = true)` `[L1108-L1129]`
  - `_bindGroupBlinderButton(btn, key)` `[L1131-L1144]`
  - `renderCustomGroupMasterRows()` `[L1146-L1337]`
  - `formatMasterSpeedLabel(mul)` `[L1340-L1344]` — Master Speed & Master Cross (Gaya Mixer DMX Fisik · Runtime Persisten Non-Destruktif)
  - `getMasterSpeedCrossSummary()` `[L1346-L1375]`
  - `syncSubSpeedDrawerUI()` `[L1377-L1391]`
  - `toggleSubSpeedDrawer(tabKey)` `[L1393-L1402]`
  - `syncMasterSpeedCrossUI()` `[L1404-L1482]`
  - `setMasterFxSizeMul(pct, skipPersist = false)` `[L1484-L1502]`
  - `toggleFxFreeze(forceState = null)` `[L1504-L1515]`
  - `setMasterSpeedMul(mul)` `[L1517-L1526]`
  - `setMasterSpeedFromSlider(pos)` `[L1528-L1531]`
  - `setMasterCrossPct(pct)` `[L1533-L1546]`
  - `toggleMasterSpeedCrossTarget(tgtKey)` `[L1548-L1563]`
  - `resetMasterSpeedCross(showMsg = true)` `[L1565-L1588]`
  - `renderSplitColorSelects()` `[L1590-L1614]`
  - `syncAutoBuskUI()` `[L1617-L1627]` — Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
  - `triggerAutoBuskNextNow()` `[L1629-L1633]`
  - `tickAutoBusk(nowMs, forceNow = false)` `[L1635-L1740]`
  - `triggerSafeBeamCmd(cmd)` `[L1744-L1763]` — GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak res...
  - `tickSafeCmd(nowMs)` `[L1765-L1779]`

### `www/js/07-audio-mic.js` (1528 baris)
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
  - `syncMicBeatUI()` `[L1160-L1222]`
  - `tickMicBeat(nowMs)` `[L1224-L1270]`
  - `async analyzeLoadedAudioFile()` `[L1274-L1380]` — Music Analyzer -> Auto-Generate Timeline Show (Editable Tipis-Tipis!)
  - `renderAutoShowTimeline()` `[L1382-L1464]`
  - `applyAutoShowSegment(seg)` `[L1466-L1510]`
  - `tickAutoShowPlayback()` `[L1512-L1526]`

### `www/js/08-ai-director.js` (1795 baris)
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
  - `syncAiPhaseBadges()` `[L1091-L1111]`
  - `syncAiHybridUI()` `[L1113-L1125]`
  - `syncAiTuningUI()` `[L1127-L1152]`
  - `syncAiDirectorUI()` `[L1154-L1181]`
  - `setAiDirectorProfile(dnaKey)` `[L1183-L1193]`
  - `advanceAiBeatGrid(nowMs, isRealHit)` `[L1195-L1225]`
  - `tickAiDirector(nowMs)` `[L1227-L1547]`
  - `updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux)` `[L1549-L1588]`
  - `toggleAiHybridMode()` `[L1593-L1619]`
  - `maybeTriggerAiHybrid(reason, nowMs)` `[L1621-L1631]`
  - `encodeMonoWavBase64(floatSamples, srcRate, targetRate = 8000)` `[L1633-L1669]`
  - `captureAiClipWavBase64(durMs = 4500)` `[L1671-L1719]`
  - `async runAiHybridCheck(reason = "manual")` `[L1721-L1794]`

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

### `www/js/10-rig-preset-io.js` (2442 baris)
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
  - `setLockMode(nextMode = "off")` `[L545-L590]`
  - `setLiveLocked(locked)` `[L592-L597]`
  - `syncLiveLockUI()` `[L599-L642]`
  - `getTestTargetFixtureSample()` `[L644-L648]`
  - `getTestTargetIndices()` `[L650-L656]`
  - `getTestScanFootprint(sampleFx)` `[L658-L661]`
  - `syncTestMapperFromSample(sampleFx, force = false)` `[L663-L685]`
  - `saveLiveMappedProfileFromTest()` `[L687-L764]`
  - `syncTestRawValuesUI()` `[L767-L801]`
  - `renderTestRawUI()` `[L803-L1000]`
  - `findNextFreeDmxAddr(fp, align = 1, maxCh = state.maxCh)` `[L1006-L1034]` — 14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
  - `findNextContiguousDmxRange(totalChannels, align = 1, maxCh = state.maxCh)` `[L1036-L1060]`
  - `addMultiCellFixtureArray(opts = null)` `[L1062-L1206]`
  - `addFixture(cloneFromActive = false, cloneCueFromIdx = -1)` `[L1208-L1279]`
  - `deleteActiveFixture()` `[L1281-L1333]`
  - `addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss")` `[L1335-L1411]`
  - `swapFixtures(idxA, idxB, mode = "addr")` `[L1413-L1436]`
  - `sortFixturesLeftToRight()` `[L1438-L1503]`
  - `autoArrangeFixtures(mode, opts = null)` `[L1505-L1655]`
  - `applyBatchRigEdit(scope, opts)` `[L1657-L1710]`
  - `buildRigTemplatePayload(name)` `[L1716-L1730]`
  - `saveRigTemplateLocal()` `[L1732-L1752]`
  - `applyRigTemplateObject(tpl, sourceLabel = "")` `[L1754-L1872]`
  - `loadRigTemplateById(id)` `[L1874-L1879]`
  - `deleteRigTemplateById(id)` `[L1881-L1891]`
  - `exportRigTemplateToFolder()` `[L1893-L1899]`
  - `importRigTemplateText(text, filename = "Rig")` `[L1901-L1928]`
  - `applyStagePreset(presetKey)` `[L1930-L2010]`
  - `buildExportText(format)` `[L2012-L2049]`
  - `importProjectJson(rawText)` `[L2051-L2116]`
  - `applyPosPalette(pal, forceAllBeams = false)` `[L2118-L2191]`
  - `applyColPalette(pal)` `[L2193-L2262]`
  - `renderPalettes()` `[L2264-L2310]`
  - `renderRigPlot2D()` `[L2313-L2440]`

### `www/js/11-artnet-dmx.js` (2600 baris)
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
  - `syncArtNetUI(statusOnly = false)` `[L1730-L1787]`
  - `invalidateDmxLabelCache()` `[L1791-L1793]`
  - `buildChannelLabelMap()` `[L1795-L1816]`
  - `renderLiveDmxMonitor()` `[L1818-L1923]`
  - `openDmxParkModal(ch, lbl = "")` `[L1925-L1942]`
  - `closeDmxParkModal()` `[L1944-L1947]`
  - `applyDmxPark(ch, val)` `[L1949-L1961]`
  - `releaseDmxPark(ch)` `[L1963-L1974]`
  - `clearAllDmxParks(showMsg = true)` `[L1976-L1985]`
  - `triggerDmxUnitIdentify(fxIdx)` `[L1987-L1992]`
  - `renderDmxPatchMap()` `[L1994-L2083]`
  - `renderDipSwitchCalculator(explicitAddr = null)` `[L2085-L2142]`
  - `syncDmxProUI()` `[L2144-L2186]`
  - `base64ToUint8(b64)` `[L2200-L2205]`
  - `buildEsp32PingPayloadBase64()` `[L2207-L2210]`
  - `buildEsp32WifiCfgPayloadBase64(flags, opts = {})` `[L2212-L2252]`
  - `parseEsp32StatusPacket(bytes)` `[L2254-L2306]`
  - `fmtEsp32Uptime(sec)` `[L2308-L2316]`
  - `describeRssi(rssi)` `[L2318-L2324]`
  - `async queryEsp32Once(payloadB64, timeoutMs = 480)` `[L2326-L2367]`
  - `async pollEsp32StatusNow(manual = false)` `[L2369-L2390]`
  - `toggleEsp32Monitor()` `[L2392-L2403]`
  - `tickEsp32Monitor(nowMs)` `[L2405-L2412]`
  - `async sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32")` `[L2414-L2460]`
  - `async openEsp32OtaBrowser()` `[L2462-L2478]`
  - `syncEsp32ControlUI()` `[L2480-L2502]`
  - `renderEsp32StatusBlocks()` `[L2504-L2599]`

### `www/js/12a-ui-shell.js` (582 baris)
- **Globals (7):** `renderedFaderMode` (string), `_rigDmxSig` (string), `_rigConflictSet` (Set), `_rigOverflowSet` (Set), `faderUiDirty` (boolean), `rigUiDirty` (boolean), `_lastHoldStripSig` (string)
- **Functions (12):**
  - `switchTab(tabName)` `[L18-L93]` — 13. UI BUILDERS & SYNCHRONIZERS
  - `updateHeaderMeta()` `[L95-L106]`
  - `buildStaticUI()` `[L108-L113]`
  - `syncSelectionUI()` `[L115-L257]`
  - `syncTelemetryUI()` `[L259-L299]`
  - `syncSpeedMulUI()` `[L301-L306]`
  - `syncLiveQuickButtons()` `[L308-L319]`
  - `syncMasterBarUI()` `[L321-L366]`
  - `syncActiveHoldStatusStrip()` `[L370-L546]`
  - `updateFaderTrackFill(inp)` `[L548-L566]`
  - `updateAllFaderTracks()` `[L568-L570]`
  - `syncRigStageSummaryUI()` `[L572-L581]`

### `www/js/12b-ui-fader.js` (1130 baris)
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
  - `syncFadersAndRig()` `[L865-L1129]`

### `www/js/12c-ui-fader-pro.js` (997 baris)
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
  - `syncBlindDirtyChips()` `[L195-L203]`
  - `syncBlindBarUI()` `[L205-L287]`
  - `clearSelectedFixtureAttrs(attrKey = "all")` `[L290-L357]` — Fase 1 v14.0 (Clear Mask Programmer): Reset selektif DIM · POS · COL · BEAM · ALL pada lampu...
  - `syncFaderProUI()` `[L359-L432]`
  - `drawFaderXyPad()` `[L435-L554]` — --- 2D PAN/TILT X-Y PAD ---
  - `setupFaderXyPadEvents()` `[L556-L659]`
  - `drawFaderHsiCanvas()` `[L662-L698]` — --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
  - `applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "")` `[L700-L719]`
  - `applyKelvinPreset(kelvin)` `[L721-L735]`
  - `setupFaderHsiEvents()` `[L737-L774]`
  - `openFaderPrecisionPopover(target)` `[L777-L811]` — --- PRECISION NUMERIC POPOVER ---
  - `closeFaderPrecisionPopover()` `[L813-L816]`
  - `commitFaderPrecisionValue(rawVal, closeAfter = false)` `[L818-L864]`
  - `openCopyAttrModal()` `[L867-L886]` — --- COPY ATTRIBUTES BETWEEN FIXTURES ---
  - `closeCopyAttrModal()` `[L888-L890]`
  - `executeCopyAttributes()` `[L892-L996]`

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

### `www/js/12e-ui-fx-chase.js` (581 baris)
- **Globals (1):** `FX_SUBCAT_DEFS` ({ beam: Array, par: Array, strobe: Array })
- **Functions (4):**
  - `getPatternListForFxTab(typeKey, catKey)` `[L30-L46]`
  - `applySavedFxPreset(p, autoStart = false)` `[L48-L53]`
  - `syncPatternUI()` `[L55-L474]`
  - `syncChaseUI()` `[L476-L580]`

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

### `www/js/12g-ui-stage3d.js` (865 baris)
- **Globals (1):** `lastPausedStripMs` (number)
- **Functions (14):**
  - `renderPausedFixtureStrip(tmSec)` `[L12-L55]`
  - `isLandscapeEditSplit()` `[L60-L62]` — FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D
  - `syncEdit3DFoldUI()` `[L64-L75]`
  - `setStageWrapFullscreen(on, isEdit = false)` `[L77-L93]`
  - `openMonitor3D()` `[L95-L103]`
  - `openEdit3D()` `[L105-L122]`
  - `closeStage3DMode(saveEdit = true)` `[L124-L196]`
  - `mountMonitor3DOverlay()` `[L198-L257]`
  - `syncMonitor3DOverlayUI()` `[L259-L270]`
  - `mountEdit3DOverlay()` `[L275-L345]` — STUDIO EDIT 3D (TRUSS MODULAR + PANGGUNG/BATAS + PROPERTI + TATA LETAK LAMPU)
  - `syncEdit3DTabButtons()` `[L347-L351]`
  - `makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false)` `[L353-L380]`
  - `arrangeFixturesOnTruss(trussIdx, targetIndices)` `[L382-L409]`
  - `renderEdit3DDrawerBody()` `[L411-L864]`

### `www/js/13-custom-board.js` (3107 baris)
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
  - `syncFlashBadge()` `[L371-L375]`
  - `bindFlashButtonEvents(el, flashKey)` `[L377-L420]`
  - `executeCustomPin(pinKey)` `[L422-L663]`
  - `isCustomPinToggleable(pinKey)` `[L665-L679]`
  - `isCustomPinActive(pinKey)` `[L681-L818]`
  - `resolveCustomCueExecMode(item, btn)` `[L820-L823]`
  - `syncCustomBoardActiveStates()` `[L825-L840]`
  - `isCustomWidgetItem(item)` `[L848-L850]`
  - `getCustomWidgetTargetOptions(kind)` `[L852-L903]`
  - `getDefaultCustomWidgetLabel(kind, targetStr)` `[L905-L912]`
  - `readCustomWidgetFaderState(targetStr)` `[L914-L981]`
  - `applyCustomWidgetFaderValue(targetStr, norm01, opts = null)` `[L983-L1023]`
  - `_resolveCustomWidgetXyTargets(targetStr)` `[L1025-L1048]`
  - `applyCustomWidgetXyValue(targetStr, panDmx, tiltDmx, opts = null)` `[L1050-L1082]`
  - `drawCustomWidgetXyCanvas(cvEl, targetStr)` `[L1084-L1145]`
  - `_rgbToHexStr(r, g, b)` `[L1147-L1150]`
  - `applyCustomWidgetColorValue(targetStr, hueDeg, satPct, lightPct = 50, opts = null)` `[L1152-L1190]`
  - `drawCustomWidgetColorCanvas(cvEl, selX = -1, selY = -1)` `[L1192-L1244]`
  - `syncSingleCustomWidgetTile(tile)` `[L1246-L1266]`
  - `addCustomWidgetItem(kind, opts = null)` `[L1268-L1309]`
  - `populateCustomWidgetAddModal(kind = null)` `[L1311-L1332]`
  - `openCustomWidgetAddModal()` `[L1334-L1340]`
  - `closeCustomWidgetAddModal()` `[L1342-L1345]`
  - `resolveCustomTileSize(item)` `[L1357-L1360]`
  - `isCustomDividerItem(item)` `[L1362-L1364]`
  - `syncCustomBarFoldUI()` `[L1366-L1375]`
  - `resetCustomEditSelection(keepModal = false)` `[L1377-L1383]`
  - `resetCustomPickTarget()` `[L1385-L1388]`
  - `onLeaveCustomTab()` `[L1390-L1394]`
  - `syncCustomEditTileHighlights()` `[L1396-L1409]`
  - `syncCustomEditFloatingBar()` `[L1411-L1468]`
  - `startCustomTwoTapMove()` `[L1470-L1478]`
  - `cancelCustomTwoTapMove()` `[L1480-L1485]`
  - `moveCustomSourceToTop()` `[L1487-L1505]`
  - `executeCustomTwoTapMove(targetItemId)` `[L1507-L1549]`
  - `deleteSelectedCustomItem()` `[L1551-L1567]`
  - `openCustomItemEditModal(itemId)` `[L1569-L1779]`
  - `saveCustomItemEditModalName()` `[L1781-L1797]`
  - `closeCustomItemEditModal(saveName = true)` `[L1799-L1806]`
  - `renderCustomBoard()` `[L1808-L2258]`
  - `ensureCustomKbdState()` `[L2282-L2287]`
  - `normalizeKbdCode(e)` `[L2289-L2306]`
  - `formatKbdShortLabel(code, rawKey = "")` `[L2308-L2330]`
  - `isPhysicalKeyboardConnected()` `[L2332-L2334]`
  - `updateKeyboardTesterConnStatus()` `[L2336-L2348]`
  - `applyNativeKeyboardState(st)` `[L2350-L2375]`
  - `async refreshCustomKeyboardStatus()` `[L2377-L2387]`
  - `initCustomKeyboardBridge()` `[L2389-L2402]`
  - `isCustomKbdIdleNow()` `[L2404-L2410]`
  - `syncCustomKbdStatusUI()` `[L2412-L2480]`
  - `getGlobalSystemShortcutConflict(code, ev = null)` `[L2499-L2512]`
  - `getLearnTargetItem(tgt)` `[L2514-L2519]`
  - `findCustomKeyConflict(code, tgt)` `[L2521-L2554]`
  - `syncCustomKbdMapModalUI()` `[L2556-L2619]`
  - `startKbdLearn(targetObj)` `[L2621-L2635]`
  - `cancelKbdLearn()` `[L2637-L2644]`
  - `clearCurrentLearnTargetKey()` `[L2646-L2678]`
  - `commitKbdLearnKey(code, shortLabel, takeoverConflict = null)` `[L2680-L2749]`
  - `confirmKbdConflictTakeover()` `[L2751-L2755]`
  - `handleKbdLearnKey(code, shortLabel, ev = null)` `[L2757-L2788]`
  - `triggerCustomWakeKeyFeedback()` `[L2790-L2803]`
  - `findCustomItemByHotkey(code)` `[L2805-L2809]`
  - `setCustomTileHeldVisual(itemId, held)` `[L2811-L2815]`
  - `executeCustomPinKeyDown(code)` `[L2817-L2897]`
  - `executeCustomPinKeyUp(code)` `[L2899-L2935]`
  - `releaseAllHeldKeyboardPins()` `[L2937-L2940]`
  - `getCustomMappingLabelForCode(code)` `[L2972-L2978]`
  - `updateKeyboardTesterReadout()` `[L2980-L2985]`
  - `mountKeyboardTesterUI()` `[L2987-L3077]`
  - `unmountKeyboardTesterUI()` `[L3079-L3085]`
  - `handleKeyboardTesterEvent(e, isDown)` `[L3087-L3105]`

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

### `www/js/15a-events-shell-live.js` (887 baris)
- **Functions (4):**
  - `bindHoldAction(btn, holdMs, onComplete, fillEl = null)` `[L9-L36]` — 16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
  - `bindEventsShell()` `[L38-L242]`
  - `bindEventsLive()` `[L244-L679]`
  - `bindEventsAi()` `[L681-L886]`

### `www/js/15b-events-custom-fader-fx.js` (1023 baris)
- **Functions (3):**
  - `bindEventsCustom()` `[L6-L299]`
  - `bindEventsFader()` `[L301-L509]`
  - `bindEventsFxChase()` `[L511-L1022]`

### `www/js/15c-events-cue-test-rig.js` (981 baris)
- **Functions (3):**
  - `bindEventsCue()` `[L6-L394]`
  - `bindEventsTestRaw()` `[L396-L497]`
  - `bindEventsRig()` `[L499-L980]`

### `www/js/15d-events-dmx-net-io.js` (484 baris)
- **Functions (2):**
  - `bindEventsDmx()` `[L6-L208]`
  - `bindEventsAuxAndNet()` `[L210-L483]`

### `www/js/15e-events-system-boot.js` (514 baris)
- **Globals (6):** `fpsFrames` (number), `fps3dFrames` (number), `last3dRenderMs` (number), `fpsLastTime` (number), `telemetryTick` (number), `lastAnimateErrLogMs` (number)
- **Functions (4):**
  - `bindEventsSystem()` `[L6-L310]`
  - `bindEvents()` `[L312-L325]`
  - `animateLoop(nowMs)` `[L337-L434]`
  - `window.onload()` `[L436-L513]`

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

### `www/js/17-recipes-layout2d.js` (1484 baris)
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
  - `syncLiveRecipeUI()` `[L440-L523]`
  - `getActiveLayoutOrder(isLiveBase = false)` `[L574-L579]`
  - `hasActiveLayoutOrder(isLiveBase = false)` `[L581-L584]`
  - `getLayoutOrderSignature(isLiveBase = false)` `[L586-L589]`
  - `orderFixtureIndicesByLayout(indices, isLiveBase = false)` `[L592-L612]` — Orders any fixture index list by active 2D Layout swipe order (or returns original list if n...
  - `getOrderedAllFixtureIndices(isLiveBase = false)` `[L614-L620]`
  - `invalidateLayout2dCache()` `[L622-L630]`
  - `refreshRunningFxTargetsForLayoutOrder()` `[L632-L657]`
  - `setLayout2dOrder(newOrder, opts = null)` `[L659-L692]`
  - `reverseLayout2dOrder()` `[L694-L707]`
  - `resetLayout2dOrder(showMsg = true)` `[L709-L717]`
  - `selectLayout2dQuick(kind)` `[L719-L741]`
  - `reconcileLayout2dAfterRigChange(op, payload = null)` `[L743-L793]`
  - `toggleLayout2dProjection()` `[L795-L802]`
  - `resetLayout2dManualPositions()` `[L804-L813]`
  - `cancelLayout2dGesture()` `[L815-L830]`
  - `toggleLayout2dMode(forceState = null)` `[L832-L865]`
  - `fitLayout2dCanvas()` `[L867-L883]`
  - `_computeLayout2dPositions()` `[L885-L993]`
  - `_distPtToSegSq(px, py, x1, y1, x2, y2)` `[L995-L1006]`
  - `_hitTestLayout2dSegment(x1, y1, x2, y2)` `[L1008-L1018]`
  - `_hitTestLayout2dPoint(px, py)` `[L1020-L1033]`
  - `drawLayout2D(tmSec, nowMs = 0, force = false)` `[L1035-L1265]`
  - `setupLayout2dInteractions()` `[L1267-L1424]`
  - `syncLayout2dUI()` `[L1426-L1483]`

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

### `www/js/19-pixel-mapper.js` (1852 baris)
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
  - `syncPixelMapUI()` `[L1625-L1679]`
  - `bindPixelMapUIEvents()` `[L1681-L1843]`
  - `initPixelMapUI()` `[L1845-L1851]`

### `www/js/20-scene-master.js` (726 baris)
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
  - `syncSceneMasterUI()` `[L608-L668]` — SCENE MASTER UI SYNC & EVENTS (0px saat dilipat · ramah jempol layar 6 inci)
  - `bindSceneMasterUIEvents()` `[L670-L720]`
  - `initSceneMasterUI()` `[L722-L725]`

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

### `www/js/22-midi-mapping.js` (1287 baris)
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
  - `resolveMidiTargetFromElement(rawEl)` `[L804-L888]`
  - `findMidiMappingConflict(signal, target)` `[L890-L930]`
  - `commitMidiMapping(signal, target, takeoverConflict = null)` `[L932-L989]`
  - `captureMidiLearnSignal(signal)` `[L991-L1008]`
  - `confirmMidiConflictTakeover()` `[L1010-L1014]`
  - `clearCurrentMidiLearnTarget()` `[L1016-L1034]`
  - `selectMidiLearnTarget(targetObj)` `[L1036-L1049]`
  - `refreshMidiMapBadges()` `[L1051-L1074]`
  - `syncMidiMapOverlayBarUI()` `[L1076-L1128]`
  - `setOneClickMappingMode(on, silent = false)` `[L1130-L1163]`
  - `handleMidiMapModeKeyDown(e)` `[L1169-L1190]`
  - `executeMidiKbdKeyDown(code)` `[L1192-L1201]`
  - `executeMidiKbdKeyUp(code)` `[L1203-L1212]`
  - `_bindMidiUiAndMappingEvents()` `[L1214-L1286]`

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
