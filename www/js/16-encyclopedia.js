"use strict";
/* ============================================================================
   Zaskia3D — 16-encyclopedia.js: Mesin Inti Ensiklopedia Modular (v7.2.0)
   - Data kartu dipecah per grup di folder www/js/ency/01-setup.js .. 13-dmx.js
   - Asisten AI Ensiklopedia di www/js/ency/14-ai-helper.js
   - 3 Mode Penuh 100%: Kartu Flip ("card") | Daftar Cepat ("list") | Tanya AI ("ai")
   - Tombol Lipat Bar Atas (Cari + Kategori) agar kartu flip makin lega saat membaca
   ============================================================================ */

const ENCY_FAV_KEY = "zaskia3d_ency_favs";
const ENCY_COLLAPSE_KEY = "zaskia3d_ency_collapsed";

const ENCY_CATS = [
  { id: "fav",       label: "★ Favorit",        accent: "#fbbf24" },
  { id: "all",       label: "Semua",            accent: "#a855f7" },
  { id: "setup",     label: "🚀 Tutorial Setup", accent: "#10b981" },
  { id: "solusi",    label: "⚡ Solusi Cepat",   accent: "#f59e0b" },
  { id: "master",    label: "Master",           accent: "#ffb347" },
  { id: "custom",    label: "Custom",           accent: "#facc15" },
  { id: "ai",        label: "AI",               accent: "#818cf8" },
  { id: "live",      label: "Live",             accent: "#f97316" },
  { id: "indikator", label: "Indikator",        accent: "#34d399" },
  { id: "ctrl",      label: "Fader",            accent: "#38bdf8" },
  { id: "fx",        label: "FX & Chase",       accent: "#e879f9" },
  { id: "cue",       label: "Cue",              accent: "#22d3ee" },
  { id: "test",      label: "Test",             accent: "#fb923c" },
  { id: "rig",       label: "Rig",              accent: "#60a5fa" },
  { id: "dmx",       label: "DMX",              accent: "#2dd4bf" }
];

const ENCY_CAT_MAP = Object.fromEntries(ENCY_CATS.map((c) => [c.id, c]));
const ENCY_CARDS = [];
const ENCY_INDEX = [];

/* ============================================================================
   SAFE HTML ESCAPE + 4-COLOR ADAPTIVE HIGHLIGHT RENDERER
   ============================================================================ */
function escapeEncyHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEncyMarkup(text) {
  const esc = escapeEncyHtml(text);
  return esc.replace(/\[\[([acgr]):([^\]]+)\]\]/g, (_, kind, inner) => {
    return `<span class="eh eh-${kind}">${inner}</span>`;
  });
}

function stripEncyMarkup(text) {
  return String(text || "").replace(/\[\[[acgr]:([^\]]+)\]\]/g, "$1");
}

/* ============================================================================
   FLEXIBLE SEARCH ENGINE (CASE/SYMBOL INSENSITIVE, 1-CHAR TYPO & SYNONYMS)
   ============================================================================ */
function normSearchText(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactSearchText(s) {
  return normSearchText(s).replace(/\s+/g, "");
}

function isWithinEditDist1(a, b) {
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > 1) return false;
  if (a === b) return true;
  let i = 0, j = 0, edits = 0;
  while (i < la && j < lb) {
    if (a[i] === b[j]) { i++; j++; continue; }
    edits++;
    if (edits > 1) return false;
    if (la > lb) i++;
    else if (lb > la) j++;
    else { i++; j++; }
  }
  if (i < la || j < lb) edits++;
  return edits <= 1;
}

function registerEncyGroup(cardsArr) {
  if (!Array.isArray(cardsArr)) return;
  for (let i = 0; i < cardsArr.length; i++) {
    const card = cardsArr[i];
    if (!card || !card.id) continue;
    ENCY_CARDS.push(card);
    const titleN = normSearchText(card.title);
    const titleC = compactSearchText(card.title);
    const aliasN = normSearchText(card.aliases);
    const aliasC = compactSearchText(card.aliases);
    const bodyN = normSearchText(stripEncyMarkup(`${card.front} ${card.when} ${card.effect} ${card.safety}`));
    const tokens = Array.from(new Set(`${titleN} ${aliasN}`.split(" ").filter((w) => w.length >= 2)));
    ENCY_INDEX.push({ card, titleN, titleC, aliasN, aliasC, bodyN, tokens });
  }
}

function scoreEncyCard(idxEntry, rawQuery) {
  const qNorm = normSearchText(rawQuery);
  const qComp = qNorm.replace(/\s+/g, "");
  if (!qNorm) return 1;

  let score = 0;
  if (idxEntry.titleN.startsWith(qNorm) || idxEntry.titleC.startsWith(qComp)) score += 120;
  else if (idxEntry.titleN.includes(qNorm) || idxEntry.titleC.includes(qComp)) score += 85;
  else if (idxEntry.aliasN.includes(qNorm) || idxEntry.aliasC.includes(qComp)) score += 62;
  else if (idxEntry.bodyN.includes(qNorm)) score += 35;

  const qWords = qNorm.split(" ").filter(Boolean);
  if (score === 0 && qWords.length > 0) {
    let matchedWords = 0;
    let wordScore = 0;
    for (let wi = 0; wi < qWords.length; wi++) {
      const qw = qWords[wi];
      if (idxEntry.titleN.includes(qw)) { matchedWords++; wordScore += 42; continue; }
      if (idxEntry.aliasN.includes(qw)) { matchedWords++; wordScore += 30; continue; }
      if (idxEntry.bodyN.includes(qw))  { matchedWords++; wordScore += 18; continue; }
      if (qw.length >= 4) {
        let typoHit = false;
        for (let ti = 0; ti < idxEntry.tokens.length; ti++) {
          const tk = idxEntry.tokens[ti];
          if (tk.length >= 4 && (isWithinEditDist1(qw, tk) || (tk.length > qw.length && isWithinEditDist1(qw, tk.slice(0, qw.length))))) {
            typoHit = true;
            break;
          }
        }
        if (typoHit) { matchedWords++; wordScore += 22; }
      }
    }
    if (matchedWords === qWords.length) score = wordScore;
  }

  return score;
}

function findTopEncyCardsForQuery(rawQuery, limit = 5) {
  const qNorm = normSearchText(rawQuery);
  if (!qNorm) return ENCY_CARDS.slice(0, limit);
  const qWords = qNorm.split(" ").filter((w) => w.length >= 2);
  const ranked = [];
  for (let i = 0; i < ENCY_INDEX.length; i++) {
    const it = ENCY_INDEX[i];
    let sc = scoreEncyCard(it, qNorm);
    if (sc === 0 && qWords.length > 1) {
      // Partial-word score for natural Indonesian questions (Mini-RAG)
      let pScore = 0;
      for (let wi = 0; wi < qWords.length; wi++) {
        const qw = qWords[wi];
        if (qw.length < 3) continue;
        if (it.titleN.includes(qw)) pScore += 22;
        else if (it.aliasN.includes(qw)) pScore += 15;
        else if (it.bodyN.includes(qw)) pScore += 6;
      }
      sc = pScore;
    }
    if (sc > 0) ranked.push({ card: it.card, sc });
  }
  ranked.sort((a, b) => b.sc - a.sc);
  return ranked.slice(0, limit).map((x) => x.card);
}

/* ============================================================================
   STATE & PERSISTENCE (0% BEBAN SAAT OVERLAY TERTUTUP)
   ============================================================================ */
let encyOpen = false;
let encyCat = "all";
let encyQuery = "";
let encyViewMode = "card"; // "card" | "list" | "ai"
let encyTopCollapsed = false;
let encyActiveIdx = 0;
let encyFiltered = [];
let encyFavs = new Set();
let encyScrollTimer = null;

function loadEncyPrefs() {
  encyFavs = new Set();
  try {
    const raw = localStorage.getItem(ENCY_FAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) arr.forEach((id) => { if (typeof id === "string") encyFavs.add(id); });
    }
    encyTopCollapsed = localStorage.getItem(ENCY_COLLAPSE_KEY) === "1";
  } catch (e) {}
}

function saveEncyFavs() {
  try { localStorage.setItem(ENCY_FAV_KEY, JSON.stringify(Array.from(encyFavs))); } catch (e) {}
}

function saveEncyTopCollapsed() {
  try { localStorage.setItem(ENCY_COLLAPSE_KEY, encyTopCollapsed ? "1" : "0"); } catch (e) {}
}

function toggleEncyFav(cardId) {
  if (encyFavs.has(cardId)) encyFavs.delete(cardId);
  else encyFavs.add(cardId);
  saveEncyFavs();
}

function getFilteredEncyCards() {
  const q = encyQuery.trim();
  const base = ENCY_INDEX.filter((it) => {
    if (encyCat === "fav") return encyFavs.has(it.card.id);
    if (encyCat !== "all" && it.card.cat !== encyCat) return false;
    return true;
  });

  if (!q) return base.map((it) => it.card);

  const scored = [];
  for (let i = 0; i < base.length; i++) {
    const sc = scoreEncyCard(base[i], q);
    if (sc > 0) scored.push({ card: base[i].card, sc });
  }
  scored.sort((a, b) => b.sc - a.sc);
  return scored.map((x) => x.card);
}

function highlightMatchInTitle(title, rawQuery) {
  const escTitle = escapeEncyHtml(title);
  const q = String(rawQuery || "").trim().replace(/[^a-zA-Z0-9\s]/g, "").trim();
  if (!q) return escTitle;
  const firstWord = q.split(/\s+/)[0];
  if (!firstWord) return escTitle;
  try {
    const re = new RegExp(`(${firstWord.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig");
    return escTitle.replace(re, '<mark class="ency-mark">$1</mark>');
  } catch (e) {
    return escTitle;
  }
}

/* ============================================================================
   OVERLAY OPEN / CLOSE & RENDERERS (LAZY DOM CREATION)
   ============================================================================ */
function syncEncyTopBarUI() {
  const bar = $("#encyTopBar");
  const foldBtn = $("#btnEncyFoldTop");
  const sub = $("#encyHeaderSub");
  const hideBar = (encyViewMode === "ai") || encyTopCollapsed;
  if (bar) bar.classList.toggle("hidden", hideBar);
  if (foldBtn) {
    foldBtn.classList.toggle("hidden", encyViewMode === "ai");
    foldBtn.textContent = encyTopCollapsed ? "↓" : "↑";
    foldBtn.setAttribute("aria-pressed", String(encyTopCollapsed));
    foldBtn.title = encyTopCollapsed ? "Tampilkan Bar Cari & Kategori" : "Lipat Bar Cari & Kategori agar kartu lebih lega";
  }
  if (sub) {
    if (encyViewMode === "ai") {
      sub.textContent = "Asisten AI Zaskia3D · Diagnosa real-time · Auto-fallback offline";
    } else if (encyTopCollapsed) {
      const catMeta = ENCY_CAT_MAP[encyCat] || ENCY_CATS[1];
      sub.textContent = `${catMeta.label} · Mode Fokus (ketuk ↓ untuk cari/filter)`;
    } else {
      sub.textContent = "Geser kiri/kanan · Ketuk kartu untuk balik · Art-Net tetap jalan";
    }
  }
}

function setEncyViewMode(nextMode, jumpCardId = null) {
  encyViewMode = ["card", "list", "ai"].includes(nextMode) ? nextMode : "card";
  hideEncySuggestions();
  updateEncyViewToggleUI();
  syncEncyTopBarUI();
  if (encyViewMode === "ai") {
    if (typeof renderEncyAiPanel === "function") renderEncyAiPanel();
  } else {
    renderEncyContent(jumpCardId);
  }
}

function openEncyclopedia(jumpCardId = null, presetCat = null) {
  loadEncyPrefs();
  const ov = $("#encyOverlay");
  if (!ov) return;
  if (presetCat) encyCat = presetCat;
  if (jumpCardId && encyViewMode === "ai") encyViewMode = "card";
  encyOpen = true;
  ov.classList.add("is-open");
  ov.setAttribute("aria-hidden", "false");

  if ($("#encySearchInp")) $("#encySearchInp").value = encyQuery;
  syncEncySearchClearBtn();
  renderEncyCats();
  syncEncyTopBarUI();
  updateEncyViewToggleUI();
  if (encyViewMode === "ai") {
    if (typeof renderEncyAiPanel === "function") renderEncyAiPanel();
  } else {
    renderEncyContent(jumpCardId);
  }
}

function closeEncyclopedia() {
  const ov = $("#encyOverlay");
  if (!ov) return;
  encyOpen = false;
  ov.classList.remove("is-open");
  ov.setAttribute("aria-hidden", "true");
  hideEncySuggestions();
  if (typeof abortEncyAiRequest === "function") abortEncyAiRequest(true);
  setTimeout(() => {
    if (encyOpen) return;
    if ($("#encyCarousel")) $("#encyCarousel").innerHTML = "";
    if ($("#encyListView")) $("#encyListView").innerHTML = "";
  }, 300);
}

function syncEncySearchClearBtn() {
  const btn = $("#btnEncySearchClear");
  if (btn) btn.classList.toggle("hidden", !encyQuery.trim());
}

function hideEncySuggestions() {
  const box = $("#encySuggestBox");
  if (box) { box.classList.add("hidden"); box.innerHTML = ""; }
}

function renderEncySuggestions() {
  const box = $("#encySuggestBox");
  if (!box) return;
  const q = encyQuery.trim();
  if (!q) { hideEncySuggestions(); return; }

  const ranked = [];
  for (let i = 0; i < ENCY_INDEX.length; i++) {
    const sc = scoreEncyCard(ENCY_INDEX[i], q);
    if (sc > 0) ranked.push({ card: ENCY_INDEX[i].card, sc });
  }
  ranked.sort((a, b) => b.sc - a.sc);
  const top5 = ranked.slice(0, 5);
  if (!top5.length) {
    box.innerHTML = '<div class="px-3 py-2 text-xs t-mute">Tidak ditemukan istilah yang cocok. Coba kata lain atau ketuk <strong>🤖 Tanya AI</strong> di atas.</div>';
    box.classList.remove("hidden");
    return;
  }

  box.innerHTML = "";
  top5.forEach(({ card }) => {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ency-sug-item";
    const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
    row.innerHTML =
      `<span class="truncate font-semibold text-xs">${highlightMatchInTitle(card.title, q)}</span>` +
      `<span class="ency-sug-tag shrink-0" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>`;
    row.onclick = () => {
      encyCat = "all";
      encyQuery = "";
      if ($("#encySearchInp")) $("#encySearchInp").value = "";
      syncEncySearchClearBtn();
      hideEncySuggestions();
      renderEncyCats();
      setEncyViewMode("card", card.id);
    };
    box.appendChild(row);
  });
  box.classList.remove("hidden");
}

function renderEncyCats() {
  const host = $("#encyCatBar");
  if (!host) return;
  host.innerHTML = "";
  ENCY_CATS.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isAct = encyCat === c.id;
    btn.className = "btn btn-xs ency-cat-chip" + (isAct ? " is-active" : "");
    btn.setAttribute("aria-pressed", String(isAct));
    const count = c.id === "fav"
      ? encyFavs.size
      : (c.id === "all" ? ENCY_CARDS.length : ENCY_CARDS.filter((x) => x.cat === c.id).length);
    btn.textContent = c.id === "fav" ? `${c.label} (${count})` : c.label;
    btn.onclick = () => {
      encyCat = c.id;
      encyActiveIdx = 0;
      hideEncySuggestions();
      renderEncyCats();
      syncEncyTopBarUI();
      renderEncyContent(null);
    };
    host.appendChild(btn);
  });
}

function updateEncyViewToggleUI() {
  const btnList = $("#btnEncyViewToggle");
  if (btnList) {
    btnList.textContent = encyViewMode === "list" ? "🃏 Kartu" : "☰ Daftar";
    btnList.setAttribute("aria-pressed", String(encyViewMode === "list"));
  }
  const btnAi = $("#btnEncyAiToggle");
  if (btnAi) {
    btnAi.textContent = encyViewMode === "ai" ? "🃏 Kartu" : "🤖 Tanya AI";
    btnAi.setAttribute("aria-pressed", String(encyViewMode === "ai"));
  }
  if ($("#encyCardView")) $("#encyCardView").classList.toggle("hidden", encyViewMode !== "card");
  if ($("#encyListView")) $("#encyListView").classList.toggle("hidden", encyViewMode !== "list");
  if ($("#encyAiView"))   $("#encyAiView").classList.toggle("hidden", encyViewMode !== "ai");
}

function jumpToEncyCardById(cardId) {
  if (!cardId) return;
  const targetExists = ENCY_CARDS.some((c) => c.id === cardId);
  if (!targetExists) return;
  if (!encyFiltered.some((c) => c.id === cardId)) {
    encyCat = "all";
    encyQuery = "";
    if ($("#encySearchInp")) $("#encySearchInp").value = "";
    syncEncySearchClearBtn();
    renderEncyCats();
  }
  setEncyViewMode("card", cardId);
}

function scrollEncyCarouselTo(idx, smooth = true) {
  const host = $("#encyCarousel");
  if (!host || !host.children.length) return;
  const clamped = clamp(idx, 0, host.children.length - 1);
  encyActiveIdx = clamped;
  const slide = host.children[clamped];
  if (slide) {
    const targetLeft = slide.offsetLeft - (host.clientWidth - slide.clientWidth) / 2;
    host.scrollTo({ left: Math.max(0, targetLeft), behavior: smooth ? "smooth" : "auto" });
  }
  syncEncyCounterUI();
}

function syncEncyCounterUI() {
  const total = encyFiltered.length;
  const cur = total > 0 ? (clamp(encyActiveIdx, 0, total - 1) + 1) : 0;
  if ($("#encyCounterTxt")) $("#encyCounterTxt").textContent = total > 0 ? `${cur} / ${total}` : "0 / 0";
  if ($("#btnEncyPrev")) $("#btnEncyPrev").disabled = cur <= 1;
  if ($("#btnEncyNext")) $("#btnEncyNext").disabled = cur >= total || total === 0;
}

function resetNonActiveFlippedCards() {
  const host = $("#encyCarousel");
  if (!host) return;
  Array.from(host.children).forEach((slide, i) => {
    if (i !== encyActiveIdx) {
      const inner = slide.querySelector(".ency-card-inner.is-flipped");
      if (inner) inner.classList.remove("is-flipped");
    }
  });
}

function createEncyFlipSlide(card, idx) {
  const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
  const isFav = encyFavs.has(card.id);

  const slide = document.createElement("div");
  slide.className = "ency-slide";
  slide.dataset.idx = String(idx);
  slide.dataset.cardId = card.id;

  const scene = document.createElement("div");
  scene.className = "ency-card-scene";

  const inner = document.createElement("div");
  inner.className = "ency-card-inner";

  const makeStarBtn = () => {
    const sb = document.createElement("button");
    sb.type = "button";
    sb.className = "ency-star-btn" + (isFav ? " is-fav" : "");
    sb.textContent = isFav ? "★" : "☆";
    sb.title = isFav ? "Hapus dari Favorit" : "Simpan ke Favorit";
    sb.onclick = (e) => {
      e.stopPropagation();
      toggleEncyFav(card.id);
      const nowFav = encyFavs.has(card.id);
      slide.querySelectorAll(".ency-star-btn").forEach((el) => {
        el.classList.toggle("is-fav", nowFav);
        el.textContent = nowFav ? "★" : "☆";
        el.title = nowFav ? "Hapus dari Favorit" : "Simpan ke Favorit";
      });
      renderEncyCats();
      if (encyCat === "fav" && !nowFav) renderEncyContent(null);
    };
    return sb;
  };

  // --- SISI DEPAN ---
  const front = document.createElement("div");
  front.className = "ency-face ency-face-front";
  front.innerHTML =
    `<div class="ency-strip" style="background:${catMeta.accent}"></div>` +
    `<div class="ency-front-body">` +
      `<div class="flex items-center justify-between gap-2">` +
        `<span class="ency-badge" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>` +
        `<span class="ency-star-slot"></span>` +
      `</div>` +
      `<div class="my-auto py-3 space-y-3">` +
        `<h3 class="text-lg sm:text-xl font-bold leading-snug t-ink">${escapeEncyHtml(card.title)}</h3>` +
        `<p class="text-[13.5px] leading-relaxed t-ink opacity-90">${renderEncyMarkup(card.front)}</p>` +
      `</div>` +
      `<div class="pt-3 border-t t-line flex items-center justify-between text-[11px] t-mute">` +
        `<span>Geser kiri/kanan untuk kartu lain</span>` +
        `<span class="font-semibold" style="color:var(--cyan)">Ketuk untuk balik ↻</span>` +
      `</div>` +
    `</div>`;
  front.querySelector(".ency-star-slot").replaceWith(makeStarBtn());

  // --- SISI BELAKANG ---
  const back = document.createElement("div");
  back.className = "ency-face ency-face-back";
  back.innerHTML =
    `<div class="ency-strip" style="background:${catMeta.accent}"></div>` +
    `<div class="ency-back-head">` +
      `<div class="min-w-0">` +
        `<span class="text-[10px] font-bold uppercase tracking-wider" style="color:${catMeta.accent}">${escapeEncyHtml(card.badge)} · PRAKTIK LAPANGAN</span>` +
        `<h3 class="text-sm font-bold leading-tight truncate t-ink">${escapeEncyHtml(card.title)}</h3>` +
      `</div>` +
      `<span class="ency-star-slot shrink-0"></span>` +
    `</div>` +
    `<div class="ency-back-scroll thin-scroll">` +
      `<div class="ency-sec">` +
        `<div class="ency-sec-lbl">📌 Kapan Dipakai</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.when)}</p>` +
      `</div>` +
      `<div class="ency-sec">` +
        `<div class="ency-sec-lbl">💡 Efek ke Lampu Fisik</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.effect)}</p>` +
      `</div>` +
      `<div class="ency-sec ency-sec-safe">` +
        `<div class="ency-sec-lbl">🛡 Catatan Aman</div>` +
        `<p class="ency-sec-txt">${renderEncyMarkup(card.safety)}</p>` +
      `</div>` +
      `<div class="ency-rel-wrap"></div>` +
    `</div>` +
    `<div class="ency-back-foot">` +
      `<span class="ency-ask-slot"></span>` +
      `<span class="ency-jump-slot"></span>` +
    `</div>`;
  back.querySelector(".ency-star-slot").replaceWith(makeStarBtn());

  // Ask AI about this card button
  const askSlot = back.querySelector(".ency-ask-slot");
  const askBtn = document.createElement("button");
  askBtn.type = "button";
  askBtn.className = "btn btn-xs";
  askBtn.textContent = "🤖 Tanya AI";
  askBtn.title = "Minta penjelasan tambahan atau contoh praktik ke AI tentang kartu ini";
  askBtn.onclick = (e) => {
    e.stopPropagation();
    if (typeof askEncyAiAboutCard === "function") askEncyAiAboutCard(card);
    else setEncyViewMode("ai");
  };
  askSlot.replaceWith(askBtn);

  // Related Cards Chips
  const relWrap = back.querySelector(".ency-rel-wrap");
  if (Array.isArray(card.related) && card.related.length) {
    const lbl = document.createElement("div");
    lbl.className = "text-[10px] font-bold uppercase tracking-wider t-mute mb-1";
    lbl.textContent = "🔗 Kartu Terkait:";
    const row = document.createElement("div");
    row.className = "flex flex-wrap gap-1";
    card.related.forEach((relId) => {
      const target = ENCY_CARDS.find((x) => x.id === relId);
      if (!target) return;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "btn btn-xs ency-rel-chip";
      chip.textContent = target.title.replace(/^\d+\.\s*/, "").slice(0, 26);
      chip.onclick = (e) => {
        e.stopPropagation();
        jumpToEncyCardById(relId);
      };
      row.appendChild(chip);
    });
    if (row.children.length) relWrap.append(lbl, row);
  }

  // Jump to Tab button
  const jumpSlot = back.querySelector(".ency-jump-slot");
  if (card.tab) {
    const jBtn = document.createElement("button");
    jBtn.type = "button";
    jBtn.className = "btn btn-xs btn-cyan font-bold";
    const tabNames = {
      custom: "Custom", ai: "AI", live: "Live", indikator: "Indikator",
      ctrl: "Fader", fx: "FX & Chase", cue: "Cue", test: "Test", rig: "Rig", dmx: "DMX"
    };
    jBtn.textContent = `Buka Tab ${tabNames[card.tab] || card.tab} →`;
    jBtn.onclick = (e) => {
      e.stopPropagation();
      closeEncyclopedia();
      if (typeof switchTab === "function") switchTab(card.tab);
    };
    jumpSlot.replaceWith(jBtn);
  } else {
    jumpSlot.remove();
  }

  inner.append(front, back);
  scene.appendChild(inner);
  slide.appendChild(scene);

  let pDownX = 0, pDownY = 0;
  scene.addEventListener("pointerdown", (e) => {
    pDownX = e.clientX;
    pDownY = e.clientY;
  });
  scene.addEventListener("click", (e) => {
    if (e.target.closest("button")) return;
    if (Math.hypot(e.clientX - pDownX, e.clientY - pDownY) > 12) return;
    inner.classList.toggle("is-flipped");
  });

  return slide;
}

function renderEncyContent(jumpCardId = null) {
  encyFiltered = getFilteredEncyCards();
  updateEncyViewToggleUI();
  syncEncyTopBarUI();
  if (encyViewMode === "ai") return;

  const car = $("#encyCarousel");
  const listHost = $("#encyListView");
  if (!car || !listHost) return;

  car.innerHTML = "";
  listHost.innerHTML = "";

  if (!encyFiltered.length) {
    const emptyMsg = encyCat === "fav"
      ? "Belum ada kartu Favorit. Ketuk ikon bintang (☆) di pojok kanan atas kartu mana saja untuk menyimpannya di sini."
      : "Tidak ada kartu yang cocok dengan pencarianmu. Coba hapus kata kunci atau ketuk 🤖 Tanya AI di atas.";
    const emptyHtml = `<div class="ency-empty"><p class="text-sm font-bold t-ink mb-1">Kosong</p><p class="text-xs t-mute">${emptyMsg}</p></div>`;
    car.innerHTML = emptyHtml;
    listHost.innerHTML = emptyHtml;
    encyActiveIdx = 0;
    syncEncyCounterUI();
    return;
  }

  encyFiltered.forEach((card, idx) => {
    car.appendChild(createEncyFlipSlide(card, idx));
  });

  encyFiltered.forEach((card) => {
    const catMeta = ENCY_CAT_MAP[card.cat] || ENCY_CATS[1];
    const isFav = encyFavs.has(card.id);
    const row = document.createElement("button");
    row.type = "button";
    row.className = "ency-list-row";
    row.style.borderLeftColor = catMeta.accent;
    row.innerHTML =
      `<div class="flex items-center justify-between gap-2 w-full">` +
        `<span class="text-xs font-bold t-ink text-left leading-snug">${escapeEncyHtml(card.title)}</span>` +
        `<span class="flex items-center gap-1 shrink-0">` +
          (isFav ? '<span style="color:#fbbf24;font-size:12px">★</span>' : "") +
          `<span class="ency-sug-tag" style="border-color:${catMeta.accent};color:${catMeta.accent}">${escapeEncyHtml(card.badge)}</span>` +
        `</span>` +
      `</div>` +
      `<p class="text-[11.5px] t-mute text-left line-clamp-2 mt-0.5">${escapeEncyHtml(stripEncyMarkup(card.front))}</p>`;
    row.onclick = () => setEncyViewMode("card", card.id);
    listHost.appendChild(row);
  });

  let targetIdx = 0;
  if (jumpCardId) {
    const found = encyFiltered.findIndex((c) => c.id === jumpCardId);
    if (found >= 0) targetIdx = found;
  } else {
    targetIdx = clamp(encyActiveIdx, 0, encyFiltered.length - 1);
  }
  encyActiveIdx = targetIdx;
  syncEncyCounterUI();
  if (encyViewMode === "card") {
    requestAnimationFrame(() => scrollEncyCarouselTo(targetIdx, false));
  }
}

function bindEncyclopediaEvents() {
  const btnOpen = $("#btnOpenEncy");
  if (btnOpen) btnOpen.onclick = () => openEncyclopedia();

  const btnClose = $("#btnEncyClose");
  if (btnClose) btnClose.onclick = closeEncyclopedia;

  const btnFold = $("#btnEncyFoldTop");
  if (btnFold) {
    btnFold.onclick = () => {
      encyTopCollapsed = !encyTopCollapsed;
      saveEncyTopCollapsed();
      hideEncySuggestions();
      syncEncyTopBarUI();
    };
  }

  const btnView = $("#btnEncyViewToggle");
  if (btnView) {
    btnView.onclick = () => {
      const next = encyViewMode === "list" ? "card" : "list";
      setEncyViewMode(next, encyFiltered[encyActiveIdx] ? encyFiltered[encyActiveIdx].id : null);
    };
  }

  const btnAi = $("#btnEncyAiToggle");
  if (btnAi) {
    btnAi.onclick = () => {
      const next = encyViewMode === "ai" ? "card" : "ai";
      setEncyViewMode(next, encyFiltered[encyActiveIdx] ? encyFiltered[encyActiveIdx].id : null);
    };
  }

  const inp = $("#encySearchInp");
  if (inp) {
    inp.oninput = (e) => {
      encyQuery = e.target.value || "";
      encyActiveIdx = 0;
      syncEncySearchClearBtn();
      renderEncySuggestions();
      renderEncyContent(null);
    };
    inp.onfocus = () => {
      if (encyQuery.trim()) renderEncySuggestions();
    };
    inp.onkeydown = (e) => {
      if (e.key === "Enter") {
        hideEncySuggestions();
        inp.blur();
      }
    };
  }

  const btnClr = $("#btnEncySearchClear");
  if (btnClr) {
    btnClr.onclick = () => {
      encyQuery = "";
      if (inp) inp.value = "";
      syncEncySearchClearBtn();
      hideEncySuggestions();
      renderEncyContent(null);
      if (inp) inp.focus();
    };
  }

  const btnPrev = $("#btnEncyPrev");
  if (btnPrev) btnPrev.onclick = () => scrollEncyCarouselTo(encyActiveIdx - 1, true);

  const btnNext = $("#btnEncyNext");
  if (btnNext) btnNext.onclick = () => scrollEncyCarouselTo(encyActiveIdx + 1, true);

  const car = $("#encyCarousel");
  if (car) {
    car.addEventListener("scroll", () => {
      clearTimeout(encyScrollTimer);
      encyScrollTimer = setTimeout(() => {
        if (!car.children.length) return;
        const centerX = car.scrollLeft + car.clientWidth / 2;
        let bestIdx = encyActiveIdx, bestDist = Infinity;
        for (let i = 0; i < car.children.length; i++) {
          const el = car.children[i];
          const elCenter = el.offsetLeft + el.clientWidth / 2;
          const d = Math.abs(elCenter - centerX);
          if (d < bestDist) { bestDist = d; bestIdx = i; }
        }
        if (bestIdx !== encyActiveIdx) {
          encyActiveIdx = bestIdx;
          syncEncyCounterUI();
          resetNonActiveFlippedCards();
        }
      }, 90);
    }, { passive: true });
  }

  const ov = $("#encyOverlay");
  if (ov) {
    ov.addEventListener("click", (e) => {
      if (!e.target.closest(".ency-search-wrap")) hideEncySuggestions();
    });
  }

  if (typeof bindEncyAiEvents === "function") bindEncyAiEvents();
}
