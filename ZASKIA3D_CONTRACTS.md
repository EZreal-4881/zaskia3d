# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (AI LIGHTWEIGHT INDEX)

> **Generated:** 2026-12-29T16:47:54.162Z | **Scanned:** 35 file JS (46,427 baris, 1034 fungsi) + `index.html` (4163 baris, 1220 ID)
> **Aturan AI:** Gunakan file ini + `GEMINI.md` tanpa membaca file JS/HTML ribuan baris utuh. Tarik potongan kode lewat `node scripts/gen-contracts.js --fn <namaFungsi>` atau `node scripts/gen-contracts.js --dom <panelId>`.

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01a-state-profiles.js:L434` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L1018` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L1466` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `04-dmx-layers.js:L1997` — Beam discharge (lockDim255 === true) TIDAK bisa diredupkan 20% fisik (>=15 = 255),
- `05-cue-engine.js:L249` — saat faderBlind === true, tulis ke blindBaseFx (bukan state.fx) agar staging Blind tidak korup!
- `06-live-deck.js:L1482` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
- `07-audio-mic.js:L447` — Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
- `11-artnet-dmx.js:L10` — Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
- `11-artnet-dmx.js:L1106` — Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
- `11-artnet-dmx.js:L1227` — DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
- `11-artnet-dmx.js:L1286` — Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.

## 1. Skema Objek `state` Utama

Sumber terdeteksi: `01b-state-defaults.js:state [L390]`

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
state.ptLimit: { enabled: boolean, panMin: number, panMax: number, tiltMin: number, tiltMax: number }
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
makeDefaultGroupMasters() -> { beam: { pct: number, mode: string }, par: { pct: number, mode: string }, strobe: { pct: number, mode: string } }
makeDefaultLowlightCfg() -> { enabled: boolean, levelPct: number, colorKey: string }
makeDefaultSceneMaster() -> { fadeSec: null, autoCommit: boolean, snapAt: number }
makeDefaultStlMultiBand() -> { autoGain: boolean, silentHold: boolean, autoBpm: boolean, bands: { bass: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string }, mid: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string }, high: { enabled: boolean, sens: number, cooldownMs: number, divider: number, action: string, cueId: string } } }
makeDefaultSetList() -> { visible: boolean, activeIdx: number, songs: Array<empty> }
```

## 2. Kontrak DOM, Native Android, ESP32 & Storage

- **localStorage Keys (11):** `STORAGE_KEY="previs3d"`, `THEME_KEY="previs3d_theme"`, `ACCENT_KEY="zaskia3d_accent"`, `GEMINI_KEY_STORAGE="zaskia3d_gemini_key"`, `OPENROUTER_KEY_STORAGE="zaskia3d_openrouter_key"`, `GEMINI_MODELS_CACHE_KEY="zaskia3d_gemini_models_cache"`, `OPENROUTER_MODELS_CACHE_KEY="zaskia3d_openrouter_models_cache"`, `CARD_COLLAPSE_KEY="zaskia3d_cards_v65"`, `ENCY_FAV_KEY="zaskia3d_ency_favs"`, `ENCY_COLLAPSE_KEY="zaskia3d_ency_collapsed"`, `ENCY_SPLIT_KEY="zaskia3d_ency_list_mode"`
- **Android Native `window.Capacitor.Plugins.ArtNet` (`android-overlay/ArtNetPlugin.java`, 18 methods):** `getKeyboardStatus`, `getStatus`, `startBackground`, `requestNotifPermission`, `stopBackground`, `sendRaw`, `queryEsp32`, `openExternalUrl`, `send`, `setWakeLock`, `requestMicPermission`, `checkAppPermissions`, `requestAppPermission`, `openAppSettings`, `saveFile`, `listFiles`, `readFile`, `getMemoryStats`
- **ESP32 UDP 6454 (`esp32_artnet_node/esp32_artnet_node.ino`, 1128 baris):** Headers `Z3DSTAT1`, `Z3DPING!`, `Z3DWIFIC`, `Z3DFSCFG`
- **Peta Seksi `www/index.html` (4163 baris, 1220 ID — gunakan `--dom <nama>` untuk cek ID detail):**
  - `#header-viewport` `[L1-L158]` (73 ID)
  - `#stage3DOverlayHost` `[L159-L306]` (50 ID)
  - `#panel-custom` `[L307-L424]` (52 ID)
  - `#panel-ai` `[L425-L773]` (92 ID)
  - `#panel-live` `[L774-L1258]` (148 ID)
  - `#panel-indikator` `[L1259-L1597]` (108 ID)
  - `#panel-ctrl` `[L1598-L1795]` (56 ID)
  - `#panel-fx` `[L1796-L2459]` (202 ID)
  - `#panel-cue` `[L2460-L2787]` (82 ID)
  - `#panel-test` `[L2788-L2846]` (15 ID)
  - `#panel-rig` `[L2847-L3125]` (70 ID)
  - `#panel-dmx` `[L3126-L3573]` (101 ID)
  - `#toastHost` `[L3574-L3576]` (1 ID)
  - `#plotModal` `[L3577-L3595]` (4 ID)
  - `#mixerGuideModal` `[L3596-L3669]` (19 ID)
  - `#encyOverlay` `[L3670-L3755]` (38 ID)
  - `#faderPrecModal` `[L3756-L3785]` (6 ID)
  - `#copyAttrModal` `[L3786-L3816]` (11 ID)
  - `#rigAddModal` `[L3817-L3856]` (8 ID)
  - `#rigSwapModal` `[L3857-L3887]` (6 ID)
  - `#rigBatchModal` `[L3888-L3921]` (9 ID)
  - `#dmxParkModal` `[L3922-L3972]` (20 ID)
  - `#customItemEditModal` `[L3973-L4021]` (19 ID)
  - `#customKbdMapModal` `[L4022-L4057]` (13 ID)
  - `#macroMgrModal` `[L4058-L4078]` (6 ID)
  - `#setListModal` `[L4079-L4163]` (11 ID)

## 3. Kontrak Global & Fungsi Publik per Modul JS

### `www/js/01a-state-profiles.js` (728 baris)
- **Globals (12):** `STORAGE_KEY` (string), `THEME_KEY` (string), `ACCENT_KEY` (string), `MAX_FIXTURES` (number), `MAX_TRUSSES` (number), `DEG2RAD` (number), `RAD2DEG` (number), `TYPE_META` ({ beam: { label, short, defaultAngle }, par: { label, short, defaultAngle }, strobe: { label, short, defaultAngle } }), `DEFAULT_BEAM_WHEEL` (Array<{ name, dmx, css, rgb }>), `GOBO_SLOTS` (Array<{ name, dmx }>), `BUILTIN_PRESETS` (Array<{ id, name, type, builtin, footprint, defaultAngle, useColorWheel, lockDim255, ... }>), `CHANNEL_LABELS` ({ pan: string, panFine: string, tilt: string, tiltFine: string, col: string, dim: string, strobe: string, gobo: string, prism: string, prot: string, ...(+17) })
- **Functions (43):**
  - `getBlockSizeForFootprint(fp)` `[L13-L15]`
  - `getFixtureBlockSize(f)` `[L17-L20]`
  - `getUsedBlockChannels(fxList)` `[L22-L25]`
  - `getRigCapacitySummary(fxList)` `[L27-L33]`
  - `getFixtureDisplayName(f, idx)` `[L35-L42]`
  - `makeDefaultOffsForType(type)` `[L76-L88]`
  - `makeDefaultLocateForType(type)` `[L90-L102]`
  - `shouldCustomChannelBlackout(name)` `[L198-L204]`
  - `normalizeCustomChMap(raw)` `[L206-L218]`
  - `cloneProfileObj(src)` `[L220-L264]`
  - `makeDefaultProfileBank()` `[L266-L268]`
  - `defaultProfileIdForType(type)` `[L270-L274]`
  - `resolveBeamGoboIndex(goboVal)` `[L276-L285]`
  - `makeDefaultProfiles()` `[L288-L295]` — Default Profiles: Redsun Beam 271 (Sharpy 16CH) ready out of the box!
  - `getProfileById(id, fallbackType = "beam")` `[L297-L310]`
  - `getFixtureProfile(f)` `[L312-L317]`
  - `getProfileShortName(prof)` `[L319-L323]`
  - `ensureProfileBankIntegrity()` `[L325-L350]`
  - `applyLocateToFixture(f)` `[L352-L383]`
  - `$(sel)` `[L415-L415]`
  - `$$(sel)` `[L416-L416]`
  - `clamp(v, min, max)` `[L417-L417]`
  - `safeNum(v, min, max, fallback)` `[L418-L421]`
  - `getSoftStrobeHz(logicalVal)` `[L427-L432]` — Konversi nilai Strobe logis (0 = diam/open, 1..255 = pelan..cepat)
  - `evalSoftStrobeOpen(logicalVal, nowSec = activeNowSec)` `[L435-L441]` — GUARD: Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fi...
  - `mapShutterDmx(typeOrFx, logicalVal, modeOverride = null, nowSec = activeNowSec)` `[L443-L464]`
  - `applyPanTiltLimiter(f, panVal, tiltVal)` `[L469-L478]` — Terapkan Pan/Tilt Limiter (Batas Area Aman) khusus Beam saat mode Live
  - `getBeamHeadYawRad(f)` `[L480-L484]`
  - `applyTiltRaiseDelta(f, tiltVal, deltaDmx)` `[L486-L493]`
  - `sanitizePtLimitObj(rawLim)` `[L495-L510]`
  - `copyToClipboard(text)` `[L512-L532]`
  - `showToast(message, type = "info", undoCb = null)` `[L534-L553]`
  - `escapeCsvCell(val)` `[L555-L559]`
  - `legacyColToRgbw(colVal)` `[L561-L576]`
  - `resolveBeamWheelSlot(colVal, profOrFx = null)` `[L578-L589]`
  - `rgbToNearestBeamWheelDmx(r, g, b, profOrFx = null)` `[L591-L602]`
  - `mapColorNameToFixtureDmx(name, profOrFx = null, fallback = 0)` `[L604-L619]`
  - `mapColorNameToRgbw(name)` `[L621-L632]`
  - `mapColorDmxBetweenProfiles(srcColDmx, srcProf, dstProf)` `[L634-L642]`
  - `applyFixtureColor(f, targetThreeColor, lightnessBoost = 0)` `[L644-L679]`
  - `fixtureColorToCss(f)` `[L681-L695]`
  - `computePhysicalDmxPanTilt(f, panLogical, tiltLogical)` `[L697-L713]`
  - `sanitizeShutter(raw, fallback)` `[L716-L727]`

### `www/js/01b-state-defaults.js` (478 baris)
- **Globals (2):** `_initProfBank` (call:makeDefaultProfileBank()), `state` (lihat Bagian 1)
- **Functions (21):**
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

### `www/js/01c-state-runtime.js` (1145 baris)
- **Globals (170):** `sel` (Set), `blackout` (boolean), `masterDim` (number), `aimMode` (boolean), `activeTab` (string), `activeProfTab` (string), `activeProfEditId` (string), `patTargets` (null), `parPatActive` (boolean), `parPatTargets` (null), `strobePatActive` (boolean), `strobePatTargets` (null), `fxActiveTab` (string), `fxSubCat` ({ beam: string, par: string, strobe: string }), `chaseRunning` (boolean), `phaserRunning` (boolean), `phaserTargets` (null), `pixelMapRunning` (boolean), `fxSoftEnv` ({ beam: number, par: number, strobe: number, chase: number, phaser: number, pixelMap: number }), `fxStopping` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `fxOneShot` ({ beam: null, par: null, strobe: null, phaser: null, pixelMap: null }), `fxKindOriginSec` ({ par: number, strobe: number, chase: number, phaser: number, pixelMap: number, chaseByType: { beam, par, strobe }, phaserByType: { beam, par, strobe }, pixelMapByType: { beam, par, strobe } }), `activeComboFx` (null), `activeSingleFx` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxOverlayCueSlots` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxPendingRestore` ({ beam: null, par: null, strobe: null, chase: null, phaser: null, pixelMap: null }), `fxLast2dDrawMs` (number), `liveLocked` (boolean), `cueSubTab` (string), `mibSettingsDirty` (boolean), `matricksBounceFlip` (boolean), `liveMatricksPaneOpen` (boolean), `liveRecipePaneOpen` (boolean), `liveRecipeEditSlot` (string), `layout2dActive` (boolean), `layout2dMoveMode` (boolean), `layout2dSubMode` (string), `parkMibState` ({ active: boolean, t0Ms: number, padMs: number, holdPtByFx: Object {} }), `pause3D` (boolean), `stageMode` (string), `monitorAutoOrbit` (boolean), `monitorLabelsOn` (boolean), `monitorCleanView` (boolean), `edit3dTab` (string), `edit3dDrawerFolded` (boolean), `edit3dSelectedTrussIdx` (number), `edit3dWorklight` (boolean), `edit3dSnap` (boolean), `edit3dBackupSnapshot` (null), `fxSpeedMul` (number), `masterSpeedCross` ({ speedMul: number, crossPct: null, targets: { beam, par, strobe } }), `subSpeedDrawerTab` (null), `fxFrozen` (boolean), `fxPhaseBaseSec` (number), `fxFrozenAtSec` (number), `fxAccumSec` (number), `fxTypeAccumSec` ({ beam: number, par: number, strobe: number, all: number }), `fxClockLastSec` (number), `fxLastAppliedBpm` (number), `fxLastAppliedBpmSync` (boolean), `faderHighlight` (boolean), `LOWLIGHT_PRESETS` ({ blue: { label, r, g, b, w }, warm: { label, r, g, b, w }, cyan: { label, r, g, b, w }, purple: { label, r, g, b, w }, off: { label, r, g, b, w } }), `faderBlind` (boolean), `faderBlindMode` (string), `faderBlindView` (string), `faderBlindFadeSec` (number), `faderRelMode` (boolean), `faderFanMode` (string), `faderFanParts` (number), `faderAlignAttr` (string), `faderViewMode` (string), `faderAttrBank` (string), `faderDeckTab` (string), `faderColorSub` (string), `faderXyFine` (boolean), `faderDragSnap` (null), `faderPrecTarget` (null), `rigCalTest` ({ active: boolean, mode: string }), `testRaw` ({ active: boolean, targetMode: string, scanFootprint: number, customScanMode: boolean, mappedOffs: Object {}, customNames: Object {}, customBo: Object {}, customBoManual: Object {}, mappedSampleSig: string, values: Array<number> }), `flashState` ({ blinder: boolean, strobe: boolean, beamhit: boolean }), `flashHoldUntilMs` ({ blinder: number, strobe: number, beamhit: number }), `smoothTrans` (null), `safeCmdOverride` ({ active: boolean, key: string, value: number, untilMs: number, label: string }), `autoBusk` ({ active: boolean, mood: string, beats: number, lastStepMs: number, stepIdx: number }), `liveImpact` ({ bohold: boolean, buildup: boolean, drophit: boolean }), `liveImpactHoldUntilMs` ({ bohold: number, buildup: number, drophit: number }), `liveImpactStartMs` ({ bohold: number, buildup: number, drophit: number }), `liveOverride` ({ look: null, lookT0Sec: number, color: null, optics: { gobo, prism, spin, frost, strobe } }), `liveBuskBlend` (null), `groupSubDim` ({ beam: number, par: number, strobe: number }), `liveDeckTab` (string), `liveColorSub` (string), `liveAutoTab` (string), `lookRecMode` (boolean), `dmxPark` (Object {}), `dmxParkEditCh` (number), `dmxIdentify` ({ active: boolean, fxIdx: number, untilMs: number }), `dmxPatchSelectedFx` (number), `dmxNetTab` (string), `dmxPatchTab` (string), `dmxProfTab` (string), `dmxMonUniv` (number), `dmxMonShowLabels` (boolean), `indHealthTab` (string), `appPermsCache` (null), `rigEditTab` (string), `cueRunner` (null), `cueSlots` (Array<empty>), `cueReleaseTransitions` (Array<empty>), `mixerPreviewSnap` (null), `cueViewEditMode` (boolean), `cueDraftSteps` (Array<empty>), `lastTimecodeSec` (number), `ATTR_BIT_DIM` (number), `ATTR_BIT_POS` (number), `ATTR_BIT_COL` (number), `ATTR_BIT_BEAM` (number), `ATTR_BIT_FX` (number), `ATTR_BIT_ALL` (number), `STOMP_BIT_MOTION` (number), `STOMP_BIT_COLOR` (number), `STOMP_BIT_DIM` (number), `STOMP_BIT_ALL` (number), `CUE_PRIORITY_RANK` ({ ltp: number, htp: number, high: number, super: number }), `cueSlotSeqCounter` (number), `cueTempValues` (Object {}), `playbackAttrFilterBits` (ATTR_BIT_ALL), `playbackStompBits` (number), `cueExecToolsOpen` (boolean), `CUSTOM_TILE_COLORS` (Array<{ key, hex, label }>), `STAGE_TILE_ICONS` (Array<{ key, glyph, label }>), `customPickMode` (boolean), `customEditMode` (boolean), `GEMINI_KEY_STORAGE` (string), `OPENROUTER_KEY_STORAGE` (string), `GEMINI_MODELS_CACHE_KEY` (string), `OPENROUTER_MODELS_CACHE_KEY` (string), `appPlayerAudioBridge` ({ ctx: null, src: null, gainNode: null, eqFilters: null, analyser: null, connected: boolean }), `aiDir` ({ active: boolean, isAppPlayer: boolean, isPhoneSpeaker: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, freqBuf: null, timeBuf: null, ...(+77) }), `stlActiveBandTab` (string), `micBeat` ({ active: boolean, action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean, lastTriggerMs: number, ...(+15) }), `sceneMaster` ({ armed: boolean, xfade: number, committing: boolean, commitStartMs: number, commitFromXfade: number, commitDurMs: number, armedAtMs: number, drawerOpen: boolean }), `autoShowPlaying` (boolean), `autoShowActiveSegIdx` (number), `audioDecodedFile` (null), `undoStack` (Array<empty>), `redoStack` (Array<empty>), `MAX_UNDO` (number), `audioEl` (null), `audioObjectUrl` (null), `play` (null), `lastCueIdx` (number), `dmxTxtCache` (string), `tapTimes` (Array<empty>), `lastUiTick` (number), `lastDmxSignature` (string), `activeNowMs` (number), `activeNowSec` (number), `prevFrameSec` (number), `motorState` (Array<empty>), `_fxIdxCache` ({ fxRef: null, len: number, types: Array<empty>, xs: Array<empty>, beam: Array<empty>, par: Array<empty>, strobe: Array<empty> }), `CARD_COLLAPSE_KEY` (string), `lastBeamNudgeFireMs` (number), `artNetLastOkMs` (number), `artNetFailCount` (number), `batteryLevelPct` (null), `batteryCharging` (boolean), `systemEventLogs` (Array<empty>), `esp32Monitor` ({ enabled: boolean, busy: boolean, lastPollMs: number, lastReplyMs: number, lastErr: string, rttMs: number, status: null }), `aiTelemetry` ({ lastStatus: string, lastProvider: string, lastModel: string, lastFeature: string, lastLatencyMs: number, totalLatencyMs: number, latencyCount: number, okCount: number, failCount: number, fallbackCount: number, ...(+5) })
- **Functions (44):**
  - `normalizeCuePriority(v)` `[L186-L188]`
  - `getCuePriorityRank(v)` `[L189-L191]`
  - `normalizeCuePressMode(v)` `[L192-L194]`
  - `normalizeReleaseMaskBits(v)` `[L195-L199]`
  - `normalizeHaloColor(v)` `[L234-L241]`
  - `resolveHaloColorHex(v)` `[L243-L249]`
  - `normalizeStageIconKey(v)` `[L251-L257]`
  - `getStageIconGlyph(iconKey)` `[L259-L263]`
  - `normalizeCueStompMode(v)` `[L264-L266]`
  - `stompModeToBits(mode)` `[L267-L274]`
  - `attrMaskObjToBits(mk)` `[L275-L284]`
  - `attrBitsToMaskObj(bits)` `[L285-L294]`
  - `resolveEffectiveAttrBits(mk, filterBits = ATTR_BIT_ALL)` `[L295-L297]`
  - `formatAttrBitsShort(bits)` `[L298-L309]`
  - `formatStompBitsShort(bits)` `[L310-L319]`
  - `isFlashActive(key)` `[L490-L492]`
  - `isLiveImpactActive(key)` `[L494-L496]`
  - `isMasterTargetTypeEnabled(typeKey)` `[L498-L504]`
  - `isMasterTargetAllEnabled()` `[L506-L509]`
  - `getMasterSpeedMul()` `[L511-L513]`
  - `getMasterSpeedForType(typeKey)` `[L515-L517]`
  - `getMasterCrossPct()` `[L519-L522]`
  - `getMasterCrossForType(typeKey)` `[L524-L526]`
  - `speedMulToSliderPos(mul)` `[L528-L531]`
  - `sliderPosToSpeedMul(pos)` `[L533-L537]`
  - `getMasterSpeedForTargetIndices(indices)` `[L539-L546]`
  - `getFxRelativeTimeSec(fxTime, originSec)` `[L548-L552]`
  - `resetFxPhaseToBeat1(nowSec = activeNowSec)` `[L554-L598]`
  - `nudgeFxPhaseSec(deltaFxSec)` `[L600-L639]`
  - `getFxTimeSec(tmSec)` `[L641-L697]`
  - `getFxTimeSecForType(tmSec, typeKey)` `[L699-L705]`
  - `getActiveIdx()` `[L707-L711]`
  - `snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false)` `[L713-L807]`
  - `captureUndoSnapshot(fxOverride = null, extraOverrides = null)` `[L812-L859]` — UNDO / REDO ENGINE
  - `pushUndo(forceMain = false, fxOverride = null, extraOverrides = null)` `[L861-L872]`
  - `restoreUndoSnapshot(jsonStr)` `[L874-L1006]`
  - `doUndo()` `[L1008-L1017]`
  - `doRedo()` `[L1019-L1028]`
  - `syncUndoButtons()` `[L1030-L1036]`
  - `_ensureFxIdxCache()` `[L1047-L1084]`
  - `getBeamIndicesSorted()` `[L1086-L1086]`
  - `getParIndicesSorted()` `[L1087-L1087]`
  - `getStrobeIndicesSorted()` `[L1088-L1088]`
  - `pushSystemLog(msg, level = "", code = "")` `[L1099-L1116]`

### `www/js/01d-state-sanitizer.js` (1212 baris)
- **Globals (3):** `persistTimer` (null), `persistPending` (boolean), `isFactoryResetting` (boolean)
- **Functions (6):**
  - `sanitizeFixture(raw, i, maxCh, stage)` `[L5-L72]` — Zaskia3D — 01d-state-sanitizer.js: Legacy/v13 Project Data Sanitizer, Fixture/Profile Migrat...
  - `sanitizeProfiles(rawProf, legacyOffs)` `[L74-L126]`
  - `sanitizeProjectData(d)` `[L128-L1135]`
  - `loadLocalStorage()` `[L1137-L1145]`
  - `flushPersistNow()` `[L1150-L1200]`
  - `persist(immediate = false)` `[L1201-L1211]`

### `www/js/02-patterns.js` (2548 baris)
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
  - `aimFixtureAtPoint(f, tx, ty, tz)` `[L1455-L1579]`
  - `evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg)` `[L1581-L1630]`
  - `_getChaseTargetListCached(targetStr, isLiveBase = false)` `[L1632-L1687]`
  - `evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false, isLiveBase = false)` `[L1689-L1809]`
  - `isFxKindActiveNow(kind)` `[L1817-L1825]`
  - `isFxKindRenderedNow(kind)` `[L1827-L1835]`
  - `captureCueOverlayForKind(kind)` `[L1837-L1843]`
  - `clearActiveComboIfConflicts(kind)` `[L1845-L1850]`
  - `isSavedFxPresetActive(patId)` `[L1852-L1874]`
  - `captureFullFxSnapshot()` `[L1876-L1894]`
  - `captureSingleFxSnapshot(fk)` `[L1896-L1902]`
  - `applyOrDeferCfgRestore(kind, cfgObj, willRun)` `[L1904-L1914]`
  - `restoreFullFxSnapshot(snap, skipKinds = null)` `[L1916-L1945]`
  - `toggleSavedFxPreset(p, autoStart = true)` `[L1947-L2134]`
  - `requestFxStart(kind, isOneShot = false, originSecOverride = null)` `[L2136-L2222]`
  - `requestFxStop(kind, instant = false)` `[L2224-L2269]`
  - `stopAllFxAndChase(instant = false)` `[L2271-L2291]`
  - `tickFxEnvelopesAndOneShot(tmSec, dtSec)` `[L2293-L2358]`
  - `drawFxMiniPath2D(tmSec)` `[L2361-L2470]`
  - `computeFanAlignFactor(mode, rank, totalCount, parts = 1)` `[L2476-L2514]` — 4C. TAB FADER PRO HELPERS: AVOLITES FAN ENGINE PRO (CURVES + PARTS) & FLIP 180° (v14.0.0)
  - `flipBeamHead180(f)` `[L2516-L2547]`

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

### `www/js/04-dmx-layers.js` (2186 baris)
- **Globals (21):** `_effFrameMs` (number), `_effFrameFxTime` (number), `_effFrameCache` (Array<empty>), `_fxCrossBuf` (Array<empty>), `_fxLayerMeta` ({ hit: boolean, refPeriod: number }), `_kindMaskScratch` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean, pixelMap: boolean }), `_GM_MAX` (expr), `_gmScaleLut` (Float32Array), `_gmCapLut` (Float32Array), `_LL_FALLBACK_BLUE` ({ r: number, g: number, b: number, w: number }), `_gmLutDirty` (boolean), `_gmLutFxLen` (number), `_gmLutAnyActive` (boolean), `_gmLutAnyLimit` (boolean), `lastDmxTableSignature` (string), `_aimScratch` ({ type: string, x: number, y: number, z: number, mount: string, baseYaw: number, headYaw: number, panRange: number, tiltRange: number, pan: number, ...(+1) }), `_normCueBuf` (Array<empty>), `_superCueBuf` (Array<empty>), `_rawChPool` (Array<empty>), `_rankCountScratch` ({ rank: number, count: number }), `_mibFlagScratch` ({ dark: boolean })
- **Functions (31):**
  - `mapBeamDimmerDmx(rawDim, fxOrProf = null)` `[L10-L17]` — GUARD: Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 da...
  - `getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null)` `[L19-L159]`
  - `getFixtureFootprint(typeOrFx)` `[L161-L166]`
  - `analyzeDmxChannels(srcArr)` `[L168-L192]`
  - `formatDmxChShort(ch)` `[L194-L200]`
  - `autoPatchDmx(mode = "block16")` `[L202-L258]`
  - `markGroupMasterLutDirty()` `[L277-L282]`
  - `_ensureGroupMasterLut()` `[L284-L354]`
  - `getFixtureGroupMasterScale(i)` `[L356-L359]`
  - `getFixtureGroupMasterCap(i)` `[L361-L364]`
  - `resetFxCrossSmoother(fxIdx = -1)` `[L366-L380]`
  - `_resolveTypeFxTime(fxTime, typeKey)` `[L382-L389]`
  - `applyFxCrossSmootherForFixture(i, f, out, dimMul, refPeriodSec, allowSmooth)` `[L391-L464]`
  - `invalidateEffFrameCache()` `[L466-L469]`
  - `markDmxDirty()` `[L471-L477]`
  - `renderDMX(force = false, needTxtOnly = false, skipPatchMap = false)` `[L480-L610]`
  - `calcAimScratch(f, tx, ty, tz)` `[L621-L635]`
  - `evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime, mScale = 1, cScale = 1, dScale = 1)` `[L637-L745]`
  - `evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime)` `[L747-L749]`
  - `resolveCueTargetIndices(targetStr)` `[L755-L778]` — Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
  - `getCueTargetShortLabel(targetStr)` `[L780-L796]`
  - `getSlotEffectiveAttrBits(sl)` `[L804-L808]`
  - `getSlotStompBits(sl)` `[L810-L813]`
  - `_compareSlotPriorityOrder(a, b)` `[L815-L823]`
  - `_insertSlotSorted(buf, sl)` `[L825-L833]`
  - `_getFilteredRankCount(sortedArr, targetSet, fxIdx, skipRaw, isLiveBase = false)` `[L835-L881]`
  - `findActiveCueSlotForFixture(fxIdx)` `[L883-L892]`
  - `getActiveCueSlotsForFixture(fxIdx)` `[L894-L901]`
  - `applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, kindMask, mScale = 1, cScale = 1, dScale = 1, isLiveBase = false)` `[L903-L1118]`
  - `_applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, mScale, cScale, dScale, ovBeam, ovPar, ovStrobe, ovChase, mibOutFlag, isLiveBase = false, isBlindPreview = false, ovPhaser = false, ovPixelMap = false)` `[L1122-L1463]` — Zero-allocation di loop DMX 60fps
  - `computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster = false, skipBuskBlend = false, ignoreTempLayers = false, blindModeOpt = null)` `[L1467-L2184]` — GUARD: 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib...

### `www/js/05-cue-engine.js` (2970 baris)
- **Globals (9):** `_momentaryTouchReleaseSet` (Set), `lastCueBarSig` (string), `_autoloadOwnersByTarget` (Map), `_manualCueIds` (Set), `_autoloadActiveChain` (Set), `_autoloadDepth` (number), `MAX_AUTOLOAD_DEPTH` (number), `mixerGuide` ({ open: boolean, sourceButtons: Array<empty>, isExternalImport: boolean, selectedIdx: number, stepIdx: number, format: string, hideZero: boolean, deltaOnly: boolean, preview3d: boolean, bakedStepsOverride: null, ...(+1) }), `editStepPreviewKey` (string)
- **Functions (70):**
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
  - `stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true, opts = null)` `[L432-L471]`
  - `stopPlayback(updateStatusMsg = true, useSmoothRelease = true)` `[L473-L508]`
  - `includeCueToProgrammer(btnId, stepIdx = 0, opts = null)` `[L512-L718]` — Berbeda dengan BlindEdit: TIDAK mengikat / mengubah Cue sumber, menghormati target & attrMask!
  - `releaseAllMomentaryTouchAndSlots()` `[L724-L769]`
  - `startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlashOrOpts = false)` `[L771-L980]`
  - `setCueTempFader(btnId, pct, refNowMs = null)` `[L982-L1002]`
  - `togglePlaybackAttrFilterBit(bit)` `[L1004-L1012]`
  - `resetPlaybackAttrFilter(showMsg = false)` `[L1014-L1019]`
  - `togglePlaybackStompMode(mode)` `[L1021-L1037]`
  - `clearPlaybackStomp(showMsg = false)` `[L1039-L1046]`
  - `toggleCueButton(btnId, execModeOverride = null)` `[L1048-L1067]`
  - `findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false)` `[L1069-L1083]`
  - `findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true)` `[L1085-L1099]`
  - `startCueBank(startIdx = 0)` `[L1101-L1114]`
  - `startCue(index)` `[L1117-L1119]` — Kompatibilitas pemanggil lama (misal AudioSyncCue)
  - `advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false)` `[L1121-L1184]`
  - `advanceCueRunnerStep(nowMs, carryMs = 0)` `[L1187-L1190]` — Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
  - `pickPreferredCueSlotForGo(bk)` `[L1192-L1219]`
  - `cueGoNext()` `[L1221-L1270]`
  - `cueGoBack()` `[L1272-L1329]`
  - `toggleCuePause()` `[L1331-L1349]`
  - `onCueExternalBeatHit(nowMs)` `[L1351-L1363]`
  - `tickSingleCueSlot(sl, nowMs)` `[L1365-L1709]`
  - `clearAutoloadRuntimeTracking()` `[L1720-L1725]`
  - `exportAutoloadOwnershipSnapshot()` `[L1727-L1736]`
  - `restoreAutoloadOwnershipSnapshot(snap)` `[L1738-L1750]`
  - `isCueOwnedOnlyByAutoload(btnId)` `[L1752-L1755]`
  - `releaseAutoloadsForParent(parentBtnId, useSmoothRelease = true)` `[L1757-L1773]`
  - `syncAutoloadsForParentSlot(slot, nowMs = null)` `[L1775-L1850]`
  - `tickPlayback(nowMs)` `[L1851-L1881]`
  - `tickCueTimecode()` `[L1883-L1895]`
  - `transitionFixturesTo(targetsMap, orderedTargets = null)` `[L1897-L1950]`
  - `tickSmoothTransition(nowMs)` `[L1952-L1982]`
  - `buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0)` `[L1987-L2003]` — 8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
  - `applyCueTemplatePack(packKey)` `[L2005-L2059]`
  - `exportCueJson(scope = "bank", singleBtnId = null)` `[L2061-L2094]`
  - `sanitizeImportedCueButton(rawBtn, fallbackIdx = 0)` `[L2096-L2324]`
  - `parseImportedCueJson(rawText)` `[L2326-L2343]`
  - `appendImportedCueButtonsToActiveBank(buttons)` `[L2345-L2368]`
  - `getMixerGuideActiveCue()` `[L2387-L2389]`
  - `getMixerGuideSteps(btn)` `[L2391-L2397]`
  - `bakeDynamicFxForMixerPreview(btn, stepCount = 8)` `[L2399-L2501]`
  - `getEffectiveMixerCueMask(btn, isBaked = false)` `[L2503-L2514]`
  - `isChannelAllowedByCueMask(f, rowKey, mask, prof)` `[L2516-L2531]`
  - `getMixerChannelHint(f, row, stepState = null)` `[L2533-L2558]`
  - `clearEditStepPreview()` `[L2562-L2566]`
  - `toggleEditStepPreview(btnId, stepIdx)` `[L2568-L2586]`
  - `computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null)` `[L2588-L2637]`
  - `filterMixerGuideItems(items, f, stepDim, isDelta)` `[L2639-L2648]`
  - `formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false)` `[L2650-L2664]`
  - `syncMixerPreviewTo3D()` `[L2666-L2685]`
  - `openMixerGuideModal(initialBtnId = null, externalButtons = null)` `[L2687-L2717]`
  - `closeMixerGuideModal()` `[L2719-L2730]`
  - `buildMixerGuideTextExport()` `[L2732-L2793]`
  - `renderMixerGuideModal()` `[L2795-L2969]`

### `www/js/06-live-deck.js` (1519 baris)
- **Globals (3):** `LOOK_LABELS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `LOOK_DEFAULT_SUBS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `_lastGmCustomSig` (string)
- **Functions (54):**
  - `hasActiveLiveOptics()` `[L28-L32]`
  - `ensureGroupMastersState()` `[L34-L51]`
  - `getGroupMasterEntry(key)` `[L53-L60]`
  - `getActiveSubDimSummary()` `[L62-L90]`
  - `captureBuskFadeFrom(targetIndices = null, opts = null)` `[L92-L152]`
  - `setLiveMatricksTimingMode(mode, showFeedback = false)` `[L154-L165]`
  - `setLiveDelaySweepSec(sec, showFeedback = false)` `[L167-L178]`
  - `setLiveMatricksOverlapPct(pct, showFeedback = false)` `[L180-L191]`
  - `toggleLivePaletteTiming()` `[L193-L201]`
  - `setLiveMatricksWings(wingsVal, showFeedback = false)` `[L203-L213]`
  - `toggleLiveMatricksShuffle()` `[L215-L222]`
  - `reshuffleLiveMatricks()` `[L224-L230]`
  - `cycleLiveMatricksDir()` `[L232-L239]`
  - `resetLiveMatricks(showMsg = true)` `[L241-L248]`
  - `toggleLiveMatricksPane(forceOpen = null)` `[L250-L253]`
  - `syncLiveMatricksUI()` `[L255-L365]`
  - `syncMomentaryImpactBadge()` `[L367-L379]`
  - `syncLiveDeckProUI()` `[L381-L533]`
  - `syncLiveOverrideUI()` `[L535-L583]`
  - `clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false)` `[L585-L621]`
  - `applyQuickLook(lookKey)` `[L623-L719]`
  - `resetAllCustomLooks()` `[L721-L731]`
  - `renderLiveColorGrid()` `[L733-L750]`
  - `applyLiveSingleColor(colorName)` `[L752-L772]`
  - `applyContrastPair(pairKey)` `[L774-L802]`
  - `getSplitTargetIndices()` `[L804-L821]`
  - `applyBeamColorSplit(splitMode)` `[L823-L855]`
  - `applyLiveOpticOverride(kind, val = null)` `[L858-L884]` — Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
  - `clearLiveOpticsOverride(skipSweep = false)` `[L886-L897]`
  - `releaseAllLiveOverrides()` `[L899-L914]`
  - `reconcileGroupMasters()` `[L919-L931]`
  - `setGroupMaster(key, pct = null, mode = null, skipPersist = false)` `[L933-L951]`
  - `toggleGroupMasterMode(key)` `[L953-L964]`
  - `setGroupSubDim(type, pct)` `[L966-L969]`
  - `resetGroupSubDims(showMsg = true)` `[L971-L983]`
  - `renderCustomGroupMasterRows()` `[L985-L1076]`
  - `formatMasterSpeedLabel(mul)` `[L1079-L1083]` — Master Speed & Master Cross (Gaya Mixer DMX Fisik · Runtime Persisten Non-Destruktif)
  - `getMasterSpeedCrossSummary()` `[L1085-L1114]`
  - `syncSubSpeedDrawerUI()` `[L1116-L1130]`
  - `toggleSubSpeedDrawer(tabKey)` `[L1132-L1141]`
  - `syncMasterSpeedCrossUI()` `[L1143-L1221]`
  - `setMasterFxSizeMul(pct, skipPersist = false)` `[L1223-L1241]`
  - `toggleFxFreeze(forceState = null)` `[L1243-L1254]`
  - `setMasterSpeedMul(mul)` `[L1256-L1265]`
  - `setMasterSpeedFromSlider(pos)` `[L1267-L1270]`
  - `setMasterCrossPct(pct)` `[L1272-L1285]`
  - `toggleMasterSpeedCrossTarget(tgtKey)` `[L1287-L1302]`
  - `resetMasterSpeedCross(showMsg = true)` `[L1304-L1327]`
  - `renderSplitColorSelects()` `[L1329-L1353]`
  - `syncAutoBuskUI()` `[L1356-L1366]` — Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
  - `triggerAutoBuskNextNow()` `[L1368-L1372]`
  - `tickAutoBusk(nowMs, forceNow = false)` `[L1374-L1479]`
  - `triggerSafeBeamCmd(cmd)` `[L1483-L1502]` — GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak res...
  - `tickSafeCmd(nowMs)` `[L1504-L1518]`

### `www/js/07-audio-mic.js` (1493 baris)
- **Globals (22):** `micLiveStats` ({ owner: string, active: boolean, isPhoneSpeaker: boolean, ctxState: string, deviceLabel: string, volume: number, bass: number, mid: number, high: number, eqBands: Float32Array, ...(+3) }), `EQ16_EDGES_HZ` (Array<number>), `EQ16_CENTERS_HZ` (Array<number>), `EQ16_LABELS` (Array<string>), `EQ16_PRESETS` ({ flat: { label, gains }, kick: { label, gains }, cut50: { label, gains }, speaker: { label, gains } }), `micMonitor` ({ active: boolean, isAppPlayer: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, silentGain: null, freqBuf: null, timeBuf: null }), `micMonitorStarting` (boolean), `micBeatStarting` (boolean), `_STL_BAND_KEYS` (Array<string>), `_stlRaw` (Float32Array), `_stlNorm` (Float32Array), `_stlAvg` (Float32Array), `_stlPeak` (Float32Array), `_stlEnv` (Float32Array), `_stlLastTrigMs` (Float64Array), `_stlFlashUntilMs` (Float64Array), `_stlHitCount` (Int32Array), `_stlBpmRing` (Float64Array), `_stlBpmSort` (Float64Array), `_stlBpmLen` (number), `_stlBpmHead` (number), `_stlMidColIdx` (number)
- **Functions (40):**
  - `fmtAudioSec(sec)` `[L6-L10]`
  - `loadAudioFile(file)` `[L12-L37]`
  - `initAudioPlayer()` `[L39-L75]`
  - `ensureAppPlayerAudioGraph()` `[L78-L115]`
  - `ensureStlMultiBandState()` `[L118-L132]`
  - `loadMicConfigIntoRuntime()` `[L134-L146]`
  - `saveMicConfigFromRuntime()` `[L148-L173]`
  - `updateMicFilterRouting()` `[L175-L180]`
  - `getEq16GainsArray()` `[L222-L228]`
  - `buildEq16FilterChain(ctx, inputNode)` `[L230-L245]`
  - `syncFilterChainGains(filters, ctx)` `[L247-L258]`
  - `syncAllActiveEq16Filters()` `[L260-L265]`
  - `formatEqDb(v)` `[L267-L271]`
  - `syncEq16ControlsUI()` `[L273-L296]`
  - `setEq16BandGainRealtime(bandIdx, dbVal, skipPersist = false)` `[L298-L307]`
  - `applyEq16Preset(presetKey, silent = false)` `[L309-L317]`
  - `renderEq16ControlsUI()` `[L319-L361]`
  - `extractEq16Bands(freqBuf, sr, fftSize, outArr)` `[L363-L383]`
  - `applyAudioInputGainRealtime(rawVal)` `[L385-L397]`
  - `resetMicLiveStatsIfIdle()` `[L412-L426]`
  - `acquireMicOwner(nextOwner)` `[L428-L445]`
  - `async openWebViewMicAudio(deviceId = "")` `[L448-L520]` — GUARD: Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dib...
  - `updateSpectrumToMicStats(analyser, freqBuf, timeBuf, ctx, owner, nowMs, bpmVal = 0)` `[L522-L568]`
  - `async toggleMicMonitor()` `[L571-L635]`
  - `stopMicMonitor(silent = false)` `[L637-L650]`
  - `tickMicMonitor(nowMs)` `[L652-L656]`
  - `syncIndikatorMicButtons()` `[L658-L664]`
  - `resetStlBandTrackers()` `[L684-L697]`
  - `getStlActiveBandsShortSummary()` `[L699-L706]`
  - `executeStlBandAction(bandIdx, action, cueId, nowMs)` `[L708-L854]`
  - `evaluateStlBandsFromEq(eqBands, nowMs, isPhoneSpk = false)` `[L860-L971]` — ZERO-ALLOCATION 3-Band Sound-to-Light Evaluator dari micLiveStats.eqBands (Float32Array 16-b...
  - `populateStlCueSelectOptions()` `[L973-L988]`
  - `async toggleMicBeat()` `[L990-L1096]`
  - `stopMicBeat(silent = false)` `[L1098-L1134]`
  - `syncMicBeatUI()` `[L1136-L1198]`
  - `tickMicBeat(nowMs)` `[L1200-L1246]`
  - `async analyzeLoadedAudioFile()` `[L1250-L1349]` — Music Analyzer -> Auto-Generate Timeline Show (Editable Tipis-Tipis!)
  - `renderAutoShowTimeline()` `[L1351-L1429]`
  - `applyAutoShowSegment(seg)` `[L1431-L1475]`
  - `tickAutoShowPlayback()` `[L1477-L1491]`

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

### `www/js/10-rig-preset-io.js` (2117 baris)
- **Globals (1):** `testRawUiDirty` (boolean)
- **Functions (49):**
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
  - `guardLiveLocked(actionName = "Edit ini")` `[L534-L538]` — 11. MANUAL LIVE LOCK & ISOLATED TEST RAW 16CH MODULE
  - `setLiveLocked(locked)` `[L540-L568]`
  - `syncLiveLockUI()` `[L570-L587]`
  - `getTestTargetFixtureSample()` `[L589-L593]`
  - `getTestTargetIndices()` `[L595-L601]`
  - `getTestScanFootprint(sampleFx)` `[L603-L606]`
  - `syncTestMapperFromSample(sampleFx, force = false)` `[L608-L630]`
  - `saveLiveMappedProfileFromTest()` `[L632-L709]`
  - `syncTestRawValuesUI()` `[L712-L746]`
  - `renderTestRawUI()` `[L748-L945]`
  - `findNextFreeDmxAddr(fp, align = 1, maxCh = state.maxCh)` `[L951-L979]` — 14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
  - `addFixture(cloneFromActive = false, cloneCueFromIdx = -1)` `[L981-L1052]`
  - `deleteActiveFixture()` `[L1054-L1105]`
  - `addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss")` `[L1107-L1183]`
  - `swapFixtures(idxA, idxB, mode = "addr")` `[L1185-L1207]`
  - `sortFixturesLeftToRight()` `[L1209-L1273]`
  - `autoArrangeFixtures(mode)` `[L1275-L1335]`
  - `applyBatchRigEdit(scope, opts)` `[L1337-L1390]`
  - `buildRigTemplatePayload(name)` `[L1396-L1410]`
  - `saveRigTemplateLocal()` `[L1412-L1432]`
  - `applyRigTemplateObject(tpl, sourceLabel = "")` `[L1434-L1551]`
  - `loadRigTemplateById(id)` `[L1553-L1558]`
  - `deleteRigTemplateById(id)` `[L1560-L1570]`
  - `exportRigTemplateToFolder()` `[L1572-L1578]`
  - `importRigTemplateText(text, filename = "Rig")` `[L1580-L1607]`
  - `applyStagePreset(presetKey)` `[L1609-L1687]`
  - `buildExportText(format)` `[L1689-L1726]`
  - `importProjectJson(rawText)` `[L1728-L1791]`
  - `applyPosPalette(pal, forceAllBeams = false)` `[L1793-L1866]`
  - `applyColPalette(pal)` `[L1868-L1937]`
  - `renderPalettes()` `[L1939-L1985]`
  - `renderRigPlot2D()` `[L1988-L2115]`

### `www/js/11-artnet-dmx.js` (2597 baris)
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
  - `computeBlindFrozenFixtureEff(i, fBase, held)` `[L253-L316]`
  - `resolveStagePreviewFixtureOutput(i, f, fxTime)` `[L318-L328]`
  - `captureBlindStageOutputs(tmSec, ignoreMaster = true)` `[L330-L340]`
  - `setFaderBlindMode(mode)` `[L342-L370]`
  - `setFaderBlindView(view)` `[L372-L377]`
  - `setFaderBlindFadeSec(sec)` `[L379-L383]`
  - `cycleFaderBlindFade()` `[L385-L390]`
  - `clearBlindSelectedFixtures()` `[L392-L421]`
  - `startBlindEditCueStep(btnId, stepIdx = 0)` `[L423-L532]`
  - `grabLiveToBlind()` `[L534-L555]`
  - `_restoreStateFxFromBase(baseArr)` `[L557-L570]`
  - `commitFaderBlind(fadeSecOverride = null)` `[L572-L880]`
  - `revertFaderBlind()` `[L882-L996]`
  - `toggleFaderBlind(forceState = null)` `[L998-L1060]`
  - `getArtNetPhysicalFlag(isStopResmi = false)` `[L1082-L1089]`
  - `initArtNetHeader(isStopResmi = false, univOffset = 0)` `[L1091-L1104]`
  - `buildStopResmiPayloadBase64()` `[L1107-L1124]` — GUARD: Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah men...
  - `buildFailsafeConfigPayloadBase64()` `[L1126-L1189]`
  - `sendFailsafeConfigToEsp32()` `[L1191-L1203]`
  - `uint8ToBase64(bytes)` `[L1205-L1214]`
  - `getNativeArtNetPlugin()` `[L1216-L1220]`
  - `applyDmxParkLayer()` `[L1228-L1237]` — GUARD: DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak ma...
  - `_applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs)` `[L1239-L1284]`
  - `computeLiveDmxUniverse(tmSec)` `[L1287-L1415]` — GUARD: Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind t...
  - `_dispatchArtNetFrame(nowMs, computeFresh = false)` `[L1417-L1485]`
  - `tickArtNetOutput(nowMs, computeFresh = false)` `[L1487-L1496]`
  - `flushArtNetNow()` `[L1498-L1521]`
  - `async toggleArtNetEnabled()` `[L1524-L1603]`
  - `startSilentAudioKeepAlive()` `[L1610-L1625]`
  - `stopSilentAudioKeepAlive()` `[L1627-L1632]`
  - `runBackgroundDmxStep()` `[L1634-L1653]`
  - `startBackgroundJsFallback()` `[L1655-L1676]`
  - `stopBackgroundJsFallback()` `[L1678-L1692]`
  - `async applyWakeLock(enabled)` `[L1694-L1710]`
  - `checkNativeArtNetStatus()` `[L1712-L1725]`
  - `syncArtNetUI(statusOnly = false)` `[L1727-L1784]`
  - `invalidateDmxLabelCache()` `[L1788-L1790]`
  - `buildChannelLabelMap()` `[L1792-L1813]`
  - `renderLiveDmxMonitor()` `[L1815-L1920]`
  - `openDmxParkModal(ch, lbl = "")` `[L1922-L1939]`
  - `closeDmxParkModal()` `[L1941-L1944]`
  - `applyDmxPark(ch, val)` `[L1946-L1958]`
  - `releaseDmxPark(ch)` `[L1960-L1971]`
  - `clearAllDmxParks(showMsg = true)` `[L1973-L1982]`
  - `triggerDmxUnitIdentify(fxIdx)` `[L1984-L1989]`
  - `renderDmxPatchMap()` `[L1991-L2080]`
  - `renderDipSwitchCalculator(explicitAddr = null)` `[L2082-L2139]`
  - `syncDmxProUI()` `[L2141-L2183]`
  - `base64ToUint8(b64)` `[L2197-L2202]`
  - `buildEsp32PingPayloadBase64()` `[L2204-L2207]`
  - `buildEsp32WifiCfgPayloadBase64(flags, opts = {})` `[L2209-L2249]`
  - `parseEsp32StatusPacket(bytes)` `[L2251-L2303]`
  - `fmtEsp32Uptime(sec)` `[L2305-L2313]`
  - `describeRssi(rssi)` `[L2315-L2321]`
  - `async queryEsp32Once(payloadB64, timeoutMs = 480)` `[L2323-L2364]`
  - `async pollEsp32StatusNow(manual = false)` `[L2366-L2387]`
  - `toggleEsp32Monitor()` `[L2389-L2400]`
  - `tickEsp32Monitor(nowMs)` `[L2402-L2409]`
  - `async sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32")` `[L2411-L2457]`
  - `async openEsp32OtaBrowser()` `[L2459-L2475]`
  - `syncEsp32ControlUI()` `[L2477-L2499]`
  - `renderEsp32StatusBlocks()` `[L2501-L2596]`

### `www/js/12a-ui-shell.js` (538 baris)
- **Globals (7):** `renderedFaderMode` (string), `_rigDmxSig` (string), `_rigConflictSet` (Set), `_rigOverflowSet` (Set), `faderUiDirty` (boolean), `rigUiDirty` (boolean), `_lastHoldStripSig` (string)
- **Functions (12):**
  - `switchTab(tabName)` `[L18-L89]` — 13. UI BUILDERS & SYNCHRONIZERS
  - `updateHeaderMeta()` `[L91-L102]`
  - `buildStaticUI()` `[L104-L109]`
  - `syncSelectionUI()` `[L111-L253]`
  - `syncTelemetryUI()` `[L255-L295]`
  - `syncSpeedMulUI()` `[L297-L302]`
  - `syncLiveQuickButtons()` `[L304-L315]`
  - `syncMasterBarUI()` `[L317-L362]`
  - `syncActiveHoldStatusStrip()` `[L366-L502]`
  - `updateFaderTrackFill(inp)` `[L504-L522]`
  - `updateAllFaderTracks()` `[L524-L526]`
  - `syncRigStageSummaryUI()` `[L528-L537]`

### `www/js/12b-ui-fader.js` (1128 baris)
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
  - `syncFadersAndRig()` `[L865-L1127]`

### `www/js/12c-ui-fader-pro.js` (992 baris)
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
  - `drawFaderXyPad()` `[L435-L549]` — --- 2D PAN/TILT X-Y PAD ---
  - `setupFaderXyPadEvents()` `[L551-L654]`
  - `drawFaderHsiCanvas()` `[L657-L693]` — --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
  - `applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "")` `[L695-L714]`
  - `applyKelvinPreset(kelvin)` `[L716-L730]`
  - `setupFaderHsiEvents()` `[L732-L769]`
  - `openFaderPrecisionPopover(target)` `[L772-L806]` — --- PRECISION NUMERIC POPOVER ---
  - `closeFaderPrecisionPopover()` `[L808-L811]`
  - `commitFaderPrecisionValue(rawVal, closeAfter = false)` `[L813-L859]`
  - `openCopyAttrModal()` `[L862-L881]` — --- COPY ATTRIBUTES BETWEEN FIXTURES ---
  - `closeCopyAttrModal()` `[L883-L885]`
  - `executeCopyAttributes()` `[L887-L991]`

### `www/js/12d-ui-rig-profile.js` (624 baris)
- **Functions (8):**
  - `renderProfileEditor()` `[L5-L447]` — Zaskia3D — 12d-ui-rig-profile.js: Profile Editor & Tab Rig Pro UI (Templates, 2D P/T Limiter...
  - `syncRigProUI()` `[L452-L462]` — TAB RIG PRO FINAL BUILD UI (v8.0.0 — Flip 3-in-1 · Visual 2D Limiter · Modals)
  - `renderRigTemplatesUI()` `[L464-L499]`
  - `drawPtLimiterCanvas()` `[L501-L565]`
  - `populateRigAddProfiles()` `[L567-L583]`
  - `openRigAddModal()` `[L585-L592]`
  - `openRigSwapModal()` `[L594-L609]`
  - `openRigBatchModal(defaultCalOnly = false)` `[L611-L623]`

### `www/js/12e-ui-fx-chase.js` (578 baris)
- **Globals (1):** `FX_SUBCAT_DEFS` ({ beam: Array, par: Array, strobe: Array })
- **Functions (4):**
  - `getPatternListForFxTab(typeKey, catKey)` `[L30-L46]`
  - `applySavedFxPreset(p, autoStart = false)` `[L48-L53]`
  - `syncPatternUI()` `[L55-L473]`
  - `syncChaseUI()` `[L475-L577]`

### `www/js/12f-ui-cue.js` (1100 baris)
- **Globals (1):** `cueEditSelectedStepMap` (Object {})
- **Functions (14):**
  - `syncCueBuilderTargetOptions()` `[L5-L20]` — Zaskia3D — 12f-ui-cue.js: Cue Builder, Playback Executor, MIB UI & Cue List Renderer
  - `syncCueBuilderTriggerFields()` `[L22-L26]`
  - `renderCueDraftUI()` `[L28-L48]`
  - `bindCueFlashButtonEvents(el, btnId, isTimed = false)` `[L52-L101]`
  - `bindCueTimedFlashButtonEvents(el, btnId)` `[L103-L105]`
  - `bindCueSwopButtonEvents(el, btnId)` `[L107-L156]`
  - `syncCueTempFaderUI(btnId)` `[L158-L175]`
  - `syncPlaybackExecUI()` `[L177-L213]`
  - `syncCueListRunningStates()` `[L215-L241]`
  - `syncCueMibUI(forcePopulate = false)` `[L243-L265]`
  - `renderCueList()` `[L267-L1031]`
  - `captureCurrentDynamicFxRecipe(targetStr = "all")` `[L1033-L1078]`
  - `moveCue(idx, delta)` `[L1080-L1087]`
  - `deleteCue(idx)` `[L1089-L1099]`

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

### `www/js/13-custom-board.js` (2360 baris)
- **Globals (11):** `PINNABLE_PANEL_IDS` (Array<string>), `customPickTargetDividerId` (null), `customEditSelectedId` (null), `customMoveSourceId` (null), `customItemEditModalId` (null), `CUSTOM_TILE_SIZES` (Array<{ key, label }>), `kbdRuntime` ({ nativeSupported: boolean, nativeConnected: boolean, browserFallbackConnected: boolean, deviceName: string, lastKeyActivityMs: number, learnTarget: null, pendingConflict: null, activeHeldCodes: Map, testerMounted: boolean, testerSafeBypass: boolean, ...(+4) }), `kbdBridgeInited` (boolean), `kbdWakeFlashTimer` (null), `GLOBAL_SYSTEM_SHORTCUTS` ({ ShiftLeft: string, ShiftRight: string, ControlLeft: string, ControlRight: string, AltLeft: string, AltRight: string, MetaLeft: string, MetaRight: string, OSLeft: string, OSRight: string, ...(+4) }), `KBD_TESTER_LAYOUT` (Array)
- **Functions (67):**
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
  - `syncCustomBoardActiveStates()` `[L825-L836]`
  - `resolveCustomTileSize(item)` `[L848-L851]`
  - `isCustomDividerItem(item)` `[L853-L855]`
  - `syncCustomBarFoldUI()` `[L857-L866]`
  - `resetCustomEditSelection(keepModal = false)` `[L868-L874]`
  - `resetCustomPickTarget()` `[L876-L879]`
  - `onLeaveCustomTab()` `[L881-L885]`
  - `syncCustomEditTileHighlights()` `[L887-L900]`
  - `syncCustomEditFloatingBar()` `[L902-L958]`
  - `startCustomTwoTapMove()` `[L960-L968]`
  - `cancelCustomTwoTapMove()` `[L970-L975]`
  - `moveCustomSourceToTop()` `[L977-L995]`
  - `executeCustomTwoTapMove(targetItemId)` `[L997-L1039]`
  - `deleteSelectedCustomItem()` `[L1041-L1057]`
  - `openCustomItemEditModal(itemId)` `[L1059-L1224]`
  - `saveCustomItemEditModalName()` `[L1226-L1242]`
  - `closeCustomItemEditModal(saveName = true)` `[L1244-L1251]`
  - `renderCustomBoard()` `[L1253-L1511]`
  - `ensureCustomKbdState()` `[L1535-L1540]`
  - `normalizeKbdCode(e)` `[L1542-L1559]`
  - `formatKbdShortLabel(code, rawKey = "")` `[L1561-L1583]`
  - `isPhysicalKeyboardConnected()` `[L1585-L1587]`
  - `updateKeyboardTesterConnStatus()` `[L1589-L1601]`
  - `applyNativeKeyboardState(st)` `[L1603-L1628]`
  - `async refreshCustomKeyboardStatus()` `[L1630-L1640]`
  - `initCustomKeyboardBridge()` `[L1642-L1655]`
  - `isCustomKbdIdleNow()` `[L1657-L1663]`
  - `syncCustomKbdStatusUI()` `[L1665-L1733]`
  - `getGlobalSystemShortcutConflict(code, ev = null)` `[L1752-L1765]`
  - `getLearnTargetItem(tgt)` `[L1767-L1772]`
  - `findCustomKeyConflict(code, tgt)` `[L1774-L1807]`
  - `syncCustomKbdMapModalUI()` `[L1809-L1872]`
  - `startKbdLearn(targetObj)` `[L1874-L1888]`
  - `cancelKbdLearn()` `[L1890-L1897]`
  - `clearCurrentLearnTargetKey()` `[L1899-L1931]`
  - `commitKbdLearnKey(code, shortLabel, takeoverConflict = null)` `[L1933-L2002]`
  - `confirmKbdConflictTakeover()` `[L2004-L2008]`
  - `handleKbdLearnKey(code, shortLabel, ev = null)` `[L2010-L2041]`
  - `triggerCustomWakeKeyFeedback()` `[L2043-L2056]`
  - `findCustomItemByHotkey(code)` `[L2058-L2062]`
  - `setCustomTileHeldVisual(itemId, held)` `[L2064-L2068]`
  - `executeCustomPinKeyDown(code)` `[L2070-L2150]`
  - `executeCustomPinKeyUp(code)` `[L2152-L2188]`
  - `releaseAllHeldKeyboardPins()` `[L2190-L2193]`
  - `getCustomMappingLabelForCode(code)` `[L2225-L2231]`
  - `updateKeyboardTesterReadout()` `[L2233-L2238]`
  - `mountKeyboardTesterUI()` `[L2240-L2330]`
  - `unmountKeyboardTesterUI()` `[L2332-L2338]`
  - `handleKeyboardTesterEvent(e, isDown)` `[L2340-L2358]`

### `www/js/14-indikator.js` (1601 baris)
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
  - `renderIndikatorTab(force = false)` `[L367-L632]`
  - `getPriorityLayerSnapshot()` `[L634-L665]`
  - `setCustomLayerDrawerOpen(open)` `[L671-L684]`
  - `syncCustomLayerBadgeAndDrawer(force = false)` `[L686-L797]`
  - `syncRamMonitorUI()` `[L802-L810]`
  - `stopRamMonitor(silent = false)` `[L812-L816]`
  - `toggleRamMonitor()` `[L818-L827]`
  - `async pollRamStatsNow()` `[L829-L879]`
  - `bindCountdownHoldReset(btn, holdMs, onComplete)` `[L881-L925]`
  - `async performUniversalFactoryReset()` `[L927-L960]`
  - `renderAiDiagnosticCard()` `[L962-L1040]`
  - `resetAiTelemetryStats()` `[L1042-L1060]`
  - `drawIndikatorEq16(nowMs)` `[L1068-L1275]`
  - `setupIndikatorEqCanvasTouch()` `[L1277-L1327]`
  - `renderIndikatorRigSpecCard()` `[L1330-L1387]`
  - `syncIndHealthFlipUI()` `[L1393-L1409]` — 18E. TAB INDIKATOR FLIP: 🔐 IZIN APLIKASI ANDROID (CEK & MINTA 1-KETUK)
  - `renderAppPermissionsList(st)` `[L1411-L1501]`
  - `async checkAppPermissionsUI(showFeedback = false)` `[L1503-L1528]`
  - `async requestSingleAppPermission(permKey)` `[L1530-L1565]`
  - `async requestAllAppPermissions()` `[L1567-L1587]`
  - `async openNativeAppSettings()` `[L1589-L1600]`

### `www/js/15a-events-shell-live.js` (827 baris)
- **Functions (4):**
  - `bindHoldAction(btn, holdMs, onComplete, fillEl = null)` `[L9-L36]` — 16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
  - `bindEventsShell()` `[L38-L220]`
  - `bindEventsLive()` `[L222-L619]`
  - `bindEventsAi()` `[L621-L826]`

### `www/js/15b-events-custom-fader-fx.js` (980 baris)
- **Functions (3):**
  - `bindEventsCustom()` `[L6-L256]`
  - `bindEventsFader()` `[L258-L466]`
  - `bindEventsFxChase()` `[L468-L979]`

### `www/js/15c-events-cue-test-rig.js` (926 baris)
- **Functions (3):**
  - `bindEventsCue()` `[L6-L399]`
  - `bindEventsTestRaw()` `[L401-L502]`
  - `bindEventsRig()` `[L504-L925]`

### `www/js/15d-events-dmx-net-io.js` (480 baris)
- **Functions (2):**
  - `bindEventsDmx()` `[L6-L208]`
  - `bindEventsAuxAndNet()` `[L210-L479]`

### `www/js/15e-events-system-boot.js` (484 baris)
- **Globals (6):** `fpsFrames` (number), `fps3dFrames` (number), `last3dRenderMs` (number), `fpsLastTime` (number), `telemetryTick` (number), `lastAnimateErrLogMs` (number)
- **Functions (4):**
  - `bindEventsSystem()` `[L6-L284]`
  - `bindEvents()` `[L286-L299]`
  - `animateLoop(nowMs)` `[L311-L406]`
  - `window.onload()` `[L408-L483]`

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

### `www/js/18-phasers.js` (2006 baris)
- **Globals (22):** `PHASER_MAX_STEPS` (number), `PHASER_MIN_STEPS` (number), `PHASER_OPT_SNAP_LABELS` (Array<string>), `PHASER_BUILTIN_PRESETS` (Array<{ id, name, cat, target, attrs, ptMode, period, beats, ... }>), `_phaserMatricksOut` ({ phaseRank: number, phaseDenom: number, phaseNorm: number, sweepNorm: number, delayMs: number, wingIdx: number, wingFlip: boolean, panSign: number, wings: number }), `_phaserCurveOut` ({ stepIdx: number, nextIdx: number, localP: number, blend: number, snapToNext: boolean }), `_phaserEvalOut` ({ valid: boolean, dimNorm: number, panVal: number, tiltVal: number, r: number, g: number, b: number, w: number, beamColDmx: number, zoomDmx: number, ...(+4) }), `_phColABuf` (Array<number>), `_phColBBuf` (Array<number>), `_phaserTargetCaches` (Array<{ fxRef, fxLen, target, extraIds, extraLen, l2dSig, types, profIds, ... }>), `_phaserSlotListScratch` (Array<empty>), `_phaserActiveStepIdx` (number), `_phaserLastCanvasDrawMs` (number), `_PH_CURVE_SAMPLES` (number), `_phCurveDimY` (Float32Array), `_phCurveTiltY` (Float32Array), `_phCurveStepAt` (Uint8Array), `_phStepBounds` (Float32Array), `_phStepRgbKey` (Int32Array), `_phStepRgbCss` (Array<string>), `_PH_STEP_LABELS` (Array<string>), `_phSliderRefs` (Object {})
- **Functions (41):**
  - `makeDefaultPhaserStep(overrides = null)` `[L17-L32]`
  - `_phWrap01(c)` `[L265-L265]` — Wrap siklus (satuan CYCLE, bukan radian seperti phase01 di 02-patterns.js)
  - `clonePhaserStep(st)` `[L267-L282]`
  - `clonePhaserObj(src)` `[L284-L313]`
  - `makeDefaultPhaser()` `[L315-L317]`
  - `sanitizePhaserStep(raw, ptMode = "rel", fallbackIdx = 0)` `[L319-L339]`
  - `sanitizePhaserObj(raw, validGroups = null)` `[L341-L387]`
  - `invalidatePhaserTargetCaches()` `[L446-L451]`
  - `evalPhaserHermite(x, accelPct, decelPct)` `[L459-L472]` — and arrival tangent m1 (Decel). Guaranteed strictly bounded in [0, 1] with 0 overshoot!
  - `evalPhaserCurveAtPhase(phCfg, phiRaw, masterCrossPct = null, out = _phaserCurveOut)` `[L476-L540]` — Writes result into pre-allocated `out` object (0 allocations!).
  - `applyPhaserTiltOffset(f, baseTilt, tiltDeltaDmx)` `[L546-L568]`
  - `getPhaserEffectivePeriodSec(phCfg = null)` `[L574-L582]`
  - `resolvePhaserTargetIndices(phCfg = null, isLiveBase = false)` `[L584-L712]`
  - `getPhaserMatricksMap(phCfg = null, isLiveBase = false)` `[L715-L722]` — Public MAtricks helper for UI, tests, and diagnostics (delegates directly to Fase 1 evaluate...
  - `_resolvePhaserStepColorToBuf(step, isLiveBase, outBuf)` `[L728-L739]`
  - `_resolvePhaserStepBeamColDmx(step, prof, isLiveBase)` `[L741-L754]`
  - `evalPhaserForFixture(fxIdx, rank, totalCount, relTimeSec, phCfg, isLiveBase = false, out = _phaserEvalOut)` `[L757-L849]` — Evaluates Phaser for a single fixture with explicit rank & totalCount (0 allocations!).
  - `applyPhaserToOutput(i, f, prof, out, dimMul, relTimeSec, phCfg, rank, totalCount, ampM, ampC, ampD, ampO, isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false)` `[L853-L963]` — Zero-allocation: used by BOTH Layer 1 Live Phaser AND Layer 2/4.3 Cue Phaser!
  - `resolvePhaserCueSlotRank(phCfg, slotTargetSet, fxIdx, isLiveBase = false, outRankCount = _rankCountScratch)` `[L966-L979]` — Helper for Cue Slot Phaser evaluation (filters target list by slot's targetSet with 0 alloca...
  - `getAllPhaserPresets()` `[L985-L988]`
  - `findPhaserPresetById(id)` `[L990-L1000]`
  - `_recordPhaserUndoPoint()` `[L1002-L1008]`
  - `loadPhaserPresetById(presetId, autoToggleIfSame = false)` `[L1010-L1045]`
  - `createNewCustomPhaser()` `[L1047-L1068]`
  - `duplicateCurrentPhaser()` `[L1070-L1084]`
  - `saveCurrentPhaserToCustom()` `[L1086-L1106]`
  - `deleteCustomPhaserById(presetId)` `[L1108-L1128]`
  - `_syncActiveCustomPhaserInPlace()` `[L1130-L1136]`
  - `saveCurrentPhaserAsCue(pressMode = "toggle")` `[L1138-L1195]`
  - `reconcilePhaserTargetsAfterRigChange()` `[L1197-L1213]`
  - `_computePhaserCurveSamples(phCfg)` `[L1219-L1249]`
  - `drawPhaserCurveCanvas(tmSec = activeNowSec, force = false)` `[L1251-L1378]`
  - `_setPhaserSliderTrack(key, val, minVal, maxVal, outText)` `[L1386-L1395]`
  - `_bindPhaserTouchSlider(key, trackId, outId, getRange, onChangeVal)` `[L1397-L1431]`
  - `syncPhaserTargetSelectOptions()` `[L1433-L1456]`
  - `renderPhaserPresetGrid()` `[L1458-L1492]`
  - `syncPhaserStepControlsUI()` `[L1494-L1569]`
  - `_syncPhaserTimingSummaryUI()` `[L1571-L1579]`
  - `syncPhaserUI()` `[L1581-L1666]`
  - `bindPhaserUIEvents()` `[L1668-L1991]`
  - `initPhaserUI()` `[L1993-L2000]`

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

### `www/js/20-scene-master.js` (697 baris)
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
  - `computeSceneMasterFixtureEff(i, f, fxTime, nowMs)` `[L388-L574]` — ZERO-ALLOCATION 60fps Scene Master Hardware-Safe Blend + Live Safety Layer Bypass.
  - `syncSceneMasterUI()` `[L579-L639]` — SCENE MASTER UI SYNC & EVENTS (0px saat dilipat · ramah jempol layar 6 inci)
  - `bindSceneMasterUIEvents()` `[L641-L691]`
  - `initSceneMasterUI()` `[L693-L696]`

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
