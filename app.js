/* ==========================================================================
   集合與邏輯：段考互動總複習網站 — Client App & 4 Interactive Labs
   ========================================================================== */
(function () {
  "use strict";

  const DATA = window.FHM_DATA;
  const STORAGE_KEY = "fhm_exam_prep_state_v1";
  const TAB_ORDER = ["overview", "ch4", "ch5", "ch6", "ch7", "labs", "cheatsheet"];

  const defaultState = {
    theme: "light",
    tab: "overview",
    lab: "crt",
    hideProofs: false,
    doneSections: {},
    masteredCards: {},
    cardIndex: 0,
    cardFlipped: false,
    quizAnswers: {},
    quizOnlyWrong: false,
    crtRows: [
      { a: 1, n: 3 },
      { a: 3, n: 7 },
      { a: 5, n: 11 }
    ],
    permA: "(124)(35)",
    permB: "(145)(326)",
    imgFn: "fig512",
    imgA: [3, 5],
    imgB: [7, 8]
  };

  let state = loadState();
  let searchQuery = "";

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...defaultState };
      const parsed = JSON.parse(raw);
      return {
        ...defaultState,
        ...parsed,
        doneSections: parsed.doneSections || {},
        masteredCards: parsed.masteredCards || {},
        quizAnswers: parsed.quizAnswers || {}
      };
    } catch (_) {
      return { ...defaultState };
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        theme: state.theme,
        doneSections: state.doneSections,
        masteredCards: state.masteredCards,
        quizAnswers: state.quizAnswers
      }));
    } catch (_) {}
  }

  function renderMath(el) {
    if (!el) return;
    if (typeof window.renderMathInElement === "function") {
      try {
        window.renderMathInElement(el, {
          delimiters: [
            { left: "$$", right: "$$", display: true },
            { left: "$", right: "$", display: false }
          ],
          throwOnError: false
        });
      } catch (_) {}
    }
  }

  function applyTheme(theme) {
    state.theme = theme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", state.theme);
    const moon = document.getElementById("theme-icon-moon");
    const sun = document.getElementById("theme-icon-sun");
    if (moon && sun) {
      moon.style.display = state.theme === "dark" ? "none" : "block";
      sun.style.display = state.theme === "dark" ? "block" : "none";
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function updateProgressUI() {
    const totalSec = DATA.meta.totalSections || 17;
    const doneCount = DATA.allSections.filter(s => state.doneSections[s.id]).length;
    const pct = totalSec ? Math.round((doneCount / totalSec) * 100) : 0;

    const pt = document.getElementById("progress-text");
    const pf = document.getElementById("progress-fill");
    const pw = document.getElementById("progress-bar-wrap");
    const ft = document.getElementById("flash-progress-text");

    if (pt) pt.textContent = `${doneCount} / ${totalSec} 節`;
    if (pf) pf.style.width = `${pct}%`;
    if (pw) pw.setAttribute("aria-valuenow", String(doneCount));
    if (ft) {
      const mCount = DATA.flashcards.filter(c => state.masteredCards[c.id]).length;
      ft.textContent = `證明翻卡：${mCount} / ${DATA.flashcards.length} 張`;
    }
  }

  function setActiveTabUI(tabId) {
    document.querySelectorAll(".nav-tab").forEach(btn => {
      const active = btn.getAttribute("data-tab") === tabId;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      if (active && typeof btn.scrollIntoView === "function") {
        btn.scrollIntoView({ behavior: "smooth", inline: "nearest", block: "nearest" });
      }
    });
  }

  function switchTab(tabId, skipScroll) {
    if (!TAB_ORDER.includes(tabId)) tabId = "overview";
    state.tab = tabId;
    if (location.hash !== `#${tabId}`) {
      history.replaceState(null, "", `#${tabId}`);
    }
    setActiveTabUI(tabId);
    renderMain();
    if (!skipScroll) {
      const stage = document.getElementById("main-stage");
      if (stage) {
        const y = stage.getBoundingClientRect().top + window.scrollY - 68;
        if (window.scrollY > y) window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
      }
    }
  }

  function renderMain() {
    const bannerHost = document.getElementById("search-banner-host");
    const stage = document.getElementById("stage-content");
    if (!stage || !bannerHost) return;

    if (searchQuery.trim()) {
      renderSearchResults(bannerHost, stage, searchQuery.trim());
      return;
    }

    bannerHost.innerHTML = "";
    if (state.tab === "labs") {
      renderLabsPage(stage);
    } else {
      renderChapterPage(stage, state.tab);
    }
    updateProgressUI();
  }

  /* ========================================================================
     Search across chapters, flashcards, and quiz
     ======================================================================== */
  function renderSearchResults(bannerHost, stage, q) {
    const qLower = q.toLowerCase();
    const hits = [];

    DATA.chapters.forEach(ch => {
      const temp = document.createElement("div");
      temp.innerHTML = ch.html;
      const blocks = temp.querySelectorAll(".thm-box, .intuition-box, .proof-card, .sop-box, .worked-ex, .trap-box, .note-box, .pocket-card");
      blocks.forEach(b => {
        const txt = (b.textContent || "").toLowerCase();
        if (txt.includes(qLower)) {
          hits.push({
            chapterId: ch.id,
            chapterLabel: ch.label,
            html: b.outerHTML
          });
        }
      });
    });

    const quizHits = DATA.quiz.filter(item =>
      (item.q + " " + item.explain + " " + item.ch).toLowerCase().includes(qLower)
    );

    bannerHost.innerHTML = `
      <div class="search-banner">
        <span>搜尋「<strong>${escapeHtml(q)}</strong>」：找到 <strong>${hits.length}</strong> 個重點框、<strong>${quizHits.length}</strong> 題隨堂測驗</span>
        <button type="button" class="btn btn-subtle" style="min-height:34px;padding:4px 10px;font-size:0.8rem;" id="clear-search-btn">清除搜尋</button>
      </div>
    `;
    const clr = document.getElementById("clear-search-btn");
    if (clr) clr.addEventListener("click", clearSearch);

    if (!hits.length && !quizHits.length) {
      stage.innerHTML = `
        <div class="lab-panel" style="text-align:center;padding:32px 20px;">
          <h2>找不到「${escapeHtml(q)}」相關條目</h2>
          <p class="lab-desc">試試較短的關鍵字，例如：<code>CRT</code>、<code>威爾森</code>、<code>費馬</code>、<code>良定義</code>、<code>鴿籠</code>、<code>逆像</code>、<code>康托爾</code> 或 <code>7.12</code>。</p>
        </div>
      `;
      return;
    }

    let out = `<div class="content-surface">`;
    hits.slice(0, 30).forEach(h => {
      out += `
        <div style="margin-bottom:16px;">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
            <span style="font-size:0.8rem;font-weight:700;color:var(--forest);">${escapeHtml(h.chapterLabel)}</span>
            <button type="button" class="sec-pill" data-go-tab="${h.chapterId}">前往該章節</button>
          </div>
          ${h.html}
        </div>
      `;
    });
    if (quizHits.length) {
      out += `<h2 class="sec-title">相關隨堂測驗（點擊前往互動實驗室作答）</h2>`;
      quizHits.forEach(item => {
        out += `
          <div class="worked-ex">
            <div style="display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:4px;">
              <strong>${escapeHtml(item.ch)}</strong>
              <button type="button" class="sec-pill" data-go-lab="quiz">前往作答</button>
            </div>
            <p>${item.q}</p>
          </div>
        `;
      });
    }
    out += `</div>`;
    stage.innerHTML = out;
    bindDynamicTriggers(stage);
    renderMath(stage);
  }

  function clearSearch() {
    searchQuery = "";
    const inp = document.getElementById("search-input");
    const clr = document.getElementById("search-clear");
    if (inp) inp.value = "";
    if (clr) clr.classList.remove("visible");
    renderMain();
  }

  /* ========================================================================
     Chapter Reading View
     ======================================================================== */
  function renderChapterPage(stage, tabId) {
    const idx = DATA.chapters.findIndex(c => c.id === tabId);
    const ch = DATA.chapters[idx >= 0 ? idx : 0];

    let toolbar = "";
    if (ch.sections.length > 0) {
      const pills = ch.sections.map(s => {
        const done = !!state.doneSections[s.id];
        return `<a href="#${s.id}" class="sec-pill${done ? " done" : ""}" data-jump="${s.id}">§${escapeHtml(s.num)} ${escapeHtml(s.title)}</a>`;
      }).join("");
      toolbar = `
        <div class="chapter-toolbar">
          <div class="sec-jump-row" aria-label="章內小節跳轉">${pills}</div>
          <button type="button" class="proof-toggle-btn" id="toggle-all-proofs" aria-pressed="${state.hideProofs ? "true" : "false"}">
            <svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            <span>${state.hideProofs ? "顯示全部證明" : "遮蔽證明自測"}</span>
          </button>
        </div>
      `;
    }

    let overviewLauncher = "";
    if (ch.id === "overview") {
      const cards = DATA.chapters.filter(c => c.id !== "overview").map(c => {
        const secDone = c.sections.filter(s => state.doneSections[s.id]).length;
        const badge = c.sections.length ? `${secDone} / ${c.sections.length} 節` : escapeHtml(c.scope);
        return `
          <button type="button" class="chapter-link-card" data-go-tab="${c.id}">
            <div class="chapter-link-top">
              <strong>${escapeHtml(c.label)}</strong>
              <span class="chapter-link-count">${badge}</span>
            </div>
            <div class="chapter-link-desc">${escapeHtml(c.desc)}</div>
          </button>
        `;
      }).join("");
      overviewLauncher = `
        <div class="chapter-list" aria-label="快速前往各章節">
          ${cards}
          <button type="button" class="chapter-link-card" data-go-tab="labs">
            <div class="chapter-link-top">
              <strong>互動實驗室</strong>
              <span class="chapter-link-count">4 大工具</span>
            </div>
            <div class="chapter-link-desc">CRT 同餘驗算器、Sₙ 排列循環合成圖、像與逆像往復實驗台、12 翻卡與 16 題測驗</div>
          </button>
        </div>
      `;
    }

    // Chapter pager
    const prevTab = idx > 0 ? DATA.chapters[idx - 1] : null;
    const nextTab = idx < DATA.chapters.length - 1 ? DATA.chapters[idx + 1] : null;
    const pager = `
      <div class="chapter-pager">
        ${prevTab
          ? `<button type="button" class="btn btn-subtle" data-go-tab="${prevTab.id}">← 上一章：${escapeHtml(prevTab.label)}</button>`
          : `<span></span>`}
        ${nextTab
          ? `<button type="button" class="btn btn-forest" data-go-tab="${nextTab.id}">下一章：${escapeHtml(nextTab.label)} →</button>`
          : `<button type="button" class="btn btn-forest" data-go-tab="labs">前往互動實驗室驗收 →</button>`}
      </div>
    `;

    stage.innerHTML = `${toolbar}${overviewLauncher}<div class="content-surface">${ch.html}</div>${pager}`;

    // Sync section done buttons
    stage.querySelectorAll("[data-sec-toggle]").forEach(btn => {
      const sid = btn.getAttribute("data-sec-toggle");
      const syncBtn = () => {
        const isDone = !!state.doneSections[sid];
        btn.setAttribute("aria-pressed", isDone ? "true" : "false");
        const span = btn.querySelector("span");
        if (span) span.textContent = isDone ? "已讀熟" : "標記讀熟";
      };
      syncBtn();
      btn.addEventListener("click", () => {
        state.doneSections[sid] = !state.doneSections[sid];
        saveState();
        syncBtn();
        updateProgressUI();
        const pill = stage.querySelector(`.sec-pill[data-jump="${sid}"]`);
        if (pill) pill.classList.toggle("done", !!state.doneSections[sid]);
      });
    });

    // Proof hide/reveal self-test
    const proofCards = stage.querySelectorAll("[data-proof-card]");
    const applyHideAll = () => {
      proofCards.forEach(c => c.classList.toggle("is-hidden", state.hideProofs));
      const tBtn = document.getElementById("toggle-all-proofs");
      if (tBtn) {
        tBtn.setAttribute("aria-pressed", state.hideProofs ? "true" : "false");
        const sp = tBtn.querySelector("span");
        if (sp) sp.textContent = state.hideProofs ? "顯示全部證明" : "遮蔽證明自測";
      }
    };
    applyHideAll();

    const toggleAllBtn = document.getElementById("toggle-all-proofs");
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener("click", () => {
        state.hideProofs = !state.hideProofs;
        applyHideAll();
      });
    }

    stage.querySelectorAll("[data-reveal-proof]").forEach(btn => {
      btn.addEventListener("click", () => {
        const card = btn.closest("[data-proof-card]");
        if (card) card.classList.remove("is-hidden");
      });
    });

    // Jump links
    stage.querySelectorAll("[data-jump]").forEach(a => {
      a.addEventListener("click", e => {
        e.preventDefault();
        const target = document.getElementById(a.getAttribute("data-jump"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });

    bindDynamicTriggers(stage);
    renderMath(stage);
  }

  function bindDynamicTriggers(root) {
    root.querySelectorAll("[data-go-tab]").forEach(el => {
      el.addEventListener("click", e => {
        e.preventDefault();
        clearSearchSilently();
        switchTab(el.getAttribute("data-go-tab"));
      });
    });
    root.querySelectorAll("[data-go-lab]").forEach(el => {
      el.addEventListener("click", () => {
        state.lab = el.getAttribute("data-go-lab");
        clearSearchSilently();
        switchTab("labs");
      });
    });
  }

  function clearSearchSilently() {
    searchQuery = "";
    const inp = document.getElementById("search-input");
    const clr = document.getElementById("search-clear");
    if (inp) inp.value = "";
    if (clr) clr.classList.remove("visible");
  }

  /* ========================================================================
     Interactive Labs Hub (4 Working Tools)
     ======================================================================== */
  function renderLabsPage(stage) {
    const labs = [
      { id: "crt", label: "CRT 中國剩餘定理驗算器" },
      { id: "perm", label: "Sₙ 排列循環合成圖" },
      { id: "img", label: "像與逆像往復實驗台" },
      { id: "flash", label: "12 大證明記憶翻卡" },
      { id: "quiz", label: "16 題高危陷阱測驗" }
    ];

    const subnav = labs.map(l => `
      <button type="button" class="lab-chip" role="tab" data-lab-tab="${l.id}" aria-selected="${state.lab === l.id ? "true" : "false"}">${escapeHtml(l.label)}</button>
    `).join("");

    stage.innerHTML = `
      <div class="labs-subnav" role="tablist" aria-label="互動實驗室工具切換">${subnav}</div>
      <div id="lab-body"></div>
    `;

    stage.querySelectorAll("[data-lab-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.lab = btn.getAttribute("data-lab-tab");
        renderLabsPage(stage);
      });
    });

    const body = document.getElementById("lab-body");
    if (state.lab === "crt") renderCrtLab(body);
    else if (state.lab === "perm") renderPermLab(body);
    else if (state.lab === "img") renderImageLab(body);
    else if (state.lab === "flash") renderFlashcardLab(body);
    else renderQuizLab(body);
  }

  /* ---------- Lab 1: CRT Calculator ---------- */
  function gcd(a, b) {
    a = Math.abs(a); b = Math.abs(b);
    while (b !== 0) { const t = b; b = a % b; a = t; }
    return a;
  }

  function extGcd(a, b) {
    if (b === 0) return { g: a, x: 1, y: 0 };
    const r = extGcd(b, a % b);
    return { g: r.g, x: r.y, y: r.x - Math.floor(a / b) * r.y };
  }

  function modPos(x, m) {
    return ((x % m) + m) % m;
  }

  function renderCrtLab(container) {
    const rowsHtml = state.crtRows.map((row, idx) => `
      <div class="crt-row">
        <span style="font-weight:700;min-width:22px;">(${idx + 1})</span>
        <span>$x \\equiv$</span>
        <input type="number" class="num-input" data-crt-a="${idx}" value="${row.a}" aria-label="第 ${idx + 1} 式餘數">
        <span style="font-family:var(--font-mono);font-size:0.9rem;font-weight:600;">(mod</span>
        <input type="number" min="2" class="num-input" data-crt-n="${idx}" value="${row.n}" aria-label="第 ${idx + 1} 式模數">
        <span style="font-family:var(--font-mono);font-size:0.9rem;font-weight:600;">)</span>
        ${state.crtRows.length > 2
          ? `<button type="button" class="icon-btn" style="margin-left:auto;" data-crt-del="${idx}">移除</button>`
          : ""}
      </div>
    `).join("");

    container.innerHTML = `
      <section class="lab-panel">
        <h2>中國剩餘定理（CRT）逐步驗算器（§4.5 定理 4.14）</h2>
        <p class="lab-desc">輸入 2–4 條同餘式，系統會先檢查模數是否<strong>兩兩互質</strong>，再用輾轉相除法求出每個 $N_j$、$y_j$、最小非負共同解 $x_0$ 並逐條回代驗算。</p>
        <div class="preset-row">
          <button type="button" class="sec-pill" id="crt-preset-ex9">載入範例 9 (mod 3, 7, 11)</button>
          <button type="button" class="sec-pill" id="crt-preset-75">載入習題 75 (mod 3, 5, 7)</button>
          <button type="button" class="sec-pill" id="crt-preset-76">載入習題 76 (mod 11, 17)</button>
          <button type="button" class="sec-pill" id="crt-preset-bad">測試非互質反例 (mod 4, 6)</button>
        </div>
        <div class="crt-rows">${rowsHtml}</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;">
          <button type="button" class="btn btn-forest" id="crt-solve-btn">計算並顯示步驟</button>
          ${state.crtRows.length < 4 ? `<button type="button" class="btn btn-subtle" id="crt-add-btn">新增同餘式</button>` : ""}
        </div>
        <div id="crt-result"></div>
      </section>
    `;

    const bindInputs = () => {
      container.querySelectorAll("[data-crt-a]").forEach(inp => {
        inp.addEventListener("input", () => {
          state.crtRows[Number(inp.getAttribute("data-crt-a"))].a = parseInt(inp.value, 10) || 0;
        });
      });
      container.querySelectorAll("[data-crt-n]").forEach(inp => {
        inp.addEventListener("input", () => {
          state.crtRows[Number(inp.getAttribute("data-crt-n"))].n = parseInt(inp.value, 10) || 0;
        });
      });
      container.querySelectorAll("[data-crt-del]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.crtRows.splice(Number(btn.getAttribute("data-crt-del")), 1);
          renderCrtLab(container);
        });
      });
    };
    bindInputs();

    const setPreset = rows => { state.crtRows = rows; renderCrtLab(container); };
    document.getElementById("crt-preset-ex9").addEventListener("click", () => setPreset([{ a: 1, n: 3 }, { a: 3, n: 7 }, { a: 5, n: 11 }]));
    document.getElementById("crt-preset-75").addEventListener("click", () => setPreset([{ a: 1, n: 3 }, { a: 2, n: 5 }, { a: 3, n: 7 }]));
    document.getElementById("crt-preset-76").addEventListener("click", () => setPreset([{ a: 4, n: 11 }, { a: 3, n: 17 }]));
    document.getElementById("crt-preset-bad").addEventListener("click", () => setPreset([{ a: 1, n: 4 }, { a: 2, n: 6 }]));

    const addBtn = document.getElementById("crt-add-btn");
    if (addBtn) {
      addBtn.addEventListener("click", () => {
        state.crtRows.push({ a: 1, n: 13 });
        renderCrtLab(container);
      });
    }

    const compute = () => {
      const out = document.getElementById("crt-result");
      const rows = state.crtRows;
      for (let i = 0; i < rows.length; i++) {
        if (!Number.isInteger(rows[i].n) || rows[i].n < 2) {
          out.innerHTML = `<div class="lab-output error">第 (${i + 1}) 式的模數必須是大於或等於 2 的整數。</div>`;
          return;
        }
      }
      for (let i = 0; i < rows.length; i++) {
        for (let j = i + 1; j < rows.length; j++) {
          const g = gcd(rows[i].n, rows[j].n);
          if (g !== 1) {
            out.innerHTML = `<div class="lab-output error"><strong>無法直接套用定理 4.14：</strong>模數 $n_${i + 1} = ${rows[i].n}$ 與 $n_${j + 1} = ${rows[j].n}$ 的最大公因數 $\\gcd(${rows[i].n}, ${rows[j].n}) = ${g} \\neq 1$，不滿足「兩兩互質」前提。</div>`;
            renderMath(out);
            return;
          }
        }
      }

      const N = rows.reduce((acc, r) => acc * r.n, 1);
      const terms = rows.map((r, i) => {
        const Ni = N / r.n;
        const eg = extGcd(Ni, r.n);
        const yi = modPos(eg.x, r.n);
        const contrib = r.a * Ni * yi;
        return { idx: i + 1, a: r.a, n: r.n, Ni, yi, contrib };
      });
      const rawSum = terms.reduce((s, t) => s + t.contrib, 0);
      const x0 = modPos(rawSum, N);

      const tableRows = terms.map(t => `
        <tr>
          <td class="center">$${t.idx}$</td>
          <td>$a_${t.idx}=${t.a},\\; n_${t.idx}=${t.n}$</td>
          <td>$N_${t.idx}=${N}/${t.n}=${t.Ni}$</td>
          <td>$${t.Ni} \\cdot ${t.yi} \\equiv 1 \\pmod{${t.n}}$</td>
          <td>$${t.a}\\cdot${t.Ni}\\cdot${t.yi}=${t.contrib}$</td>
        </tr>
      `).join("");

      const checks = terms.map(t =>
        `$${x0} \\bmod ${t.n} = ${modPos(x0, t.n)}$（目標 $${modPos(t.a, t.n)}$ ${modPos(x0, t.n) === modPos(t.a, t.n) ? "相符" : "不符"}）`
      ).join("；");

      out.innerHTML = `
        <div class="lab-output">
          <p style="margin-top:0;"><strong>Step 1：</strong>所有模數兩兩互質，總模數 $N = ${rows.map(r => r.n).join(" \\times ")} = ${N}$。</p>
          <div class="table-scroll">
            <table>
              <thead><tr><th class="center">i</th><th>餘數與模數</th><th>$N_i = N/n_i$</th><th>模反元素 $y_i$</th><th>單項貢獻 $a_i N_i y_i$</th></tr></thead>
              <tbody>${tableRows}</tbody>
            </table>
          </div>
          <p><strong>Step 2：</strong>相加得 $\\sum a_i N_i y_i = ${rawSum}$，對 $N=${N}$ 取最小非負同餘值：</p>
          <p style="font-size:1.08rem;margin:6px 0;"><span class="final-ans">$x \\equiv ${x0} \\pmod{${N}}$</span></p>
          <p style="margin-bottom:0;font-size:0.86rem;"><strong>回代驗算：</strong>${checks}。</p>
        </div>
      `;
      renderMath(out);
    };

    document.getElementById("crt-solve-btn").addEventListener("click", compute);
    renderMath(container);
    compute();
  }

  /* ---------- Lab 2: S_n Permutation Composition & SVG ---------- */
  function parsePerm(text, size) {
    const map = {};
    for (let i = 1; i <= size; i++) map[i] = i;
    const clean = text.replace(/\s+/g, "");
    if (!clean || clean === "i" || clean === "id") return { map, cycles: [] };
    const cycleMatches = clean.match(/\([0-9]+\)/g);
    if (!cycleMatches || cycleMatches.join("") !== clean) {
      throw new Error("請使用標準循環記號，例如 (124)(35) 或 (1342)(56)。");
    }
    const used = new Set();
    const cycles = [];
    for (const grp of cycleMatches) {
      const nums = grp.slice(1, -1).split("").map(Number);
      const local = new Set();
      for (const n of nums) {
        if (n < 1 || n > size) throw new Error(`元素 ${n} 超出範圍 1..${size}。`);
        if (local.has(n)) throw new Error(`循環 ${grp} 內出現重複數字 ${n}。`);
        if (used.has(n)) throw new Error(`請輸入互斥循環（數字 ${n} 重複出現在兩個括號中）。`);
        local.add(n); used.add(n);
      }
      if (nums.length > 1) {
        cycles.push(nums);
        for (let i = 0; i < nums.length; i++) {
          map[nums[i]] = nums[(i + 1) % nums.length];
        }
      }
    }
    return { map, cycles };
  }

  function composePerm(alpha, beta, size) {
    const out = {};
    for (let i = 1; i <= size; i++) out[i] = alpha[beta[i]];
    return out;
  }

  function invertPerm(p, size) {
    const out = {};
    for (let i = 1; i <= size; i++) out[p[i]] = i;
    return out;
  }

  function toCycles(map, size) {
    const seen = new Set();
    const cycles = [];
    for (let i = 1; i <= size; i++) {
      if (seen.has(i)) continue;
      const cyc = [];
      let cur = i;
      while (!seen.has(cur)) {
        seen.add(cur);
        cyc.push(cur);
        cur = map[cur];
      }
      if (cyc.length > 1) cycles.push(cyc);
    }
    return cycles;
  }

  function formatCycles(cycles) {
    if (!cycles.length) return "i (恆等排列)";
    return cycles.map(c => `(${c.join("")})`).join("");
  }

  function buildPermSvg(map, size) {
    const cycles = toCycles(map, size);
    const fixed = [];
    for (let i = 1; i <= size; i++) if (map[i] === i) fixed.push(i);
    const w = 520;
    const h = Math.max(115, 110 + (fixed.length ? 30 : 0));
    let svg = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="pm-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#4E2A63"/>
        </marker>
      </defs>`;

    const count = cycles.length || 1;
    const slotW = w / count;
    cycles.forEach((cyc, idx) => {
      const cx = slotW * idx + slotW / 2;
      const cy = 54;
      const r = cyc.length === 2 ? 32 : Math.min(38, slotW * 0.30);
      const pts = cyc.map((_, k) => {
        const ang = -Math.PI / 2 + (2 * Math.PI * k) / cyc.length;
        return { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
      });
      for (let k = 0; k < cyc.length; k++) {
        const p1 = pts[k];
        const p2 = pts[(k + 1) % cyc.length];
        const dx = p2.x - p1.x, dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        if (cyc.length === 2) {
          const nx = -dy / len * 10, ny = dx / len * 10;
          const sx = p1.x + dx / len * 14, sy = p1.y + dy / len * 14;
          const ex = p2.x - dx / len * 14, ey = p2.y - dy / len * 14;
          svg += `<path d="M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${((p1.x + p2.x)/2 + nx).toFixed(1)} ${((p1.y + p2.y)/2 + ny).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#4E2A63" stroke-width="1.5" marker-end="url(#pm-arr)"/>`;
        } else {
          const sx = p1.x + dx / len * 14, sy = p1.y + dy / len * 14;
          const ex = p2.x - dx / len * 15, ey = p2.y - dy / len * 15;
          svg += `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="#4E2A63" stroke-width="1.5" marker-end="url(#pm-arr)"/>`;
        }
      }
      pts.forEach((p, k) => {
        svg += `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="12.5" fill="#F6F0FA" stroke="#4E2A63" stroke-width="1.5"/>`;
        svg += `<text x="${p.x.toFixed(1)}" y="${(p.y + 4).toFixed(1)}" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#1A1E1C">${cyc[k]}</text>`;
      });
    });

    if (!cycles.length) {
      svg += `<text x="${w / 2}" y="58" font-size="12" font-weight="bold" text-anchor="middle" fill="#163A2C">恆等排列 i（所有元素皆指向自己）</text>`;
    }
    if (fixed.length) {
      svg += `<text x="${w / 2}" y="${h - 10}" font-size="10.5" text-anchor="middle" fill="#546059">不動點（1-cycles，通常省略）：${fixed.map(n => `(${n})`).join(" ")}</text>`;
    }
    svg += `</svg>`;
    return svg;
  }

  function renderPermLab(container) {
    container.innerHTML = `
      <section class="lab-panel">
        <h2>$S_6$ / $S_7$ 排列循環合成追蹤器（§5.3 命題 5.8）</h2>
        <p class="lab-desc">輸入互斥循環記號，即時計算 <strong>先右後左</strong> 的 $\\alpha\\circ\\beta$、$\\beta\\circ\\alpha$、反排列 $\\alpha^{-1},\\beta^{-1}$，並動態繪製 $\\alpha\\circ\\beta$ 的有向圖。</p>
        <div class="preset-row">
          <button type="button" class="sec-pill" id="pm-ex38">載入習題 38</button>
          <button type="button" class="sec-pill" id="pm-ex10">載入範例 10 (S₃)</button>
          <button type="button" class="sec-pill" id="pm-ex9">載入範例 9 (1342)(56)</button>
          <button type="button" class="sec-pill" id="pm-swap">交換 α 與 β</button>
        </div>
        <div class="perm-grid">
          <label class="field-group">
            <span>排列 $\\alpha$</span>
            <input type="text" class="text-input" id="pm-input-a" value="${escapeHtml(state.permA)}">
          </label>
          <label class="field-group">
            <span>排列 $\\beta$</span>
            <input type="text" class="text-input" id="pm-input-b" value="${escapeHtml(state.permB)}">
          </label>
        </div>
        <button type="button" class="btn btn-forest" id="pm-run-btn">計算合成並繪圖</button>
        <div id="pm-result"></div>
      </section>
    `;

    const run = () => {
      const aVal = document.getElementById("pm-input-a").value;
      const bVal = document.getElementById("pm-input-b").value;
      state.permA = aVal; state.permB = bVal;
      const out = document.getElementById("pm-result");
      try {
        const size = /[7]/.test(aVal + bVal) ? 7 : 6;
        const pa = parsePerm(aVal, size);
        const pb = parsePerm(bVal, size);
        const ab = composePerm(pa.map, pb.map, size);
        const ba = composePerm(pb.map, pa.map, size);
        const invA = invertPerm(pa.map, size);
        const invB = invertPerm(pb.map, size);

        const abStr = formatCycles(toCycles(ab, size));
        const baStr = formatCycles(toCycles(ba, size));
        const trace = [];
        for (let i = 1; i <= size; i++) {
          trace.push(`$${i} \\xrightarrow{\\beta} ${pb.map[i]} \\xrightarrow{\\alpha} ${ab[i]}$`);
        }

        out.innerHTML = `
          <div class="lab-output">
            <div class="compare-grid" style="margin-top:0;">
              <div class="compare-box">
                <strong>$\\alpha \\circ \\beta$（先 $\\beta$ 後 $\\alpha$）</strong>
                <div style="font-family:var(--font-mono);font-size:1.05rem;font-weight:700;color:var(--forest);margin-top:4px;">${escapeHtml(abStr)}</div>
              </div>
              <div class="compare-box">
                <strong>$\\beta \\circ \\alpha$（先 $\\alpha$ 後 $\\beta$）</strong>
                <div style="font-family:var(--font-mono);font-size:1.05rem;font-weight:700;color:var(--plum);margin-top:4px;">${escapeHtml(baStr)}</div>
              </div>
            </div>
            <p style="font-size:0.86rem;margin:10px 0 6px;">
              <strong>交換律檢查：</strong>${abStr === baStr ? "兩者相等（此對可交換）。" : "<strong>不相等！</strong>再次驗證排列合成一般不滿足交換律。"}<br>
              <strong>反排列（倒寫循環）：</strong>$\\alpha^{-1} = \\texttt{${escapeHtml(formatCycles(toCycles(invA, size)))}}$；$\\beta^{-1} = \\texttt{${escapeHtml(formatCycles(toCycles(invB, size)))}}$。
            </p>
            <p style="font-size:0.84rem;margin:6px 0;"><strong>逐元素追蹤（$\\alpha\\circ\\beta$）：</strong>${trace.join(" ｜ ")}</p>
            <div class="diagram-box" style="margin:10px 0 0;">
              ${buildPermSvg(ab, size)}
              <div class="diagram-caption">$\\alpha \\circ \\beta = ${escapeHtml(abStr)}$ 的動態循環有向圖</div>
            </div>
          </div>
        `;
        renderMath(out);
      } catch (err) {
        out.innerHTML = `<div class="lab-output error">${escapeHtml(err.message)}</div>`;
      }
    };

    document.getElementById("pm-run-btn").addEventListener("click", run);
    document.getElementById("pm-ex38").addEventListener("click", () => {
      state.permA = "(124)(35)"; state.permB = "(145)(326)"; renderPermLab(container);
    });
    document.getElementById("pm-ex10").addEventListener("click", () => {
      state.permA = "(23)"; state.permB = "(13)"; renderPermLab(container);
    });
    document.getElementById("pm-ex9").addEventListener("click", () => {
      state.permA = "(1342)(56)"; state.permB = "(1243)(56)"; renderPermLab(container);
    });
    document.getElementById("pm-swap").addEventListener("click", () => {
      const t = state.permA; state.permA = state.permB; state.permB = t; renderPermLab(container);
    });

    renderMath(container);
    run();
  }

  /* ---------- Lab 3: Images & Inverse Images Playground ---------- */
  const IMG_PRESETS = {
    fig512: {
      name: "課本圖 5.12（非 1–1 且非映成）",
      desc: "偶數 → 6，奇數 → 7；8 沒有任何原像。最適合觀察兩邊都不相等！",
      X: [1, 2, 3, 4, 5],
      Y: [6, 7, 8],
      fn: x => (x % 2 === 0 ? 6 : 7)
    },
    inj: {
      name: "一對一，但不映成",
      desc: "1→6, 2→7, 3→8；9 是空靶。此時 $f^{-1}(f(A))=A$ 必成立，但 $f(f^{-1}(B))$ 未必等於 $B$！",
      X: [1, 2, 3],
      Y: [6, 7, 8, 9],
      fn: x => x + 5
    },
    bij: {
      name: "雙射（一對一且映成）",
      desc: "1→7, 2→6, 3→8。兩條往復包含式永遠都是等號！",
      X: [1, 2, 3],
      Y: [6, 7, 8],
      fn: x => ({ 1: 7, 2: 6, 3: 8 }[x])
    }
  };

  function fmtSet(arr) {
    if (!arr.length) return "\\varnothing";
    return "\\{" + arr.slice().sort((a, b) => a - b).join(", ") + "\\}";
  }

  function renderImageLab(container) {
    const preset = IMG_PRESETS[state.imgFn] || IMG_PRESETS.fig512;
    state.imgA = state.imgA.filter(x => preset.X.includes(x));
    state.imgB = state.imgB.filter(y => preset.Y.includes(y));

    const presetBtns = Object.entries(IMG_PRESETS).map(([k, v]) => `
      <button type="button" class="sec-pill" data-img-preset="${k}" style="${state.imgFn === k ? "background:var(--surface-chalk);color:#fff;border-color:var(--surface-chalk);" : ""}">${escapeHtml(v.name)}</button>
    `).join("");

    const aChips = preset.X.map(x => `
      <button type="button" class="toggle-chip" data-toggle-a="${x}" aria-pressed="${state.imgA.includes(x) ? "true" : "false"}">${x}</button>
    `).join("");
    const bChips = preset.Y.map(y => `
      <button type="button" class="toggle-chip" data-toggle-b="${y}" aria-pressed="${state.imgB.includes(y) ? "true" : "false"}">${y}</button>
    `).join("");

    // Compute sets
    const fA = [...new Set(state.imgA.map(preset.fn))].sort((a, b) => a - b);
    const invfA = preset.X.filter(x => fA.includes(preset.fn(x)));
    const invB = preset.X.filter(x => state.imgB.includes(preset.fn(x)));
    const fInvB = [...new Set(invB.map(preset.fn))].sort((a, b) => a - b);

    const eqA = fmtSet(state.imgA) === fmtSet(invfA);
    const eqB = fmtSet(state.imgB) === fmtSet(fInvB);

    // Build SVG arrow diagram
    const h = Math.max(150, Math.max(preset.X.length, preset.Y.length) * 34 + 36);
    const posX = {}, posY = {};
    preset.X.forEach((x, i) => { posX[x] = 36 + i * ((h - 60) / Math.max(1, preset.X.length - 1)); });
    preset.Y.forEach((y, i) => { posY[y] = 36 + i * ((h - 60) / Math.max(1, preset.Y.length - 1)); });
    if (preset.X.length === 1) posX[preset.X[0]] = h / 2;
    if (preset.Y.length === 1) posY[preset.Y[0]] = h / 2;

    let svg = `<svg width="360" height="${h}" viewBox="0 0 360 ${h}" xmlns="http://www.w3.org/2000/svg">
      <text x="84" y="18" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#163A2C">定義域 X (橘色=在 A 內)</text>
      <text x="276" y="18" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#4E2A63">對應域 Y (紫色=在 B 內)</text>`;
    preset.X.forEach(x => {
      const y = preset.fn(x);
      const fromA = state.imgA.includes(x);
      const toB = state.imgB.includes(y);
      const stroke = fromA ? "#8A4F0F" : (toB ? "#4E2A63" : "#9FB0A5");
      const sw = (fromA || toB) ? 2.1 : 1.2;
      svg += `<line x1="99" y1="${posX[x]}" x2="261" y2="${posY[y]}" stroke="${stroke}" stroke-width="${sw}"/>`;
    });
    preset.X.forEach(x => {
      const inA = state.imgA.includes(x);
      svg += `<circle cx="84" cy="${posX[x]}" r="13" fill="${inA ? "#FCF8EE" : "#FFFFFF"}" stroke="${inA ? "#8A4F0F" : "#9FB0A5"}" stroke-width="${inA ? 2 : 1.2}"/>`;
      svg += `<text x="84" y="${posX[x] + 4}" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#1A1E1C">${x}</text>`;
    });
    preset.Y.forEach(y => {
      const inB = state.imgB.includes(y);
      svg += `<circle cx="276" cy="${posY[y]}" r="13" fill="${inB ? "#F6F0FA" : "#FFFFFF"}" stroke="${inB ? "#4E2A63" : "#9FB0A5"}" stroke-width="${inB ? 2 : 1.2}"/>`;
      svg += `<text x="276" y="${posY[y] + 4}" font-size="10.5" font-weight="bold" text-anchor="middle" fill="#1A1E1C">${y}</text>`;
    });
    svg += `</svg>`;

    container.innerHTML = `
      <section class="lab-panel">
        <h2>集合的像 $f(A)$ 與逆像 $f^{-1}(B)$ 往復實驗台（§5.6 定理 5.11）</h2>
        <p class="lab-desc">切換三種函數並自由點選 $A \\subseteq X$、$B \\subseteq Y$，親眼觀察為什麼「非一對一會讓 $f^{-1}(f(A))$ 變大」、「非映成會讓 $f(f^{-1}(B))$ 變小」。</p>
        <div class="preset-row">${presetBtns}</div>
        <p style="font-size:0.86rem;color:var(--ink-muted);margin:0 0 10px;">${preset.desc}</p>
        <div class="perm-grid">
          <div class="field-group"><span>選取子集合 $A \\subseteq X$</span><div class="toggle-chip-group">${aChips}</div></div>
          <div class="field-group"><span>選取子集合 $B \\subseteq Y$</span><div class="toggle-chip-group">${bChips}</div></div>
        </div>
        <div class="diagram-box">${svg}</div>
        <div class="compare-grid">
          <div class="compare-box ${eqA ? "is-eq" : "is-neq"}">
            <strong>定理 5.11(c)(d)：$A$ 與 $f^{-1}(f(A))$</strong>
            <p style="margin:5px 0;">$A = ${fmtSet(state.imgA)}$<br>$f(A) = ${fmtSet(fA)}$<br>$f^{-1}(f(A)) = ${fmtSet(invfA)}$</p>
            <div><strong>${eqA ? "兩者相等！" : "嚴格真包含 $A \\subsetneq f^{-1}(f(A))$（撞同靶造成多抓原像）"}</strong></div>
          </div>
          <div class="compare-box ${eqB ? "is-eq" : "is-neq"}">
            <strong>定理 5.11(a)(b)：$f(f^{-1}(B))$ 與 $B$</strong>
            <p style="margin:5px 0;">$B = ${fmtSet(state.imgB)}$<br>$f^{-1}(B) = ${fmtSet(invB)}$<br>$f(f^{-1}(B)) = ${fmtSet(fInvB)}$</p>
            <div><strong>${eqB ? "兩者相等！（因 $B \\subseteq f(X)$）" : "嚴格真包含 $f(f^{-1}(B)) \\subsetneq B$（含空靶，不在值域）"}</strong></div>
          </div>
        </div>
      </section>
    `;

    container.querySelectorAll("[data-img-preset]").forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.getAttribute("data-img-preset");
        state.imgFn = key;
        if (key === "fig512") { state.imgA = [3, 5]; state.imgB = [7, 8]; }
        else if (key === "inj") { state.imgA = [1, 2]; state.imgB = [6, 9]; }
        else { state.imgA = [1, 3]; state.imgB = [6, 8]; }
        renderImageLab(container);
      });
    });

    container.querySelectorAll("[data-toggle-a]").forEach(btn => {
      btn.addEventListener("click", () => {
        const v = Number(btn.getAttribute("data-toggle-a"));
        state.imgA = state.imgA.includes(v) ? state.imgA.filter(n => n !== v) : [...state.imgA, v];
        renderImageLab(container);
      });
    });
    container.querySelectorAll("[data-toggle-b]").forEach(btn => {
      btn.addEventListener("click", () => {
        const v = Number(btn.getAttribute("data-toggle-b"));
        state.imgB = state.imgB.includes(v) ? state.imgB.filter(n => n !== v) : [...state.imgB, v];
        renderImageLab(container);
      });
    });
    renderMath(container);
  }

  /* ---------- Lab 4: 12 Proof Flashcards ---------- */
  function renderFlashcardLab(container) {
    const cards = DATA.flashcards;
    const i = ((state.cardIndex % cards.length) + cards.length) % cards.length;
    state.cardIndex = i;
    const card = cards[i];
    const mastered = !!state.masteredCards[card.id];
    const mTotal = cards.filter(c => state.masteredCards[c.id]).length;

    const stepsHtml = card.steps.map(s => `<li>${s}</li>`).join("");

    container.innerHTML = `
      <section class="lab-panel">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;">
          <h2 style="margin:0;">12 大必考證明記憶翻卡</h2>
          <span class="chapter-link-count">已背熟 ${mTotal} / ${cards.length}</span>
        </div>
        <p class="lab-desc">點擊卡片翻面（顯示 3 步關鍵骨架），背順了再按下「標記已背熟」。</p>
        <div class="flashcard-stage">
          <button type="button" class="flashcard${state.cardFlipped ? " flipped" : ""}" id="fc-card-btn" aria-label="翻轉記憶卡">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
                <span class="tag-pill tag-prf">${escapeHtml(card.tag)}</span>
                <span style="font-size:0.8rem;color:var(--ink-muted);font-variant-numeric:tabular-nums;">第 ${i + 1} / ${cards.length} 張</span>
              </div>
              <div class="flashcard-title">${card.title}</div>
              ${state.cardFlipped
                ? `<ol style="margin:10px 0 0;padding-left:20px;line-height:1.68;color:var(--ink);">${stepsHtml}</ol>`
                : `<p style="margin:14px 0 0;font-size:0.98rem;color:var(--ink-secondary);">${card.prompt}</p>`}
            </div>
            <div style="font-size:0.8rem;font-weight:700;color:var(--plum);">
              ${state.cardFlipped ? "點擊翻回題目正面" : "點擊查看 3 步證明骨架"}
            </div>
          </button>
        </div>
        <div class="flashcard-controls">
          <div style="display:flex;gap:8px;">
            <button type="button" class="btn btn-subtle" id="fc-prev">← 上一張</button>
            <button type="button" class="btn btn-subtle" id="fc-next">下一張 →</button>
          </div>
          <button type="button" class="btn ${mastered ? "btn-forest" : "btn-subtle"}" id="fc-master">
            ${mastered ? "已背熟（點擊取消）" : "標記已背熟"}
          </button>
        </div>
      </section>
    `;

    document.getElementById("fc-card-btn").addEventListener("click", () => {
      state.cardFlipped = !state.cardFlipped;
      renderFlashcardLab(container);
    });
    document.getElementById("fc-prev").addEventListener("click", () => {
      state.cardIndex -= 1; state.cardFlipped = false; renderFlashcardLab(container);
    });
    document.getElementById("fc-next").addEventListener("click", () => {
      state.cardIndex += 1; state.cardFlipped = false; renderFlashcardLab(container);
    });
    document.getElementById("fc-master").addEventListener("click", () => {
      state.masteredCards[card.id] = !state.masteredCards[card.id];
      saveState();
      updateProgressUI();
      renderFlashcardLab(container);
    });
    renderMath(container);
  }

  /* ---------- Lab 5: 16-Question Trap Quiz ---------- */
  function renderQuizLab(container) {
    const allQ = DATA.quiz;
    let answered = 0, correct = 0;
    allQ.forEach(item => {
      if (state.quizAnswers[item.id] !== undefined) {
        answered++;
        if (state.quizAnswers[item.id] === item.ans) correct++;
      }
    });

    const itemsToShow = state.quizOnlyWrong
      ? allQ.filter(item => state.quizAnswers[item.id] !== undefined && state.quizAnswers[item.id] !== item.ans)
      : allQ;

    const listHtml = itemsToShow.length
      ? itemsToShow.map((item, idx) => {
          const picked = state.quizAnswers[item.id];
          const isAnswered = picked !== undefined;
          const opts = item.options.map((opt, oi) => {
            let cls = "quiz-opt";
            if (isAnswered) {
              if (oi === item.ans) cls += " correct";
              else if (oi === picked) cls += " wrong";
            }
            return `<button type="button" class="${cls}" data-qid="${item.id}" data-oi="${oi}" ${isAnswered ? "disabled" : ""}>${opt}</button>`;
          }).join("");

          const statusTxt = !isAnswered
            ? "尚未作答"
            : (picked === item.ans ? '<span class="yes-badge">答對</span>' : '<span class="no-badge">答錯</span>');

          return `
            <article class="quiz-item">
              <div class="quiz-q-head">
                <span><strong>第 ${idx + 1} 題</strong> ・ ${escapeHtml(item.ch)}</span>
                <span>${statusTxt}</span>
              </div>
              <p class="quiz-q-text">${item.q}</p>
              <div class="quiz-options">${opts}</div>
              ${isAnswered ? `<div class="quiz-explain"><strong>解析與反例：</strong>${item.explain}</div>` : ""}
            </article>
          `;
        }).join("")
      : `<div class="lab-output" style="text-align:center;">目前沒有答錯的題目！切換回「顯示全部」繼續練習。</div>`;

    container.innerHTML = `
      <section class="lab-panel">
        <h2>16 題高危陷阱隨堂測驗（Ch.4–Ch.7）</h2>
        <p class="lab-desc">專打段考最常失分的反例與定理前提：每題作答後立即顯示對錯與完整推導。</p>
        <div class="quiz-summary">
          <div>已作答 <strong>${answered} / ${allQ.length}</strong> 題 ・ 答對 <strong>${correct}</strong> 題${answered ? `（正確率 <strong>${Math.round((correct / answered) * 100)}%</strong>）` : ""}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button type="button" class="sec-pill" id="quiz-filter-wrong">${state.quizOnlyWrong ? "顯示全部 16 題" : "只看答錯題"}</button>
            <button type="button" class="sec-pill" id="quiz-reset">全部重做</button>
          </div>
        </div>
        ${listHtml}
      </section>
    `;

    container.querySelectorAll("[data-qid]").forEach(btn => {
      btn.addEventListener("click", () => {
        const qid = btn.getAttribute("data-qid");
        const oi = Number(btn.getAttribute("data-oi"));
        state.quizAnswers[qid] = oi;
        saveState();
        renderQuizLab(container);
      });
    });

    document.getElementById("quiz-filter-wrong").addEventListener("click", () => {
      state.quizOnlyWrong = !state.quizOnlyWrong;
      renderQuizLab(container);
    });
    document.getElementById("quiz-reset").addEventListener("click", () => {
      state.quizAnswers = {};
      state.quizOnlyWrong = false;
      saveState();
      renderQuizLab(container);
    });
    renderMath(container);
  }

  /* ========================================================================
     Bootstrap
     ======================================================================== */
  function init() {
    applyTheme(state.theme);

    // Top nav tabs
    document.querySelectorAll(".nav-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        clearSearchSilently();
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    // Brand home & hero buttons
    document.getElementById("brand-home").addEventListener("click", e => {
      e.preventDefault();
      clearSearchSilently();
      switchTab("overview");
    });
    document.querySelectorAll(".hero [data-go-tab], .site-footer [data-go-tab]").forEach(el => {
      el.addEventListener("click", e => {
        e.preventDefault();
        clearSearchSilently();
        switchTab(el.getAttribute("data-go-tab"));
      });
    });

    // Theme toggle
    document.getElementById("theme-toggle").addEventListener("click", () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
      saveState();
    });

    // Search
    const searchInput = document.getElementById("search-input");
    const searchClear = document.getElementById("search-clear");
    let searchTimer = null;
    searchInput.addEventListener("input", () => {
      clearTimeout(searchTimer);
      searchQuery = searchInput.value;
      searchClear.classList.toggle("visible", !!searchQuery.trim());
      searchTimer = setTimeout(renderMain, 140);
    });
    searchClear.addEventListener("click", clearSearch);

    // Reset progress
    document.getElementById("reset-progress").addEventListener("click", () => {
      if (!confirm("確定要清除所有已讀熟小節、證明翻卡與測驗作答紀錄嗎？")) return;
      state.doneSections = {};
      state.masteredCards = {};
      state.quizAnswers = {};
      saveState();
      renderMain();
    });

    // Restore hash route
    const h = (location.hash || "").replace("#", "");
    const initialTab = TAB_ORDER.includes(h) ? h : "overview";
    switchTab(initialTab, true);

    // Re-render KaTeX once CDN script finishes loading
    window.addEventListener("load", () => {
      renderMath(document.getElementById("stage-content"));
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
