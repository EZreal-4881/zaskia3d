# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (AI LIGHTWEIGHT INDEX)

> **Generated:** 2026-12-27T14:21:32.155Z | **Scanned:** 32 file JS (39,635 baris, 890 fungsi) + `index.html` (3806 baris, 1078 ID)
> **Aturan AI:** Gunakan file ini + `GEMINI.md` tanpa membaca file JS/HTML ribuan baris utuh. Tarik potongan kode lewat `node scripts/gen-contracts.js --fn <namaFungsi>` atau `node scripts/gen-contracts.js --dom <panelId>`.

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01a-state-profiles.js:L434` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L929` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L1318` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `06-live-deck.js:L1095` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
- `07-audio-mic.js:L416` — Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
- `11-artnet-dmx.js:L10` — Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
- `11-artnet-dmx.js:L970` — Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
- `11-artnet-dmx.js:L1091` — DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
- `11-artnet-dmx.js:L1150` — Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.

## 1. Skema Objek `state` Utama

Sumber terdeteksi: `01b-state-defaults.js:state [L359]`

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
```

### Sub-Skema Factory (`01b-state-defaults.js`)

```text
makeDefaultFixture() -> { type: var, profileId: profId, label: typeof, x: call:clamp(), y: number, z: call:clamp(), addr: number, mount: string, baseYaw: number, headYaw: number, invertPan: boolean, invertTilt: boolean, panRange: number, tiltRange: number, panTrim: number, tiltTrim: number, beamAngle: TYPE_META, dim: type, pan: number, tilt: number, col: wheelDefaults, r: isStrobe, g: isStrobe, b: isStrobe, w: type, strobe: number, prism: number, prot: number, prism2: number, fx: number, zoom: number, gobo: number, focus: number, ptSpeed: number, reset: number, lamp: number, ringDim: number, ringCol: number, ringFx: number, macro: number, speed: number, aux1: number, rawCh: Array<number> }
makeDefaultStage() -> { width: W, depth: D, trussH: H, deckH: number, catwalk: boolean, floorStyle: string, roofType: string, backdrop: string, backdropBri: number, wings: boolean, speakers: boolean, propMode: string, humanCount: number, showHuman: boolean, trussColor: string, trusses: call:makeDefaultTrusses(), enclosure: { enabled: boolean, pad: number, height: number }, quality3d: string, labelShowCh: boolean }
makeDefaultChase() -> { target: string, dimMode: string, waveform: string, width: number, floor: number, dirMode: string, block: number, wings: number, shuffle: boolean, shuffleSeed: number, colMode: string, colA: string, colB: string, colC: string, colD: string, useRecipeA: boolean, useRecipeB: boolean, period: number, beats: number }
makeDefaultPalettes() -> { pos: Array<{ id, name, preset }>, col: Array<{ id, name, col, rgbw }> }
makeDefaultAiTuning() -> { dropBassMin: number, dropRatio: number, calmRelease: number, phaseLockSec: number, patternLockSec: number, standbySec: number, mcHoldSec: number, speedScale: number, sizeScale: number, crossfadeMs: number, slowBalladOverride: boolean, fatigueAutoRest: boolean }
makeDefaultMibCfg() -> { enabled: boolean, scope: string, mode: string, timeMode: string, fixedSec: number, shutterPadMs: number, includeOptics: boolean }
makeDefaultMatricks() -> { delaySweepSec: number, wings: number, dirMode: string, block: number, group: number, shuffle: boolean, shuffleSeed: number }
makeDefaultColorRecipes() -> { colA: string, colB: string, presetKey: string }
makeDefaultLayout2d() -> { proj: string, order: Array<empty>, manualPos: Object {} }
```

## 2. Kontrak DOM, Native Android, ESP32 & Storage

- **localStorage Keys (11):** `STORAGE_KEY="previs3d"`, `THEME_KEY="previs3d_theme"`, `ACCENT_KEY="zaskia3d_accent"`, `GEMINI_KEY_STORAGE="zaskia3d_gemini_key"`, `OPENROUTER_KEY_STORAGE="zaskia3d_openrouter_key"`, `GEMINI_MODELS_CACHE_KEY="zaskia3d_gemini_models_cache"`, `OPENROUTER_MODELS_CACHE_KEY="zaskia3d_openrouter_models_cache"`, `CARD_COLLAPSE_KEY="zaskia3d_cards_v65"`, `ENCY_FAV_KEY="zaskia3d_ency_favs"`, `ENCY_COLLAPSE_KEY="zaskia3d_ency_collapsed"`, `ENCY_SPLIT_KEY="zaskia3d_ency_list_mode"`
- **Android Native `window.Capacitor.Plugins.ArtNet` (`android-overlay/ArtNetPlugin.java`, 18 methods):** `getKeyboardStatus`, `getStatus`, `startBackground`, `requestNotifPermission`, `stopBackground`, `sendRaw`, `queryEsp32`, `openExternalUrl`, `send`, `setWakeLock`, `requestMicPermission`, `checkAppPermissions`, `requestAppPermission`, `openAppSettings`, `saveFile`, `listFiles`, `readFile`, `getMemoryStats`
- **ESP32 UDP 6454 (`esp32_artnet_node/esp32_artnet_node.ino`, 1128 baris):** Headers `Z3DSTAT1`, `Z3DPING!`, `Z3DWIFIC`, `Z3DFSCFG`
- **Peta Seksi `www/index.html` (3806 baris, 1078 ID — gunakan `--dom <nama>` untuk cek ID detail):**
  - `#header-viewport` `[L1-L142]` (62 ID)
  - `#stage3DOverlayHost` `[L143-L277]` (43 ID)
  - `#panel-custom` `[L278-L382]` (42 ID)
  - `#panel-ai` `[L383-L731]` (92 ID)
  - `#panel-live` `[L732-L1133]` (110 ID)
  - `#panel-indikator` `[L1134-L1472]` (108 ID)
  - `#panel-ctrl` `[L1473-L1634]` (47 ID)
  - `#panel-fx` `[L1635-L2169]` (157 ID)
  - `#panel-cue` `[L2170-L2494]` (81 ID)
  - `#panel-test` `[L2495-L2553]` (15 ID)
  - `#panel-rig` `[L2554-L2832]` (70 ID)
  - `#panel-dmx` `[L2833-L3280]` (101 ID)
  - `#toastHost` `[L3281-L3283]` (1 ID)
  - `#plotModal` `[L3284-L3302]` (4 ID)
  - `#mixerGuideModal` `[L3303-L3376]` (19 ID)
  - `#encyOverlay` `[L3377-L3462]` (38 ID)
  - `#faderPrecModal` `[L3463-L3492]` (6 ID)
  - `#copyAttrModal` `[L3493-L3523]` (11 ID)
  - `#rigAddModal` `[L3524-L3563]` (8 ID)
  - `#rigSwapModal` `[L3564-L3594]` (6 ID)
  - `#rigBatchModal` `[L3595-L3628]` (9 ID)
  - `#dmxParkModal` `[L3629-L3679]` (20 ID)
  - `#customItemEditModal` `[L3680-L3720]` (15 ID)
  - `#customKbdMapModal` `[L3721-L3806]` (13 ID)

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

### `www/js/01b-state-defaults.js` (439 baris)
- **Globals (2):** `_initProfBank` (call:makeDefaultProfileBank()), `state` (lihat Bagian 1)
- **Functions (16):**
  - `makeDefaultFixture(i, overrides = {})` `[L8-L67]` — 3. APPLICATION STATE & DATA SANITIZATION (V1, V2, V3 & ZASKIA3D V4)
  - `makeFixtureState(f)` `[L69-L98]`
  - `makeDefaultChase()` `[L100-L122]`
  - `makeDefaultMatricks()` `[L124-L134]`
  - `makeDefaultColorRecipes()` `[L136-L142]`
  - `makeDefaultLayout2d()` `[L144-L150]`
  - `normalizeRecipeColSlot(v)` `[L152-L154]`
  - `normalizeStepRecipeColSlot(v)` `[L156-L158]`
  - `makeDefaultPalettes()` `[L160-L175]`
  - `makeDefaultTrusses(W = 10, D = 8, H = 5.5, templateKey = "box4")` `[L177-L247]`
  - `sanitizeTrussItem(raw, idx = 0)` `[L249-L264]`
  - `makeDefaultStage(overrides = {})` `[L266-L291]`
  - `sanitizeStageData(rawSt)` `[L293-L331]`
  - `makeDefaultEq16Gains()` `[L333-L335]`
  - `makeDefaultAiTuning()` `[L337-L352]`
  - `makeDefaultMibCfg()` `[L354-L356]`

### `www/js/01c-state-runtime.js` (999 baris)
- **Globals (161):** `sel` (Set), `blackout` (boolean), `masterDim` (number), `aimMode` (boolean), `activeTab` (string), `activeProfTab` (string), `activeProfEditId` (string), `patTargets` (null), `parPatActive` (boolean), `parPatTargets` (null), `strobePatActive` (boolean), `strobePatTargets` (null), `fxActiveTab` (string), `fxSubCat` ({ beam: string, par: string, strobe: string }), `chaseRunning` (boolean), `phaserRunning` (boolean), `phaserTargets` (null), `fxSoftEnv` ({ beam: number, par: number, strobe: number, chase: number, phaser: number }), `fxStopping` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean }), `fxOneShot` ({ beam: null, par: null, strobe: null, phaser: null }), `fxKindOriginSec` ({ par: number, strobe: number, chase: number, phaser: number, chaseByType: { beam, par, strobe }, phaserByType: { beam, par, strobe } }), `activeComboFx` (null), `activeSingleFx` ({ beam: null, par: null, strobe: null, chase: null, phaser: null }), `fxOverlayCueSlots` ({ beam: null, par: null, strobe: null, chase: null, phaser: null }), `fxPendingRestore` ({ beam: null, par: null, strobe: null, chase: null, phaser: null }), `fxLast2dDrawMs` (number), `liveLocked` (boolean), `cueSubTab` (string), `mibSettingsDirty` (boolean), `matricksBounceFlip` (boolean), `liveMatricksPaneOpen` (boolean), `liveRecipePaneOpen` (boolean), `liveRecipeEditSlot` (string), `layout2dActive` (boolean), `layout2dMoveMode` (boolean), `parkMibState` ({ active: boolean, t0Ms: number, padMs: number, holdPtByFx: Object {} }), `pause3D` (boolean), `stageMode` (string), `monitorAutoOrbit` (boolean), `monitorLabelsOn` (boolean), `monitorCleanView` (boolean), `edit3dTab` (string), `edit3dDrawerFolded` (boolean), `edit3dSelectedTrussIdx` (number), `edit3dWorklight` (boolean), `edit3dSnap` (boolean), `edit3dBackupSnapshot` (null), `fxSpeedMul` (number), `masterSpeedCross` ({ speedMul: number, crossPct: null, targets: { beam, par, strobe } }), `subSpeedDrawerTab` (null), `fxFrozen` (boolean), `fxPhaseBaseSec` (number), `fxFrozenAtSec` (number), `fxAccumSec` (number), `fxTypeAccumSec` ({ beam: number, par: number, strobe: number, all: number }), `fxClockLastSec` (number), `fxLastAppliedBpm` (number), `fxLastAppliedBpmSync` (boolean), `faderHighlight` (boolean), `faderBlind` (boolean), `faderBlindMode` (string), `faderBlindView` (string), `faderBlindFadeSec` (number), `faderRelMode` (boolean), `faderFanMode` (string), `faderViewMode` (string), `faderAttrBank` (string), `faderDeckTab` (string), `faderColorSub` (string), `faderXyFine` (boolean), `faderDragSnap` (null), `faderPrecTarget` (null), `rigCalTest` ({ active: boolean, mode: string }), `testRaw` ({ active: boolean, targetMode: string, scanFootprint: number, customScanMode: boolean, mappedOffs: Object {}, customNames: Object {}, customBo: Object {}, customBoManual: Object {}, mappedSampleSig: string, values: Array<number> }), `flashState` ({ blinder: boolean, strobe: boolean, beamhit: boolean }), `flashHoldUntilMs` ({ blinder: number, strobe: number, beamhit: number }), `smoothTrans` (null), `safeCmdOverride` ({ active: boolean, key: string, value: number, untilMs: number, label: string }), `autoBusk` ({ active: boolean, mood: string, beats: number, lastStepMs: number, stepIdx: number }), `liveImpact` ({ bohold: boolean, buildup: boolean, drophit: boolean }), `liveImpactHoldUntilMs` ({ bohold: number, buildup: number, drophit: number }), `liveImpactStartMs` ({ bohold: number, buildup: number, drophit: number }), `liveOverride` ({ look: null, lookT0Sec: number, color: null, optics: { gobo, prism, spin, frost, strobe } }), `liveBuskBlend` (null), `groupSubDim` ({ beam: number, par: number, strobe: number }), `liveDeckTab` (string), `liveColorSub` (string), `liveAutoTab` (string), `lookRecMode` (boolean), `dmxPark` (Object {}), `dmxParkEditCh` (number), `dmxIdentify` ({ active: boolean, fxIdx: number, untilMs: number }), `dmxPatchSelectedFx` (number), `dmxNetTab` (string), `dmxPatchTab` (string), `dmxProfTab` (string), `dmxMonUniv` (number), `dmxMonShowLabels` (boolean), `indHealthTab` (string), `appPermsCache` (null), `rigEditTab` (string), `cueRunner` (null), `cueSlots` (Array<empty>), `cueReleaseTransitions` (Array<empty>), `mixerPreviewSnap` (null), `cueViewEditMode` (boolean), `cueDraftSteps` (Array<empty>), `lastTimecodeSec` (number), `ATTR_BIT_DIM` (number), `ATTR_BIT_POS` (number), `ATTR_BIT_COL` (number), `ATTR_BIT_BEAM` (number), `ATTR_BIT_FX` (number), `ATTR_BIT_ALL` (number), `STOMP_BIT_MOTION` (number), `STOMP_BIT_COLOR` (number), `STOMP_BIT_DIM` (number), `STOMP_BIT_ALL` (number), `CUE_PRIORITY_RANK` ({ ltp: number, htp: number, high: number, super: number }), `cueSlotSeqCounter` (number), `cueTempValues` (Object {}), `playbackAttrFilterBits` (ATTR_BIT_ALL), `playbackStompBits` (number), `cueExecToolsOpen` (boolean), `customPickMode` (boolean), `customEditMode` (boolean), `GEMINI_KEY_STORAGE` (string), `OPENROUTER_KEY_STORAGE` (string), `GEMINI_MODELS_CACHE_KEY` (string), `OPENROUTER_MODELS_CACHE_KEY` (string), `appPlayerAudioBridge` ({ ctx: null, src: null, gainNode: null, eqFilters: null, analyser: null, connected: boolean }), `aiDir` ({ active: boolean, isAppPlayer: boolean, isPhoneSpeaker: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, freqBuf: null, timeBuf: null, ...(+77) }), `micBeat` ({ active: boolean, action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean, lastTriggerMs: number, ...(+15) }), `autoShowPlaying` (boolean), `autoShowActiveSegIdx` (number), `audioDecodedFile` (null), `undoStack` (Array<empty>), `redoStack` (Array<empty>), `MAX_UNDO` (number), `audioEl` (null), `audioObjectUrl` (null), `play` (null), `lastCueIdx` (number), `dmxTxtCache` (string), `tapTimes` (Array<empty>), `lastUiTick` (number), `lastDmxSignature` (string), `activeNowMs` (number), `activeNowSec` (number), `prevFrameSec` (number), `motorState` (Array<empty>), `_fxIdxCache` ({ fxRef: null, len: number, types: Array<empty>, xs: Array<empty>, beam: Array<empty>, par: Array<empty>, strobe: Array<empty> }), `CARD_COLLAPSE_KEY` (string), `lastBeamNudgeFireMs` (number), `artNetLastOkMs` (number), `artNetFailCount` (number), `batteryLevelPct` (null), `batteryCharging` (boolean), `systemEventLogs` (Array<empty>), `esp32Monitor` ({ enabled: boolean, busy: boolean, lastPollMs: number, lastReplyMs: number, lastErr: string, rttMs: number, status: null }), `aiTelemetry` ({ lastStatus: string, lastProvider: string, lastModel: string, lastFeature: string, lastLatencyMs: number, totalLatencyMs: number, latencyCount: number, okCount: number, failCount: number, fallbackCount: number, ...(+5) })
- **Functions (39):**
  - `normalizeCuePriority(v)` `[L175-L177]`
  - `getCuePriorityRank(v)` `[L178-L180]`
  - `normalizeCuePressMode(v)` `[L181-L183]`
  - `normalizeCueStompMode(v)` `[L184-L186]`
  - `stompModeToBits(mode)` `[L187-L194]`
  - `attrMaskObjToBits(mk)` `[L195-L204]`
  - `attrBitsToMaskObj(bits)` `[L205-L214]`
  - `resolveEffectiveAttrBits(mk, filterBits = ATTR_BIT_ALL)` `[L215-L217]`
  - `formatAttrBitsShort(bits)` `[L218-L229]`
  - `formatStompBitsShort(bits)` `[L230-L239]`
  - `isFlashActive(key)` `[L397-L399]`
  - `isLiveImpactActive(key)` `[L401-L403]`
  - `isMasterTargetTypeEnabled(typeKey)` `[L405-L411]`
  - `isMasterTargetAllEnabled()` `[L413-L416]`
  - `getMasterSpeedMul()` `[L418-L420]`
  - `getMasterSpeedForType(typeKey)` `[L422-L424]`
  - `getMasterCrossPct()` `[L426-L429]`
  - `getMasterCrossForType(typeKey)` `[L431-L433]`
  - `speedMulToSliderPos(mul)` `[L435-L438]`
  - `sliderPosToSpeedMul(pos)` `[L440-L444]`
  - `getMasterSpeedForTargetIndices(indices)` `[L446-L453]`
  - `getFxRelativeTimeSec(fxTime, originSec)` `[L455-L459]`
  - `resetFxPhaseToBeat1(nowSec = activeNowSec)` `[L461-L499]`
  - `nudgeFxPhaseSec(deltaFxSec)` `[L501-L534]`
  - `getFxTimeSec(tmSec)` `[L536-L592]`
  - `getFxTimeSecForType(tmSec, typeKey)` `[L594-L600]`
  - `getActiveIdx()` `[L602-L606]`
  - `snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false)` `[L608-L697]`
  - `captureUndoSnapshot(fxOverride = null, extraOverrides = null)` `[L702-L741]` — UNDO / REDO ENGINE
  - `pushUndo(forceMain = false, fxOverride = null, extraOverrides = null)` `[L743-L754]`
  - `restoreUndoSnapshot(jsonStr)` `[L756-L860]`
  - `doUndo()` `[L862-L871]`
  - `doRedo()` `[L873-L882]`
  - `syncUndoButtons()` `[L884-L890]`
  - `_ensureFxIdxCache()` `[L901-L938]`
  - `getBeamIndicesSorted()` `[L940-L940]`
  - `getParIndicesSorted()` `[L941-L941]`
  - `getStrobeIndicesSorted()` `[L942-L942]`
  - `pushSystemLog(msg, level = "", code = "")` `[L953-L970]`

### `www/js/01d-state-sanitizer.js` (992 baris)
- **Globals (3):** `persistTimer` (null), `persistPending` (boolean), `isFactoryResetting` (boolean)
- **Functions (6):**
  - `sanitizeFixture(raw, i, maxCh, stage)` `[L5-L72]` — Zaskia3D — 01d-state-sanitizer.js: Legacy/v13 Project Data Sanitizer, Fixture/Profile Migrat...
  - `sanitizeProfiles(rawProf, legacyOffs)` `[L74-L126]`
  - `sanitizeProjectData(d)` `[L128-L929]`
  - `loadLocalStorage()` `[L931-L939]`
  - `flushPersistNow()` `[L944-L980]`
  - `persist(immediate = false)` `[L981-L991]`

### `www/js/02-patterns.js` (2399 baris)
- **Globals (18):** `PATTERNS_DEF` ({ ballyhoo: Array<string>, crowdscan: Array<string>, skysearch: Array<string>, fansweep: Array<string>, crossx: Array<string>, tiltwave: Array<string>, vwing: Array<string>, fig8tilt: Array<string>, beatkick: Array<string>, helix: Array<string>, ...(+50) }), `BEAM_PAT_GROUPS` ({ pop: Array<string>, hype: Array<string>, slow: Array<string>, geo: Array<string> }), `PAR_PATTERNS_DEF` ({ warm_breath: { name, cat }, sunset_fade: { name, cat }, ocean_wave: { name, cat }, pastel_dream: { name, cat }, fire_flicker: { name, cat }, gold_shimmer: { name, cat }, center_pulse: { name, cat }, koplo_bounce: { name, cat }, odd_even_pun: { name, cat }, wings_in: { name, cat }, ...(+35) }), `_matricksTableCache` (Map), `_MATRICKS_CACHE_MAX` (number), `_matricksScratch` ({ phaseRank: number, phaseDenom: number, phaseNorm: number, sweepNorm: number, delayMs: number, wingIdx: number, wingFlip: boolean, panSign: number, wings: number }), `_chaseTargetCache` ({ fxRef: null, fxLen: number, target: string, grpSig: string, types: Array<empty>, profIds: Array<empty>, xs: Array<empty>, list: Array<empty> }), `_patColABuf` (Array<number>), `_patColBBuf` (Array<number>), `_parRetObj` ({ dimMul: number, r: number, g: number, b: number, w: number }), `_strRetObj` ({ dimMul: number, r: number, g: number, b: number, w: number, strobe: number, macro: number }), `_chaseRgbBuf` (Array<number>), `_chaseRgbwOut` (Array<number>), `_chaseRetObj` ({ dimMul: number, rgbw: null, beamCol: null }), `STROBE_PATTERNS_DEF` ({ drop_mgun: { name, cat }, buildup_rise: { name, cat }, oddeven_can: { name, cat }, qbeat_hit: { name, cat }, sync_koplo: { name, cat }, halfbar_stut: { name, cat }, heartbeat2: { name, cat }, wings_out: { name, cat }, wings_in: { name, cat }, bolt_lr: { name, cat }, ...(+35) }), `_inSavedFxTransition` (boolean), `FX_STATE_KEY_MAP` ({ beam: string, par: string, strobe: string, chase: string, phaser: string }), `fxLast2dStaticSig` (string)
- **Functions (54):**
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
  - `getActiveDelaySweepSec()` `[L407-L413]`
  - `getActiveSweepMatricksCfg(consumeBounce = false)` `[L415-L433]`
  - `fillMatricksDelaysByFixture(fixtureIndices, cfg = null, outDelaysArr = null, opts = null)` `[L435-L499]`
  - `computeDirectedCyclePos(rawCycles, dirMode, revFallback = false)` `[L501-L509]`
  - `applyColorPatternWaveMod(dimMul, cyc, spreadOff, cfg, typeKey = null)` `[L511-L526]`
  - `evalParPatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false)` `[L536-L861]`
  - `getStrobeEffectivePeriodSec(cfg = null)` `[L920-L927]`
  - `evalStrobePatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null, isLiveBase = false)` `[L930-L1218]` — GUARD: Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola w...
  - `getEffectivePeriodSec()` `[L1224-L1230]` — 4. KINEMATICS, 40 PATTERNS, FIXED CHASE (BEAM/PAR/STROBE) & STROBE MOD
  - `hexToRgb(hex)` `[L1232-L1236]`
  - `hslToRgb255(h, s, l)` `[L1238-L1251]`
  - `getChasePeriodSec()` `[L1253-L1259]`
  - `tpUsesPerUnitSpread(tp)` `[L1261-L1263]`
  - `resolvePatternTargetsForType(typeKey, targetMode = "all", isLiveBase = false)` `[L1265-L1288]`
  - `getParPatternTargetIndices(isLiveBase = false)` `[L1290-L1292]`
  - `getStrobePatternTargetIndices(isLiveBase = false)` `[L1294-L1296]`
  - `evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec)` `[L1298-L1300]`
  - `getChaseTargetIndices(isLiveBase = false)` `[L1305-L1326]` — FIXED: Chase sekarang mendukung Beam Saja, Semua Lampu, Par+Strobe, Par Saja, dan Strobe Saja!
  - `evalChaseWavePulse(dist01, widthNorm, waveform)` `[L1328-L1335]`
  - `evalChaseForFixture(fxIdx, tmSec, forceActive = false, isLiveBase = false)` `[L1337-L1340]`
  - `strobeMod(val, tmSec, idx)` `[L1342-L1355]`
  - `fillBaseQuaternion(f, outQuat, tmpQuat)` `[L1357-L1364]`
  - `aimFixtureAtPoint(f, tx, ty, tz)` `[L1366-L1490]`
  - `evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg)` `[L1492-L1541]`
  - `_getChaseTargetListCached(targetStr, isLiveBase = false)` `[L1543-L1598]`
  - `evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false, isLiveBase = false)` `[L1600-L1720]`
  - `isFxKindActiveNow(kind)` `[L1728-L1735]`
  - `isFxKindRenderedNow(kind)` `[L1737-L1744]`
  - `captureCueOverlayForKind(kind)` `[L1746-L1752]`
  - `clearActiveComboIfConflicts(kind)` `[L1754-L1759]`
  - `isSavedFxPresetActive(patId)` `[L1761-L1783]`
  - `captureFullFxSnapshot()` `[L1785-L1803]`
  - `captureSingleFxSnapshot(fk)` `[L1805-L1811]`
  - `applyOrDeferCfgRestore(kind, cfgObj, willRun)` `[L1813-L1823]`
  - `restoreFullFxSnapshot(snap, skipKinds = null)` `[L1825-L1854]`
  - `toggleSavedFxPreset(p, autoStart = true)` `[L1856-L2043]`
  - `requestFxStart(kind, isOneShot = false, originSecOverride = null)` `[L2045-L2113]`
  - `requestFxStop(kind, instant = false)` `[L2115-L2155]`
  - `stopAllFxAndChase(instant = false)` `[L2157-L2175]`
  - `tickFxEnvelopesAndOneShot(tmSec, dtSec)` `[L2177-L2237]`
  - `drawFxMiniPath2D(tmSec)` `[L2240-L2349]`
  - `computeFanAlignFactor(mode, rank, totalCount)` `[L2355-L2365]` — 4C. TAB FADER PRO HELPERS: FAN/ALIGN FACTOR & FLIP HEAD 180° KINEMATICS (v7.7.0)
  - `flipBeamHead180(f)` `[L2367-L2398]`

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

### `www/js/04-dmx-layers.js` (1942 baris)
- **Globals (13):** `_effFrameMs` (number), `_effFrameFxTime` (number), `_effFrameCache` (Array<empty>), `_fxCrossBuf` (Array<empty>), `_fxLayerMeta` ({ hit: boolean, refPeriod: number }), `_kindMaskScratch` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean, phaser: boolean }), `lastDmxTableSignature` (string), `_aimScratch` ({ type: string, x: number, y: number, z: number, mount: string, baseYaw: number, headYaw: number, panRange: number, tiltRange: number, pan: number, ...(+1) }), `_normCueBuf` (Array<empty>), `_superCueBuf` (Array<empty>), `_rawChPool` (Array<empty>), `_rankCountScratch` ({ rank: number, count: number }), `_mibFlagScratch` ({ dark: boolean })
- **Functions (27):**
  - `mapBeamDimmerDmx(rawDim, fxOrProf = null)` `[L10-L17]` — GUARD: Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 da...
  - `getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null)` `[L19-L159]`
  - `getFixtureFootprint(typeOrFx)` `[L161-L166]`
  - `analyzeDmxChannels(srcArr)` `[L168-L192]`
  - `formatDmxChShort(ch)` `[L194-L200]`
  - `autoPatchDmx(mode = "block16")` `[L202-L258]`
  - `resetFxCrossSmoother(fxIdx = -1)` `[L267-L281]`
  - `_resolveTypeFxTime(fxTime, typeKey)` `[L283-L290]`
  - `applyFxCrossSmootherForFixture(i, f, out, dimMul, refPeriodSec, allowSmooth)` `[L292-L365]`
  - `invalidateEffFrameCache()` `[L367-L370]`
  - `markDmxDirty()` `[L372-L378]`
  - `renderDMX(force = false, needTxtOnly = false, skipPatchMap = false)` `[L381-L511]`
  - `calcAimScratch(f, tx, ty, tz)` `[L522-L536]`
  - `evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime, mScale = 1, cScale = 1, dScale = 1)` `[L538-L646]`
  - `evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime)` `[L648-L650]`
  - `resolveCueTargetIndices(targetStr)` `[L656-L679]` — Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
  - `getCueTargetShortLabel(targetStr)` `[L681-L697]`
  - `getSlotEffectiveAttrBits(sl)` `[L705-L709]`
  - `getSlotStompBits(sl)` `[L711-L714]`
  - `_compareSlotPriorityOrder(a, b)` `[L716-L724]`
  - `_insertSlotSorted(buf, sl)` `[L726-L734]`
  - `_getFilteredRankCount(sortedArr, targetSet, fxIdx, skipRaw, isLiveBase = false)` `[L736-L782]`
  - `findActiveCueSlotForFixture(fxIdx)` `[L784-L793]`
  - `getActiveCueSlotsForFixture(fxIdx)` `[L795-L802]`
  - `applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, kindMask, mScale = 1, cScale = 1, dScale = 1, isLiveBase = false)` `[L804-L983]`
  - `_applyCueSlotToOutput(i, f, prof, hasRawOrCustom, fxTime, out, dimMul, sl, mScale, cScale, dScale, ovBeam, ovPar, ovStrobe, ovChase, mibOutFlag, isLiveBase = false, isBlindPreview = false, ovPhaser = false)` `[L987-L1315]` — Zero-allocation di loop DMX 60fps
  - `computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster = false, skipBuskBlend = false, ignoreTempLayers = false, blindModeOpt = null)` `[L1319-L1940]` — GUARD: 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib...

### `www/js/05-cue-engine.js` (2331 baris)
- **Globals (4):** `_momentaryTouchReleaseSet` (Set), `lastCueBarSig` (string), `mixerGuide` ({ open: boolean, sourceButtons: Array<empty>, isExternalImport: boolean, selectedIdx: number, stepIdx: number, format: string, hideZero: boolean, deltaOnly: boolean, preview3d: boolean, bakedStepsOverride: null, ...(+1) }), `editStepPreviewKey` (string)
- **Functions (62):**
  - `getActiveCueBank()` `[L11-L21]`
  - `findCueButtonAnywhere(btnId)` `[L23-L30]`
  - `isCueBtnRunning(btnId)` `[L32-L34]`
  - `getCueSlotByBtnId(btnId)` `[L36-L38]`
  - `syncPrimaryCueRunnerRef()` `[L40-L42]`
  - `cloneSnapStateArr(srcArr)` `[L44-L51]`
  - `isCueSlotMibEnabled(btn)` `[L53-L56]`
  - `shouldClearLookForTargets(targetIndices, isFlashOrMomentary, prio = "ltp")` `[L58-L64]`
  - `captureCurrentLiveForCueFrom(targetSet = null)` `[L66-L88]`
  - `prepareCueSlotStepMib(sl, isCueEntry = false)` `[L90-L184]`
  - `rearmCueSlotMibFromPark(sl, nowMs, parkSnap)` `[L186-L205]`
  - `_assignCueSlotSweepDelays(sl)` `[L207-L226]`
  - `queueSmoothReleaseForSlot(slot)` `[L228-L262]`
  - `syncCueRunnerBadges()` `[L264-L284]`
  - `stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true)` `[L286-L314]`
  - `stopPlayback(updateStatusMsg = true, useSmoothRelease = true)` `[L316-L343]`
  - `releaseAllMomentaryTouchAndSlots()` `[L349-L388]`
  - `startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlashOrOpts = false)` `[L390-L559]`
  - `setCueTempFader(btnId, pct, refNowMs = null)` `[L561-L581]`
  - `togglePlaybackAttrFilterBit(bit)` `[L583-L590]`
  - `resetPlaybackAttrFilter(showMsg = false)` `[L592-L596]`
  - `togglePlaybackStompMode(mode)` `[L598-L613]`
  - `clearPlaybackStomp(showMsg = false)` `[L615-L621]`
  - `toggleCueButton(btnId)` `[L623-L637]`
  - `findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false)` `[L639-L653]`
  - `findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true)` `[L655-L669]`
  - `startCueBank(startIdx = 0)` `[L671-L684]`
  - `startCue(index)` `[L687-L689]` — Kompatibilitas pemanggil lama (misal AudioSyncCue)
  - `advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false)` `[L691-L752]`
  - `advanceCueRunnerStep(nowMs, carryMs = 0)` `[L755-L758]` — Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
  - `pickPreferredCueSlotForGo(bk)` `[L760-L782]`
  - `cueGoNext()` `[L784-L833]`
  - `cueGoBack()` `[L835-L891]`
  - `toggleCuePause()` `[L893-L911]`
  - `onCueExternalBeatHit(nowMs)` `[L913-L925]`
  - `tickSingleCueSlot(sl, nowMs)` `[L927-L1260]`
  - `tickPlayback(nowMs)` `[L1263-L1293]`
  - `tickCueTimecode()` `[L1295-L1307]`
  - `transitionFixturesTo(targetsMap, orderedTargets = null)` `[L1309-L1350]`
  - `tickSmoothTransition(nowMs)` `[L1352-L1381]`
  - `buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0)` `[L1386-L1402]` — 8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
  - `applyCueTemplatePack(packKey)` `[L1404-L1458]`
  - `exportCueJson(scope = "bank", singleBtnId = null)` `[L1460-L1493]`
  - `sanitizeImportedCueButton(rawBtn, fallbackIdx = 0)` `[L1495-L1702]`
  - `parseImportedCueJson(rawText)` `[L1704-L1721]`
  - `appendImportedCueButtonsToActiveBank(buttons)` `[L1723-L1735]`
  - `getMixerGuideActiveCue()` `[L1754-L1756]`
  - `getMixerGuideSteps(btn)` `[L1758-L1764]`
  - `bakeDynamicFxForMixerPreview(btn, stepCount = 8)` `[L1766-L1862]`
  - `getEffectiveMixerCueMask(btn, isBaked = false)` `[L1864-L1875]`
  - `isChannelAllowedByCueMask(f, rowKey, mask, prof)` `[L1877-L1892]`
  - `getMixerChannelHint(f, row, stepState = null)` `[L1894-L1919]`
  - `clearEditStepPreview()` `[L1923-L1927]`
  - `toggleEditStepPreview(btnId, stepIdx)` `[L1929-L1947]`
  - `computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null)` `[L1949-L1998]`
  - `filterMixerGuideItems(items, f, stepDim, isDelta)` `[L2000-L2009]`
  - `formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false)` `[L2011-L2025]`
  - `syncMixerPreviewTo3D()` `[L2027-L2046]`
  - `openMixerGuideModal(initialBtnId = null, externalButtons = null)` `[L2048-L2078]`
  - `closeMixerGuideModal()` `[L2080-L2091]`
  - `buildMixerGuideTextExport()` `[L2093-L2154]`
  - `renderMixerGuideModal()` `[L2156-L2330]`

### `www/js/06-live-deck.js` (1132 baris)
- **Globals (2):** `LOOK_LABELS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `LOOK_DEFAULT_SUBS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string })
- **Functions (43):**
  - `hasActiveLiveOptics()` `[L28-L32]`
  - `getActiveSubDimSummary()` `[L34-L39]`
  - `captureBuskFadeFrom(targetIndices = null, opts = null)` `[L41-L84]`
  - `setLiveDelaySweepSec(sec, showFeedback = false)` `[L86-L96]`
  - `setLiveMatricksWings(wingsVal, showFeedback = false)` `[L98-L108]`
  - `toggleLiveMatricksShuffle()` `[L110-L117]`
  - `reshuffleLiveMatricks()` `[L119-L125]`
  - `cycleLiveMatricksDir()` `[L127-L134]`
  - `resetLiveMatricks(showMsg = true)` `[L136-L143]`
  - `toggleLiveMatricksPane(forceOpen = null)` `[L145-L148]`
  - `syncLiveMatricksUI()` `[L150-L221]`
  - `syncMomentaryImpactBadge()` `[L223-L235]`
  - `syncLiveDeckProUI()` `[L237-L369]`
  - `syncLiveOverrideUI()` `[L371-L419]`
  - `clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false)` `[L421-L457]`
  - `applyQuickLook(lookKey)` `[L459-L555]`
  - `resetAllCustomLooks()` `[L557-L567]`
  - `renderLiveColorGrid()` `[L569-L586]`
  - `applyLiveSingleColor(colorName)` `[L588-L608]`
  - `applyContrastPair(pairKey)` `[L610-L638]`
  - `getSplitTargetIndices()` `[L640-L657]`
  - `applyBeamColorSplit(splitMode)` `[L659-L691]`
  - `applyLiveOpticOverride(kind, val = null)` `[L694-L718]` — Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
  - `clearLiveOpticsOverride(skipSweep = false)` `[L720-L728]`
  - `releaseAllLiveOverrides()` `[L730-L745]`
  - `setGroupSubDim(type, pct)` `[L748-L752]` — Group Master / Submaster Dimmer (Non-Destruktif)
  - `resetGroupSubDims(showMsg = true)` `[L754-L760]`
  - `formatMasterSpeedLabel(mul)` `[L763-L767]` — Master Speed & Master Cross (Gaya Mixer DMX Fisik · Runtime Persisten Non-Destruktif)
  - `getMasterSpeedCrossSummary()` `[L769-L792]`
  - `syncSubSpeedDrawerUI()` `[L794-L808]`
  - `toggleSubSpeedDrawer(tabKey)` `[L810-L823]`
  - `syncMasterSpeedCrossUI()` `[L825-L879]`
  - `setMasterSpeedMul(mul)` `[L881-L890]`
  - `setMasterSpeedFromSlider(pos)` `[L892-L895]`
  - `setMasterCrossPct(pct)` `[L897-L910]`
  - `toggleMasterSpeedCrossTarget(tgtKey)` `[L912-L927]`
  - `resetMasterSpeedCross(showMsg = true)` `[L929-L940]`
  - `renderSplitColorSelects()` `[L942-L966]`
  - `syncAutoBuskUI()` `[L969-L979]` — Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
  - `triggerAutoBuskNextNow()` `[L981-L985]`
  - `tickAutoBusk(nowMs, forceNow = false)` `[L987-L1092]`
  - `triggerSafeBeamCmd(cmd)` `[L1096-L1115]` — GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak res...
  - `tickSafeCmd(nowMs)` `[L1117-L1131]`

### `www/js/07-audio-mic.js` (1187 baris)
- **Globals (8):** `micLiveStats` ({ owner: string, active: boolean, isPhoneSpeaker: boolean, ctxState: string, deviceLabel: string, volume: number, bass: number, mid: number, high: number, eqBands: Float32Array, ...(+3) }), `EQ16_EDGES_HZ` (Array<number>), `EQ16_CENTERS_HZ` (Array<number>), `EQ16_LABELS` (Array<string>), `EQ16_PRESETS` ({ flat: { label, gains }, kick: { label, gains }, cut50: { label, gains }, speaker: { label, gains } }), `micMonitor` ({ active: boolean, isAppPlayer: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, silentGain: null, freqBuf: null, timeBuf: null }), `micMonitorStarting` (boolean), `micBeatStarting` (boolean)
- **Functions (34):**
  - `fmtAudioSec(sec)` `[L6-L10]`
  - `loadAudioFile(file)` `[L12-L37]`
  - `initAudioPlayer()` `[L39-L75]`
  - `ensureAppPlayerAudioGraph()` `[L78-L115]`
  - `loadMicConfigIntoRuntime()` `[L118-L128]`
  - `saveMicConfigFromRuntime()` `[L130-L142]`
  - `updateMicFilterRouting()` `[L144-L149]`
  - `getEq16GainsArray()` `[L191-L197]`
  - `buildEq16FilterChain(ctx, inputNode)` `[L199-L214]`
  - `syncFilterChainGains(filters, ctx)` `[L216-L227]`
  - `syncAllActiveEq16Filters()` `[L229-L234]`
  - `formatEqDb(v)` `[L236-L240]`
  - `syncEq16ControlsUI()` `[L242-L265]`
  - `setEq16BandGainRealtime(bandIdx, dbVal, skipPersist = false)` `[L267-L276]`
  - `applyEq16Preset(presetKey, silent = false)` `[L278-L286]`
  - `renderEq16ControlsUI()` `[L288-L330]`
  - `extractEq16Bands(freqBuf, sr, fftSize, outArr)` `[L332-L352]`
  - `applyAudioInputGainRealtime(rawVal)` `[L354-L366]`
  - `resetMicLiveStatsIfIdle()` `[L381-L395]`
  - `acquireMicOwner(nextOwner)` `[L397-L414]`
  - `async openWebViewMicAudio(deviceId = "")` `[L417-L489]` — GUARD: Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dib...
  - `updateSpectrumToMicStats(analyser, freqBuf, timeBuf, ctx, owner, nowMs, bpmVal = 0)` `[L491-L537]`
  - `async toggleMicMonitor()` `[L540-L604]`
  - `stopMicMonitor(silent = false)` `[L606-L619]`
  - `tickMicMonitor(nowMs)` `[L621-L625]`
  - `syncIndikatorMicButtons()` `[L627-L633]`
  - `async toggleMicBeat()` `[L637-L742]`
  - `stopMicBeat(silent = false)` `[L744-L772]`
  - `syncMicBeatUI()` `[L774-L807]`
  - `tickMicBeat(nowMs)` `[L809-L940]`
  - `async analyzeLoadedAudioFile()` `[L944-L1043]` — Music Analyzer -> Auto-Generate Timeline Show (Editable Tipis-Tipis!)
  - `renderAutoShowTimeline()` `[L1045-L1123]`
  - `applyAutoShowSegment(seg)` `[L1125-L1169]`
  - `tickAutoShowPlayback()` `[L1171-L1185]`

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

### `www/js/10-rig-preset-io.js` (2018 baris)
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
  - `assignProfileToSelectedFixtures(profileId, autoConvert = true, targetIndices = null)` `[L378-L424]`
  - `applyPresetById(id)` `[L426-L428]`
  - `async saveToZaskiaFolder(subfolder, filename, content, mimeType, isBase64 = false)` `[L433-L457]` — 10. DEDICATED FOLDER STORAGE (Documents/Zaskia3D/Proyek | Preset | Denah)
  - `downloadBlob(blob, filename)` `[L459-L473]`
  - `async refreshZaskiaFolderList(subfolder, containerSel)` `[L475-L528]`
  - `guardLiveLocked(actionName = "Edit ini")` `[L533-L537]` — 11. MANUAL LIVE LOCK & ISOLATED TEST RAW 16CH MODULE
  - `setLiveLocked(locked)` `[L539-L567]`
  - `syncLiveLockUI()` `[L569-L586]`
  - `getTestTargetFixtureSample()` `[L588-L592]`
  - `getTestTargetIndices()` `[L594-L600]`
  - `getTestScanFootprint(sampleFx)` `[L602-L605]`
  - `syncTestMapperFromSample(sampleFx, force = false)` `[L607-L629]`
  - `saveLiveMappedProfileFromTest()` `[L631-L708]`
  - `syncTestRawValuesUI()` `[L711-L745]`
  - `renderTestRawUI()` `[L747-L944]`
  - `findNextFreeDmxAddr(fp, align = 1, maxCh = state.maxCh)` `[L950-L978]` — 14. RIG OPERATIONS, PALETTES, CHASE, AUDIO, 2D PLOT & EXPORT/IMPORT
  - `addFixture(cloneFromActive = false, cloneCueFromIdx = -1)` `[L980-L1049]`
  - `deleteActiveFixture()` `[L1051-L1099]`
  - `addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss")` `[L1101-L1175]`
  - `swapFixtures(idxA, idxB, mode = "addr")` `[L1177-L1198]`
  - `sortFixturesLeftToRight()` `[L1200-L1262]`
  - `autoArrangeFixtures(mode)` `[L1264-L1324]`
  - `applyBatchRigEdit(scope, opts)` `[L1326-L1379]`
  - `buildRigTemplatePayload(name)` `[L1385-L1399]`
  - `saveRigTemplateLocal()` `[L1401-L1421]`
  - `applyRigTemplateObject(tpl, sourceLabel = "")` `[L1423-L1537]`
  - `loadRigTemplateById(id)` `[L1539-L1544]`
  - `deleteRigTemplateById(id)` `[L1546-L1556]`
  - `exportRigTemplateToFolder()` `[L1558-L1564]`
  - `importRigTemplateText(text, filename = "Rig")` `[L1566-L1593]`
  - `applyStagePreset(presetKey)` `[L1595-L1670]`
  - `buildExportText(format)` `[L1672-L1709]`
  - `importProjectJson(rawText)` `[L1711-L1769]`
  - `applyPosPalette(pal, forceAllBeams = false)` `[L1771-L1809]`
  - `applyColPalette(pal)` `[L1811-L1838]`
  - `renderPalettes()` `[L1840-L1886]`
  - `renderRigPlot2D()` `[L1889-L2016]`

### `www/js/11-artnet-dmx.js` (2431 baris)
- **Globals (52):** `beamNudgeState` (Array<empty>), `dmxUniverse` (Uint8Array), `blindHoldUniverse` (Uint8Array), `artNetUnivHadData` (Array), `BLIND_FADER_KEYS` (Array<string>), `blindBaseFx` (null), `blindHoldEff` (null), `blindBaseRecipes` (null), `blindBaseLayoutOrder` (null), `blindBaseLayoutManualPos` (null), `blindBasePhaser` (null), `blindBaseCustomPhasers` (null), `blindBasePhaserRunning` (boolean), `blindBasePhaserTargets` (null), `blindBasePhaserOrigin` (number), `blindBasePhaserOriginByType` (null), `blindBasePhaserSoftEnv` (number), `blindBasePhaserOverlay` (null), `blindPrevHighlight` (boolean), `blindEnteredAtMs` (number), `blindCueTarget` (null), `blindCueBaseline` (null), `blindUndoStack` (Array<empty>), `blindRedoStack` (Array<empty>), `BLIND_FADE_PRESETS` (Array<number>), `artNetPacket` (Uint8Array), `artNetSeq` (number), `artNetLastSendMs` (number), `artNetLastFlushMs` (number), `artNetFlushPending` (boolean), `artNetSentCount` (number), `artNetPps` (number), `artNetInFlight` (boolean), `artNetLastErr` (string), `artNetNativeReady` (boolean), `artNetWifiBound` (boolean), `artNetBgRunning` (boolean), `webWakeLockSentinel` (null), `lastMonTickMs` (number), `lastDmxComputeMs` (number), `lastActiveChCount` (number), `bgFallbackTimer` (null), `lastFsCfgSendMs` (number), `artNetDropLogged` (boolean), `artNetToggling` (boolean), `bgWorker` (null), `bgWorkerUrl` (null), `silentKeepAliveCtx` (null), `lastRafNowMs` (number), `_dmxLabelMapCache` (null), `_dmxLabelMapSig` (string), `ESP32_TX_LABELS` (Array<string>)
- **Functions (75):**
  - `triggerBeamFxRefresh(indices = null, delayMs = 0)` `[L11-L25]` — GUARD: Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MC...
  - `clearBlindUndoHistory()` `[L58-L61]`
  - `captureBlindFxSnapshot()` `[L63-L76]`
  - `pushBlindUndo()` `[L78-L87]`
  - `_applyBlindUndoSnapshot(jsonStr, label)` `[L89-L130]`
  - `doBlindUndo()` `[L132-L137]`
  - `doBlindRedo()` `[L139-L144]`
  - `cloneBlindFx(f)` `[L146-L150]`
  - `resetBlindRuntimeState()` `[L152-L175]`
  - `getBlindDiffBaseline()` `[L177-L182]`
  - `isBlindFixtureDirty(i, baseList = null)` `[L184-L203]`
  - `getBlindDirtyFixtureMask()` `[L205-L213]`
  - `countBlindDirtyFixtures()` `[L215-L223]`
  - `computeBlindFrozenFixtureEff(i, fBase, held)` `[L225-L289]`
  - `resolveStagePreviewFixtureOutput(i, f, fxTime)` `[L291-L301]`
  - `captureBlindStageOutputs(tmSec, ignoreMaster = true)` `[L303-L313]`
  - `setFaderBlindMode(mode)` `[L315-L343]`
  - `setFaderBlindView(view)` `[L345-L350]`
  - `setFaderBlindFadeSec(sec)` `[L352-L356]`
  - `cycleFaderBlindFade()` `[L358-L363]`
  - `clearBlindSelectedFixtures()` `[L365-L394]`
  - `startBlindEditCueStep(btnId, stepIdx = 0)` `[L396-L492]`
  - `grabLiveToBlind()` `[L494-L515]`
  - `_restoreStateFxFromBase(baseArr)` `[L517-L530]`
  - `commitFaderBlind(fadeSecOverride = null)` `[L532-L782]`
  - `revertFaderBlind()` `[L784-L873]`
  - `toggleFaderBlind(forceState = null)` `[L875-L924]`
  - `getArtNetPhysicalFlag(isStopResmi = false)` `[L946-L953]`
  - `initArtNetHeader(isStopResmi = false, univOffset = 0)` `[L955-L968]`
  - `buildStopResmiPayloadBase64()` `[L971-L988]` — GUARD: Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah men...
  - `buildFailsafeConfigPayloadBase64()` `[L990-L1053]`
  - `sendFailsafeConfigToEsp32()` `[L1055-L1067]`
  - `uint8ToBase64(bytes)` `[L1069-L1078]`
  - `getNativeArtNetPlugin()` `[L1080-L1084]`
  - `applyDmxParkLayer()` `[L1092-L1101]` — GUARD: DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak ma...
  - `_applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs)` `[L1103-L1148]`
  - `computeLiveDmxUniverse(tmSec)` `[L1151-L1252]` — GUARD: Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind t...
  - `_dispatchArtNetFrame(nowMs, computeFresh = false)` `[L1254-L1322]`
  - `tickArtNetOutput(nowMs, computeFresh = false)` `[L1324-L1333]`
  - `flushArtNetNow()` `[L1335-L1358]`
  - `async toggleArtNetEnabled()` `[L1361-L1440]`
  - `startSilentAudioKeepAlive()` `[L1447-L1462]`
  - `stopSilentAudioKeepAlive()` `[L1464-L1469]`
  - `runBackgroundDmxStep()` `[L1471-L1490]`
  - `startBackgroundJsFallback()` `[L1492-L1513]`
  - `stopBackgroundJsFallback()` `[L1515-L1529]`
  - `async applyWakeLock(enabled)` `[L1531-L1547]`
  - `checkNativeArtNetStatus()` `[L1549-L1562]`
  - `syncArtNetUI(statusOnly = false)` `[L1564-L1621]`
  - `invalidateDmxLabelCache()` `[L1625-L1627]`
  - `buildChannelLabelMap()` `[L1629-L1650]`
  - `renderLiveDmxMonitor()` `[L1652-L1757]`
  - `openDmxParkModal(ch, lbl = "")` `[L1759-L1776]`
  - `closeDmxParkModal()` `[L1778-L1781]`
  - `applyDmxPark(ch, val)` `[L1783-L1794]`
  - `releaseDmxPark(ch)` `[L1796-L1806]`
  - `clearAllDmxParks(showMsg = true)` `[L1808-L1816]`
  - `triggerDmxUnitIdentify(fxIdx)` `[L1818-L1823]`
  - `renderDmxPatchMap()` `[L1825-L1914]`
  - `renderDipSwitchCalculator(explicitAddr = null)` `[L1916-L1973]`
  - `syncDmxProUI()` `[L1975-L2017]`
  - `base64ToUint8(b64)` `[L2031-L2036]`
  - `buildEsp32PingPayloadBase64()` `[L2038-L2041]`
  - `buildEsp32WifiCfgPayloadBase64(flags, opts = {})` `[L2043-L2083]`
  - `parseEsp32StatusPacket(bytes)` `[L2085-L2137]`
  - `fmtEsp32Uptime(sec)` `[L2139-L2147]`
  - `describeRssi(rssi)` `[L2149-L2155]`
  - `async queryEsp32Once(payloadB64, timeoutMs = 480)` `[L2157-L2198]`
  - `async pollEsp32StatusNow(manual = false)` `[L2200-L2221]`
  - `toggleEsp32Monitor()` `[L2223-L2234]`
  - `tickEsp32Monitor(nowMs)` `[L2236-L2243]`
  - `async sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32")` `[L2245-L2291]`
  - `async openEsp32OtaBrowser()` `[L2293-L2309]`
  - `syncEsp32ControlUI()` `[L2311-L2333]`
  - `renderEsp32StatusBlocks()` `[L2335-L2430]`

### `www/js/12a-ui-shell.js` (384 baris)
- **Globals (6):** `renderedFaderMode` (string), `_rigDmxSig` (string), `_rigConflictSet` (Set), `_rigOverflowSet` (Set), `faderUiDirty` (boolean), `rigUiDirty` (boolean)
- **Functions (11):**
  - `switchTab(tabName)` `[L18-L88]` — 13. UI BUILDERS & SYNCHRONIZERS
  - `updateHeaderMeta()` `[L90-L101]`
  - `buildStaticUI()` `[L103-L108]`
  - `syncSelectionUI()` `[L110-L240]`
  - `syncTelemetryUI()` `[L242-L282]`
  - `syncSpeedMulUI()` `[L284-L289]`
  - `syncLiveQuickButtons()` `[L291-L302]`
  - `syncMasterBarUI()` `[L304-L348]`
  - `updateFaderTrackFill(inp)` `[L350-L368]`
  - `updateAllFaderTracks()` `[L370-L372]`
  - `syncRigStageSummaryUI()` `[L374-L383]`

### `www/js/12b-ui-fader.js` (1103 baris)
- **Globals (1):** `FADER_MASTER_ORDER` (Array)
- **Functions (13):**
  - `renderColorSwatches()` `[L5-L44]` — Zaskia3D — 12b-ui-fader.js: Context Faders, Track Widgets, Color Swatches & Fader/Rig Sync
  - `getChannelTargetsSorted(key)` `[L74-L85]`
  - `getPrimaryFixtureForChannel(key)` `[L87-L92]`
  - `getFixtureMirrorSide(f)` `[L94-L100]`
  - `captureFaderDragBaseline(key, startSliderVal)` `[L102-L117]`
  - `applyFaderChannelValue(key, rawVal, forceAbsolute = false)` `[L119-L176]`
  - `setVerticalTrackVisual(trackEl, val)` `[L178-L189]`
  - `bindVerticalFaderTrack(trackEl, stepFine, onStart, onMove, onEnd)` `[L191-L232]`
  - `setHorizontalTrackVisual(trackEl, val, maxVal = 255)` `[L234-L247]`
  - `bindHorizontalFaderTrack(trackEl, maxVal, stepFine, onStart, onMove, onEnd, opts = null)` `[L249-L364]`
  - `getPrimaryFixtureForCustomCh(chNum)` `[L366-L380]`
  - `buildContextFaders(fxType)` `[L382-L845]`
  - `syncFadersAndRig()` `[L847-L1102]`

### `www/js/12c-ui-fader-pro.js` (704 baris)
- **Functions (17):**
  - `toggleFaderHighlight(forceState = null)` `[L9-L16]` — 13D. ZASKIA3D v7.7.0: TAB FADER PRO (HL · BLIND · STEP ‹/› · X-Y PAD ·
  - `stepFixtureSelection(delta)` `[L18-L27]`
  - `syncBlindDirtyChips()` `[L29-L37]`
  - `syncBlindBarUI()` `[L39-L120]`
  - `syncFaderProUI()` `[L122-L152]`
  - `drawFaderXyPad()` `[L155-L269]` — --- 2D PAN/TILT X-Y PAD ---
  - `setupFaderXyPadEvents()` `[L271-L366]`
  - `drawFaderHsiCanvas()` `[L369-L405]` — --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
  - `applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "")` `[L407-L426]`
  - `applyKelvinPreset(kelvin)` `[L428-L442]`
  - `setupFaderHsiEvents()` `[L444-L481]`
  - `openFaderPrecisionPopover(target)` `[L484-L518]` — --- PRECISION NUMERIC POPOVER ---
  - `closeFaderPrecisionPopover()` `[L520-L523]`
  - `commitFaderPrecisionValue(rawVal, closeAfter = false)` `[L525-L571]`
  - `openCopyAttrModal()` `[L574-L593]` — --- COPY ATTRIBUTES BETWEEN FIXTURES ---
  - `closeCopyAttrModal()` `[L595-L597]`
  - `executeCopyAttributes()` `[L599-L703]`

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

### `www/js/12f-ui-cue.js` (930 baris)
- **Globals (1):** `cueEditSelectedStepMap` (Object {})
- **Functions (13):**
  - `syncCueBuilderTargetOptions()` `[L5-L20]` — Zaskia3D — 12f-ui-cue.js: Cue Builder, Playback Executor, MIB UI & Cue List Renderer
  - `syncCueBuilderTriggerFields()` `[L22-L26]`
  - `renderCueDraftUI()` `[L28-L48]`
  - `bindCueFlashButtonEvents(el, btnId)` `[L52-L101]`
  - `bindCueSwopButtonEvents(el, btnId)` `[L103-L152]`
  - `syncCueTempFaderUI(btnId)` `[L154-L171]`
  - `syncPlaybackExecUI()` `[L173-L209]`
  - `syncCueListRunningStates()` `[L211-L237]`
  - `syncCueMibUI(forcePopulate = false)` `[L239-L261]`
  - `renderCueList()` `[L263-L876]`
  - `captureCurrentDynamicFxRecipe(targetStr = "all")` `[L878-L908]`
  - `moveCue(idx, delta)` `[L910-L917]`
  - `deleteCue(idx)` `[L919-L929]`

### `www/js/12g-ui-stage3d.js` (863 baris)
- **Globals (1):** `lastPausedStripMs` (number)
- **Functions (14):**
  - `renderPausedFixtureStrip(tmSec)` `[L12-L55]`
  - `isLandscapeEditSplit()` `[L60-L62]` — FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D
  - `syncEdit3DFoldUI()` `[L64-L75]`
  - `setStageWrapFullscreen(on, isEdit = false)` `[L77-L93]`
  - `openMonitor3D()` `[L95-L103]`
  - `openEdit3D()` `[L105-L122]`
  - `closeStage3DMode(saveEdit = true)` `[L124-L194]`
  - `mountMonitor3DOverlay()` `[L196-L255]`
  - `syncMonitor3DOverlayUI()` `[L257-L268]`
  - `mountEdit3DOverlay()` `[L273-L343]` — STUDIO EDIT 3D (TRUSS MODULAR + PANGGUNG/BATAS + PROPERTI + TATA LETAK LAMPU)
  - `syncEdit3DTabButtons()` `[L345-L349]`
  - `makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false)` `[L351-L378]`
  - `arrangeFixturesOnTruss(trussIdx, targetIndices)` `[L380-L407]`
  - `renderEdit3DDrawerBody()` `[L409-L862]`

### `www/js/13-custom-board.js` (2208 baris)
- **Globals (12):** `PINNABLE_PANEL_IDS` (Array<string>), `customPickTargetDividerId` (null), `customEditSelectedId` (null), `customMoveSourceId` (null), `customItemEditModalId` (null), `CUSTOM_TILE_COLORS` (Array<{ key, hex, label }>), `CUSTOM_TILE_SIZES` (Array<{ key, label }>), `kbdRuntime` ({ nativeSupported: boolean, nativeConnected: boolean, browserFallbackConnected: boolean, deviceName: string, lastKeyActivityMs: number, learnTarget: null, pendingConflict: null, activeHeldCodes: Map, testerMounted: boolean, testerSafeBypass: boolean, ...(+4) }), `kbdBridgeInited` (boolean), `kbdWakeFlashTimer` (null), `GLOBAL_SYSTEM_SHORTCUTS` ({ ShiftLeft: string, ShiftRight: string, ControlLeft: string, ControlRight: string, AltLeft: string, AltRight: string, MetaLeft: string, MetaRight: string, OSLeft: string, OSRight: string, ...(+4) }), `KBD_TESTER_LAYOUT` (Array)
- **Functions (67):**
  - `getActiveCustomPage()` `[L11-L21]`
  - `setCustomPickMode(on)` `[L28-L47]`
  - `getCustomColorHex(colorKey)` `[L49-L52]`
  - `getCustomDividerDisplayLabel(item, divNumber = 1)` `[L54-L57]`
  - `getCustomItemDisplayLabel(item)` `[L59-L70]`
  - `getDividerGroupInsertIndex(items, dividerId)` `[L72-L81]`
  - `renderCustomPickTargetChips()` `[L83-L133]`
  - `showPinMapToast(itemId, itemLabel, targetName)` `[L135-L160]`
  - `pinInfoToActiveCustomPage(info)` `[L162-L202]`
  - `extractPinInfoFromButton(btnEl)` `[L204-L254]`
  - `bindFastLiveTap(el, handler, opts = {})` `[L256-L317]`
  - `bindLiveImpactButtonEvents(el, impactKey)` `[L319-L363]`
  - `syncFlashBadge()` `[L365-L369]`
  - `bindFlashButtonEvents(el, flashKey)` `[L371-L414]`
  - `executeCustomPin(pinKey)` `[L416-L622]`
  - `isCustomPinToggleable(pinKey)` `[L624-L638]`
  - `isCustomPinActive(pinKey)` `[L640-L759]`
  - `resolveCustomCueExecMode(item, btn)` `[L761-L764]`
  - `syncCustomBoardActiveStates()` `[L766-L777]`
  - `resolveCustomTileSize(item)` `[L798-L801]`
  - `isCustomDividerItem(item)` `[L803-L805]`
  - `syncCustomBarFoldUI()` `[L807-L816]`
  - `resetCustomEditSelection(keepModal = false)` `[L818-L824]`
  - `resetCustomPickTarget()` `[L826-L829]`
  - `onLeaveCustomTab()` `[L831-L835]`
  - `syncCustomEditTileHighlights()` `[L837-L850]`
  - `syncCustomEditFloatingBar()` `[L852-L908]`
  - `startCustomTwoTapMove()` `[L910-L918]`
  - `cancelCustomTwoTapMove()` `[L920-L925]`
  - `moveCustomSourceToTop()` `[L927-L945]`
  - `executeCustomTwoTapMove(targetItemId)` `[L947-L989]`
  - `deleteSelectedCustomItem()` `[L991-L1007]`
  - `openCustomItemEditModal(itemId)` `[L1009-L1115]`
  - `saveCustomItemEditModalName()` `[L1117-L1133]`
  - `closeCustomItemEditModal(saveName = true)` `[L1135-L1142]`
  - `renderCustomBoard()` `[L1144-L1379]`
  - `ensureCustomKbdState()` `[L1403-L1408]`
  - `normalizeKbdCode(e)` `[L1410-L1427]`
  - `formatKbdShortLabel(code, rawKey = "")` `[L1429-L1451]`
  - `isPhysicalKeyboardConnected()` `[L1453-L1455]`
  - `updateKeyboardTesterConnStatus()` `[L1457-L1469]`
  - `applyNativeKeyboardState(st)` `[L1471-L1496]`
  - `async refreshCustomKeyboardStatus()` `[L1498-L1508]`
  - `initCustomKeyboardBridge()` `[L1510-L1523]`
  - `isCustomKbdIdleNow()` `[L1525-L1531]`
  - `syncCustomKbdStatusUI()` `[L1533-L1601]`
  - `getGlobalSystemShortcutConflict(code, ev = null)` `[L1620-L1633]`
  - `getLearnTargetItem(tgt)` `[L1635-L1640]`
  - `findCustomKeyConflict(code, tgt)` `[L1642-L1675]`
  - `syncCustomKbdMapModalUI()` `[L1677-L1740]`
  - `startKbdLearn(targetObj)` `[L1742-L1756]`
  - `cancelKbdLearn()` `[L1758-L1765]`
  - `clearCurrentLearnTargetKey()` `[L1767-L1799]`
  - `commitKbdLearnKey(code, shortLabel, takeoverConflict = null)` `[L1801-L1870]`
  - `confirmKbdConflictTakeover()` `[L1872-L1876]`
  - `handleKbdLearnKey(code, shortLabel, ev = null)` `[L1878-L1909]`
  - `triggerCustomWakeKeyFeedback()` `[L1911-L1924]`
  - `findCustomItemByHotkey(code)` `[L1926-L1930]`
  - `setCustomTileHeldVisual(itemId, held)` `[L1932-L1936]`
  - `executeCustomPinKeyDown(code)` `[L1938-L2002]`
  - `executeCustomPinKeyUp(code)` `[L2004-L2036]`
  - `releaseAllHeldKeyboardPins()` `[L2038-L2041]`
  - `getCustomMappingLabelForCode(code)` `[L2073-L2079]`
  - `updateKeyboardTesterReadout()` `[L2081-L2086]`
  - `mountKeyboardTesterUI()` `[L2088-L2178]`
  - `unmountKeyboardTesterUI()` `[L2180-L2186]`
  - `handleKeyboardTesterEvent(e, isDown)` `[L2188-L2206]`

### `www/js/14-indikator.js` (1595 baris)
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
  - `runLampConnectionDiagnostic()` `[L194-L357]`
  - `renderIndikatorTab(force = false)` `[L363-L628]`
  - `getPriorityLayerSnapshot()` `[L630-L661]`
  - `setCustomLayerDrawerOpen(open)` `[L667-L680]`
  - `syncCustomLayerBadgeAndDrawer(force = false)` `[L682-L793]`
  - `syncRamMonitorUI()` `[L798-L806]`
  - `stopRamMonitor(silent = false)` `[L808-L812]`
  - `toggleRamMonitor()` `[L814-L823]`
  - `async pollRamStatsNow()` `[L825-L875]`
  - `bindCountdownHoldReset(btn, holdMs, onComplete)` `[L877-L921]`
  - `async performUniversalFactoryReset()` `[L923-L954]`
  - `renderAiDiagnosticCard()` `[L956-L1034]`
  - `resetAiTelemetryStats()` `[L1036-L1054]`
  - `drawIndikatorEq16(nowMs)` `[L1062-L1269]`
  - `setupIndikatorEqCanvasTouch()` `[L1271-L1321]`
  - `renderIndikatorRigSpecCard()` `[L1324-L1381]`
  - `syncIndHealthFlipUI()` `[L1387-L1403]` — 18E. TAB INDIKATOR FLIP: 🔐 IZIN APLIKASI ANDROID (CEK & MINTA 1-KETUK)
  - `renderAppPermissionsList(st)` `[L1405-L1495]`
  - `async checkAppPermissionsUI(showFeedback = false)` `[L1497-L1522]`
  - `async requestSingleAppPermission(permKey)` `[L1524-L1559]`
  - `async requestAllAppPermissions()` `[L1561-L1581]`
  - `async openNativeAppSettings()` `[L1583-L1594]`

### `www/js/15a-events-shell-live.js` (725 baris)
- **Functions (4):**
  - `bindHoldAction(btn, holdMs, onComplete, fillEl = null)` `[L9-L36]` — 16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
  - `bindEventsShell()` `[L38-L217]`
  - `bindEventsLive()` `[L219-L517]`
  - `bindEventsAi()` `[L519-L724]`

### `www/js/15b-events-custom-fader-fx.js` (953 baris)
- **Functions (3):**
  - `bindEventsCustom()` `[L6-L256]`
  - `bindEventsFader()` `[L258-L442]`
  - `bindEventsFxChase()` `[L444-L952]`

### `www/js/15c-events-cue-test-rig.js` (922 baris)
- **Functions (3):**
  - `bindEventsCue()` `[L6-L396]`
  - `bindEventsTestRaw()` `[L398-L499]`
  - `bindEventsRig()` `[L501-L921]`

### `www/js/15d-events-dmx-net-io.js` (480 baris)
- **Functions (2):**
  - `bindEventsDmx()` `[L6-L208]`
  - `bindEventsAuxAndNet()` `[L210-L479]`

### `www/js/15e-events-system-boot.js` (478 baris)
- **Globals (6):** `fpsFrames` (number), `fps3dFrames` (number), `last3dRenderMs` (number), `fpsLastTime` (number), `telemetryTick` (number), `lastAnimateErrLogMs` (number)
- **Functions (4):**
  - `bindEventsSystem()` `[L6-L284]`
  - `bindEvents()` `[L286-L299]`
  - `animateLoop(nowMs)` `[L311-L405]`
  - `window.onload()` `[L407-L477]`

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

### `www/js/17-recipes-layout2d.js` (1431 baris)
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
  - `setLiveRecipeColors(nextA, nextB, opts = null)` `[L279-L320]`
  - `swapLiveRecipeColors()` `[L322-L326]`
  - `applyRecipePresetPair(presetKey)` `[L328-L334]`
  - `applyLiveRecipeOverride(mode = "A")` `[L336-L362]`
  - `getRecipeBindingSummary()` `[L364-L391]`
  - `toggleLiveRecipePane(forceOpen = null)` `[L393-L396]`
  - `renderLiveRecipeStaticGrids()` `[L398-L437]`
  - `syncLiveRecipeUI()` `[L439-L522]`
  - `getActiveLayoutOrder(isLiveBase = false)` `[L573-L578]`
  - `hasActiveLayoutOrder(isLiveBase = false)` `[L580-L583]`
  - `getLayoutOrderSignature(isLiveBase = false)` `[L585-L588]`
  - `orderFixtureIndicesByLayout(indices, isLiveBase = false)` `[L591-L611]` — Orders any fixture index list by active 2D Layout swipe order (or returns original list if n...
  - `getOrderedAllFixtureIndices(isLiveBase = false)` `[L613-L619]`
  - `invalidateLayout2dCache()` `[L621-L628]`
  - `refreshRunningFxTargetsForLayoutOrder()` `[L630-L654]`
  - `setLayout2dOrder(newOrder, opts = null)` `[L656-L689]`
  - `reverseLayout2dOrder()` `[L691-L704]`
  - `resetLayout2dOrder(showMsg = true)` `[L706-L714]`
  - `selectLayout2dQuick(kind)` `[L716-L738]`
  - `reconcileLayout2dAfterRigChange(op, payload = null)` `[L740-L790]`
  - `toggleLayout2dProjection()` `[L792-L799]`
  - `resetLayout2dManualPositions()` `[L801-L810]`
  - `cancelLayout2dGesture()` `[L812-L827]`
  - `toggleLayout2dMode(forceState = null)` `[L829-L862]`
  - `fitLayout2dCanvas()` `[L864-L880]`
  - `_computeLayout2dPositions()` `[L882-L990]`
  - `_distPtToSegSq(px, py, x1, y1, x2, y2)` `[L992-L1003]`
  - `_hitTestLayout2dSegment(x1, y1, x2, y2)` `[L1005-L1015]`
  - `_hitTestLayout2dPoint(px, py)` `[L1017-L1030]`
  - `drawLayout2D(tmSec, nowMs = 0, force = false)` `[L1032-L1253]`
  - `setupLayout2dInteractions()` `[L1255-L1387]`
  - `syncLayout2dUI()` `[L1389-L1430]`

### `www/js/18-phasers.js` (2001 baris)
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
  - `applyPhaserToOutput(i, f, prof, out, dimMul, relTimeSec, phCfg, rank, totalCount, ampM, ampC, ampD, ampO, isTemp = false, mechSnap = true, isHtp = false, isLiveBase = false)` `[L853-L958]` — Zero-allocation: used by BOTH Layer 1 Live Phaser AND Layer 2/4.3 Cue Phaser!
  - `resolvePhaserCueSlotRank(phCfg, slotTargetSet, fxIdx, isLiveBase = false, outRankCount = _rankCountScratch)` `[L961-L974]` — Helper for Cue Slot Phaser evaluation (filters target list by slot's targetSet with 0 alloca...
  - `getAllPhaserPresets()` `[L980-L983]`
  - `findPhaserPresetById(id)` `[L985-L995]`
  - `_recordPhaserUndoPoint()` `[L997-L1003]`
  - `loadPhaserPresetById(presetId, autoToggleIfSame = false)` `[L1005-L1040]`
  - `createNewCustomPhaser()` `[L1042-L1063]`
  - `duplicateCurrentPhaser()` `[L1065-L1079]`
  - `saveCurrentPhaserToCustom()` `[L1081-L1101]`
  - `deleteCustomPhaserById(presetId)` `[L1103-L1123]`
  - `_syncActiveCustomPhaserInPlace()` `[L1125-L1131]`
  - `saveCurrentPhaserAsCue(pressMode = "toggle")` `[L1133-L1190]`
  - `reconcilePhaserTargetsAfterRigChange()` `[L1192-L1208]`
  - `_computePhaserCurveSamples(phCfg)` `[L1214-L1244]`
  - `drawPhaserCurveCanvas(tmSec = activeNowSec, force = false)` `[L1246-L1373]`
  - `_setPhaserSliderTrack(key, val, minVal, maxVal, outText)` `[L1381-L1390]`
  - `_bindPhaserTouchSlider(key, trackId, outId, getRange, onChangeVal)` `[L1392-L1426]`
  - `syncPhaserTargetSelectOptions()` `[L1428-L1451]`
  - `renderPhaserPresetGrid()` `[L1453-L1487]`
  - `syncPhaserStepControlsUI()` `[L1489-L1564]`
  - `_syncPhaserTimingSummaryUI()` `[L1566-L1574]`
  - `syncPhaserUI()` `[L1576-L1661]`
  - `bindPhaserUIEvents()` `[L1663-L1986]`
  - `initPhaserUI()` `[L1988-L1995]`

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
