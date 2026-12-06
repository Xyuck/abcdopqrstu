(() => {
  "use strict";
  if (window.__LAWCHESS_CONTENT_LOADED__) return;
  window.__LAWCHESS_CONTENT_LOADED__ = true;

  const ENGINE_URL = "https://raw.githubusercontent.com/Xyuck/abcdopqrstu/main/ppti.js";
  const STORAGE_KEY = "lawchess_cfg_v2";

  const DEFAULT_CFG = {
    enabled: true,
    depth: 12,
    movetime: 600,
    style: "god",
    skillLevel: 20,
    gambitMode: false,
    rushMate: true,
    playerColor: "#8b5cf6",
    opponentColor: "#ef4444",
    showOpponentPreview: true,
    panelX: 16,
    panelY: 80
  };

  let cfg = { ...DEFAULT_CFG };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    if (saved) cfg = { ...DEFAULT_CFG, ...saved };
  } catch (_) {}

  const saveCfg = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg)); } catch (_) {}
  };

  let worker = null;
  let mainThreadFallback = false;
  let engineReady = false;
  let isSearching = false;
  let lastBoardFen = "";
  let pinnedBestMove = null;
  let pinnedOppMove = null;

  let stats = {
    score: "+0.00",
    winpct: 50,
    depth: 0,
    pv: "-",
    engineName: "Fetching GitHub Engine..."
  };

  function runMainThreadFallback(scriptText) {
    try {
      mainThreadFallback = true;
      const sandbox = {
        postMessage: (msg) => handleWorkerMsg(String(msg || "").trim()),
        onmessage: null
      };
      const wrapped = `
        (function(self, postMessage){
          ${scriptText}
          return self.onmessage;
        })
      `;
      const factory = (0, eval)(wrapped);
      const handler = factory(sandbox, sandbox.postMessage);
      if (typeof handler !== "function") throw new Error("No onmessage handler");
      sandbox.onmessage = handler;
      worker = {
        postMessage: (cmd) => {
          setTimeout(() => {
            try { sandbox.onmessage({ data: cmd }); }
            catch (e) { stats.engineName = "Fallback Err: " + e.message; updateUI(); }
          }, 0);
        }
      };
      stats.engineName = "ppti.js (Main Thread)";
      sendCmd("uci");
      applyOptions();
      sendCmd("isready");
    } catch (err) {
      stats.engineName = "Err: " + (err && err.message ? err.message : "Init failed");
      updateUI();
    }
  }

  async function bootEngine() {
    let scriptText = "";
    try {
      stats.engineName = "Fetching ppti.js...";
      updateUI();

      const res = await fetch(`${ENGINE_URL}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      scriptText = await res.text();
      if (!scriptText || scriptText.length < 100) throw new Error("Empty script");
    } catch (err) {
      stats.engineName = "Fetch Err: " + (err && err.message ? err.message : "Network");
      updateUI();
      return;
    }

    try {
      const blob = new Blob([scriptText], { type: "application/javascript" });
      const blobUrl = URL.createObjectURL(blob);
      const w = new Worker(blobUrl);

      let workerBooted = false;
      const bootTimer = setTimeout(() => {
        if (!workerBooted && !engineReady) {
          try { w.terminate(); } catch (_) {}
          runMainThreadFallback(scriptText);
        }
      }, 1500);

      w.onmessage = (e) => {
        workerBooted = true;
        clearTimeout(bootTimer);
        handleWorkerMsg(String(e.data || "").trim());
      };
      w.onerror = (err) => {
        clearTimeout(bootTimer);
        if (!workerBooted && !mainThreadFallback) {
          try { w.terminate(); } catch (_) {}
          runMainThreadFallback(scriptText);
        } else {
          const msg = err && err.message ? err.message : "Worker runtime error";
          stats.engineName = "Worker Err: " + msg;
          updateUI();
        }
      };

      worker = w;
      sendCmd("uci");
      applyOptions();
      sendCmd("isready");
    } catch (_) {
      runMainThreadFallback(scriptText);
    }
  }

  function sendCmd(cmd) {
    if (worker) worker.postMessage(cmd);
  }

  function applyOptions() {
    sendCmd(`setoption name Style value ${cfg.style}`);
    sendCmd(`setoption name Skill Level value ${cfg.skillLevel}`);
    sendCmd(`setoption name GambitMode value ${cfg.gambitMode}`);
    sendCmd(`setoption name RushMate value ${cfg.rushMate}`);
    sendCmd("setoption name MultiPV value 1");
  }

  function handleWorkerMsg(line) {
    if (!line) return;

    if (line.startsWith("id name ")) {
      const suffix = mainThreadFallback ? " [MT]" : "";
      stats.engineName = line.slice(8).trim() + suffix;
      updateUI();
      return;
    }

    if (line === "readyok") {
      engineReady = true;
      updateUI();
      const boardEl = getBoardEl();
      if (boardEl && cfg.enabled) {
        const fen = extractFen(boardEl);
        if (fen) startAnalysis(fen);
      }
      return;
    }

    if (line.startsWith("info ")) {
      const dM = line.match(/\bdepth\s+(\d+)/);
      const cpM = line.match(/\bscore\s+cp\s+(-?\d+)/);
      const mateM = line.match(/\bscore\s+mate\s+(-?\d+)/);
      const wpM = line.match(/\bwinpct=(\d+)/);
      const pvM = line.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?(?:\s+[a-h][1-8][a-h][1-8][qrbn]?)*)/);

      if (dM) stats.depth = parseInt(dM[1], 10);
      if (mateM) {
        const m = parseInt(mateM[1], 10);
        stats.score = m > 0 ? `#${m}` : `#-${Math.abs(m)}`;
        stats.winpct = m > 0 ? 99 : 1;
      } else if (cpM) {
        const rawCp = parseInt(cpM[1], 10);
        stats.score = ((rawCp >= 0 ? "+" : "") + (rawCp / 100).toFixed(2));
        if (!wpM) {
          stats.winpct = Math.max(1, Math.min(99, Math.round(50 + 50 * (2 / Math.PI) * Math.atan(rawCp / 350))));
        }
      }
      if (wpM) stats.winpct = parseInt(wpM[1], 10);
      if (pvM) {
        stats.pv = pvM[1];
        const parts = pvM[1].split(/\s+/);
        if (parts[0]) pinnedBestMove = parts[0];
        pinnedOppMove = parts[1] || null;
        renderBoxes();
      }
      updateUI();
      return;
    }

    if (line.startsWith("bestmove ")) {
      isSearching = false;
      const bm = line.split(/\s+/)[1];
      if (bm && bm !== "0000") {
        pinnedBestMove = bm;
        renderBoxes();
      }
      updateUI();
    }
  }

  function getBoardEl() {
    return document.querySelector("wc-chess-board, chess-board");
  }

  function isFlipped(boardEl) {
    if (!boardEl) return false;
    return boardEl.classList.contains("flipped") || boardEl.getAttribute("flipped") === "true";
  }

  function extractFen(boardEl) {
    if (!boardEl) return null;
    const pieces = boardEl.querySelectorAll(".piece");
    if (!pieces.length) return null;

    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    const map = {
      wp: "P", wn: "N", wb: "B", wr: "R", wq: "Q", wk: "K",
      bp: "p", bn: "n", bb: "b", br: "r", bq: "q", bk: "k"
    };

    pieces.forEach((el) => {
      const cls = el.className.split(/\s+/);
      let pCode = null, sqCode = null;
      for (const c of cls) {
        if (map[c]) pCode = map[c];
        else if (/^square-\d{2}$/.test(c)) sqCode = c.slice(7);
      }
      if (!pCode || !sqCode) return;
      const file = parseInt(sqCode[0], 10) - 1;
      const rank = 8 - parseInt(sqCode[1], 10);
      if (rank >= 0 && rank < 8 && file >= 0 && file < 8) {
        grid[rank][file] = pCode;
      }
    });

    const rows = [];
    for (let r = 0; r < 8; r++) {
      let empty = 0, s = "";
      for (let f = 0; f < 8; f++) {
        if (!grid[r][f]) empty++;
        else {
          if (empty) { s += empty; empty = 0; }
          s += grid[r][f];
        }
      }
      if (empty) s += empty;
      rows.push(s);
    }

    let turn = "w";
    const plies = document.querySelectorAll(".node[data-ply], [data-ply]");
    if (plies.length > 0) {
      turn = plies.length % 2 === 0 ? "w" : "b";
    } else {
      const hlSquares = boardEl.querySelectorAll(".highlight");
      for (const hl of hlSquares) {
        const sqCls = Array.from(hl.classList).find((c) => /^square-\d{2}$/.test(c));
        if (sqCls) {
          const pOnSq = boardEl.querySelector(`.piece.${sqCls}`);
          if (pOnSq) {
            const isWhite = Array.from(pOnSq.classList).some((c) => /^w[pnbrqk]$/.test(c));
            turn = isWhite ? "b" : "w";
            break;
          }
        }
      }
    }

    let castling = "";
    if (grid[7][4] === "K") {
      if (grid[7][7] === "R") castling += "K";
      if (grid[7][0] === "R") castling += "Q";
    }
    if (grid[0][4] === "k") {
      if (grid[0][7] === "r") castling += "k";
      if (grid[0][0] === "r") castling += "q";
    }
    if (!castling) castling = "-";

    return `${rows.join("/")} ${turn} ${castling} - 0 1`;
  }

  function ensureLayer(boardEl) {
    let layer = boardEl.querySelector("#lawchess-boxes");
    if (!layer) {
      layer = document.createElement("div");
      layer.id = "lawchess-boxes";
      Object.assign(layer.style, {
        position: "absolute",
        inset: "0",
        pointerEvents: "none",
        zIndex: "45"
      });
      boardEl.appendChild(layer);
    }
    return layer;
  }

  function sqToXy(sq, flipped) {
    const file = sq.charCodeAt(0) - 97;
    const rank = parseInt(sq[1], 10) - 1;
    const x = flipped ? (7 - file) * 12.5 : file * 12.5;
    const y = flipped ? rank * 12.5 : (7 - rank) * 12.5;
    return { x, y };
  }

  function makeBox(layer, sq, color, flipped, dashed) {
    if (!sq || sq.length < 2) return;
    const { x, y } = sqToXy(sq, flipped);
    const el = document.createElement("div");
    Object.assign(el.style, {
      position: "absolute",
      left: `${x}%`,
      top: `${y}%`,
      width: "12.5%",
      height: "12.5%",
      boxSizing: "border-box",
      border: `2.5px ${dashed ? "dashed" : "solid"} ${color}`,
      background: `${color}26`,
      borderRadius: "4px"
    });
    layer.appendChild(el);
  }

  function renderBoxes() {
    const boardEl = getBoardEl();
    if (!boardEl) return;
    const layer = ensureLayer(boardEl);
    layer.innerHTML = "";
    if (!cfg.enabled) return;

    const flipped = isFlipped(boardEl);
    if (pinnedBestMove && pinnedBestMove.length >= 4) {
      makeBox(layer, pinnedBestMove.slice(0, 2), cfg.playerColor, flipped, false);
      makeBox(layer, pinnedBestMove.slice(2, 4), cfg.playerColor, flipped, false);
    }
    if (cfg.showOpponentPreview && pinnedOppMove && pinnedOppMove.length >= 4) {
      makeBox(layer, pinnedOppMove.slice(0, 2), cfg.opponentColor, flipped, true);
      makeBox(layer, pinnedOppMove.slice(2, 4), cfg.opponentColor, flipped, true);
    }
  }

  function startAnalysis(fen) {
    if (!engineReady || !cfg.enabled || !fen) return;
    if (isSearching) sendCmd("stop");
    isSearching = true;
    lastBoardFen = fen;
    applyOptions();
    sendCmd(`position fen ${fen}`);
    sendCmd(`go depth ${cfg.depth} movetime ${cfg.movetime}`);
  }

  setInterval(() => {
    const boardEl = getBoardEl();
    if (!boardEl) return;
    if (!cfg.enabled) {
      const layer = boardEl.querySelector("#lawchess-boxes");
      if (layer) layer.innerHTML = "";
      return;
    }
    const fen = extractFen(boardEl);
    if (!fen) return;

    if (fen.split(" ")[0] !== lastBoardFen.split(" ")[0]) {
      startAnalysis(fen);
    } else {
      renderBoxes();
    }
  }, 300);

  const refs = {};

  function buildPanel() {
    if (document.getElementById("lawchess-ui")) return;

    const panel = document.createElement("div");
    panel.id = "lawchess-ui";
    Object.assign(panel.style, {
      position: "fixed",
      left: `${cfg.panelX}px`,
      top: `${cfg.panelY}px`,
      width: "252px",
      background: "#0d0d12",
      color: "#e5e7eb",
      border: "1px solid #262636",
      borderRadius: "12px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      fontSize: "12px",
      zIndex: "999999",
      boxShadow: "0 12px 30px rgba(0,0,0,0.65)",
      overflow: "hidden",
      userSelect: "none",
      willChange: "transform"
    });

    panel.innerHTML = `
      <div id="lc-head" style="display:flex;align-items:center;justify-content:space-between;padding:9px 12px;background:#14141d;border-bottom:1px solid #232332;cursor:grab;">
        <div style="display:flex;align-items:center;gap:7px;">
          <span style="width:8px;height:8px;border-radius:50%;background:#8b5cf6;display:inline-block;"></span>
          <span style="font-weight:700;letter-spacing:0.4px;color:#f3f4f6;">LAWCHESS</span>
        </div>
        <div style="display:flex;gap:5px;">
          <button id="lc-t-main" style="background:#8b5cf6;color:#fff;border:none;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">Engine</button>
          <button id="lc-t-about" style="background:#1e1e2a;color:#9ca3af;border:none;border-radius:6px;padding:2px 8px;font-size:11px;cursor:pointer;">About</button>
          <button id="lc-min" style="background:#1e1e2a;color:#9ca3af;border:none;border-radius:6px;padding:2px 7px;font-size:11px;cursor:pointer;">-</button>
        </div>
      </div>

      <div id="lc-p-main" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px;">
        <div style="background:#14141d;border:1px solid #232332;border-radius:8px;padding:8px;">
          <div style="display:flex;justify-content:space-between;margin-bottom:4px;">
            <span id="lc-eval" style="font-weight:700;font-size:14px;color:#a78bfa;">+0.00</span>
            <span id="lc-win" style="color:#9ca3af;">Win 50%</span>
            <span id="lc-d" style="color:#9ca3af;">D0</span>
          </div>
          <div style="height:5px;background:#232332;border-radius:99px;overflow:hidden;margin-bottom:6px;">
            <div id="lc-bar" style="width:50%;height:100%;background:#8b5cf6;transition:width 0.2s;"></div>
          </div>
          <div id="lc-pv" style="font-family:monospace;font-size:11px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">PV: -</div>
          <div id="lc-eng" style="font-size:10px;color:#6b7280;margin-top:3px;word-break:break-word;">Fetching GitHub Engine...</div>
        </div>

        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Overlay Active</span>
          <input id="lc-en" type="checkbox" ${cfg.enabled ? "checked" : ""} style="accent-color:#8b5cf6;">
        </label>

        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Style</span>
          <select id="lc-st" style="background:#181822;color:#f3f4f6;border:1px solid #2b2b3d;border-radius:6px;padding:3px 6px;">
            ${["noob","normal","human","pro","athlete","hacker","god"].map(s =>
              `<option value="${s}" ${cfg.style === s ? "selected" : ""}>${s.toUpperCase()}</option>`
            ).join("")}
          </select>
        </label>

        <div>
          <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
            <span>Depth</span>
            <span id="lc-dv">${cfg.depth}</span>
          </div>
          <input id="lc-di" type="range" min="1" max="20" value="${cfg.depth}" style="width:100%;accent-color:#8b5cf6;">
        </div>

        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Alien / Gambit Mode</span>
          <input id="lc-gm" type="checkbox" ${cfg.gambitMode ? "checked" : ""} style="accent-color:#8b5cf6;">
        </label>

        <label style="display:flex;justify-content:space-between;align-items:center;">
          <span>Rush Mate</span>
          <input id="lc-rm" type="checkbox" ${cfg.rushMate ? "checked" : ""} style="accent-color:#8b5cf6;">
        </label>

        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <label style="display:flex;align-items:center;gap:5px;">
            <span>You</span>
            <input id="lc-cy" type="color" value="${cfg.playerColor}" style="width:24px;height:20px;border:none;background:none;cursor:pointer;">
          </label>
          <label style="display:flex;align-items:center;gap:5px;">
            <span>Opp</span>
            <input id="lc-co" type="color" value="${cfg.opponentColor}" style="width:24px;height:20px;border:none;background:none;cursor:pointer;">
          </label>
          <button id="lc-scan" style="background:#8b5cf6;color:#fff;border:none;border-radius:6px;padding:4px 9px;font-size:11px;cursor:pointer;">Scan</button>
        </div>
      </div>

      <div id="lc-p-about" style="padding:12px;display:none;flex-direction:column;gap:6px;color:#cbd5e1;line-height:1.45;">
        <div style="font-weight:700;color:#a78bfa;">LawChess</div>
        <div>Version: 2.0.2</div>
        <div>Release Date: 2026-12-06</div>
        <div>Developer: XLaw / @nullxpointer</div>
        <div>Engine Source: Xyuck/abcdopqrstu (ppti.js)</div>
        <div>Contact: <a href="https://t.me/nfleep" target="_blank" style="color:#8b5cf6;text-decoration:none;">t.me/nfleep</a></div>
      </div>
    `;

    document.body.appendChild(panel);

    refs.eval = panel.querySelector("#lc-eval");
    refs.win = panel.querySelector("#lc-win");
    refs.depth = panel.querySelector("#lc-d");
    refs.bar = panel.querySelector("#lc-bar");
    refs.pv = panel.querySelector("#lc-pv");
    refs.eng = panel.querySelector("#lc-eng");

    const pMain = panel.querySelector("#lc-p-main");
    const pAbout = panel.querySelector("#lc-p-about");
    const tMain = panel.querySelector("#lc-t-main");
    const tAbout = panel.querySelector("#lc-t-about");
    const btnMin = panel.querySelector("#lc-min");
    let minState = false;

    tMain.onclick = () => {
      minState = false;
      pMain.style.display = "flex";
      pAbout.style.display = "none";
      tMain.style.background = "#8b5cf6"; tMain.style.color = "#fff";
      tAbout.style.background = "#1e1e2a"; tAbout.style.color = "#9ca3af";
    };
    tAbout.onclick = () => {
      minState = false;
      pMain.style.display = "none";
      pAbout.style.display = "flex";
      tAbout.style.background = "#8b5cf6"; tAbout.style.color = "#fff";
      tMain.style.background = "#1e1e2a"; tMain.style.color = "#9ca3af";
    };
    btnMin.onclick = () => {
      minState = !minState;
      pMain.style.display = minState ? "none" : "flex";
      pAbout.style.display = "none";
    };

    panel.querySelector("#lc-en").onchange = (e) => {
      cfg.enabled = e.target.checked;
      saveCfg();
      renderBoxes();
    };
    panel.querySelector("#lc-st").onchange = (e) => {
      cfg.style = e.target.value;
      saveCfg();
      applyOptions();
    };
    const di = panel.querySelector("#lc-di");
    const dv = panel.querySelector("#lc-dv");
    di.oninput = (e) => {
      cfg.depth = parseInt(e.target.value, 10);
      dv.textContent = cfg.depth;
      saveCfg();
    };
    panel.querySelector("#lc-gm").onchange = (e) => {
      cfg.gambitMode = e.target.checked;
      saveCfg();
      applyOptions();
    };
    panel.querySelector("#lc-rm").onchange = (e) => {
      cfg.rushMate = e.target.checked;
      saveCfg();
      applyOptions();
    };
    panel.querySelector("#lc-cy").oninput = (e) => {
      cfg.playerColor = e.target.value;
      saveCfg();
      renderBoxes();
    };
    panel.querySelector("#lc-co").oninput = (e) => {
      cfg.opponentColor = e.target.value;
      saveCfg();
      renderBoxes();
    };
    panel.querySelector("#lc-scan").onclick = () => {
      lastBoardFen = "";
      const fen = extractFen(getBoardEl());
      if (fen) startAnalysis(fen);
    };

    const head = panel.querySelector("#lc-head");
    let dragging = false, sx = 0, sy = 0, ox = cfg.panelX, oy = cfg.panelY;

    const down = (x, y) => {
      dragging = true;
      sx = x; sy = y;
      ox = cfg.panelX; oy = cfg.panelY;
      head.style.cursor = "grabbing";
    };
    const move = (x, y) => {
      if (!dragging) return;
      const nx = Math.max(4, Math.min(window.innerWidth - 260, ox + (x - sx)));
      const ny = Math.max(4, Math.min(window.innerHeight - 50, oy + (y - sy)));
      cfg.panelX = nx; cfg.panelY = ny;
      panel.style.left = `${nx}px`;
      panel.style.top = `${ny}px`;
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      head.style.cursor = "grab";
      saveCfg();
    };

    head.addEventListener("mousedown", (e) => {
      if (e.target.tagName === "BUTTON") return;
      down(e.clientX, e.clientY);
    });
    window.addEventListener("mousemove", (e) => move(e.clientX, e.clientY));
    window.addEventListener("mouseup", up);

    head.addEventListener("touchstart", (e) => {
      if (e.target.tagName === "BUTTON") return;
      const t = e.touches[0];
      down(t.clientX, t.clientY);
    }, { passive: true });
    window.addEventListener("touchmove", (e) => {
      if (!dragging) return;
      const t = e.touches[0];
      move(t.clientX, t.clientY);
    }, { passive: true });
    window.addEventListener("touchend", up);
  }

  function updateUI() {
    if (!refs.eval) return;
    refs.eval.textContent = stats.score;
    refs.win.textContent = `Win ${stats.winpct}%`;
    refs.depth.textContent = `D${stats.depth}`;
    refs.bar.style.width = `${stats.winpct}%`;
    refs.pv.textContent = `PV: ${stats.pv}`;
    refs.eng.textContent = stats.engineName;
  }

  buildPanel();
  bootEngine();
})();
