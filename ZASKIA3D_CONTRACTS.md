# ZASKIA3D — AUTO-GENERATED CODE CONTRACTS (AI LIGHTWEIGHT INDEX)

> **Generated:** 2026-12-26T23:17:16.178Z | **Scanned:** 17 file JS (32,399 baris, 720 fungsi) + `index.html` (3393 baris, 936 ID)
> **Aturan AI:** Gunakan file ini + `GEMINI.md` tanpa membaca file JS/HTML ribuan baris utuh. Tarik potongan kode lewat `node scripts/gen-contracts.js --fn <namaFungsi>` atau `node scripts/gen-contracts.js --dom <panelId>`.

## 0. Hardware & Safety Guards (`// GUARD:`)

- `01-state.js:L435` — Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fisik Beam tidak aus/macet.
- `02-patterns.js:L568` — Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola warna pekat.
- `04-dmx-layers.js:L9` — Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 dan >=15 wajib 255.
- `04-dmx-layers.js:L701` — 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib tembus Blackout/BO Hold.
- `06-live-deck.js:L706` — Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak reset berulang.
- `07-audio-mic.js:L416` — Matikan AEC/NS/AGC dan pertahankan silentGain->destination agar audio musik tidak dibungkam/dibekukan Android WebView.
- `11-artnet-dmx.js:L10` — Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MCU Beam tidak reset.
- `11-artnet-dmx.js:L743` — Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah menyalakan Failsafe.
- `11-artnet-dmx.js:L864` — DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak mati saat Blackout/Blind.
- `11-artnet-dmx.js:L923` — Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind tetap ditembus Blackout & Park.

## 1. Skema Objek `state` Utama

Sumber terdeteksi: `01-state.js:state [L1032]`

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
state.pp: { type: string, size: number, panSize: number, tiltSize: number, rotate: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string }
state.ppPar: { type: string, intensity: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string, colA: string, colB: string, waveform: string, width: number, floor: number }
state.ppStrobe: { type: string, intensity: number, period: number, beats: number, spread: number, rev: boolean, dirMode: string, mirror: boolean, block: number, group: number, shuffle: boolean, shuffleSeed: number, target: string, colA: string, colB: string, waveform: string, width: number, floor: number }
state.fxMaster: { sizeMul: number, softSec: number }
state.chase: call:makeDefaultChase()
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

### Sub-Skema Factory (`01-state.js`)

```text
makeDefaultFixture() -> { type: var, profileId: profId, label: typeof, x: call:clamp(), y: number, z: call:clamp(), addr: number, mount: string, baseYaw: number, headYaw: number, invertPan: boolean, invertTilt: boolean, panRange: number, tiltRange: number, panTrim: number, tiltTrim: number, beamAngle: TYPE_META, dim: type, pan: number, tilt: number, col: wheelDefaults, r: isStrobe, g: isStrobe, b: isStrobe, w: type, strobe: number, prism: number, prot: number, prism2: number, fx: number, zoom: number, gobo: number, focus: number, ptSpeed: number, reset: number, lamp: number, ringDim: number, ringCol: number, ringFx: number, macro: number, speed: number, aux1: number, rawCh: Array<number> }
makeDefaultStage() -> { width: W, depth: D, trussH: H, deckH: number, catwalk: boolean, floorStyle: string, roofType: string, backdrop: string, backdropBri: number, wings: boolean, speakers: boolean, propMode: string, humanCount: number, showHuman: boolean, trussColor: string, trusses: call:makeDefaultTrusses(), enclosure: { enabled: boolean, pad: number, height: number }, quality3d: string, labelShowCh: boolean }
makeDefaultChase() -> { target: string, dimMode: string, waveform: string, width: number, floor: number, dirMode: string, block: number, shuffle: boolean, shuffleSeed: number, colMode: string, colA: string, colB: string, colC: string, colD: string, period: number, beats: number }
makeDefaultPalettes() -> { pos: Array<{ id, name, preset }>, col: Array<{ id, name, col, rgbw }> }
makeDefaultAiTuning() -> { dropBassMin: number, dropRatio: number, calmRelease: number, phaseLockSec: number, patternLockSec: number, standbySec: number, mcHoldSec: number, speedScale: number, sizeScale: number, crossfadeMs: number, slowBalladOverride: boolean, fatigueAutoRest: boolean }
makeDefaultMibCfg() -> { enabled: boolean, scope: string, mode: string, timeMode: string, fixedSec: number, shutterPadMs: number, includeOptics: boolean }
```

## 2. Kontrak DOM, Native Android, ESP32 & Storage

- **localStorage Keys (11):** `STORAGE_KEY="previs3d"`, `THEME_KEY="previs3d_theme"`, `ACCENT_KEY="zaskia3d_accent"`, `GEMINI_KEY_STORAGE="zaskia3d_gemini_key"`, `OPENROUTER_KEY_STORAGE="zaskia3d_openrouter_key"`, `GEMINI_MODELS_CACHE_KEY="zaskia3d_gemini_models_cache"`, `OPENROUTER_MODELS_CACHE_KEY="zaskia3d_openrouter_models_cache"`, `CARD_COLLAPSE_KEY="zaskia3d_cards_v65"`, `ENCY_FAV_KEY="zaskia3d_ency_favs"`, `ENCY_COLLAPSE_KEY="zaskia3d_ency_collapsed"`, `ENCY_SPLIT_KEY="zaskia3d_ency_list_mode"`
- **Android Native `window.Capacitor.Plugins.ArtNet` (`android-overlay/ArtNetPlugin.java`, 18 methods):** `getKeyboardStatus`, `getStatus`, `startBackground`, `requestNotifPermission`, `stopBackground`, `sendRaw`, `queryEsp32`, `openExternalUrl`, `send`, `setWakeLock`, `requestMicPermission`, `checkAppPermissions`, `requestAppPermission`, `openAppSettings`, `saveFile`, `listFiles`, `readFile`, `getMemoryStats`
- **ESP32 UDP 6454 (`esp32_artnet_node/esp32_artnet_node.ino`, 1128 baris):** Headers `Z3DSTAT1`, `Z3DPING!`, `Z3DWIFIC`, `Z3DFSCFG`
- **Peta Seksi `www/index.html` (3393 baris, 936 ID — gunakan `--dom <nama>` untuk cek ID detail):**
  - `#header-viewport` `[L1-L121]` (51 ID)
  - `#stage3DOverlayHost` `[L122-L264]` (44 ID)
  - `#panel-custom` `[L265-L337]` (29 ID)
  - `#panel-ai` `[L338-L686]` (92 ID)
  - `#panel-live` `[L687-L998]` (75 ID)
  - `#panel-indikator` `[L999-L1337]` (108 ID)
  - `#panel-ctrl` `[L1338-L1499]` (47 ID)
  - `#panel-fx` `[L1500-L1815]` (83 ID)
  - `#panel-cue` `[L1816-L2089]` (73 ID)
  - `#panel-test` `[L2090-L2148]` (15 ID)
  - `#panel-rig` `[L2149-L2438]` (70 ID)
  - `#panel-dmx` `[L2439-L2886]` (101 ID)
  - `#toastHost` `[L2887-L2889]` (1 ID)
  - `#plotModal` `[L2890-L2908]` (4 ID)
  - `#mixerGuideModal` `[L2909-L2982]` (19 ID)
  - `#encyOverlay` `[L2983-L3068]` (38 ID)
  - `#faderPrecModal` `[L3069-L3098]` (6 ID)
  - `#copyAttrModal` `[L3099-L3129]` (11 ID)
  - `#rigAddModal` `[L3130-L3169]` (8 ID)
  - `#rigSwapModal` `[L3170-L3200]` (6 ID)
  - `#rigBatchModal` `[L3201-L3234]` (9 ID)
  - `#dmxParkModal` `[L3235-L3285]` (20 ID)
  - `#customItemEditModal` `[L3286-L3322]` (13 ID)
  - `#customKbdMapModal` `[L3323-L3393]` (13 ID)

## 3. Kontrak Global & Fungsi Publik per Modul JS

### `www/js/01-state.js` (2704 baris)
- **Globals (151):** `STORAGE_KEY` (string), `THEME_KEY` (string), `ACCENT_KEY` (string), `MAX_FIXTURES` (number), `MAX_TRUSSES` (number), `DEG2RAD` (number), `RAD2DEG` (number), `TYPE_META` ({ beam: { label, short, defaultAngle }, par: { label, short, defaultAngle }, strobe: { label, short, defaultAngle } }), `DEFAULT_BEAM_WHEEL` (Array<{ name, dmx, css, rgb }>), `GOBO_SLOTS` (Array<{ name, dmx }>), `BUILTIN_PRESETS` (Array<{ id, name, type, builtin, footprint, defaultAngle, useColorWheel, lockDim255, ... }>), `CHANNEL_LABELS` ({ pan: string, panFine: string, tilt: string, tiltFine: string, col: string, dim: string, strobe: string, gobo: string, prism: string, prot: string, ...(+17) }), `_initProfBank` (call:makeDefaultProfileBank()), `state` (lihat Bagian 1), `sel` (Set), `blackout` (boolean), `masterDim` (number), `aimMode` (boolean), `activeTab` (string), `activeProfTab` (string), `activeProfEditId` (string), `patTargets` (null), `parPatActive` (boolean), `parPatTargets` (null), `strobePatActive` (boolean), `strobePatTargets` (null), `fxActiveTab` (string), `fxSubCat` ({ beam: string, par: string, strobe: string }), `chaseRunning` (boolean), `fxSoftEnv` ({ beam: number, par: number, strobe: number, chase: number }), `fxStopping` ({ beam: boolean, par: boolean, strobe: boolean, chase: boolean }), `fxOneShot` ({ beam: null, par: null, strobe: null }), `fxKindOriginSec` ({ par: number, strobe: number, chase: number }), `activeComboFx` (null), `activeSingleFx` ({ beam: null, par: null, strobe: null, chase: null }), `fxOverlayCueSlots` ({ beam: null, par: null, strobe: null, chase: null }), `fxPendingRestore` ({ beam: null, par: null, strobe: null, chase: null }), `fxLast2dDrawMs` (number), `liveLocked` (boolean), `cueSubTab` (string), `mibSettingsDirty` (boolean), `parkMibState` ({ active: boolean, t0Ms: number, padMs: number, holdPtByFx: Object {} }), `pause3D` (boolean), `stageMode` (string), `monitorAutoOrbit` (boolean), `monitorLabelsOn` (boolean), `monitorCleanView` (boolean), `edit3dTab` (string), `edit3dDrawerFolded` (boolean), `edit3dSelectedTrussIdx` (number), `edit3dWorklight` (boolean), `edit3dSnap` (boolean), `edit3dBackupSnapshot` (null), `fxSpeedMul` (number), `fxFrozen` (boolean), `fxPhaseBaseSec` (number), `fxFrozenAtSec` (number), `fxAccumSec` (number), `fxClockLastSec` (number), `fxLastAppliedBpm` (number), `fxLastAppliedBpmSync` (boolean), `faderHighlight` (boolean), `faderBlind` (boolean), `faderBlindMode` (string), `faderBlindView` (string), `faderBlindFadeSec` (number), `faderRelMode` (boolean), `faderFanMode` (string), `faderViewMode` (string), `faderAttrBank` (string), `faderDeckTab` (string), `faderColorSub` (string), `faderXyFine` (boolean), `faderDragSnap` (null), `faderPrecTarget` (null), `rigCalTest` ({ active: boolean, mode: string }), `testRaw` ({ active: boolean, targetMode: string, scanFootprint: number, customScanMode: boolean, mappedOffs: Object {}, customNames: Object {}, customBo: Object {}, customBoManual: Object {}, mappedSampleSig: string, values: Array<number> }), `flashState` ({ blinder: boolean, strobe: boolean, beamhit: boolean }), `flashHoldUntilMs` ({ blinder: number, strobe: number, beamhit: number }), `smoothTrans` (null), `safeCmdOverride` ({ active: boolean, key: string, value: number, untilMs: number, label: string }), `autoBusk` ({ active: boolean, mood: string, beats: number, lastStepMs: number, stepIdx: number }), `liveImpact` ({ bohold: boolean, buildup: boolean, drophit: boolean }), `liveImpactHoldUntilMs` ({ bohold: number, buildup: number, drophit: number }), `liveImpactStartMs` ({ bohold: number, buildup: number, drophit: number }), `liveOverride` ({ look: null, lookT0Sec: number, color: null, optics: { gobo, prism, spin, frost, strobe } }), `liveBuskBlend` (null), `groupSubDim` ({ beam: number, par: number, strobe: number }), `liveDeckTab` (string), `liveColorSub` (string), `liveAutoTab` (string), `lookRecMode` (boolean), `dmxPark` (Object {}), `dmxParkEditCh` (number), `dmxIdentify` ({ active: boolean, fxIdx: number, untilMs: number }), `dmxPatchSelectedFx` (number), `dmxNetTab` (string), `dmxPatchTab` (string), `dmxProfTab` (string), `dmxMonUniv` (number), `dmxMonShowLabels` (boolean), `indHealthTab` (string), `appPermsCache` (null), `rigEditTab` (string), `cueRunner` (null), `cueSlots` (Array<empty>), `cueReleaseTransitions` (Array<empty>), `mixerPreviewSnap` (null), `cueViewEditMode` (boolean), `cueDraftSteps` (Array<empty>), `lastTimecodeSec` (number), `customPickMode` (boolean), `customEditMode` (boolean), `GEMINI_KEY_STORAGE` (string), `OPENROUTER_KEY_STORAGE` (string), `GEMINI_MODELS_CACHE_KEY` (string), `OPENROUTER_MODELS_CACHE_KEY` (string), `appPlayerAudioBridge` ({ ctx: null, src: null, gainNode: null, eqFilters: null, analyser: null, connected: boolean }), `aiDir` ({ active: boolean, isAppPlayer: boolean, isPhoneSpeaker: boolean, ctx: null, stream: null, gainNode: null, eqFilters: null, analyser: null, freqBuf: null, timeBuf: null, ...(+77) }), `micBeat` ({ active: boolean, action: string, sens: number, cooldownMs: number, divider: number, bassIso: boolean, autoGain: boolean, autoBpm: boolean, silentHold: boolean, lastTriggerMs: number, ...(+15) }), `autoShowPlaying` (boolean), `autoShowActiveSegIdx` (number), `audioDecodedFile` (null), `undoStack` (Array<empty>), `redoStack` (Array<empty>), `MAX_UNDO` (number), `audioEl` (null), `audioObjectUrl` (null), `play` (null), `lastCueIdx` (number), `dmxTxtCache` (string), `tapTimes` (Array<empty>), `lastUiTick` (number), `lastDmxSignature` (string), `activeNowMs` (number), `activeNowSec` (number), `prevFrameSec` (number), `motorState` (Array<empty>), `persistTimer` (null), `persistPending` (boolean), `isFactoryResetting` (boolean), `_fxIdxCache` ({ fxRef: null, len: number, types: Array<empty>, xs: Array<empty>, beam: Array<empty>, par: Array<empty>, strobe: Array<empty> }), `CARD_COLLAPSE_KEY` (string), `lastBeamNudgeFireMs` (number), `artNetLastOkMs` (number), `artNetFailCount` (number), `batteryLevelPct` (null), `batteryCharging` (boolean), `systemEventLogs` (Array<empty>), `esp32Monitor` ({ enabled: boolean, busy: boolean, lastPollMs: number, lastReplyMs: number, lastErr: string, rttMs: number, status: null }), `aiTelemetry` ({ lastStatus: string, lastProvider: string, lastModel: string, lastFeature: string, lastLatencyMs: number, totalLatencyMs: number, latencyCount: number, okCount: number, failCount: number, fallbackCount: number, ...(+5) })
- **Functions (79):**
  - `getBlockSizeForFootprint(fp)` `[L14-L16]`
  - `getFixtureBlockSize(f)` `[L18-L21]`
  - `getUsedBlockChannels(fxList)` `[L23-L26]`
  - `getRigCapacitySummary(fxList)` `[L28-L34]`
  - `getFixtureDisplayName(f, idx)` `[L36-L43]`
  - `makeDefaultOffsForType(type)` `[L77-L89]`
  - `makeDefaultLocateForType(type)` `[L91-L103]`
  - `shouldCustomChannelBlackout(name)` `[L199-L205]`
  - `normalizeCustomChMap(raw)` `[L207-L219]`
  - `cloneProfileObj(src)` `[L221-L265]`
  - `makeDefaultProfileBank()` `[L267-L269]`
  - `defaultProfileIdForType(type)` `[L271-L275]`
  - `resolveBeamGoboIndex(goboVal)` `[L277-L286]`
  - `makeDefaultProfiles()` `[L289-L296]` — Default Profiles: Redsun Beam 271 (Sharpy 16CH) ready out of the box!
  - `getProfileById(id, fallbackType = "beam")` `[L298-L311]`
  - `getFixtureProfile(f)` `[L313-L318]`
  - `getProfileShortName(prof)` `[L320-L324]`
  - `ensureProfileBankIntegrity()` `[L326-L351]`
  - `applyLocateToFixture(f)` `[L353-L384]`
  - `$(sel)` `[L416-L416]`
  - `$$(sel)` `[L417-L417]`
  - `clamp(v, min, max)` `[L418-L418]`
  - `safeNum(v, min, max, fallback)` `[L419-L422]`
  - `getSoftStrobeHz(logicalVal)` `[L428-L433]` — Konversi nilai Strobe logis (0 = diam/open, 1..255 = pelan..cepat)
  - `evalSoftStrobeOpen(logicalVal, nowSec = activeNowSec)` `[L436-L442]` — GUARD: Soft-strobe memotong shutter via software (1.5-11.5Hz, 45/55) agar stepper shutter fi...
  - `mapShutterDmx(typeOrFx, logicalVal, modeOverride = null, nowSec = activeNowSec)` `[L444-L465]`
  - `applyPanTiltLimiter(f, panVal, tiltVal)` `[L470-L479]` — Terapkan Pan/Tilt Limiter (Batas Area Aman) khusus Beam saat mode Live
  - `getBeamHeadYawRad(f)` `[L481-L485]`
  - `applyTiltRaiseDelta(f, tiltVal, deltaDmx)` `[L487-L494]`
  - `sanitizePtLimitObj(rawLim)` `[L496-L511]`
  - `copyToClipboard(text)` `[L513-L533]`
  - `showToast(message, type = "info", undoCb = null)` `[L535-L554]`
  - `escapeCsvCell(val)` `[L556-L560]`
  - `legacyColToRgbw(colVal)` `[L562-L577]`
  - `resolveBeamWheelSlot(colVal, profOrFx = null)` `[L579-L590]`
  - `rgbToNearestBeamWheelDmx(r, g, b, profOrFx = null)` `[L592-L603]`
  - `mapColorNameToFixtureDmx(name, profOrFx = null, fallback = 0)` `[L605-L620]`
  - `mapColorNameToRgbw(name)` `[L622-L633]`
  - `mapColorDmxBetweenProfiles(srcColDmx, srcProf, dstProf)` `[L635-L643]`
  - `applyFixtureColor(f, targetThreeColor, lightnessBoost = 0)` `[L645-L680]`
  - `fixtureColorToCss(f)` `[L682-L696]`
  - `computePhysicalDmxPanTilt(f, panLogical, tiltLogical)` `[L698-L714]`
  - `makeDefaultFixture(i, overrides = {})` `[L720-L779]` — 3. APPLICATION STATE & DATA SANITIZATION (V1, V2, V3 & ZASKIA3D V4)
  - `makeFixtureState(f)` `[L781-L810]`
  - `makeDefaultChase()` `[L812-L831]`
  - `makeDefaultPalettes()` `[L833-L848]`
  - `makeDefaultTrusses(W = 10, D = 8, H = 5.5, templateKey = "box4")` `[L850-L920]`
  - `sanitizeTrussItem(raw, idx = 0)` `[L922-L937]`
  - `makeDefaultStage(overrides = {})` `[L939-L964]`
  - `sanitizeStageData(rawSt)` `[L966-L1004]`
  - `makeDefaultEq16Gains()` `[L1006-L1008]`
  - `makeDefaultAiTuning()` `[L1010-L1025]`
  - `makeDefaultMibCfg()` `[L1027-L1029]`
  - `isFlashActive(key)` `[L1399-L1401]`
  - `isLiveImpactActive(key)` `[L1403-L1405]`
  - `getFxRelativeTimeSec(fxTime, originSec)` `[L1407-L1411]`
  - `resetFxPhaseToBeat1(nowSec = activeNowSec)` `[L1413-L1429]`
  - `nudgeFxPhaseSec(deltaFxSec)` `[L1431-L1443]`
  - `getFxTimeSec(tmSec)` `[L1445-L1481]`
  - `getActiveIdx()` `[L1483-L1487]`
  - `snapAll(includeFx = false, sampleSec = activeNowSec, overrideBeamTargets = null, overrideChase = false, overrideParFx = false, overrideStrobeFx = false)` `[L1489-L1564]`
  - `captureUndoSnapshot(fxOverride = null)` `[L1569-L1602]` — UNDO / REDO ENGINE
  - `pushUndo(forceMain = false, fxOverride = null)` `[L1604-L1615]`
  - `restoreUndoSnapshot(jsonStr)` `[L1617-L1683]`
  - `doUndo()` `[L1685-L1694]`
  - `doRedo()` `[L1696-L1705]`
  - `syncUndoButtons()` `[L1707-L1713]`
  - `sanitizeFixture(raw, i, maxCh, stage)` `[L1715-L1782]`
  - `sanitizeShutter(raw, fallback)` `[L1784-L1795]`
  - `sanitizeProfiles(rawProf, legacyOffs)` `[L1797-L1849]`
  - `sanitizeProjectData(d)` `[L1851-L2544]`
  - `loadLocalStorage()` `[L2546-L2554]`
  - `flushPersistNow()` `[L2559-L2584]`
  - `persist(immediate = false)` `[L2585-L2595]`
  - `_ensureFxIdxCache()` `[L2606-L2643]`
  - `getBeamIndicesSorted()` `[L2645-L2645]`
  - `getParIndicesSorted()` `[L2646-L2646]`
  - `getStrobeIndicesSorted()` `[L2647-L2647]`
  - `pushSystemLog(msg, level = "", code = "")` `[L2658-L2675]`

### `www/js/02-patterns.js` (1885 baris)
- **Globals (7):** `PATTERNS_DEF` ({ ballyhoo: Array<string>, crowdscan: Array<string>, skysearch: Array<string>, fansweep: Array<string>, crossx: Array<string>, tiltwave: Array<string>, vwing: Array<string>, fig8tilt: Array<string>, beatkick: Array<string>, helix: Array<string>, ...(+50) }), `BEAM_PAT_GROUPS` ({ pop: Array<string>, hype: Array<string>, slow: Array<string>, geo: Array<string> }), `PAR_PATTERNS_DEF` ({ warm_breath: { name, cat }, sunset_fade: { name, cat }, ocean_wave: { name, cat }, pastel_dream: { name, cat }, fire_flicker: { name, cat }, gold_shimmer: { name, cat }, center_pulse: { name, cat }, koplo_bounce: { name, cat }, odd_even_pun: { name, cat }, wings_in: { name, cat }, ...(+35) }), `STROBE_PATTERNS_DEF` ({ drop_mgun: { name, cat }, buildup_rise: { name, cat }, oddeven_can: { name, cat }, qbeat_hit: { name, cat }, sync_koplo: { name, cat }, halfbar_stut: { name, cat }, heartbeat2: { name, cat }, wings_out: { name, cat }, wings_in: { name, cat }, bolt_lr: { name, cat }, ...(+35) }), `_inSavedFxTransition` (boolean), `FX_STATE_KEY_MAP` ({ beam: string, par: string, strobe: string, chase: string }), `fxLast2dStaticSig` (string)
- **Functions (45):**
  - `tri(x)` `[L9-L9]` — 2. 40 MOVEMENT PATTERNS (30 ORIGINAL + 10 POPULAR CONCERT PATTERNS)
  - `hash01(k)` `[L10-L13]`
  - `phase01(p)` `[L14-L14]`
  - `lerpRgb(c1, c2, t)` `[L106-L113]` — 2B. 20 POPULAR PAR LED PATTERNS (WASH / DANGDUT-PARTY / COLOR EFFECTS)
  - `getParEffectivePeriodSec(cfg = null)` `[L169-L176]`
  - `computeMatricksRank(rank, totalCount, cfg)` `[L178-L205]`
  - `computeDirectedCyclePos(rawCycles, dirMode, revFallback = false)` `[L207-L215]`
  - `applyColorPatternWaveMod(dimMul, cyc, spreadOff, cfg)` `[L217-L230]`
  - `evalParPatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null)` `[L232-L500]`
  - `getStrobeEffectivePeriodSec(cfg = null)` `[L559-L566]`
  - `evalStrobePatternForFixture(fxIdx, rank, totalCount, tmSec, cfg = null)` `[L569-L848]` — GUARD: Wajib kunci macro:0 agar LED Bar tidak masuk auto-program pabrik, dan w:0 pada pola w...
  - `getEffectivePeriodSec()` `[L854-L860]` — 4. KINEMATICS, 40 PATTERNS, FIXED CHASE (BEAM/PAR/STROBE) & STROBE MOD
  - `hexToRgb(hex)` `[L862-L866]`
  - `hslToRgb255(h, s, l)` `[L868-L881]`
  - `getChasePeriodSec()` `[L883-L889]`
  - `tpUsesPerUnitSpread(tp)` `[L891-L893]`
  - `resolvePatternTargetsForType(typeKey, targetMode = "all")` `[L895-L917]`
  - `getParPatternTargetIndices()` `[L919-L921]`
  - `getStrobePatternTargetIndices()` `[L923-L925]`
  - `evalBeamFxForFixture(fxIdx, rank, totalCount, tmSec)` `[L927-L929]`
  - `getChaseTargetIndices()` `[L934-L954]` — FIXED: Chase sekarang mendukung Beam Saja, Semua Lampu, Par+Strobe, Par Saja, dan Strobe Saja!
  - `evalChaseWavePulse(dist01, widthNorm, waveform)` `[L956-L963]`
  - `evalChaseForFixture(fxIdx, tmSec, forceActive = false)` `[L965-L968]`
  - `strobeMod(val, tmSec, idx)` `[L970-L983]`
  - `fillBaseQuaternion(f, outQuat, tmpQuat)` `[L985-L992]`
  - `aimFixtureAtPoint(f, tx, ty, tz)` `[L994-L1118]`
  - `evalCustomPatternForFixture(fxIdx, rank, totalCount, tmSec, ppCfg)` `[L1120-L1153]`
  - `evalCustomChaseForFixture(fxIdx, tmSec, chCfg, allowMicStep = false)` `[L1155-L1261]`
  - `isFxKindActiveNow(kind)` `[L1269-L1275]`
  - `isFxKindRenderedNow(kind)` `[L1277-L1283]`
  - `captureCueOverlayForKind(kind)` `[L1285-L1291]`
  - `clearActiveComboIfConflicts(kind)` `[L1293-L1298]`
  - `isSavedFxPresetActive(patId)` `[L1300-L1322]`
  - `captureFullFxSnapshot()` `[L1324-L1342]`
  - `captureSingleFxSnapshot(fk)` `[L1344-L1350]`
  - `applyOrDeferCfgRestore(kind, cfgObj, willRun)` `[L1352-L1362]`
  - `restoreFullFxSnapshot(snap, skipKinds = null)` `[L1364-L1392]`
  - `toggleSavedFxPreset(p, autoStart = true)` `[L1394-L1566]`
  - `requestFxStart(kind, isOneShot = false, originSecOverride = null)` `[L1568-L1613]`
  - `requestFxStop(kind, instant = false)` `[L1615-L1650]`
  - `stopAllFxAndChase(instant = false)` `[L1652-L1667]`
  - `tickFxEnvelopesAndOneShot(tmSec, dtSec)` `[L1669-L1723]`
  - `drawFxMiniPath2D(tmSec)` `[L1726-L1835]`
  - `computeFanAlignFactor(mode, rank, totalCount)` `[L1841-L1851]` — 4C. TAB FADER PRO HELPERS: FAN/ALIGN FACTOR & FLIP HEAD 180° KINEMATICS (v7.7.0)
  - `flipBeamHead180(f)` `[L1853-L1884]`

### `www/js/03-stage3d.js` (1977 baris)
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
  - `fitCanvas()` `[L1669-L1678]`
  - `setCameraPreset(preset)` `[L1680-L1703]`
  - `captureStage3DPngBase64()` `[L1705-L1715]`
  - `setupCanvasInteractions()` `[L1720-L1818]` — CANVAS POINTER / TOUCH INTERACTIONS (ORBIT, PINCH ZOOM, PICK FIXTURE/TRUSS & AIM)
  - `handleStageTap(e)` `[L1820-L1976]`

### `www/js/04-dmx-layers.js` (1242 baris)
- **Globals (5):** `_effFrameMs` (number), `_effFrameFxTime` (number), `_effFrameCache` (Array<empty>), `lastDmxTableSignature` (string), `_aimScratch` ({ type: string, x: number, y: number, z: number, mount: string, baseYaw: number, headYaw: number, panRange: number, tiltRange: number, pan: number, ...(+1) })
- **Functions (18):**
  - `mapBeamDimmerDmx(rawDim, fxOrProf = null)` `[L10-L17]` — GUARD: Dimmer 255-Lock ballast discharge (Redsun 271): jika lockDim255 aktif, <15 wajib 0 da...
  - `getFixtureChannels(f, fxIdx, srcState, shutterOverrideMode = null)` `[L19-L159]`
  - `getFixtureFootprint(typeOrFx)` `[L161-L166]`
  - `analyzeDmxChannels(srcArr)` `[L168-L192]`
  - `formatDmxChShort(ch)` `[L194-L200]`
  - `autoPatchDmx(mode = "block16")` `[L202-L258]`
  - `invalidateEffFrameCache()` `[L263-L266]`
  - `markDmxDirty()` `[L268-L274]`
  - `renderDMX(force = false, needTxtOnly = false, skipPatchMap = false)` `[L277-L407]`
  - `calcAimScratch(f, tx, ty, tz)` `[L418-L432]`
  - `evalLookOverrideForFixture(fxIdx, f, lookKey, fxTime)` `[L434-L539]`
  - `evalLookOverrideForBeam(fxIdx, f, lookKey, fxTime)` `[L541-L543]`
  - `resolveCueTargetIndices(targetStr)` `[L549-L572]` — Resolves the final non-destructive live output for fixture i (shared by 3D & DMX).
  - `getCueTargetShortLabel(targetStr)` `[L574-L590]`
  - `findActiveCueSlotForFixture(fxIdx)` `[L592-L598]`
  - `getActiveCueSlotsForFixture(fxIdx)` `[L600-L607]`
  - `applyBaseFxAndChaseLayer(i, f, fxTime, out, dimMul, aiHasMotion, aiControlsParStr, aiHasDim, kindMask)` `[L609-L699]`
  - `computeEffectiveFixtureOutput(i, f, fxTime, ignoreMaster = false, skipBuskBlend = false, ignoreTempLayers = false, blindModeOpt = null)` `[L702-L1240]` — GUARD: 6-Layer non-destructive (jangan mutasi state.fx); Layer 6 Flash & AI Drop Flash wajib...

### `www/js/05-cue-engine.js` (1888 baris)
- **Globals (3):** `lastCueBarSig` (string), `mixerGuide` ({ open: boolean, sourceButtons: Array<empty>, isExternalImport: boolean, selectedIdx: number, stepIdx: number, format: string, hideZero: boolean, deltaOnly: boolean, preview3d: boolean, bakedStepsOverride: null, ...(+1) }), `editStepPreviewKey` (string)
- **Functions (55):**
  - `getActiveCueBank()` `[L11-L21]`
  - `findCueButtonAnywhere(btnId)` `[L23-L30]`
  - `isCueBtnRunning(btnId)` `[L32-L34]`
  - `getCueSlotByBtnId(btnId)` `[L36-L38]`
  - `syncPrimaryCueRunnerRef()` `[L40-L42]`
  - `cloneSnapStateArr(srcArr)` `[L44-L51]`
  - `isCueSlotMibEnabled(btn)` `[L53-L56]`
  - `shouldClearLookForTargets(targetIndices, isFlash)` `[L58-L64]`
  - `captureCurrentLiveForCueFrom(targetSet = null)` `[L66-L88]`
  - `prepareCueSlotStepMib(sl, isCueEntry = false)` `[L90-L173]`
  - `rearmCueSlotMibFromPark(sl, nowMs, parkSnap)` `[L175-L191]`
  - `queueSmoothReleaseForSlot(slot)` `[L193-L213]`
  - `syncCueRunnerBadges()` `[L215-L235]`
  - `stopCueSlotByBtnId(btnId, useSmoothRelease = true, updateStatusMsg = true)` `[L237-L254]`
  - `stopPlayback(updateStatusMsg = true, useSmoothRelease = true)` `[L256-L273]`
  - `startCueButton(btnId, mode = "button", bankBtnIdx = 0, carryMs = 0, refNowMs = null, isFlash = false)` `[L275-L384]`
  - `toggleCueButton(btnId)` `[L386-L393]`
  - `findNextPlayableBankBtnIdx(bk, startFromIdx, allowWrap = false)` `[L395-L409]`
  - `findPrevPlayableBankBtnIdx(bk, startFromIdx, allowWrap = true)` `[L411-L425]`
  - `startCueBank(startIdx = 0)` `[L427-L440]`
  - `startCue(index)` `[L443-L445]` — Kompatibilitas pemanggil lama (misal AudioSyncCue)
  - `advanceCueSlotStep(slot, nowMs, carryMs = 0, forceEntryMib = false)` `[L447-L500]`
  - `advanceCueRunnerStep(nowMs, carryMs = 0)` `[L503-L506]` — Kompatibilitas untuk Live Mic Beat (memajukan semua slot aktif)
  - `pickPreferredCueSlotForGo(bk)` `[L508-L529]`
  - `cueGoNext()` `[L531-L580]`
  - `cueGoBack()` `[L582-L635]`
  - `toggleCuePause()` `[L637-L654]`
  - `onCueExternalBeatHit(nowMs)` `[L656-L668]`
  - `tickSingleCueSlot(sl, nowMs)` `[L670-L877]`
  - `tickPlayback(nowMs)` `[L880-L910]`
  - `tickCueTimecode()` `[L912-L924]`
  - `transitionFixturesTo(targetsMap)` `[L926-L949]`
  - `tickSmoothTransition(nowMs)` `[L951-L973]`
  - `buildParStrobeStepState(parRgbw, parDim, strRgbw, strDim, strSpeed = 0)` `[L978-L994]` — 8B. TEMPLATE BANK 1-KLIK & EKSPOR / IMPOR FILE CUE (.JSON · APPEND SAFE)
  - `applyCueTemplatePack(packKey)` `[L996-L1050]`
  - `exportCueJson(scope = "bank", singleBtnId = null)` `[L1052-L1085]`
  - `sanitizeImportedCueButton(rawBtn, fallbackIdx = 0)` `[L1087-L1275]`
  - `parseImportedCueJson(rawText)` `[L1277-L1294]`
  - `appendImportedCueButtonsToActiveBank(buttons)` `[L1296-L1308]`
  - `getMixerGuideActiveCue()` `[L1327-L1329]`
  - `getMixerGuideSteps(btn)` `[L1331-L1337]`
  - `bakeDynamicFxForMixerPreview(btn, stepCount = 8)` `[L1339-L1420]`
  - `getEffectiveMixerCueMask(btn, isBaked = false)` `[L1422-L1433]`
  - `isChannelAllowedByCueMask(f, rowKey, mask, prof)` `[L1435-L1449]`
  - `getMixerChannelHint(f, row, stepState = null)` `[L1451-L1476]`
  - `clearEditStepPreview()` `[L1480-L1484]`
  - `toggleEditStepPreview(btnId, stepIdx)` `[L1486-L1504]`
  - `computeMixerFixtureStepRows(f, fxIdx, stepState, prevStepState, cueMask = null)` `[L1506-L1555]`
  - `filterMixerGuideItems(items, f, stepDim, isDelta)` `[L1557-L1566]`
  - `formatMixerTimingHint(btn, step, totalSteps = 1, isBakedFx = false)` `[L1568-L1582]`
  - `syncMixerPreviewTo3D()` `[L1584-L1603]`
  - `openMixerGuideModal(initialBtnId = null, externalButtons = null)` `[L1605-L1635]`
  - `closeMixerGuideModal()` `[L1637-L1648]`
  - `buildMixerGuideTextExport()` `[L1650-L1711]`
  - `renderMixerGuideModal()` `[L1713-L1887]`

### `www/js/06-live-deck.js` (743 baris)
- **Globals (2):** `LOOK_LABELS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string }), `LOOK_DEFAULT_SUBS` ({ mc: string, foto: string, slow: string, mid: string, hype: string, park: string })
- **Functions (25):**
  - `hasActiveLiveOptics()` `[L28-L32]`
  - `getActiveSubDimSummary()` `[L34-L39]`
  - `captureBuskFadeFrom()` `[L41-L54]`
  - `syncMomentaryImpactBadge()` `[L56-L68]`
  - `syncLiveDeckProUI()` `[L70-L194]`
  - `syncLiveOverrideUI()` `[L196-L240]`
  - `clearLiveLookOverride(showMsg = false, skipBuskCapture = false, skipParkRearm = false)` `[L242-L277]`
  - `applyQuickLook(lookKey)` `[L279-L373]`
  - `resetAllCustomLooks()` `[L375-L385]`
  - `renderLiveColorGrid()` `[L387-L404]`
  - `applyLiveSingleColor(colorName)` `[L406-L426]`
  - `applyContrastPair(pairKey)` `[L428-L456]`
  - `getSplitTargetIndices()` `[L458-L469]`
  - `applyBeamColorSplit(splitMode)` `[L471-L503]`
  - `applyLiveOpticOverride(kind, val = null)` `[L506-L526]` — Live Non-Destructive Optics Override (Gobo, Prisma, Spin, Frost, Strobe Rate)
  - `clearLiveOpticsOverride()` `[L528-L533]`
  - `releaseAllLiveOverrides()` `[L535-L550]`
  - `setGroupSubDim(type, pct)` `[L553-L557]` — Group Master / Submaster Dimmer (Non-Destruktif)
  - `resetGroupSubDims(showMsg = true)` `[L559-L565]`
  - `renderSplitColorSelects()` `[L567-L591]`
  - `syncAutoBuskUI()` `[L594-L604]` — Auto-Busk Pro Engine (4 Filter Elemen + Ganti Sekarang)
  - `triggerAutoBuskNextNow()` `[L606-L610]`
  - `tickAutoBusk(nowMs, forceNow = false)` `[L612-L703]`
  - `triggerSafeBeamCmd(cmd)` `[L707-L726]` — GUARD: Safe Beam Command wajib pulsa 5 dtk lalu auto-zero ke 0 agar Beam discharge tidak res...
  - `tickSafeCmd(nowMs)` `[L728-L742]`

### `www/js/07-audio-mic.js` (1186 baris)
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
  - `applyAutoShowSegment(seg)` `[L1125-L1168]`
  - `tickAutoShowPlayback()` `[L1170-L1184]`

### `www/js/08-ai-director.js` (1780 baris)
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
  - `evalAiDirectorForFixture(i, f, fxTime)` `[L536-L850]`
  - `async refreshAiAudioDevices()` `[L852-L873]`
  - `finalizeAiCalibration(manualFinish = false)` `[L875-L912]`
  - `async toggleAiCalibration()` `[L914-L936]`
  - `async toggleAiDirector()` `[L940-L1046]`
  - `stopAiDirector(silent = false)` `[L1048-L1074]`
  - `syncAiPhaseBadges()` `[L1076-L1096]`
  - `syncAiHybridUI()` `[L1098-L1110]`
  - `syncAiTuningUI()` `[L1112-L1137]`
  - `syncAiDirectorUI()` `[L1139-L1166]`
  - `setAiDirectorProfile(dnaKey)` `[L1168-L1178]`
  - `advanceAiBeatGrid(nowMs, isRealHit)` `[L1180-L1210]`
  - `tickAiDirector(nowMs)` `[L1212-L1532]`
  - `updateAiDirectorHud(nowMs, dna, bass, mid, high, normFlux)` `[L1534-L1573]`
  - `toggleAiHybridMode()` `[L1578-L1604]`
  - `maybeTriggerAiHybrid(reason, nowMs)` `[L1606-L1616]`
  - `encodeMonoWavBase64(floatSamples, srcRate, targetRate = 8000)` `[L1618-L1654]`
  - `captureAiClipWavBase64(durMs = 4500)` `[L1656-L1704]`
  - `async runAiHybridCheck(reason = "manual")` `[L1706-L1779]`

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

### `www/js/10-rig-preset-io.js` (1991 baris)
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
  - `addFixture(cloneFromActive = false, cloneCueFromIdx = -1)` `[L980-L1047]`
  - `deleteActiveFixture()` `[L1049-L1095]`
  - `addMultipleFixtures(type, profileId, qty = 1, layoutMode = "truss")` `[L1097-L1169]`
  - `swapFixtures(idxA, idxB, mode = "addr")` `[L1171-L1190]`
  - `sortFixturesLeftToRight()` `[L1192-L1252]`
  - `autoArrangeFixtures(mode)` `[L1254-L1314]`
  - `applyBatchRigEdit(scope, opts)` `[L1316-L1369]`
  - `buildRigTemplatePayload(name)` `[L1375-L1389]`
  - `saveRigTemplateLocal()` `[L1391-L1411]`
  - `applyRigTemplateObject(tpl, sourceLabel = "")` `[L1413-L1525]`
  - `loadRigTemplateById(id)` `[L1527-L1532]`
  - `deleteRigTemplateById(id)` `[L1534-L1544]`
  - `exportRigTemplateToFolder()` `[L1546-L1552]`
  - `importRigTemplateText(text, filename = "Rig")` `[L1554-L1581]`
  - `applyStagePreset(presetKey)` `[L1583-L1658]`
  - `buildExportText(format)` `[L1660-L1697]`
  - `importProjectJson(rawText)` `[L1699-L1751]`
  - `applyPosPalette(pal, forceAllBeams = false)` `[L1753-L1791]`
  - `applyColPalette(pal)` `[L1793-L1811]`
  - `renderPalettes()` `[L1813-L1859]`
  - `renderRigPlot2D()` `[L1862-L1989]`

### `www/js/11-artnet-dmx.js` (2204 baris)
- **Globals (41):** `beamNudgeState` (Array<empty>), `dmxUniverse` (Uint8Array), `blindHoldUniverse` (Uint8Array), `artNetUnivHadData` (Array), `BLIND_FADER_KEYS` (Array<string>), `blindBaseFx` (null), `blindHoldEff` (null), `blindPrevHighlight` (boolean), `blindEnteredAtMs` (number), `blindCueTarget` (null), `blindCueBaseline` (null), `blindUndoStack` (Array<empty>), `blindRedoStack` (Array<empty>), `BLIND_FADE_PRESETS` (Array<number>), `artNetPacket` (Uint8Array), `artNetSeq` (number), `artNetLastSendMs` (number), `artNetLastFlushMs` (number), `artNetFlushPending` (boolean), `artNetSentCount` (number), `artNetPps` (number), `artNetInFlight` (boolean), `artNetLastErr` (string), `artNetNativeReady` (boolean), `artNetWifiBound` (boolean), `artNetBgRunning` (boolean), `webWakeLockSentinel` (null), `lastMonTickMs` (number), `lastDmxComputeMs` (number), `lastActiveChCount` (number), `bgFallbackTimer` (null), `lastFsCfgSendMs` (number), `artNetDropLogged` (boolean), `artNetToggling` (boolean), `bgWorker` (null), `bgWorkerUrl` (null), `silentKeepAliveCtx` (null), `lastRafNowMs` (number), `_dmxLabelMapCache` (null), `_dmxLabelMapSig` (string), `ESP32_TX_LABELS` (Array<string>)
- **Functions (75):**
  - `triggerBeamFxRefresh(indices = null, delayMs = 0)` `[L11-L25]` — GUARD: Anti-Reset Auto-Nudge geser col(+-3)/gobo/prism(+-4) 115ms hanya di DMX fisik agar MC...
  - `clearBlindUndoHistory()` `[L47-L50]`
  - `captureBlindFxSnapshot()` `[L52-L54]`
  - `pushBlindUndo()` `[L56-L65]`
  - `_applyBlindUndoSnapshot(jsonStr, label)` `[L67-L79]`
  - `doBlindUndo()` `[L81-L86]`
  - `doBlindRedo()` `[L88-L93]`
  - `cloneBlindFx(f)` `[L95-L99]`
  - `resetBlindRuntimeState()` `[L101-L113]`
  - `getBlindDiffBaseline()` `[L115-L120]`
  - `isBlindFixtureDirty(i, baseList = null)` `[L122-L141]`
  - `getBlindDirtyFixtureMask()` `[L143-L151]`
  - `countBlindDirtyFixtures()` `[L153-L161]`
  - `computeBlindFrozenFixtureEff(i, fBase, held)` `[L163-L227]`
  - `resolveStagePreviewFixtureOutput(i, f, fxTime)` `[L229-L239]`
  - `captureBlindStageOutputs(tmSec, ignoreMaster = true)` `[L241-L251]`
  - `setFaderBlindMode(mode)` `[L253-L281]`
  - `setFaderBlindView(view)` `[L283-L288]`
  - `setFaderBlindFadeSec(sec)` `[L290-L294]`
  - `cycleFaderBlindFade()` `[L296-L301]`
  - `clearBlindSelectedFixtures()` `[L303-L332]`
  - `startBlindEditCueStep(btnId, stepIdx = 0)` `[L334-L417]`
  - `grabLiveToBlind()` `[L419-L440]`
  - `_restoreStateFxFromBase(baseArr)` `[L442-L455]`
  - `commitFaderBlind(fadeSecOverride = null)` `[L457-L608]`
  - `revertFaderBlind()` `[L610-L659]`
  - `toggleFaderBlind(forceState = null)` `[L661-L697]`
  - `getArtNetPhysicalFlag(isStopResmi = false)` `[L719-L726]`
  - `initArtNetHeader(isStopResmi = false, univOffset = 0)` `[L728-L741]`
  - `buildStopResmiPayloadBase64()` `[L744-L761]` — GUARD: Byte[13]=0xFF adalah Stop Resmi (kirim burst 3x jeda 18ms) agar ESP32 tidak salah men...
  - `buildFailsafeConfigPayloadBase64()` `[L763-L826]`
  - `sendFailsafeConfigToEsp32()` `[L828-L840]`
  - `uint8ToBase64(bytes)` `[L842-L851]`
  - `getNativeArtNetPlugin()` `[L853-L857]`
  - `applyDmxParkLayer()` `[L865-L874]` — GUARD: DMX Park ditulis paling akhir langsung ke dmxUniverse[] agar Hazer/Worklight tidak ma...
  - `_applyBeamAntiResetNudge(i, f, prof, eff, tmSec, nowMs)` `[L876-L921]`
  - `computeLiveDmxUniverse(tmSec)` `[L924-L1025]` — GUARD: Single-Gate: Gate A testRaw blokir Live/Park (gugur jika liveLocked); Gate A2 Blind t...
  - `_dispatchArtNetFrame(nowMs, computeFresh = false)` `[L1027-L1095]`
  - `tickArtNetOutput(nowMs, computeFresh = false)` `[L1097-L1106]`
  - `flushArtNetNow()` `[L1108-L1131]`
  - `async toggleArtNetEnabled()` `[L1134-L1213]`
  - `startSilentAudioKeepAlive()` `[L1220-L1235]`
  - `stopSilentAudioKeepAlive()` `[L1237-L1242]`
  - `runBackgroundDmxStep()` `[L1244-L1263]`
  - `startBackgroundJsFallback()` `[L1265-L1286]`
  - `stopBackgroundJsFallback()` `[L1288-L1302]`
  - `async applyWakeLock(enabled)` `[L1304-L1320]`
  - `checkNativeArtNetStatus()` `[L1322-L1335]`
  - `syncArtNetUI(statusOnly = false)` `[L1337-L1394]`
  - `invalidateDmxLabelCache()` `[L1398-L1400]`
  - `buildChannelLabelMap()` `[L1402-L1423]`
  - `renderLiveDmxMonitor()` `[L1425-L1530]`
  - `openDmxParkModal(ch, lbl = "")` `[L1532-L1549]`
  - `closeDmxParkModal()` `[L1551-L1554]`
  - `applyDmxPark(ch, val)` `[L1556-L1567]`
  - `releaseDmxPark(ch)` `[L1569-L1579]`
  - `clearAllDmxParks(showMsg = true)` `[L1581-L1589]`
  - `triggerDmxUnitIdentify(fxIdx)` `[L1591-L1596]`
  - `renderDmxPatchMap()` `[L1598-L1687]`
  - `renderDipSwitchCalculator(explicitAddr = null)` `[L1689-L1746]`
  - `syncDmxProUI()` `[L1748-L1790]`
  - `base64ToUint8(b64)` `[L1804-L1809]`
  - `buildEsp32PingPayloadBase64()` `[L1811-L1814]`
  - `buildEsp32WifiCfgPayloadBase64(flags, opts = {})` `[L1816-L1856]`
  - `parseEsp32StatusPacket(bytes)` `[L1858-L1910]`
  - `fmtEsp32Uptime(sec)` `[L1912-L1920]`
  - `describeRssi(rssi)` `[L1922-L1928]`
  - `async queryEsp32Once(payloadB64, timeoutMs = 480)` `[L1930-L1971]`
  - `async pollEsp32StatusNow(manual = false)` `[L1973-L1994]`
  - `toggleEsp32Monitor()` `[L1996-L2007]`
  - `tickEsp32Monitor(nowMs)` `[L2009-L2016]`
  - `async sendEsp32Config(flags, opts = {}, desc = "Pengaturan ESP32")` `[L2018-L2064]`
  - `async openEsp32OtaBrowser()` `[L2066-L2082]`
  - `syncEsp32ControlUI()` `[L2084-L2106]`
  - `renderEsp32StatusBlocks()` `[L2108-L2203]`

### `www/js/12-ui-core.js` (4758 baris)
- **Globals (10):** `renderedFaderMode` (string), `FADER_MASTER_ORDER` (Array), `_rigDmxSig` (string), `_rigConflictSet` (Set), `_rigOverflowSet` (Set), `faderUiDirty` (boolean), `rigUiDirty` (boolean), `FX_SUBCAT_DEFS` ({ beam: Array, par: Array, strobe: Array }), `cueEditSelectedStepMap` (Object {}), `lastPausedStripMs` (number)
- **Functions (77):**
  - `switchTab(tabName)` `[L9-L71]` — 13. UI BUILDERS & SYNCHRONIZERS
  - `updateHeaderMeta()` `[L73-L84]`
  - `renderColorSwatches()` `[L86-L125]`
  - `getChannelTargetsSorted(key)` `[L156-L167]`
  - `getPrimaryFixtureForChannel(key)` `[L169-L174]`
  - `getFixtureMirrorSide(f)` `[L176-L182]`
  - `captureFaderDragBaseline(key, startSliderVal)` `[L184-L199]`
  - `applyFaderChannelValue(key, rawVal, forceAbsolute = false)` `[L201-L258]`
  - `setVerticalTrackVisual(trackEl, val)` `[L260-L271]`
  - `bindVerticalFaderTrack(trackEl, stepFine, onStart, onMove, onEnd)` `[L273-L314]`
  - `setHorizontalTrackVisual(trackEl, val, maxVal = 255)` `[L316-L329]`
  - `bindHorizontalFaderTrack(trackEl, maxVal, stepFine, onStart, onMove, onEnd)` `[L331-L417]`
  - `getPrimaryFixtureForCustomCh(chNum)` `[L419-L433]`
  - `buildContextFaders(fxType)` `[L435-L898]`
  - `renderProfileEditor()` `[L905-L1346]`
  - `buildStaticUI()` `[L1348-L1353]`
  - `syncSelectionUI()` `[L1355-L1481]`
  - `syncTelemetryUI()` `[L1483-L1523]`
  - `syncFadersAndRig()` `[L1528-L1783]`
  - `syncSpeedMulUI()` `[L1785-L1788]`
  - `syncLiveQuickButtons()` `[L1790-L1797]`
  - `syncMasterBarUI()` `[L1799-L1842]`
  - `getPatternListForFxTab(typeKey, catKey)` `[L1869-L1885]`
  - `applySavedFxPreset(p, autoStart = false)` `[L1887-L1892]`
  - `syncPatternUI()` `[L1894-L2294]`
  - `syncCueBuilderTargetOptions()` `[L2296-L2311]`
  - `syncCueBuilderTriggerFields()` `[L2313-L2317]`
  - `renderCueDraftUI()` `[L2319-L2339]`
  - `bindCueFlashButtonEvents(el, btnId)` `[L2343-L2380]`
  - `syncCueListRunningStates()` `[L2382-L2405]`
  - `syncCueMibUI(forcePopulate = false)` `[L2407-L2429]`
  - `renderCueList()` `[L2431-L2857]`
  - `captureCurrentDynamicFxRecipe(targetStr = "all")` `[L2859-L2883]`
  - `moveCue(idx, delta)` `[L2885-L2892]`
  - `deleteCue(idx)` `[L2894-L2904]`
  - `syncChaseUI()` `[L2907-L2986]`
  - `updateFaderTrackFill(inp)` `[L2994-L3012]` — 13C. ZASKIA3D v7.4.0: FADER ACTIVE TRACK FILL, 3D PAUSE MINI STRIP,
  - `updateAllFaderTracks()` `[L3014-L3016]`
  - `syncRigStageSummaryUI()` `[L3018-L3027]`
  - `renderPausedFixtureStrip(tmSec)` `[L3031-L3074]`
  - `isLandscapeEditSplit()` `[L3079-L3081]` — FULLSCREEN MONITOR LIVE 3D & LAZY-MOUNT STUDIO EDIT 3D
  - `syncEdit3DFoldUI()` `[L3083-L3094]`
  - `setStageWrapFullscreen(on, isEdit = false)` `[L3096-L3112]`
  - `openMonitor3D()` `[L3114-L3121]`
  - `openEdit3D()` `[L3123-L3139]`
  - `closeStage3DMode(saveEdit = true)` `[L3141-L3211]`
  - `mountMonitor3DOverlay()` `[L3213-L3272]`
  - `syncMonitor3DOverlayUI()` `[L3274-L3285]`
  - `mountEdit3DOverlay()` `[L3290-L3360]` — STUDIO EDIT 3D (TRUSS MODULAR + PANGGUNG/BATAS + PROPERTI + TATA LETAK LAMPU)
  - `syncEdit3DTabButtons()` `[L3362-L3366]`
  - `makeEdit3DSliderRow(label, min, max, step, val, unit, onVal, isCyan = false)` `[L3368-L3395]`
  - `arrangeFixturesOnTruss(trussIdx, targetIndices)` `[L3397-L3424]`
  - `renderEdit3DDrawerBody()` `[L3426-L3879]`
  - `toggleFaderHighlight(forceState = null)` `[L3886-L3893]` — 13D. ZASKIA3D v7.7.0: TAB FADER PRO (HL · BLIND · STEP ‹/› · X-Y PAD ·
  - `stepFixtureSelection(delta)` `[L3895-L3904]`
  - `syncBlindDirtyChips()` `[L3906-L3914]`
  - `syncBlindBarUI()` `[L3916-L3997]`
  - `syncFaderProUI()` `[L3999-L4029]`
  - `drawFaderXyPad()` `[L4032-L4146]` — --- 2D PAN/TILT X-Y PAD ---
  - `setupFaderXyPadEvents()` `[L4148-L4243]`
  - `drawFaderHsiCanvas()` `[L4246-L4282]` — --- 2D HSI COLOR PICKER + KELVIN PRESETS ---
  - `applyRgbwToSelectedFixtures(r, g, b, w = 0, beamNameHint = "")` `[L4284-L4303]`
  - `applyKelvinPreset(kelvin)` `[L4305-L4319]`
  - `setupFaderHsiEvents()` `[L4321-L4358]`
  - `openFaderPrecisionPopover(target)` `[L4361-L4395]` — --- PRECISION NUMERIC POPOVER ---
  - `closeFaderPrecisionPopover()` `[L4397-L4400]`
  - `commitFaderPrecisionValue(rawVal, closeAfter = false)` `[L4402-L4448]`
  - `openCopyAttrModal()` `[L4451-L4470]` — --- COPY ATTRIBUTES BETWEEN FIXTURES ---
  - `closeCopyAttrModal()` `[L4472-L4474]`
  - `executeCopyAttributes()` `[L4476-L4580]`
  - `syncRigProUI()` `[L4586-L4596]` — TAB RIG PRO FINAL BUILD UI (v8.0.0 — Flip 3-in-1 · Visual 2D Limiter · Modals)
  - `renderRigTemplatesUI()` `[L4598-L4633]`
  - `drawPtLimiterCanvas()` `[L4635-L4699]`
  - `populateRigAddProfiles()` `[L4701-L4717]`
  - `openRigAddModal()` `[L4719-L4726]`
  - `openRigSwapModal()` `[L4728-L4743]`
  - `openRigBatchModal(defaultCalOnly = false)` `[L4745-L4757]`

### `www/js/13-custom-board.js` (1958 baris)
- **Globals (12):** `PINNABLE_PANEL_IDS` (Array<string>), `customPickTargetDividerId` (null), `customEditSelectedId` (null), `customMoveSourceId` (null), `customItemEditModalId` (null), `CUSTOM_TILE_COLORS` (Array<{ key, hex, label }>), `CUSTOM_TILE_SIZES` (Array<{ key, label }>), `kbdRuntime` ({ nativeSupported: boolean, nativeConnected: boolean, browserFallbackConnected: boolean, deviceName: string, lastKeyActivityMs: number, learnTarget: null, pendingConflict: null, activeHeldCodes: Map, testerMounted: boolean, testerSafeBypass: boolean, ...(+4) }), `kbdBridgeInited` (boolean), `kbdWakeFlashTimer` (null), `GLOBAL_SYSTEM_SHORTCUTS` ({ ShiftLeft: string, ShiftRight: string, ControlLeft: string, ControlRight: string, AltLeft: string, AltRight: string, MetaLeft: string, MetaRight: string, OSLeft: string, OSRight: string, ...(+4) }), `KBD_TESTER_LAYOUT` (Array)
- **Functions (66):**
  - `getActiveCustomPage()` `[L11-L21]`
  - `setCustomPickMode(on)` `[L28-L45]`
  - `getCustomColorHex(colorKey)` `[L47-L50]`
  - `getCustomDividerDisplayLabel(item, divNumber = 1)` `[L52-L55]`
  - `getCustomItemDisplayLabel(item)` `[L57-L68]`
  - `getDividerGroupInsertIndex(items, dividerId)` `[L70-L79]`
  - `renderCustomPickTargetChips()` `[L81-L131]`
  - `showPinMapToast(itemId, itemLabel, targetName)` `[L133-L158]`
  - `pinInfoToActiveCustomPage(info)` `[L160-L200]`
  - `extractPinInfoFromButton(btnEl)` `[L202-L252]`
  - `bindFastLiveTap(el, handler, opts = {})` `[L254-L315]`
  - `bindLiveImpactButtonEvents(el, impactKey)` `[L317-L351]`
  - `syncFlashBadge()` `[L353-L357]`
  - `bindFlashButtonEvents(el, flashKey)` `[L359-L389]`
  - `executeCustomPin(pinKey)` `[L391-L531]`
  - `isCustomPinToggleable(pinKey)` `[L533-L547]`
  - `isCustomPinActive(pinKey)` `[L549-L623]`
  - `syncCustomBoardActiveStates()` `[L625-L632]`
  - `resolveCustomTileSize(item)` `[L653-L656]`
  - `isCustomDividerItem(item)` `[L658-L660]`
  - `syncCustomBarFoldUI()` `[L662-L671]`
  - `resetCustomEditSelection(keepModal = false)` `[L673-L679]`
  - `resetCustomPickTarget()` `[L681-L684]`
  - `onLeaveCustomTab()` `[L686-L690]`
  - `syncCustomEditTileHighlights()` `[L692-L705]`
  - `syncCustomEditFloatingBar()` `[L707-L763]`
  - `startCustomTwoTapMove()` `[L765-L773]`
  - `cancelCustomTwoTapMove()` `[L775-L780]`
  - `moveCustomSourceToTop()` `[L782-L800]`
  - `executeCustomTwoTapMove(targetItemId)` `[L802-L844]`
  - `deleteSelectedCustomItem()` `[L846-L862]`
  - `openCustomItemEditModal(itemId)` `[L864-L946]`
  - `saveCustomItemEditModalName()` `[L948-L964]`
  - `closeCustomItemEditModal(saveName = true)` `[L966-L973]`
  - `renderCustomBoard()` `[L975-L1152]`
  - `ensureCustomKbdState()` `[L1176-L1181]`
  - `normalizeKbdCode(e)` `[L1183-L1200]`
  - `formatKbdShortLabel(code, rawKey = "")` `[L1202-L1224]`
  - `isPhysicalKeyboardConnected()` `[L1226-L1228]`
  - `updateKeyboardTesterConnStatus()` `[L1230-L1242]`
  - `applyNativeKeyboardState(st)` `[L1244-L1269]`
  - `async refreshCustomKeyboardStatus()` `[L1271-L1281]`
  - `initCustomKeyboardBridge()` `[L1283-L1296]`
  - `isCustomKbdIdleNow()` `[L1298-L1304]`
  - `syncCustomKbdStatusUI()` `[L1306-L1374]`
  - `getGlobalSystemShortcutConflict(code, ev = null)` `[L1393-L1406]`
  - `getLearnTargetItem(tgt)` `[L1408-L1413]`
  - `findCustomKeyConflict(code, tgt)` `[L1415-L1448]`
  - `syncCustomKbdMapModalUI()` `[L1450-L1513]`
  - `startKbdLearn(targetObj)` `[L1515-L1529]`
  - `cancelKbdLearn()` `[L1531-L1538]`
  - `clearCurrentLearnTargetKey()` `[L1540-L1572]`
  - `commitKbdLearnKey(code, shortLabel, takeoverConflict = null)` `[L1574-L1643]`
  - `confirmKbdConflictTakeover()` `[L1645-L1649]`
  - `handleKbdLearnKey(code, shortLabel, ev = null)` `[L1651-L1682]`
  - `triggerCustomWakeKeyFeedback()` `[L1684-L1697]`
  - `findCustomItemByHotkey(code)` `[L1699-L1703]`
  - `setCustomTileHeldVisual(itemId, held)` `[L1705-L1709]`
  - `executeCustomPinKeyDown(code)` `[L1711-L1756]`
  - `executeCustomPinKeyUp(code)` `[L1758-L1786]`
  - `releaseAllHeldKeyboardPins()` `[L1788-L1791]`
  - `getCustomMappingLabelForCode(code)` `[L1823-L1829]`
  - `updateKeyboardTesterReadout()` `[L1831-L1836]`
  - `mountKeyboardTesterUI()` `[L1838-L1928]`
  - `unmountKeyboardTesterUI()` `[L1930-L1936]`
  - `handleKeyboardTesterEvent(e, isDown)` `[L1938-L1956]`

### `www/js/14-indikator.js` (1584 baris)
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
  - `getPriorityLayerSnapshot()` `[L630-L650]`
  - `setCustomLayerDrawerOpen(open)` `[L656-L669]`
  - `syncCustomLayerBadgeAndDrawer(force = false)` `[L671-L782]`
  - `syncRamMonitorUI()` `[L787-L795]`
  - `stopRamMonitor(silent = false)` `[L797-L801]`
  - `toggleRamMonitor()` `[L803-L812]`
  - `async pollRamStatsNow()` `[L814-L864]`
  - `bindCountdownHoldReset(btn, holdMs, onComplete)` `[L866-L910]`
  - `async performUniversalFactoryReset()` `[L912-L943]`
  - `renderAiDiagnosticCard()` `[L945-L1023]`
  - `resetAiTelemetryStats()` `[L1025-L1043]`
  - `drawIndikatorEq16(nowMs)` `[L1051-L1258]`
  - `setupIndikatorEqCanvasTouch()` `[L1260-L1310]`
  - `renderIndikatorRigSpecCard()` `[L1313-L1370]`
  - `syncIndHealthFlipUI()` `[L1376-L1392]` — 18E. TAB INDIKATOR FLIP: 🔐 IZIN APLIKASI ANDROID (CEK & MINTA 1-KETUK)
  - `renderAppPermissionsList(st)` `[L1394-L1484]`
  - `async checkAppPermissionsUI(showFeedback = false)` `[L1486-L1511]`
  - `async requestSingleAppPermission(permKey)` `[L1513-L1548]`
  - `async requestAllAppPermissions()` `[L1550-L1570]`
  - `async openNativeAppSettings()` `[L1572-L1583]`

### `www/js/15-events-boot.js` (3217 baris)
- **Globals (6):** `fpsFrames` (number), `fps3dFrames` (number), `last3dRenderMs` (number), `fpsLastTime` (number), `telemetryTick` (number), `lastAnimateErrLogMs` (number)
- **Functions (4):**
  - `bindHoldAction(btn, holdMs, onComplete, fillEl = null)` `[L9-L36]` — 16. WIRE ALL EVENTS & CONTROLS (AUDITED · ZERO DUPLICATES)
  - `bindEvents()` `[L38-L3046]`
  - `animateLoop(nowMs)` `[L3058-L3149]`
  - `window.onload()` `[L3151-L3216]`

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
