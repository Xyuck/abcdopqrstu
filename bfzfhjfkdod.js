(function () {
  if (window.__chessmintpro_loaded) return;
  window.__chessmintpro_loaded = true;

  const SAFE_MIN = 1200, SAFE_MAX = 6500, COOLDOWN = 1100;
  const FULL_MIN_DELAY = 450, FULL_MAX_DELAY = 850, FULL_COOLDOWN = 250;
  const ELO_MIN = 100, ELO_MAX = 3600;
  const ARROW_APPEAR_DELAY = 260;
  const FILES = ['a','b','c','d','e','f','g','h'];
  const FILE_MAP = {a:1,b:2,c:3,d:4,e:5,f:6,g:7,h:8};
  const PIECE_VAL = {p:1,n:3,b:3.2,r:5,q:9,k:20};

  const PACE = {
    fast:   {label:'Fast',  min:1200,max:1900,hop:95, jitter:35, jScale:0.06},
    medium: {label:'Mid',   min:1600,max:3200,hop:130,jitter:55, jScale:0.08},
    human:  {label:'Human', min:2200,max:4800,hop:170,jitter:90, jScale:0.10},
  };

  const PROFILES = {
    human:     { label:'Human Priority', tag:'SUPER SAFE' },
    stockfish: { label:'Stockfish',      tag:'ELO ENGINE' },
    full:      { label:'Full Mode',      tag:'MAX 3600'   },
  };

  const CFG = {
    profile: 'human',
    elo: 1800,
    depth: 10,
    movetime: 550,
    multiPV: 3,
    autoMove: false,
    pace: 'medium',
    antiBlunder: true,
    showEnemy: true,
    delayMin: 1600,
    delayMax: 3200,
    missLevel: 4,
    mateRush: false,
  };

  // ── STATE ────────────────────────────────────────────────────────────────────
  let mateRushActive = false, mateRushLine = [], mateRushIdx = 0, mateRushTmr = null;
  let prevBestScoreForUs = null;
  let recentChecks = new Map(), movesSinceSlip = 4;
  let watchdog = null, enemyWatchdog = null, moveTmr = null, retryTmr = null, arrowTmr = null, bestAppearTmr = null;
  let lastExec = 0, autoMovePending = false, lastMovedBoard = '', lockedBoardHash = '', lockedTurn = '';
  let atkCacheKey = '', atkCacheW = null, atkCacheB = null;

  // Dual Engines
  const ENGINE_URLS = [
    '/bundles/app/js/vendor/jschessengine/stockfish.asm.1abfa10c.js',
    '/bundles/app/js/vendor/jschessengine/stockfish.asm.js',
  ];
  let engMain = null;
  let engSec = null;

  let mainBusy = false, mainStartedAt = 0;
  let bTok = 0, bFen = '', bLines = {}, bResult = null;

  let secBusy = false, secStartedAt = 0;
  let eTok = 0, eFen = '', eLines = {}, lastEnemyMoves = [], lastEnemyBoardKey = '', enemyAnalyzedForBoard = '';

  // ── DYNAMIC WIN PERCENTAGE ───────────────────────────────────────────────────
  function clampPct(v) {
    return Math.max(0.1, Math.min(99.9, Number(v))).toFixed(1);
  }

  function evalToWinPct(score, isMate, mateIn) {
    if (isMate) {
      if (mateIn > 0) return clampPct(100 - Math.min(4, mateIn * 0.2));
      if (mateIn < 0) return clampPct(Math.min(4, Math.abs(mateIn) * 0.2));
    }
    const s = Number(score) || 0;
    if (s >= 900) return '99.9';
    if (s <= -900) return '0.1';
    const winProb = 100 / (1 + Math.exp(-0.62 * s));
    return clampPct(winProb);
  }

  function computeMoveWinPct(info, fen) {
    if (!info) return '50.0';
    let sc = Number(info.score) || 0;
    const isMate = Boolean(info.isMate);
    const mateIn = parseInt(info.mateIn || 0, 10);
    const turn = getTurn(fen || getFen());
    const mine = myColor();
    if (!isMate && turn !== mine && info._fromOppPov) {
      sc = -sc;
    }
    return evalToWinPct(sc, isMate, mateIn);
  }

  // ── TOAST ────────────────────────────────────────────────────────────────────
  function showToast(msg, type = 'info', duration = 2600) {
    let container = document.getElementById('cm-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'cm-toast-container';
      container.style.cssText = 'position:fixed;bottom:76px;left:50%;transform:translateX(-50%);z-index:2147483645;display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;max-width:92vw';
      document.body.appendChild(container);
    }
    const colors = {
      blunder:    { bg:'#3d0f0f', border:'#7f1d1d', text:'#fca5a5', dot:'#ef4444', label:'BLUNDER' },
      mistake:    { bg:'#2d1a06', border:'#78350f', text:'#fcd34d', dot:'#f59e0b', label:'MISTAKE' },
      inaccuracy: { bg:'#1a1a06', border:'#3d3d0a', text:'#fde68a', dot:'#eab308', label:'INACCURACY' },
      good:       { bg:'#06201a', border:'#065f46', text:'#6ee7b7', dot:'#10b981', label:'GOOD MOVE' },
      best:       { bg:'#0a1a2e', border:'#1e3a5f', text:'#93c5fd', dot:'#3b82f6', label:'BEST MOVE' },
      mate:       { bg:'#1a0a2e', border:'#4c1d95', text:'#c4b5fd', dot:'#8b5cf6', label:'CHECKMATE' },
      info:       { bg:'#111117', border:'rgba(255,255,255,.1)', text:'#a1a1aa', dot:'#52525b', label:'' },
      rush:       { bg:'#1a0a0a', border:'#7f1d1d', text:'#fca5a5', dot:'#ef4444', label:'MATE RUSH' },
    };
    const c = colors[type] || colors.info;
    const toast = document.createElement('div');
    toast.style.cssText = `background:${c.bg};border:1px solid ${c.border};border-radius:8px;padding:6px 12px;font:500 11px/1.2 system-ui,-apple-system,sans-serif;color:${c.text};display:flex;align-items:center;gap:7px;box-shadow:0 6px 20px rgba(0,0,0,.65);pointer-events:none;white-space:nowrap`;
    const dot = document.createElement('span');
    dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:${c.dot};flex-shrink:0`;
    toast.appendChild(dot);
    if (c.label) {
      const lbl = document.createElement('span');
      lbl.style.cssText = `font-size:9px;font-weight:700;letter-spacing:.6px;color:${c.dot}`;
      lbl.textContent = c.label;
      toast.appendChild(lbl);
    }
    const txt = document.createElement('span');
    txt.textContent = msg;
    toast.appendChild(txt);
    while (container.children.length >= 3) container.firstChild.remove();
    container.appendChild(toast);
    setTimeout(() => toast.remove(), duration);
  }

  function classifyEnemyMove(scoreBefore, scoreAfter, isMate, mateIn) {
    if (isMate && mateIn < 0) return 'mate';
    const drop = scoreBefore - scoreAfter;
    if (drop > 1.5) return 'good';
    if (drop > 0.5) return 'inaccuracy';
    const gain = scoreAfter - scoreBefore;
    if (gain > 2.5) return 'blunder';
    if (gain > 1.2) return 'mistake';
    if (gain > 0.4) return 'inaccuracy';
    return 'good';
  }

  function evalLabel(score, isMate, mateIn) {
    if (isMate) return mateIn > 0 ? `M${mateIn}` : `-M${Math.abs(mateIn)}`;
    if (score > 900) return 'M#';
    if (score < -900) return '-M#';
    return (score >= 0 ? '+' : '') + score.toFixed(2);
  }

  // ── DOM HELPERS ──────────────────────────────────────────────────────────────
  function getBoard() {
    return document.querySelector('wc-chess-board') || document.querySelector('chess-board') || null;
  }

  function queryPieces(board) {
    if (!board) return [];
    const list = board.querySelectorAll('.piece');
    if (list.length > 0) return Array.from(list);
    if (board.shadowRoot) return Array.from(board.shadowRoot.querySelectorAll('.piece'));
    return [];
  }

  function findPieceAt(board, fileNum, rankNum) {
    if (!board) return null;
    const sel = `.piece.square-${fileNum}${rankNum}`;
    return board.querySelector(sel) || (board.shadowRoot ? board.shadowRoot.querySelector(sel) : null) || null;
  }

  // ── ELO / SKILL LEVEL ────────────────────────────────────────────────────────
  function clampElo(val) {
    const n = parseInt(val, 10);
    return isNaN(n) ? CFG.elo : Math.max(ELO_MIN, Math.min(ELO_MAX, n));
  }

  function getActiveElo() {
    return (CFG.profile === 'full' || mateRushActive) ? ELO_MAX : clampElo(CFG.elo);
  }

  function getEloTierLabel(elo) {
    if (elo < 600) return 'Beginner';
    if (elo < 1100) return 'Casual';
    if (elo < 1500) return 'Club';
    if (elo < 2000) return 'Tournament';
    if (elo < 2400) return 'Master';
    if (elo < 2850) return 'Grandmaster';
    if (elo < 3300) return 'Super GM';
    return 'Engine God';
  }

  function applyEloToEngine() {
    if (!engMain) return;
    const elo = getActiveElo();
    try {
      const skill = (mateRushActive || CFG.profile === 'full' || elo >= 3200)
        ? 20
        : Math.max(0, Math.min(20, Math.round(((elo - ELO_MIN) / (3200 - ELO_MIN)) * 20)));
      engMain.postMessage(`setoption name Skill Level value ${skill}`);
    } catch (e) {}
  }

  // ── DUAL ENGINE LOADER ───────────────────────────────────────────────────────
  async function createWorkerFromUrl(url) {
    const resolved = new URL(url, location.href).href;
    const res = await fetch(resolved, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const src = await res.text();
    if (!src || src.length < 200) throw new Error('Empty script');
    const blobUrl = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    const w = new Worker(blobUrl);
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
    return w;
  }

  async function initEngines() {
    try {
      const w1 = await createWorkerFromUrl(ENGINE_URLS[0]);
      w1.onmessage = onMainMsg;
      w1.onerror = () => {
        mainBusy = false;
        if (engMain === w1) engMain = null;
      };
      engMain = w1;
      w1.postMessage('uci');
      applyEloToEngine();
      log('Engine 1 ready: ' + ENGINE_URLS[0]);
    } catch (e) {
      engMain = null;
      log('Engine 1 failed: ' + e.message);
    }

    try {
      const w2 = await createWorkerFromUrl(ENGINE_URLS[1]);
      w2.onmessage = onSecMsg;
      w2.onerror = () => {
        secBusy = false;
        if (engSec === w2) engSec = null;
      };
      engSec = w2;
      w2.postMessage('uci');
      w2.postMessage('setoption name Skill Level value 20');
      log('Engine 2 ready: ' + ENGINE_URLS[1]);
    } catch (e) {
      engSec = null;
      log('Engine 2 failed: ' + e.message);
    }

    if (!engMain && engSec) {
      engMain = engSec;
      engMain.onmessage = onMainMsg;
      applyEloToEngine();
    }

    updateEngineBadge();
    if (!engMain && !engSec) setStatus('Fallback');
  }

  function updateEngineBadge() {
    const el = document.getElementById('cm-eng-count');
    if (!el) return;
    const count = (engMain ? 1 : 0) + (engSec && engSec !== engMain ? 1 : 0);
    el.textContent = count === 2 ? '2X ENGINE' : count === 1 ? '1X ENGINE' : 'FALLBACK';
  }

  function clampDelay() {
    CFG.delayMin = Math.max(SAFE_MIN, Math.min(SAFE_MAX, CFG.delayMin));
    CFG.delayMax = Math.max(CFG.delayMin + 300, Math.min(SAFE_MAX, CFG.delayMax));
  }

  function safeDelay() {
    if (mateRushActive) return 320 + Math.random() * 180;
    if (CFG.profile === 'full') {
      const raw = FULL_MIN_DELAY + Math.random() * (FULL_MAX_DELAY - FULL_MIN_DELAY);
      const cool = Math.max(0, FULL_COOLDOWN - (Date.now() - lastExec));
      return Math.round(raw + cool);
    }
    clampDelay();
    const lo = CFG.delayMin, hi = Math.max(lo + 300, CFG.delayMax);
    const raw = lo + Math.random() * (hi - lo);
    const cool = Math.max(0, COOLDOWN - (Date.now() - lastExec));
    return Math.round(raw + cool);
  }

  function getEffectiveEngineParams() {
    if (mateRushActive) return { depth: 18, movetime: 900, multiPV: 1 };
    const elo = getActiveElo();
    const eloNorm = (elo - ELO_MIN) / (ELO_MAX - ELO_MIN);
    if (CFG.profile === 'full') {
      return { depth: Math.max(CFG.depth, 15), movetime: Math.min(Math.max(CFG.movetime, 380), 500), multiPV: Math.max(CFG.multiPV, 5) };
    }
    const eloDepth = Math.max(2, Math.round(2 + eloNorm * 15));
    const eloTime = Math.max(120, Math.round(130 + eloNorm * 1200));
    if (CFG.profile === 'human') {
      return {
        depth: Math.max(3, Math.min(16, Math.round(CFG.depth * 0.4 + eloDepth * 0.6))),
        movetime: Math.max(200, Math.round(CFG.movetime * 0.4 + eloTime * 0.6)),
        multiPV: Math.max(CFG.multiPV, 5),
      };
    }
    return {
      depth: Math.max(2, Math.min(16, Math.round(CFG.depth * 0.35 + eloDepth * 0.65))),
      movetime: Math.max(140, Math.round(CFG.movetime * 0.35 + eloTime * 0.65)),
      multiPV: elo < 1320 ? Math.max(CFG.multiPV, 4) : CFG.multiPV,
    };
  }

  function armWatchdog(tok, fen) {
    clearTimeout(watchdog);
    const ep = getEffectiveEngineParams();
    const waitMs = mateRushActive ? ep.movetime + 700
      : CFG.profile === 'full' ? Math.max(950, ep.movetime + 450)
      : Math.max(1400, ep.movetime + 750);
    watchdog = setTimeout(() => {
      if (tok !== bTok || !running) return;
      mainBusy = false;
      const f = getFen();
      if (!f || !isMyTurn(f)) return;
      const fb = fallbackMove(fen || f);
      if (fb) handleBest(fb, { score: 0, depth: 1, winPct: '50.0' }, tok, fen || f);
    }, waitMs);
  }

  function armEnemyWatchdog(tok, fenSnap) {
    clearTimeout(enemyWatchdog);
    enemyWatchdog = setTimeout(() => {
      if (tok !== eTok || !running || !CFG.showEnemy) return;
      secBusy = false;
      const f = getFen() || fenSnap;
      handleEnemy(fallbackEnemyMoves(f), tok, f);
    }, 750);
  }

  function extractMove(msg) {
    const m = msg.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)/i)
           || msg.match(/\bcurrmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/i);
    return m ? m[1].toLowerCase() : null;
  }

  function formatMoveLabel(uciMove) {
    if (!uciMove || uciMove.length < 4) return '—';
    const board = getBoard();
    const pc = board ? pieceAt(board, uciMove.slice(0, 2)) : null;
    const mapPiece = { n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K', p: '' };
    const prefix = pc ? (mapPiece[pc.type] || '') : '';
    const toSq = uciMove.slice(2, 4);
    const promo = uciMove[4] ? `=${uciMove[4].toUpperCase()}` : '';
    return `${prefix}${toSq}${promo}`;
  }

  // ── ENGINE 1 HANDLER ─────────────────────────────────────────────────────────
  function onMainMsg(e) {
    const msg = typeof e.data === 'string' ? e.data : '';
    if (!running) return;

    if (msg.startsWith('bestmove')) {
      clearTimeout(watchdog);
      const mv = (msg.split(/\s+/)[1] || '').toLowerCase();
      const tok = bTok, fSnap = bFen;
      const lines = Object.values(bLines).filter(l => l && l.move);
      bLines = {};
      mainBusy = false;

      if (tok !== bTok || !running) return;
      const curFen = getFen();
      if (!curFen || !isMyTurn(curFen)) { clearArrows('best'); bResult = null; return; }

      if (mateRushActive && lines.length && lines[0].isMate && lines[0].mateIn > 0) {
        handleMateRushLine(lines[0], tok, fSnap || curFen);
        return;
      }

      if (!mv || mv === '(none)') {
        const fb = fallbackMove(fSnap || curFen);
        if (fb) handleBest(fb, { score: 0, depth: 1, winPct: '50.0' }, tok, fSnap || curFen);
        return;
      }
      selectMove(lines, mv, tok, fSnap || curFen);
      return;
    }

    if (msg.startsWith('info')) {
      const pvM = msg.match(/\bmultipv\s+(\d+)/);
      const mv = extractMove(msg);
      const scM = msg.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
      const dpM = msg.match(/\bdepth\s+(\d+)/);
      const pvLine = msg.match(/\bpv\s+((?:[a-h][1-8][a-h][1-8][qrbn]?\s*)+)/i);
      if (!mv) return;
      const idx = pvM ? parseInt(pvM[1], 10) : 1;
      let score = 0, isMate = false, mateIn = 0;
      if (scM) {
        if (scM[1] === 'mate') {
          isMate = true;
          mateIn = parseInt(scM[2], 10);
          score = mateIn > 0 ? 999 - Math.min(mateIn, 50) : -999 - Math.min(Math.abs(mateIn), 50);
        } else {
          score = parseInt(scM[2], 10) / 100;
        }
      }
      const depth = dpM ? parseInt(dpM[1], 10) : 0;
      const pvMoves = pvLine ? pvLine[1].trim().split(/\s+/) : [mv];
      const winPct = evalToWinPct(score, isMate, mateIn);
      const entry = { move: mv, score, depth, isMate, mateIn, pvMoves, winPct };
      bLines[idx] = entry;
      if (idx === 1 && isMyTurn(getFen())) updatePillEval(mv, entry.score, entry.isMate, entry.mateIn);
    }
  }

  // ── ENGINE 2 HANDLER ─────────────────────────────────────────────────────────
  function onSecMsg(e) {
    const msg = typeof e.data === 'string' ? e.data : '';
    if (!running || !CFG.showEnemy) return;

    if (msg.startsWith('bestmove')) {
      clearTimeout(enemyWatchdog);
      const mv = (msg.split(/\s+/)[1] || '').toLowerCase();
      const tok = eTok, fSnap = eFen;
      const lines = Object.values(eLines).filter(l => l && l.move);
      eLines = {};
      secBusy = false;

      if (tok !== eTok || !running || !CFG.showEnemy) return;
      const merged = lines.length
        ? lines
        : (mv && mv !== '(none)' ? [{ move: mv, score: 0, depth: 1 }] : fallbackEnemyMoves(fSnap));
      handleEnemy(merged, tok, fSnap);
      return;
    }

    if (msg.startsWith('info')) {
      const pvM = msg.match(/\bmultipv\s+(\d+)/);
      const mv = extractMove(msg);
      const scM = msg.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
      const dpM = msg.match(/\bdepth\s+(\d+)/);
      if (!mv) return;
      const idx = pvM ? parseInt(pvM[1], 10) : 1;
      let score = 0, isMate = false, mateIn = 0;
      if (scM) {
        if (scM[1] === 'mate') {
          isMate = true;
          mateIn = parseInt(scM[2], 10);
          score = mateIn > 0 ? 999 - Math.min(mateIn, 50) : -999 - Math.min(Math.abs(mateIn), 50);
        } else {
          score = parseInt(scM[2], 10) / 100;
        }
      }
      const depth = dpM ? parseInt(dpM[1], 10) : 0;
      eLines[idx] = { move: mv, score, depth, isMate, mateIn, winPct: evalToWinPct(-score, isMate, -mateIn) };
    }
  }

  // ── MATE RUSH ────────────────────────────────────────────────────────────────
  function handleMateRushLine(topLine, tok, fenSnap) {
    if (!mateRushActive) return;
    mateRushLine = topLine.pvMoves || [topLine.move];
    mateRushIdx = 0;
    const matIn = topLine.mateIn;
    showToast(`Forced mate in ${matIn}`, 'rush', 3000);
    setStatus(`M${matIn}`);
    updateMateRushButton(true, matIn);
    executeMateRushStep(fenSnap);
  }

  function executeMateRushStep(fenSnap) {
    if (!mateRushActive || !running) return;
    if (mateRushIdx >= mateRushLine.length) {
      showToast('Mate sequence complete', 'mate', 2400);
      mateRushActive = false;
      CFG.mateRush = false;
      updateMateRushButton(false, 0);
      return;
    }
    const mv = mateRushLine[mateRushIdx];
    if (!mv) return;
    const curFen = getFen();
    if (!isMyTurn(curFen)) {
      clearTimeout(mateRushTmr);
      mateRushTmr = setTimeout(() => executeMateRushStep(fenSnap), 450);
      return;
    }
    clearTimeout(mateRushTmr);
    mateRushTmr = setTimeout(() => {
      if (!mateRushActive || !running) return;
      const f = getFen();
      if (!f || !isMyTurn(f)) {
        mateRushTmr = setTimeout(() => executeMateRushStep(fenSnap), 350);
        return;
      }
      lastExec = Date.now();
      execMove(mv, false);
      mateRushIdx += 2;
      clearTimeout(mateRushTmr);
      mateRushTmr = setTimeout(() => {
        if (!mateRushActive || !running) return;
        executeMateRushStep(getFen());
      }, 950);
    }, 320 + Math.random() * 160);
  }

  function askMateRush(fen) {
    if (!fen || !running || !isMyTurn(fen)) return;
    bTok++; bFen = fen; bLines = {}; mainBusy = true; mainStartedAt = Date.now();
    if (!engMain) { showToast('Butuh engine untuk Mate Rush', 'mistake', 2500); mainBusy = false; return; }
    try {
      engMain.postMessage('stop');
      engMain.postMessage('setoption name Skill Level value 20');
      engMain.postMessage('setoption name MultiPV value 1');
      engMain.postMessage(`position fen ${fen}`);
      engMain.postMessage('go depth 18 movetime 900');
      armWatchdog(bTok, fen);
      setStatus('Mate...');
    } catch (e) { mainBusy = false; }
  }

  function toggleMateRush() {
    mateRushActive = !mateRushActive;
    CFG.mateRush = mateRushActive;
    if (!mateRushActive) {
      clearTimeout(mateRushTmr); mateRushLine = []; mateRushIdx = 0;
      updateMateRushButton(false, 0); setStatus('Paused');
      applyEloToEngine(); return;
    }
    if (!running) {
      startLoop();
      const engEl = document.getElementById('cm-eng');
      if (engEl) engEl.checked = true;
    }
    showToast('Mate Rush aktif', 'rush', 2400);
    setStatus('Mate Rush');
    updateMateRushButton(true, 0);
    lastBoardHash = ''; bResult = null;
    const fen = getFen();
    if (fen && isMyTurn(fen)) askMateRush(fen);
  }

  function updateMateRushButton(active, mateIn) {
    const btn = document.getElementById('cm-mate-rush-btn');
    if (!btn) return;
    if (active && mateIn > 0) {
      btn.textContent = `Mate Rush — M${mateIn}`;
      btn.style.background = 'rgba(239,68,68,.22)';
      btn.style.borderColor = 'rgba(239,68,68,.55)';
      btn.style.color = '#fca5a5';
    } else if (active) {
      btn.textContent = 'Mate Rush — Mencari...';
      btn.style.background = 'rgba(239,68,68,.14)';
      btn.style.borderColor = 'rgba(239,68,68,.4)';
      btn.style.color = '#fca5a5';
    } else {
      btn.textContent = 'Mate Rush';
      btn.style.background = ''; btn.style.borderColor = ''; btn.style.color = '';
    }
  }

  function triggerEnemyEvalToast(enemyMove, currentBestScore, isMate, mateIn) {
    if (!CFG.showEnemy) return;
    if (prevBestScoreForUs === null) { prevBestScoreForUs = currentBestScore; return; }
    const type = classifyEnemyMove(prevBestScoreForUs, currentBestScore, isMate, mateIn);
    const evalNow = evalLabel(currentBestScore, isMate, mateIn);
    const msgs = {
      blunder:    `${enemyMove} — Blunder (${evalNow})`,
      mistake:    `${enemyMove} — Mistake (${evalNow})`,
      inaccuracy: `${enemyMove} — Inaccuracy (${evalNow})`,
      good:       `${enemyMove} — Good (${evalNow})`,
      best:       `${enemyMove} — Best (${evalNow})`,
      mate:       `${enemyMove} — Checkmate!`,
    };
    showToast(msgs[type] || `${enemyMove} (${evalNow})`, type, 2600);
    prevBestScoreForUs = currentBestScore;
  }

  // ── QUERY ENGINE 1 ───────────────────────────────────────────────────────────
  function askBest(fen) {
    if (!fen || !running || !isMyTurn(fen)) return;
    if (mateRushActive) { askMateRush(fen); return; }
    bTok++; bFen = fen; bLines = {}; mainBusy = true; mainStartedAt = Date.now();
    if (!engMain) {
      const fb = fallbackMove(fen);
      mainBusy = false;
      if (fb) handleBest(fb, { score: 0, depth: 1, winPct: '50.0' }, bTok, fen);
      return;
    }
    applyEloToEngine();
    const ep = getEffectiveEngineParams();
    const elo = getActiveElo();
    const needMulti = CFG.profile !== 'stockfish' || CFG.antiBlunder || elo < 1320;
    const pvN = needMulti ? Math.max(5, ep.multiPV + 1) : 1;
    try {
      engMain.postMessage('stop');
      engMain.postMessage(`setoption name MultiPV value ${pvN}`);
      engMain.postMessage(`position fen ${fen}`);
      engMain.postMessage(`go depth ${ep.depth} movetime ${ep.movetime}`);
      armWatchdog(bTok, fen);
    } catch (e) {
      mainBusy = false;
      const fb = fallbackMove(fen);
      if (fb) handleBest(fb, { score: 0, depth: 1, winPct: '50.0' }, bTok, fen);
    }
  }

  function setFenTurn(fen, targetColor) {
    if (!fen) return fen;
    const p = fen.trim().split(/\s+/);
    p[1] = targetColor;
    return p.join(' ');
  }

  function fallbackEnemyMoves(fen) {
    const board = getBoard();
    if (!board) return [];
    const opp = oppColor();
    const myAtk = getAttacked(board, myColor(), fen);
    const candidates = [];
    const addCand = (fromSq, f, r, nf, nr) => {
      if (nf < 1 || nf > 8 || nr < 1 || nr > 8) return;
      const toSq = `${FILES[nf - 1]}${nr}`;
      const occ = findPieceAt(board, nf, nr);
      let capVal = 0;
      if (occ) {
        const tc = Array.from(occ.classList || []).find(c => /^[wb][pnbrqk]$/i.test(c));
        if (tc) {
          if (tc[0].toLowerCase() === opp) return;
          capVal = PIECE_VAL[tc[1].toLowerCase()] || 1;
        }
      }
      const mp = pieceAt(board, fromSq);
      const pv = PIECE_VAL[mp ? mp.type : 'p'] || 1;
      let sc = capVal * 2.2 + (myAtk.has(toSq) ? -pv * 0.9 : 0.4);
      if (mp && mp.type === 'p' && ((opp === 'b' && nr <= 3) || (opp === 'w' && nr >= 6))) sc += 0.9;
      candidates.push({ move: `${fromSq}${toSq}`, score: sc, depth: 1, isMate: false, mateIn: 0 });
    };
    for (const p of queryPieces(board)) {
      const cls = Array.from(p.classList || []);
      const pc = cls.find(c => /^[wb][pnbrqk]$/i.test(c));
      const sq = cls.find(c => /^square-[1-8][1-8]$/.test(c));
      if (!pc || !sq || pc[0].toLowerCase() !== opp) continue;
      const f = parseInt(sq[7], 10), r = parseInt(sq[8], 10), t = pc[1].toLowerCase();
      const fromSq = `${FILES[f - 1]}${r}`;
      if (t === 'p') {
        const d = opp === 'w' ? 1 : -1;
        if (!findPieceAt(board, f, r + d)) addCand(fromSq, f, r, f, r + d);
        for (const df of [-1, 1]) {
          const nf = f + df, nr = r + d;
          if (nf >= 1 && nf <= 8 && nr >= 1 && nr <= 8 && findPieceAt(board, nf, nr)) addCand(fromSq, f, r, nf, nr);
        }
      } else if (t === 'n') {
        for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) addCand(fromSq, f, r, f + df, r + dr);
      } else if (t === 'k') {
        for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) addCand(fromSq, f, r, f + df, r + dr);
      } else {
        const dirs = [];
        if (t === 'b' || t === 'q') dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
        if (t === 'r' || t === 'q') dirs.push([1,0],[-1,0],[0,1],[0,-1]);
        for (const [df, dr] of dirs) {
          let cf = f + df, cr = r + dr;
          while (cf >= 1 && cf <= 8 && cr >= 1 && cr <= 8) {
            const occ = findPieceAt(board, cf, cr);
            addCand(fromSq, f, r, cf, cr);
            if (occ) break;
            cf += df; cr += dr;
          }
        }
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, Math.max(1, CFG.multiPV || 3));
  }

  // ── QUERY ENGINE 2 ───────────────────────────────────────────────────────────
  function askEnemy(rawFen) {
    if (!CFG.showEnemy || !rawFen || !running) return;
    const bKey = getBoardPart(rawFen);
    if (!bKey) return;
    if (secBusy && lastEnemyBoardKey === bKey) return;

    const fbNow = fallbackEnemyMoves(rawFen);
    if (fbNow.length && (!lastEnemyMoves.length || lastEnemyBoardKey !== bKey)) {
      lastEnemyMoves = fbNow;
      renderEnemyArrows(fbNow);
    }

    const worker = engSec;
    if (!worker) { enemyAnalyzedForBoard = bKey; return; }

    const oppFen = setFenTurn(rawFen, oppColor());
    eTok++; eFen = oppFen; lastEnemyBoardKey = bKey; eLines = {}; secBusy = true; secStartedAt = Date.now();
    const ep = getEffectiveEngineParams();
    try {
      worker.postMessage('stop');
      worker.postMessage(`setoption name MultiPV value ${Math.max(1, ep.multiPV)}`);
      worker.postMessage(`position fen ${oppFen}`);
      worker.postMessage(`go depth ${Math.min(ep.depth, 7)} movetime 220`);
      armEnemyWatchdog(eTok, rawFen);
    } catch (e) {
      secBusy = false;
      enemyAnalyzedForBoard = bKey;
      handleEnemy(fbNow, eTok, rawFen);
    }
  }

  // ── TACTICAL HELPERS ─────────────────────────────────────────────────────────
  function pieceAt(board, coord) {
    if (!coord || coord.length < 2) return null;
    const f = FILE_MAP[coord[0].toLowerCase()], r = parseInt(coord[1], 10);
    if (!f || !r) return null;
    const el = findPieceAt(board, f, r);
    if (!el) return null;
    const c = Array.from(el.classList || []).find(c => /^[wb][pnbrqk]$/i.test(c));
    return c ? { color: c[0].toLowerCase(), type: c[1].toLowerCase() } : null;
  }

  function computeAttacks(board, color) {
    const set = new Set();
    if (!board) return set;
    const add = (f, r) => { if (f >= 1 && f <= 8 && r >= 1 && r <= 8) set.add(`${FILES[f - 1]}${r}`); };
    const ray = (f, r, df, dr) => {
      let cf = f + df, cr = r + dr;
      while (cf >= 1 && cf <= 8 && cr >= 1 && cr <= 8) {
        set.add(`${FILES[cf - 1]}${cr}`);
        if (findPieceAt(board, cf, cr)) break;
        cf += df; cr += dr;
      }
    };
    for (const p of queryPieces(board)) {
      const cls = Array.from(p.classList || []);
      const pc = cls.find(c => /^[wb][pnbrqk]$/i.test(c));
      const sq = cls.find(c => /^square-[1-8][1-8]$/.test(c));
      if (!pc || !sq || pc[0].toLowerCase() !== color) continue;
      const t = pc[1].toLowerCase(), f = parseInt(sq[7], 10), r = parseInt(sq[8], 10);
      if (t === 'p') { const d = color === 'w' ? 1 : -1; add(f - 1, r + d); add(f + 1, r + d); }
      else if (t === 'n') for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) add(f + df, r + dr);
      else if (t === 'b') for (const [df, dr] of [[1,1],[1,-1],[-1,1],[-1,-1]]) ray(f, r, df, dr);
      else if (t === 'r') for (const [df, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) ray(f, r, df, dr);
      else if (t === 'q') for (const [df, dr] of [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]) ray(f, r, df, dr);
      else if (t === 'k') for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) add(f + df, r + dr);
    }
    return set;
  }

  function getAttacked(board, color, fen) {
    const key = getBoardPart(fen || '');
    if (key && key === atkCacheKey) return color === 'w' ? atkCacheW : atkCacheB;
    atkCacheKey = key;
    atkCacheW = computeAttacks(board, 'w');
    atkCacheB = computeAttacks(board, 'b');
    return color === 'w' ? atkCacheW : atkCacheB;
  }

  function kingInfo(board, color) {
    for (const p of queryPieces(board)) {
      const cls = Array.from(p.classList || []);
      if (!cls.some(c => c.toLowerCase() === `${color}k`)) continue;
      const sq = cls.find(c => /^square-[1-8][1-8]$/.test(c));
      if (!sq) continue;
      const f = parseInt(sq[7], 10), r = parseInt(sq[8], 10);
      return { f, r, onEdge: f === 1 || f === 8 || r === 1 || r === 8, inCorner: (f === 1 || f === 8) && (r === 1 || r === 8) };
    }
    return null;
  }

  function givesCheck(board, mv, attacker) {
    if (!board || !mv || mv.length < 4) return false;
    const eK = kingInfo(board, attacker === 'w' ? 'b' : 'w'); if (!eK) return false;
    const tc = FILE_MAP[mv[2]], tr = parseInt(mv[3], 10);
    const mp = pieceAt(board, mv.slice(0, 2));
    const t = mp ? mp.type : 'q';
    const df = Math.abs(tc - eK.f), dr = Math.abs(tr - eK.r);
    if (t === 'n') return (df === 1 && dr === 2) || (df === 2 && dr === 1);
    if (t === 'b') return df === dr && df > 0;
    if (t === 'r') return (tc === eK.f || tr === eK.r) && (df + dr > 0);
    if (t === 'q') return ((df === dr || tc === eK.f || tr === eK.r) && (df + dr > 0));
    if (t === 'p') { const d = attacker === 'w' ? 1 : -1; return dr === 0 && (tr - eK.r) === -d && df === 1; }
    return false;
  }

  function opensKingShield(mv, board, turn) {
    if (!board || !mv || mv.length < 4) return false;
    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from); if (!mp || mp.color !== turn) return false;
    const myK = kingInfo(board, turn); if (!myK) return false;
    const ff = FILE_MAP[from[0]], fr = parseInt(from[1], 10), tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (!ff || !fr || !tf || !tr) return false;
    const nearKing = Math.abs(ff - myK.f) <= 1 && Math.abs(fr - myK.r) <= 2;
    const homeRanks = turn === 'w' ? (fr === 2 || fr === 3) : (fr === 7 || fr === 6);
    if (!nearKing || !homeRanks) return false;
    if (mp.type === 'p' && (ff >= 6 || ff <= 3)) return true;
    if ((mp.type === 'n' || mp.type === 'b') && (Math.abs(tf - myK.f) >= 2 || Math.abs(tr - myK.r) >= 2)) return true;
    return false;
  }

  function scoreMove(cand, board, turn, eAtk, mAtk, fen) {
    let adj = cand.score;
    const elo = getActiveElo();
    if (CFG.profile === 'stockfish' && !CFG.antiBlunder) return adj;
    const mv = cand.move; if (!mv || mv.length < 4) return adj;
    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from), tp = pieceAt(board, to);
    const pv = PIECE_VAL[mp ? mp.type : 'p'] || 1;
    const isFull = CFG.profile === 'full' || mateRushActive;
    const eloScale = isFull ? 1.35 : Math.max(0.25, Math.min(1.25, (elo - ELO_MIN) / 2400));
    if (mp && eAtk.has(from)) { if (!eAtk.has(to)) adj += pv * 1.25 * eloScale; else if (mAtk.has(to)) adj += pv * 0.4 * eloScale; }
    if (eAtk.has(to)) {
      if (!mAtk.has(to)) adj -= pv * 1.4 * eloScale;
      else { const cv = tp ? PIECE_VAL[tp.type] || 0 : 0; if (pv > cv + 0.35) adj -= (pv - cv) * 0.9 * eloScale; }
    }
    if (tp && tp.color !== turn) {
      const tv = PIECE_VAL[tp.type] || 1;
      adj += Math.min(3.5, tv * 0.5 * eloScale);
      if (!eAtk.has(to)) adj += tv * 0.7 * eloScale;
    }
    if (isFull && opensKingShield(mv, board, turn)) adj -= 1.65;
    const eK = kingInfo(board, turn === 'w' ? 'b' : 'w');
    const chk = givesCheck(board, mv, turn);
    const tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (eK && tf && tr) {
      const dist = Math.abs(tf - eK.f) + Math.abs(tr - eK.r);
      if (dist <= 2) adj += 1.2 * eloScale; else if (dist <= 4) adj += 0.5 * eloScale;
    }
    if (cand.isMate && cand.mateIn > 0) adj += (isFull ? 42 : 35) - Math.min(cand.mateIn, 10);
    else if (eK && (eK.onEdge || eK.inCorner)) {
      const fk = (fen || '').split(' ').slice(0, 2).join(' ');
      const prev = recentChecks.get(fk);
      if (chk) { if (prev === mv || (!cand.isMate && adj < 4.5)) adj -= 2.5; else adj += 0.5; }
    }
    return adj;
  }

  function applyLowEloSelection(ranked, elo) {
    if (!ranked.length || ranked.length === 1) return ranked[0] ? ranked[0].c : null;
    const weakness = 1 - ((elo - ELO_MIN) / (1320 - ELO_MIN));
    const temp = 0.5 + weakness * 4.5;
    const maxScore = ranked[0].adj;
    const weights = ranked.map((item, idx) => Math.exp(-Math.max(0, maxScore - item.adj) / temp) * (1 + weakness * idx * 0.35));
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < ranked.length; i++) { r -= weights[i]; if (r <= 0) return ranked[i].c; }
    return ranked[ranked.length - 1].c;
  }

  function classifyMissPattern(item, bestEntry, board, turn, eAtk, mAtk, maxLevel) {
    const mv = item.c.move; if (!board || !mv || mv.length < 4) return null;
    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from), tp = pieceAt(board, to);
    if (!mp || mp.color !== turn || mp.type === 'q' || mp.type === 'k') return null;
    if (item.c.isMate && item.c.mateIn < 0) return null;
    const pv = PIECE_VAL[mp.type] || 1;
    const rawDrop = bestEntry.c.score - item.c.score;
    if (maxLevel >= 4 && pv <= 3.2 && eAtk.has(to) && !mAtk.has(to) && rawDrop <= 3.6) return 'm4:hang';
    if (maxLevel >= 3 && pv >= 3 && pv <= 5 && eAtk.has(to)) {
      const diff = pv - (tp ? PIECE_VAL[tp.type] || 0 : 0);
      if (diff >= 1.2 && diff <= 2.5 && rawDrop <= 3.2) return 'm3:trade';
    }
    if (maxLevel >= 2 && rawDrop <= 2.4 && opensKingShield(mv, board, turn)) return 'm2:shield';
    if (maxLevel >= 1 && !eAtk.has(to) && rawDrop >= 0.35 && rawDrop <= 1.15) return 'm1:hesitate';
    return null;
  }

  function safeHumanSlip(ranked, board, turn, eAtk, mAtk) {
    if (ranked.length <= 1) return { move: ranked[0] ? ranked[0].c : null, slipped: false, reason: '' };
    const elo = getActiveElo();
    const bestEntry = ranked[0];
    if (bestEntry.c.isMate && bestEntry.c.mateIn > 0 && bestEntry.c.mateIn <= 6 && elo >= 900) return { move: bestEntry.c, slipped: false, reason: '' };
    if (bestEntry.c.score < -3.0 && elo >= 1000) return { move: bestEntry.c, slipped: false, reason: '' };
    const myK = kingInfo(board, turn);
    const myKingInCheck = myK ? eAtk.has(`${FILES[myK.f - 1]}${myK.r}`) : false;
    const minSpacing = elo < 900 ? 2 : elo < 1600 ? 3 : elo < 2300 ? 4 : 6;
    if (myKingInCheck || movesSinceSlip < minSpacing) return { move: bestEntry.c, slipped: false, reason: '' };
    const maxLevel = Math.max(1, Math.min(4, parseInt(CFG.missLevel, 10) || 4));
    const eloFactor = Math.max(0.04, Math.min(0.32, 0.34 - ((elo - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 0.30));
    if (Math.random() >= Math.min(0.42, eloFactor + (maxLevel - 1) * 0.02)) return { move: bestEntry.c, slipped: false, reason: '' };
    const pool = [];
    for (let i = 1; i < ranked.length; i++) {
      const kind = classifyMissPattern(ranked[i], bestEntry, board, turn, eAtk, mAtk, maxLevel);
      if (kind) pool.push({ entry: ranked[i], kind });
    }
    if (pool.length) {
      const picked = pool[Math.floor(Math.random() * pool.length)];
      return { move: picked.entry.c, slipped: true, reason: picked.kind };
    }
    return { move: bestEntry.c, slipped: false, reason: '' };
  }

  function selectMove(lines, engineBest, tok, fenSnap) {
    if (tok !== bTok || !running) return;
    const fen = fenSnap || getFen();
    const elo = getActiveElo();
    if (CFG.profile === 'stockfish' && !CFG.antiBlunder && elo >= 1320) {
      const top = lines[0] || { move: engineBest, score: 0, depth: 1, winPct: '50.0' };
      handleBest(engineBest || top.move, top, tok, fen);
      return;
    }
    const raw = lines.length ? lines.slice(0, 6) : [{ move: engineBest, score: 0, depth: 1, winPct: '50.0' }];
    const board = getBoard(), turn = getTurn(fen);
    const eAtk = getAttacked(board, turn === 'w' ? 'b' : 'w', fen);
    const mAtk = getAttacked(board, turn, fen);
    const ranked = raw.filter(c => c && c.move).map(c => ({ c, adj: scoreMove(c, board, turn, eAtk, mAtk, fen) })).sort((a, b) => b.adj - a.adj);
    if (!ranked.length) { handleBest(engineBest, { score: 0, depth: 1, winPct: '50.0' }, tok, fen); return; }
    let chosen = ranked[0].c, slipped = false, reason = '';
    if (CFG.profile === 'stockfish') {
      chosen = elo < 1320 ? (applyLowEloSelection(ranked, elo) || ranked[0].c) : ranked[0].c;
    } else if (CFG.profile === 'human') {
      if (elo < 1100 && Math.random() < 0.45) {
        chosen = applyLowEloSelection(ranked, elo) || ranked[0].c;
        slipped = chosen.move !== ranked[0].c.move;
        reason = slipped ? `elo:${elo}` : '';
      } else {
        const res = safeHumanSlip(ranked, board, turn, eAtk, mAtk);
        chosen = res.move || ranked[0].c;
        slipped = res.slipped;
        reason = res.reason || '';
      }
      movesSinceSlip = slipped ? 0 : movesSinceSlip + 1;
    } else {
      movesSinceSlip++;
    }
    const fk = (fen || '').split(' ').slice(0, 2).join(' ');
    if (givesCheck(board, chosen.move, turn)) {
      recentChecks.set(fk, chosen.move);
      if (recentChecks.size > 30) recentChecks.delete(recentChecks.keys().next().value);
    }
    prevBestScoreForUs = chosen.score;
    const winPct = computeMoveWinPct(chosen, fen);
    handleBest(chosen.move, { ...chosen, slipped, reason, winPct }, tok, fen);
  }

  function fallbackMove(fen) {
    const board = getBoard(); if (!board) return null;
    const turn = getTurn(fen);
    const eAtk = getAttacked(board, turn === 'w' ? 'b' : 'w', fen);
    const mAtk = getAttacked(board, turn, fen);
    const cands = [];
    const tryAdd = (fromSq, f, r, nf, nr, promo = '') => {
      if (nf < 1 || nf > 8 || nr < 1 || nr > 8) return;
      const tp = findPieceAt(board, nf, nr);
      if (tp) {
        const tc = Array.from(tp.classList || []).find(c => /^[wb][pnbrqk]$/i.test(c));
        if (tc && tc[0].toLowerCase() === turn) return;
      }
      cands.push({ move: `${fromSq}${FILES[nf - 1]}${nr}${promo}`, score: 0, depth: 1, isMate: false, mateIn: 0, winPct: '50.0' });
    };
    for (const p of queryPieces(board)) {
      const cls = Array.from(p.classList || []);
      const pc = cls.find(c => /^[wb][pnbrqk]$/i.test(c));
      const sq = cls.find(c => /^square-[1-8][1-8]$/.test(c));
      if (!pc || !sq || pc[0].toLowerCase() !== turn) continue;
      const f = parseInt(sq[7], 10), r = parseInt(sq[8], 10), t = pc[1].toLowerCase();
      const fromSq = `${FILES[f - 1]}${r}`;
      if (t === 'p') {
        const d = turn === 'w' ? 1 : -1;
        const promo = (r + d === 8 || r + d === 1) ? 'q' : '';
        if (!findPieceAt(board, f, r + d)) tryAdd(fromSq, f, r, f, r + d, promo);
        for (const df of [-1, 1]) {
          const nf = f + df, nr = r + d;
          if (nf >= 1 && nf <= 8 && nr >= 1 && nr <= 8 && findPieceAt(board, nf, nr)) tryAdd(fromSq, f, r, nf, nr, promo);
        }
      } else if (t === 'n') {
        for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) tryAdd(fromSq, f, r, f + df, r + dr);
      } else if (t === 'k') {
        for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) tryAdd(fromSq, f, r, f + df, r + dr);
      } else {
        const dirs = [];
        if (t === 'b' || t === 'q') dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
        if (t === 'r' || t === 'q') dirs.push([1,0],[-1,0],[0,1],[0,-1]);
        for (const [df, dr] of dirs) {
          let cf = f + df, cr = r + dr;
          while (cf >= 1 && cf <= 8 && cr >= 1 && cr <= 8) {
            const occ = findPieceAt(board, cf, cr);
            tryAdd(fromSq, f, r, cf, cr);
            if (occ) break;
            cf += df; cr += dr;
          }
        }
      }
    }
    if (!cands.length) return null;
    cands.sort((a, b) => scoreMove(b, board, turn, eAtk, mAtk, fen) - scoreMove(a, board, turn, eAtk, mAtk, fen));
    return cands[0].move;
  }

  // ── BOARD / FEN ──────────────────────────────────────────────────────────────
  function isFlipped() {
    const b = getBoard(); if (!b) return false;
    if (b.classList.contains('flipped') || b.hasAttribute('flipped')) return true;
    let bottomBlack = 0, bottomWhite = 0;
    for (const p of queryPieces(b)) {
      const cls = Array.from(p.classList || []);
      const pc = cls.find(c => /^[wb][pnbrqk]$/i.test(c));
      const sq = cls.find(c => /^square-[1-8][1-8]$/.test(c));
      if (!pc || !sq) continue;
      const rank = parseInt(sq[8], 10);
      if (rank <= 2) {
        if (pc[0].toLowerCase() === 'b') bottomBlack++;
        if (pc[0].toLowerCase() === 'w') bottomWhite++;
      }
    }
    return bottomBlack > bottomWhite;
  }

  function myColor() { return isFlipped() ? 'b' : 'w'; }
  function oppColor() { return myColor() === 'w' ? 'b' : 'w'; }

  function getStableTurn(boardFen) {
    if (!boardFen) return myColor();
    const mine = myColor(), opp = oppColor();
    if (lastMovedBoard) {
      if (boardFen === lastMovedBoard) { lockedBoardHash = boardFen; lockedTurn = opp; return opp; }
      lastMovedBoard = '';
    }
    const activeClock = document.querySelector('.clock-component.clock-player-turn, .player-turn .clock-component');
    if (activeClock) {
      const cls = (activeClock.className || '').toLowerCase();
      if (cls.includes('white')) { lockedBoardHash = boardFen; lockedTurn = 'w'; return 'w'; }
      if (cls.includes('black')) { lockedBoardHash = boardFen; lockedTurn = 'b'; return 'b'; }
    }
    lockedBoardHash = boardFen; lockedTurn = mine;
    return mine;
  }

  function fenFromDom(board) {
    const b = board || getBoard(); if (!b) return null;
    const pieces = queryPieces(b); if (!pieces.length) return null;
    let boardPart = '';
    for (let rank = 8; rank >= 1; rank--) {
      if (rank < 8) boardPart += '/';
      for (let file = 1; file <= 8; file++) {
        const p = findPieceAt(b, file, rank);
        if (!p) {
          const last = boardPart.slice(-1);
          if (last && !isNaN(last) && last !== '/') boardPart = boardPart.slice(0, -1) + (parseInt(last, 10) + 1);
          else boardPart += '1';
        } else {
          const c = Array.from(p.classList || []).find(cl => cl.length === 2 && /^[wb][pnbrqk]$/i.test(cl));
          boardPart += c ? (c[0].toLowerCase() === 'w' ? c[1].toUpperCase() : c[1].toLowerCase()) : '1';
        }
      }
    }
    return `${boardPart} ${getStableTurn(boardPart)} - - 0 1`;
  }

  function getFen() { const b = getBoard(); return b ? fenFromDom(b) : null; }
  function getBoardPart(fen) { return fen ? (fen.split(' ')[0] || '') : ''; }
  function getTurn(fen) { return fen ? (fen.split(' ')[1] || myColor()) : myColor(); }
  function isMyTurn(fen) { return Boolean(fen) && getTurn(fen) === myColor(); }

  // ── OVERLAYS (BLUE CORNER BRACKETS + DYNAMIC PERCENTAGE BADGE) ─────────────
  function ensureHighlightStyle() {
    if (document.getElementById('cm-hl-style')) return;
    const st = document.createElement('style');
    st.id = 'cm-hl-style';
    st.textContent = `
      .cm-hl{position:absolute;pointer-events:none}
      .cm-hl-pct{
        position:absolute;
        top:-16px;
        left:50%;
        transform:translateX(-50%);
        background:#222831;
        color:#f1f5f9;
        border:1px solid rgba(255,255,255,.16);
        border-radius:6px 6px 0 0;
        padding:2px 8px;
        font:700 11px/1.15 system-ui,-apple-system,sans-serif;
        pointer-events:none;
        white-space:nowrap;
        box-shadow:0 3px 8px rgba(0,0,0,.45);
        letter-spacing:.01em;
      }
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function getArrowHost(board) {
    if (!board) return null;
    const parent = board.parentElement;
    if (parent && parent !== document.body && parent !== document.documentElement) {
      if (parent.style.position !== 'relative') parent.style.position = 'relative';
      return parent;
    }
    if (board.style.position !== 'relative') board.style.position = 'relative';
    return board;
  }

  function getOverlayBox(board) {
    ensureHighlightStyle();
    const host = getArrowHost(board); if (!host || !board) return null;
    let box = host.querySelector('.cm-arrow-layer');
    if (!box) { box = document.createElement('div'); box.className = 'cm-arrow-layer'; host.appendChild(box); }
    const bRect = board.getBoundingClientRect(), hRect = host.getBoundingClientRect();
    const W = bRect.width || board.offsetWidth, H = bRect.height || board.offsetHeight;
    box.style.cssText = `position:absolute;left:${bRect.left - hRect.left}px;top:${bRect.top - hRect.top}px;width:${W}px;height:${H}px;pointer-events:none;z-index:9999;overflow:visible`;
    return { box, W, H };
  }

  function clearArrows(type = 'all') {
    if (type === 'all' || type === 'best') { clearTimeout(bestAppearTmr); document.querySelectorAll('.cm-best-arrow').forEach(e => e.remove()); }
    if (type === 'all' || type === 'enemy') document.querySelectorAll('.cm-enemy-arrow').forEach(e => e.remove());
  }

  function sqTopLeft(file, rank, W, H, flipped) {
    const sw = W / 8, sh = H / 8;
    return { x: flipped ? (8 - file) * sw : (file - 1) * sw, y: flipped ? (rank - 1) * sh : (8 - rank) * sh, sw, sh };
  }

  function sqXY(file, rank, W, H, flipped) {
    const sw = W / 8, sh = H / 8;
    return { x: flipped ? (8 - file) * sw + sw / 2 : (file - 1) * sw + sw / 2, y: flipped ? (rank - 1) * sh + sh / 2 : (8 - rank) * sh + sh / 2 };
  }

  function isEnemyMove(board, mv) {
    if (!board || !mv || mv.length < 4) return false;
    const from = mv.slice(0, 2).toLowerCase(), to = mv.slice(2, 4).toLowerCase();
    if (from === to) return false;
    const pc = pieceAt(board, from);
    return Boolean(pc && pc.color === oppColor());
  }

  function drawSquareHighlight(sq, color, opacity, pct, cls, zIndex) {
    if (!running || !sq || sq.length < 2) return false;
    const board = getBoard(); if (!board) return false;
    const fc = FILE_MAP[sq[0].toLowerCase()], fr = parseInt(sq[1], 10);
    if (!fc || !fr) return false;
    const infoBox = getOverlayBox(board); if (!infoBox) return false;
    const { box, W, H } = infoBox;
    if (!W || !H) return false;
    const { x, y, sw, sh } = sqTopLeft(fc, fr, W, H, isFlipped());
    const pad = sw * 0.06, arm = sw * 0.28, thick = sw * 0.075;
    const x0 = x + pad, y0 = y + pad, x1 = x + sw - pad, y1 = y + sh - pad;
    const corners = [
      `M${x0 + arm},${y0} L${x0},${y0} L${x0},${y0 + arm}`,
      `M${x1 - arm},${y0} L${x1},${y0} L${x1},${y0 + arm}`,
      `M${x1 - arm},${y1} L${x1},${y1} L${x1},${y1 - arm}`,
      `M${x0 + arm},${y1} L${x0},${y1} L${x0},${y1 - arm}`,
    ];
    const svgEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgEl.classList.add('cm-hl', cls);
    svgEl.style.cssText = `position:absolute;top:0;left:0;width:${W}px;height:${H}px;pointer-events:none;z-index:${zIndex};overflow:visible`;
    svgEl.innerHTML = corners.map(d => `<path d="${d}" stroke="${color}" stroke-width="${thick}" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="${opacity}"/>`).join('');
    box.appendChild(svgEl);
    if (pct !== null && pct !== undefined) {
      const lbl = document.createElement('div');
      lbl.className = 'cm-hl-pct ' + cls;
      lbl.style.cssText = `left:${x + sw / 2}px;top:${y + pad - 14}px;z-index:${zIndex + 1};opacity:${Math.min(1, opacity + 0.1)}`;
      lbl.textContent = pct + '%';
      box.appendChild(lbl);
    }
    return true;
  }

  function drawMoveHighlight(mv, color, opacity, pct, cls, zIndex) {
    if (!running || !mv || mv.length < 4) return false;
    drawSquareHighlight(mv.slice(0, 2), color, opacity * 0.65, null, cls, zIndex);
    return drawSquareHighlight(mv.slice(2, 4), color, opacity, pct, cls, zIndex);
  }

  function scheduleBestArrowAppear(mv, targetBoardHash, info) {
    clearTimeout(bestAppearTmr);
    document.querySelectorAll('.cm-best-arrow').forEach(e => e.remove());
    const delayMs = mateRushActive ? 120 : CFG.profile === 'full' ? 160 : ARROW_APPEAR_DELAY;
    bestAppearTmr = setTimeout(() => {
      if (!running) return;
      const curFen = getFen();
      if (!curFen || !isMyTurn(curFen) || getBoardPart(curFen) !== targetBoardHash) return;
      if (document.querySelector('.cm-best-arrow')) return;
      const ok = drawBestHighlight(mv, info);
      if (!ok) { clearTimeout(arrowTmr); arrowTmr = setTimeout(() => syncArrowsNow(getFen()), 100); }
    }, delayMs);
  }

  function drawBestHighlight(mv, info) {
    if (!isMyTurn(getFen())) return false;
    const color = mateRushActive ? '#ef4444' : '#3b82f6';
    const pct = info ? (info.winPct || computeMoveWinPct(info, getFen())) : null;
    return drawMoveHighlight(mv, color, 0.96, pct, 'cm-best-arrow', 30);
  }

  function renderEnemyArrows(lines) {
    clearArrows('enemy');
    if (!CFG.showEnemy || !running || !Array.isArray(lines) || !lines.length) return;
    const board = getBoard(); if (!board) return;
    const seen = new Set();
    const valid = lines.filter(l => l && l.move && l.move.length >= 4 && !seen.has(l.move) && seen.add(l.move) && isEnemyMove(board, l.move));
    const count = Math.max(1, Math.min(5, CFG.multiPV || 3));
    valid.slice(0, count).forEach((l, i) => {
      const alpha = i === 0 ? 0.72 : i === 1 ? 0.45 : 0.3;
      drawMoveHighlight(l.move, '#94a3b8', alpha, null, 'cm-enemy-arrow', 14);
    });
  }

  function syncArrowsNow(fen) {
    if (!running || !fen) return false;
    const board = getBoard(); if (board) getOverlayBox(board);
    const bHash = getBoardPart(fen);
    if (CFG.showEnemy && lastEnemyMoves.length && !document.querySelector('.cm-enemy-arrow')) renderEnemyArrows(lastEnemyMoves);
    if (!isMyTurn(fen)) { clearArrows('best'); bResult = null; return false; }
    if (bResult && getBoardPart(bResult.fen) === bHash && bResult.mv) {
      if (document.querySelector('.cm-best-arrow')) return true;
      scheduleBestArrowAppear(bResult.mv, bHash, bResult.info);
      return true;
    }
    return false;
  }

  // ── HANDLERS ─────────────────────────────────────────────────────────────────
  function handleBest(mv, info, tok, fenSnap) {
    if (tok !== bTok || !running) return;
    const fen = fenSnap || getFen();
    if (!isMyTurn(fen)) { clearArrows('best'); bResult = null; return; }
    const bHash = getBoardPart(fen);
    const winPct = computeMoveWinPct(info, fen);
    const normInfo = { ...(info || {}), winPct };
    if (bResult && getBoardPart(bResult.fen) === bHash && bResult.mv) {
      mv = bResult.mv;
      info = bResult.info || normInfo;
    } else {
      info = normInfo;
      bResult = { mv, info, fen };
    }
    if (!document.querySelector('.cm-best-arrow')) scheduleBestArrowAppear(mv, bHash, info);
    const sc = info ? (info.isMate ? `M${info.mateIn}` : (info.score >= 0 ? '+' : '') + info.score.toFixed(2)) : '+0.00';
    updatePillEval(mv, info ? info.score : 0, info ? info.isMate : false, info ? info.mateIn : 0);
    setStatus(`${formatMoveLabel(mv)} ${sc} (${info.winPct}%)`);
    if (CFG.autoMove || mateRushActive) scheduleAutoMove(mv, fen, '');
  }

  function handleEnemy(lines, tok, fenSnap) {
    if (!running || !CFG.showEnemy) return;
    if (tok && tok !== eTok && secBusy) return;
    const board = getBoard(); if (!board) return;
    const fNow = getFen() || fenSnap;
    const bHash = getBoardPart(fNow);
    const seen = new Set();
    const sorted = (Array.isArray(lines) ? lines : [])
      .filter(l => l && l.move && l.move.length >= 4 && isEnemyMove(board, l.move) && !seen.has(l.move) && seen.add(l.move))
      .sort((a, b) => b.score - a.score);
    const picked = sorted.length ? sorted.slice(0, Math.max(1, CFG.multiPV || 3)) : fallbackEnemyMoves(fNow);
    lastEnemyMoves = picked; lastEnemyBoardKey = bHash; enemyAnalyzedForBoard = bHash;
    renderEnemyArrows(picked);

    if (picked.length && prevBestScoreForUs !== null) {
      const topLine = picked[0];
      triggerEnemyEvalToast(topLine.move, -(topLine.score || 0), topLine.isMate, topLine.mateIn);
    }

    if (!isMyTurn(fNow) && picked[0]) {
      const ev = evalLabel(-(picked[0].score || 0), picked[0].isMate, picked[0].mateIn);
      setStatus(`${formatMoveLabel(picked[0].move)} ${ev}`);
    }
  }

  // ── AUTO MOVE ────────────────────────────────────────────────────────────────
  function tapPoint(board, x, y, pointerId) {
    if (!board) return;
    let target = board;
    try {
      if (board.shadowRoot && typeof board.shadowRoot.elementFromPoint === 'function') {
        const sEl = board.shadowRoot.elementFromPoint(x, y);
        if (sEl && !sEl.classList.contains('cm-arrow-svg')) target = sEl;
      }
    } catch (e) {}
    if (target === board) {
      try {
        const dEl = document.elementFromPoint(x, y);
        if (dEl && !dEl.classList.contains('cm-arrow-svg') && !dEl.closest('.cm-arrow-layer')) target = dEl;
      } catch (e) {}
    }
    const base = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: 1, view: window };
    try { if (typeof PointerEvent === 'function') target.dispatchEvent(new PointerEvent('pointerdown', { ...base, pointerId, pointerType: 'mouse', isPrimary: true })); } catch (e) {}
    try { target.dispatchEvent(new MouseEvent('mousedown', base)); } catch (e) {}
    try { if (typeof PointerEvent === 'function') target.dispatchEvent(new PointerEvent('pointerup', { ...base, pointerId, pointerType: 'mouse', isPrimary: true, buttons: 0 })); } catch (e) {}
    try { target.dispatchEvent(new MouseEvent('mouseup', { ...base, buttons: 0 })); target.dispatchEvent(new MouseEvent('click', { ...base, buttons: 0 })); } catch (e) {}
  }

  function computeSquareCenter(rect, fileNum, rankNum, fl, p, allowJitter) {
    const sw = rect.width / 8, sh = rect.height / 8;
    const pt = sqXY(fileNum, rankNum, rect.width, rect.height, fl);
    const jx = allowJitter ? (Math.random() - 0.5) * sw * p.jScale : 0;
    const jy = allowJitter ? (Math.random() - 0.5) * sh * p.jScale : 0;
    return { x: Math.min(rect.right - 2, Math.max(rect.left + 2, rect.left + pt.x + jx)), y: Math.min(rect.bottom - 2, Math.max(rect.top + 2, rect.top + pt.y + jy)) };
  }

  function execMove(mv, isRetry = false) {
    const curFenNow = getFen();
    if (!curFenNow || !isMyTurn(curFenNow)) { autoMovePending = false; return; }
    const beforeBoardHash = getBoardPart(curFenNow);
    const board = getBoard();
    if (!board || !mv || mv.length < 4) { autoMovePending = false; return; }
    const fc = FILE_MAP[mv[0].toLowerCase()], fr = parseInt(mv[1], 10), tc = FILE_MAP[mv[2].toLowerCase()], tr = parseInt(mv[3], 10);
    if (!fc || !fr || !tc || !tr) { autoMovePending = false; return; }
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) { autoMovePending = false; return; }
    const p = mateRushActive ? { hop: 65, jitter: 15, jScale: 0.03 } : CFG.profile === 'full' ? { hop: 65, jitter: 20, jScale: 0.04 } : (PACE[CFG.pace] || PACE.medium);
    const fl = isFlipped();
    const fromPt = computeSquareCenter(rect, fc, fr, fl, p, !isRetry);
    const toPtCoord = computeSquareCenter(rect, tc, tr, fl, p, !isRetry);
    const hop = Math.max(60, p.hop + Math.random() * p.jitter);
    tapPoint(board, fromPt.x, fromPt.y, 11);
    clearTimeout(moveTmr);
    moveTmr = setTimeout(() => {
      try {
        const curBoard = getBoard(), fCheck = getFen();
        if (!curBoard || !fCheck || !isMyTurn(fCheck)) { autoMovePending = false; return; }
        tapPoint(curBoard, toPtCoord.x, toPtCoord.y, 12);
        setTimeout(() => handlePromo(mv[4] || 'q'), mateRushActive ? 80 : 200);
        clearTimeout(retryTmr);
        retryTmr = setTimeout(() => {
          try {
            const afterFen = getFen(), afterBoardHash = getBoardPart(afterFen);
            if (running && (CFG.autoMove || mateRushActive) && isMyTurn(afterFen) && afterBoardHash === beforeBoardHash && !isRetry) {
              execMove(mv, true);
              return;
            }
            if (afterBoardHash && afterBoardHash !== beforeBoardHash) {
              lastMovedBoard = afterBoardHash; lockedBoardHash = afterBoardHash; lockedTurn = oppColor();
              clearArrows('best'); bResult = null;
            }
          } finally { autoMovePending = false; }
        }, 250);
      } catch (e) { autoMovePending = false; }
    }, hop);
  }

  function handlePromo(promoChar) {
    const ch = (promoChar || 'q').toLowerCase();
    const board = getBoard();
    const roots = [document]; if (board && board.shadowRoot) roots.push(board.shadowRoot);
    const selectors = [`.promotion-piece.w${ch}`, `.promotion-piece.b${ch}`, `[data-piece="${ch}"]`, `[data-piece="${ch.toUpperCase()}"]`, '.promotion-piece'];
    for (const root of roots) for (const sel of selectors) {
      try { const el = root.querySelector(sel); if (el) { el.click(); return; } } catch (e) {}
    }
  }

  function scheduleAutoMove(mv, fen, tag) {
    if ((!CFG.autoMove && !mateRushActive) || !running || !mv || !fen || !isMyTurn(fen)) return;
    const bHash = getBoardPart(fen);
    if (!bHash || autoMovePending || lastMovedBoard === bHash) return;
    autoMovePending = true;
    const delay = safeDelay();
    clearTimeout(moveTmr);
    moveTmr = setTimeout(() => {
      try {
        const cf = getFen();
        if ((!CFG.autoMove && !mateRushActive) || !running || !cf || !isMyTurn(cf) || getBoardPart(cf) !== bHash) {
          autoMovePending = false; setStatus('Cancel'); return;
        }
        lastExec = Date.now();
        execMove(mv, false);
        setStatus(`${formatMoveLabel(mv)} (${delay}ms)`);
      } catch (e) { autoMovePending = false; setStatus('Error'); }
    }, delay);
  }

  // ── MAIN LOOP ────────────────────────────────────────────────────────────────
  let loopIv = null, rafPend = false, running = false, lastBoardHash = '';

  function tick() {
    if (!running || rafPend) return;
    rafPend = true;
    requestAnimationFrame(() => {
      rafPend = false; if (!running) return;
      const fen = getFen();
      if (!fen) { clearArrows('best'); setStatus('No board'); return; }

      if (mainBusy && Date.now() - mainStartedAt > 1400) mainBusy = false;
      if (secBusy && Date.now() - secStartedAt > 900) secBusy = false;

      const bHash = getBoardPart(fen), myTurnNow = isMyTurn(fen);

      if (CFG.showEnemy && enemyAnalyzedForBoard !== bHash && !secBusy) {
        askEnemy(fen);
      }

      if (!myTurnNow) {
        clearTimeout(moveTmr); clearTimeout(retryTmr); clearTimeout(bestAppearTmr);
        autoMovePending = false; clearArrows('best'); bResult = null;
        if (CFG.showEnemy && lastEnemyMoves.length && !document.querySelector('.cm-enemy-arrow')) {
          renderEnemyArrows(lastEnemyMoves);
        }
        const pred = lastEnemyMoves[0] ? `${formatMoveLabel(lastEnemyMoves[0].move)} · Opp` : 'Opp turn';
        setStatus(pred);
        return;
      }

      if (bHash === lastBoardHash) {
        const hasBest = syncArrowsNow(fen);
        if ((CFG.autoMove || mateRushActive) && !autoMovePending && lastMovedBoard !== bHash && bResult && getBoardPart(bResult.fen) === bHash) {
          scheduleAutoMove(bResult.mv, fen, '');
        } else if (!hasBest && !mainBusy) {
          bResult = null;
          setStatus(`d${getEffectiveEngineParams().depth} · ${getActiveElo()}`);
          askBest(fen);
        }
        return;
      }

      lastBoardHash = bHash; bResult = null; atkCacheKey = '';
      clearArrows('best');
      setStatus(`d${getEffectiveEngineParams().depth} · ${getActiveElo()}`);
      askBest(fen);
    });
  }

  function getLoopMs() {
    return (CFG.profile === 'full' || mateRushActive) ? 200 : 280;
  }

  function startLoop() {
    if (running) return;
    clampDelay(); running = true; lastBoardHash = ''; lastMovedBoard = ''; lockedBoardHash = ''; lockedTurn = myColor();
    lastEnemyBoardKey = ''; enemyAnalyzedForBoard = ''; lastEnemyMoves = []; bResult = null; movesSinceSlip = 4;
    mainBusy = false; secBusy = false; prevBestScoreForUs = null; atkCacheKey = '';
    tick();
    loopIv = setInterval(tick, getLoopMs());
    setStatus('Active');
    const pBtn = document.getElementById('cm-pill-pause');
    if (pBtn) pBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
    const d = document.getElementById('cm-pill-dot');
    if (d) d.classList.add('on');
  }

  function stopLoop() {
    running = false; rafPend = false; clearInterval(loopIv);
    clearTimeout(moveTmr); clearTimeout(retryTmr); clearTimeout(watchdog);
    clearTimeout(enemyWatchdog); clearTimeout(arrowTmr); clearTimeout(bestAppearTmr); clearTimeout(mateRushTmr);
    autoMovePending = false; mateRushActive = false; CFG.mateRush = false;
    mainBusy = false; secBusy = false; bTok++; eTok++;
    lastEnemyBoardKey = ''; enemyAnalyzedForBoard = ''; bResult = null; lastEnemyMoves = []; prevBestScoreForUs = null; atkCacheKey = '';
    clearArrows('all'); document.querySelectorAll('.cm-arrow-layer').forEach(e => e.remove());
    if (engMain) { try { engMain.postMessage('stop'); } catch (e) {} }
    if (engSec) { try { engSec.postMessage('stop'); } catch (e) {} }
    setStatus('Paused'); updateMateRushButton(false, 0);
    const pBtn = document.getElementById('cm-pill-pause');
    if (pBtn) pBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg>';
    const d = document.getElementById('cm-pill-dot');
    if (d) d.classList.remove('on');
  }

  // ── UI SYNC ──────────────────────────────────────────────────────────────────
  function updatePillEval(mv, score, isMate, mateIn) {
    const pillText = document.getElementById('cm-pill-text');
    const evalEl = document.getElementById('cm-eval');
    const scStr = isMate ? `M${mateIn}` : score > 900 ? 'M#' : score < -900 ? '-M#' : (score >= 0 ? '+' : '') + score.toFixed(2);
    const mvStr = formatMoveLabel(mv);
    if (pillText) pillText.textContent = `${mvStr} ${scStr}`;
    if (evalEl) {
      evalEl.textContent = scStr;
      evalEl.style.color = score > 0.3 ? '#60a5fa' : score < -0.3 ? '#94a3b8' : '#e2e8f0';
    }
  }

  function setStatus(msg) {
    const sb = document.getElementById('cm-statusbar');
    if (sb) sb.textContent = msg;
    const pt = document.getElementById('cm-pill-text');
    if (pt && (!running || msg === 'Paused' || msg === 'Opp turn' || msg === 'No board')) {
      pt.textContent = msg;
    }
  }

  function syncEloUI(commitInput = true) {
    CFG.elo = clampElo(CFG.elo);
    const activeElo = getActiveElo();
    const isFull = CFG.profile === 'full' || mateRushActive;
    const eloSlider = document.getElementById('cm-elo-r'), eloInput = document.getElementById('cm-elo-in');
    const eloTier = document.getElementById('cm-elo-tier'), eloBox = document.getElementById('cm-elo-box');
    if (eloSlider) {
      eloSlider.value = String(activeElo); eloSlider.disabled = isFull;
      eloSlider.style.setProperty('--pct', (((activeElo - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100) + '%');
    }
    if (eloInput && commitInput) eloInput.value = String(activeElo);
    if (eloInput) eloInput.disabled = isFull;
    if (eloTier) eloTier.textContent = isFull ? '3600 · Locked Full' : `${activeElo} · ${getEloTierLabel(activeElo)}`;
    if (eloBox) eloBox.style.opacity = isFull ? '0.55' : '1';
  }

  function syncProfileUI() {
    document.querySelectorAll('.cm-pc').forEach(c => c.classList.toggle('on', c.dataset.prof === CFG.profile));
    const missWrap = document.getElementById('cm-miss-wrap'); if (missWrap) missWrap.style.display = CFG.profile === 'human' ? 'block' : 'none';
    const abRow = document.getElementById('cm-ab-row');
    if (abRow) {
      if (CFG.profile === 'full') { CFG.antiBlunder = true; const abEl = document.getElementById('cm-ab'); if (abEl) abEl.checked = true; }
      abRow.style.opacity = CFG.profile === 'full' ? '0.55' : '1';
    }
    syncEloUI(true); syncDelays(); syncPace();
  }

  function applyProfile(key) {
    if (!PROFILES[key]) return;
    CFG.profile = key; if (key === 'full') CFG.antiBlunder = true;
    syncProfileUI(); applyEloToEngine();
    if (running) { clearInterval(loopIv); loopIv = setInterval(tick, getLoopMs()); lastBoardHash = ''; bResult = null; tick(); }
  }

  function syncDelays() {
    clampDelay();
    const fields = { delayMin: 'cm-mn', delayMax: 'cm-mx' }, labels = { delayMin: 'cm-mnv', delayMax: 'cm-mxv' };
    for (const [k, id] of Object.entries(fields)) { const el = document.getElementById(id); if (el) el.value = String(CFG[k]); }
    for (const [k, id] of Object.entries(labels)) { const el = document.getElementById(id); if (el) el.textContent = CFG[k] + 'ms'; }
    const ri = document.getElementById('cm-ri'); if (ri) ri.textContent = CFG.profile === 'full' ? `Full: ${FULL_MIN_DELAY}–${FULL_MAX_DELAY}ms` : `${CFG.delayMin}–${CFG.delayMax}ms`;
  }

  function syncPace() {
    document.querySelectorAll('.cm-pb').forEach(b => b.classList.toggle('on', b.dataset.p === CFG.pace));
    const p = PACE[CFG.pace] || PACE.medium;
    const pi = document.getElementById('cm-pi'); if (pi) pi.textContent = CFG.profile === 'full' ? `Full (${FULL_MIN_DELAY}–${FULL_MAX_DELAY}ms)` : `${p.min}–${p.max}ms`;
  }

  function applyPace(key) {
    const p = PACE[key]; if (!p) return;
    CFG.pace = key; CFG.delayMin = p.min; CFG.delayMax = p.max; clampDelay(); syncDelays(); syncPace();
  }

  function sw(id, key, onChange) {
    const el = document.getElementById(id); if (!el) return;
    el.checked = CFG[key];
    el.onchange = e => { CFG[key] = e.target.checked; if (onChange) onChange(e.target.checked); };
  }

  function sl(id, lbId, suf, key, onChange) {
    const el = document.getElementById(id), lb = document.getElementById(lbId); if (!el) return;
    el.value = String(CFG[key]);
    el.oninput = e => { CFG[key] = parseInt(e.target.value, 10); if (lb) lb.textContent = CFG[key] + suf; if (onChange) onChange(); };
  }

  function makeDraggable(el, handle) {
    if (!el || !handle) return;
    let dragging = false, startX = 0, startY = 0, origLeft = 0, origTop = 0;
    const onDown = (e) => {
      if (e.target.closest('button, input')) return;
      const pt = e.touches ? e.touches[0] : e;
      const rect = el.getBoundingClientRect();
      dragging = true;
      startX = pt.clientX;
      startY = pt.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      el.style.left = origLeft + 'px';
      el.style.top = origTop + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'none';
    };
    const onMove = (e) => {
      if (!dragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const nx = Math.max(6, Math.min(window.innerWidth - el.offsetWidth - 6, origLeft + (pt.clientX - startX)));
      const ny = Math.max(6, Math.min(window.innerHeight - el.offsetHeight - 6, origTop + (pt.clientY - startY)));
      el.style.left = nx + 'px';
      el.style.top = ny + 'px';
    };
    const onUp = () => { dragging = false; };
    handle.addEventListener('mousedown', onDown);
    handle.addEventListener('touchstart', onDown, { passive: true });
    window.addEventListener('mousemove', onMove);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('mouseup', onUp);
    window.addEventListener('touchend', onUp);
  }

  function buildUI() {
    try {
      if (document.getElementById('cm-pill')) return;
      clampDelay();
      const S = document.createElement('style');
      S.id = 'cm-style';
      S.textContent = `
        :root{--cm-bg:#141519;--cm-surf:#1b1c22;--cm-surf2:#24262e;--cm-border:rgba(255,255,255,.08);--cm-border2:rgba(255,255,255,.15);--cm-acc:#3b82f6;--cm-acc-dim:rgba(59,130,246,.16);--cm-tx:#f1f5f9;--cm-tx2:#94a3b8;--cm-tx3:#64748b;--cm-r:10px;--cm-rs:7px}
        #cm-pill{
          position:fixed;top:14px;left:50%;transform:translateX(-50%);
          z-index:2147483647;
          display:inline-flex;align-items:center;gap:12px;
          height:44px;padding:0 14px 0 10px;
          background:rgba(24,25,30,.92);
          backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
          border:1px solid rgba(255,255,255,.12);
          border-radius:999px;
          box-shadow:0 10px 28px rgba(0,0,0,.55);
          font:600 14px/1 system-ui,-apple-system,sans-serif;
          color:var(--cm-tx);
          user-select:none;
          max-width:94vw;
        }
        #cm-pill.mini{padding:0 10px;gap:8px;height:36px}
        #cm-pill.mini .cm-pill-collapse{display:none}
        .cm-pill-grip{
          display:flex;align-items:center;justify-content:center;
          width:16px;height:24px;color:#cbd5e1;cursor:grab;flex-shrink:0;
        }
        .cm-pill-grip svg{width:14px;height:14px}
        #cm-pill-text{
          font-size:14px;font-weight:700;letter-spacing:-.01em;
          color:#f8fafc;white-space:nowrap;
        }
        .cm-pill-collapse{display:inline-flex;align-items:center;gap:10px}
        .cm-pill-btn{
          display:inline-flex;align-items:center;justify-content:center;
          width:28px;height:28px;border-radius:999px;
          background:transparent;border:none;color:#e2e8f0;
          cursor:pointer;padding:0;transition:background .15s,transform .1s;
        }
        .cm-pill-btn:hover{background:rgba(255,255,255,.1)}
        .cm-pill-btn:active{transform:scale(.94)}
        .cm-pill-btn svg{width:16px;height:16px}
        #cm-pill-dot{
          width:10px;height:10px;border-radius:50%;
          background:#cbd5e1;box-shadow:0 0 0 2px rgba(203,213,225,.22);
          flex-shrink:0;
        }
        #cm-pill-dot.on{background:#3b82f6;box-shadow:0 0 0 3px rgba(59,130,246,.3)}
        #cm-panel{
          position:fixed;top:66px;left:50%;transform:translateX(-50%) translateY(-6px);
          z-index:2147483646;width:304px;
          background:var(--cm-bg);border:1px solid var(--cm-border2);border-radius:12px;
          box-shadow:0 24px 60px rgba(0,0,0,.78);
          font:12px/1.5 system-ui,-apple-system,sans-serif;color:var(--cm-tx);
          opacity:0;pointer-events:none;transition:opacity .16s ease,transform .16s ease;overflow:hidden;
        }
        #cm-panel.on{opacity:1;transform:translateX(-50%) translateY(0);pointer-events:auto}
        .cm-hd{display:flex;align-items:center;justify-content:space-between;padding:10px 14px;border-bottom:1px solid var(--cm-border);background:var(--cm-surf)}
        .cm-brand{display:flex;align-items:center;gap:6px}
        .cm-brand-name{font-size:13px;font-weight:700;color:var(--cm-tx)}
        .cm-badge{font-size:8.5px;font-weight:700;color:#60a5fa;background:var(--cm-acc-dim);border:1px solid rgba(59,130,246,.3);padding:1px 5px;border-radius:4px}
        .cm-tele{display:grid;grid-template-columns:76px 1fr;border-bottom:1px solid var(--cm-border)}
        .cm-tele-cell{padding:8px 12px}
        .cm-tele-cell+.cm-tele-cell{border-left:1px solid var(--cm-border)}
        .cm-tele-lbl{font-size:9px;font-weight:600;color:var(--cm-tx3);text-transform:uppercase;display:block;margin-bottom:2px}
        #cm-eval{font-size:13px;font-weight:700;color:var(--cm-tx2)}
        #cm-statusbar{font-size:10.5px;color:var(--cm-tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
        #cm-mate-rush-btn{display:flex;align-items:center;justify-content:center;gap:7px;width:calc(100% - 28px);margin:10px 14px 2px;padding:8px 12px;background:rgba(239,68,68,.09);border:1px solid rgba(239,68,68,.25);border-radius:var(--cm-r);color:#fca5a5;font-size:11.5px;font-weight:650;cursor:pointer}
        .cm-body{display:flex;min-height:0}
        .cm-nav{width:70px;flex-shrink:0;background:var(--cm-surf);border-right:1px solid var(--cm-border);padding:8px 0;display:flex;flex-direction:column;gap:2px}
        .cm-nb{display:flex;flex-direction:column;align-items:center;gap:3px;padding:8px 4px;margin:0 5px;border-radius:var(--cm-rs);color:var(--cm-tx3);font-size:9.5px;font-weight:600;cursor:pointer;border:none;background:transparent}
        .cm-nb svg{width:15px;height:15px}
        .cm-nb.on{color:#60a5fa;background:var(--cm-acc-dim)}
        .cm-content{flex:1;min-width:0;max-height:370px;overflow-y:auto;scrollbar-width:none}
        .cm-content::-webkit-scrollbar{display:none}
        .cm-pane{display:none;padding:12px 13px 14px}
        .cm-pane.on{display:block}
        .cm-sec{font-size:9.5px;font-weight:650;color:var(--cm-tx3);text-transform:uppercase;margin:11px 0 6px;padding-bottom:4px;border-bottom:1px solid var(--cm-border)}
        .cm-sec:first-child{margin-top:0}
        .cm-profs{display:flex;flex-direction:column;gap:4px;margin-bottom:8px}
        .cm-pc{width:100%;text-align:left;background:var(--cm-surf);border:1px solid var(--cm-border);border-radius:4px;padding:8px 10px;cursor:pointer}
        .cm-pc.on{background:var(--cm-acc-dim);border-color:rgba(59,130,246,.4)}
        .cm-pc-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px}
        .cm-pc-name{font-size:11px;font-weight:650;color:var(--cm-tx)}
        .cm-pc.on .cm-pc-name{color:#93c5fd}
        .cm-pc-tag{font-size:8.5px;font-weight:700;color:var(--cm-tx3);background:rgba(255,255,255,.05);padding:1px 5px;border-radius:3px}
        .cm-pc-desc{font-size:10px;color:var(--cm-tx3);line-height:1.35}
        .cm-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--cm-border)}
        .cm-row:last-child{border-bottom:none}
        .cm-rl{font-size:11.5px;font-weight:600;color:var(--cm-tx);display:block}
        .cm-rs{font-size:10px;color:var(--cm-tx3);display:block}
        .sw{position:relative;width:34px;height:18px;display:inline-block;flex-shrink:0}
        .sw input{opacity:0;width:0;height:0;position:absolute}
        .sl{position:absolute;cursor:pointer;inset:0;background:var(--cm-surf2);border:1px solid var(--cm-border2);border-radius:999px;transition:.18s}
        .sl:before{content:'';position:absolute;height:12px;width:12px;left:2px;top:2px;background:var(--cm-tx3);border-radius:50%;transition:.18s}
        .sw input:checked+.sl{background:rgba(59,130,246,.32);border-color:rgba(59,130,246,.6)}
        .sw input:checked+.sl:before{transform:translateX(16px);background:#93c5fd}
        .cm-elo-wrap{background:var(--cm-surf);border:1px solid var(--cm-border);border-radius:var(--cm-r);padding:10px 11px;margin-bottom:8px}
        .cm-elo-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:8px}
        .cm-elo-label{font-size:11px;font-weight:650;color:var(--cm-tx)}
        .cm-elo-tier{font-size:9.5px;color:#60a5fa;display:block;font-weight:600}
        #cm-elo-in{width:62px;background:var(--cm-bg);border:1px solid rgba(59,130,246,.35);border-radius:6px;color:var(--cm-tx);font-size:12px;font-weight:700;text-align:center;padding:3px 4px;outline:none}
        .cm-elo-presets{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;margin-top:8px}
        .cm-ep{background:var(--cm-bg);border:1px solid var(--cm-border);border-radius:5px;color:var(--cm-tx3);font-size:9.5px;font-weight:600;padding:4px 2px;cursor:pointer}
        input[type=range]{width:100%;height:3px;cursor:pointer;-webkit-appearance:none;appearance:none;background:linear-gradient(to right,var(--cm-acc) 0%,var(--cm-acc) var(--pct,0%),var(--cm-surf2) var(--pct,0%),var(--cm-surf2) 100%);border-radius:999px;outline:none;touch-action:none;display:block}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;border-radius:50%;background:#60a5fa;border:2px solid var(--cm-bg);cursor:pointer}
        .cm-slr{padding:7px 0;border-bottom:1px solid var(--cm-border)}
        .cm-slr:last-child{border-bottom:none}
        .cm-slr-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
        .cm-slr-lbl{font-size:11px;font-weight:600;color:var(--cm-tx)}
        .cm-slr-val{font-size:11px;font-weight:700;color:#60a5fa}
        .cm-pace{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:7px}
        .cm-pb{background:var(--cm-surf);border:1px solid var(--cm-border);border-radius:var(--cm-rs);color:var(--cm-tx3);font-size:10.5px;font-weight:650;padding:7px 4px;cursor:pointer}
        .cm-pb.on{background:var(--cm-acc-dim);border-color:rgba(59,130,246,.42);color:#93c5fd}
        .cm-box{background:var(--cm-surf);border:1px solid var(--cm-border);border-radius:var(--cm-rs);padding:8px 10px;font-size:10px;color:var(--cm-tx3);margin-bottom:5px}
        .cm-box-h{font-size:10.5px;font-weight:650;color:var(--cm-tx2);margin-bottom:3px}
        .cm-stat{font-size:10.5px;font-weight:700;color:#60a5fa}
        .cm-foot{padding:8px 14px;border-top:1px solid var(--cm-border);font-size:9.5px;color:var(--cm-tx3);text-align:center;background:var(--cm-surf)}
      `;
      (document.head || document.documentElement).appendChild(S);

      const pill = document.createElement('div');
      pill.id = 'cm-pill';
      pill.innerHTML = `
        <span class="cm-pill-grip" title="Geser"><svg viewBox="0 0 16 16" fill="currentColor"><circle cx="5" cy="3.5" r="1.4"/><circle cx="5" cy="8" r="1.4"/><circle cx="5" cy="12.5" r="1.4"/><circle cx="11" cy="3.5" r="1.4"/><circle cx="11" cy="8" r="1.4"/><circle cx="11" cy="12.5" r="1.4"/></svg></span>
        <span id="cm-pill-text">Idle</span>
        <div class="cm-pill-collapse">
          <button id="cm-pill-pause" class="cm-pill-btn" type="button" title="Start / Pause"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"/></svg></button>
          <span id="cm-pill-dot" title="Status"></span>
          <button id="cm-pill-gear" class="cm-pill-btn" type="button" title="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
        </div>
      `;
      (document.body || document.documentElement).appendChild(pill);

      const panel = document.createElement('div');
      panel.id = 'cm-panel';
      panel.innerHTML = `
        <div class="cm-hd">
          <div class="cm-brand">
            <span class="cm-brand-name">ChessMint</span>
            <span class="cm-badge">PRO</span>
            <span class="cm-badge" id="cm-eng-count">INIT</span>
          </div>
          <button id="cm-mini-btn" class="cm-pill-btn" type="button" title="Minimize"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
        </div>
        <div class="cm-tele">
          <div class="cm-tele-cell"><span class="cm-tele-lbl">Eval</span><span id="cm-eval">—</span></div>
          <div class="cm-tele-cell"><span class="cm-tele-lbl">Status</span><span id="cm-statusbar">Idle</span></div>
        </div>
        <button id="cm-mate-rush-btn" type="button">Mate Rush</button>
        <div class="cm-body">
          <nav class="cm-nav">
            <button class="cm-nb on" data-t="engine" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2m7.07-5.07l-1.41-1.41M4.93 4.93l1.41 1.41M2 12h2m16 0h2"/></svg>Engine</button>
            <button class="cm-nb" data-t="auto" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="5,3 19,12 5,21"/></svg>Auto</button>
            <button class="cm-nb" data-t="sliders" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>Params</button>
            <button class="cm-nb" data-t="info" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><line x1="12" y1="12" x2="12" y2="16"/></svg>Info</button>
          </nav>
          <div class="cm-content">
            <div class="cm-pane on" data-p="engine">
              <div class="cm-row"><div><span class="cm-rl">Engine</span><span class="cm-rs">Dual worker analysis loop</span></div><label class="sw"><input type="checkbox" id="cm-eng"><span class="sl"></span></label></div>
              <div class="cm-sec">Profile</div>
              <div class="cm-profs">
                <button type="button" class="cm-pc on" data-prof="human"><div class="cm-pc-h"><span class="cm-pc-name">Human Priority</span><span class="cm-pc-tag">SUPER SAFE</span></div><div class="cm-pc-desc">Safe mode, natural miss 1–4 sesuai Elo</div></button>
                <button type="button" class="cm-pc" data-prof="stockfish"><div class="cm-pc-h"><span class="cm-pc-name">Stockfish</span><span class="cm-pc-tag">ELO ENGINE</span></div><div class="cm-pc-desc">Engine murni, ikuti Target Elo 100–3600</div></button>
                <button type="button" class="cm-pc" data-prof="full"><div class="cm-pc-h"><span class="cm-pc-name">Full Mode</span><span class="cm-pc-tag">MAX 3600</span></div><div class="cm-pc-desc">Anti miss, anti blunder, anti celah raja</div></button>
              </div>
              <div class="cm-sec">Target Elo</div>
              <div class="cm-elo-wrap" id="cm-elo-box">
                <div class="cm-elo-top">
                  <div><span class="cm-elo-label">Kekuatan Engine</span><span class="cm-elo-tier" id="cm-elo-tier">${CFG.elo} · ${getEloTierLabel(CFG.elo)}</span></div>
                  <input type="number" id="cm-elo-in" min="${ELO_MIN}" max="${ELO_MAX}" step="50" value="${CFG.elo}">
                </div>
                <input type="range" id="cm-elo-r" min="${ELO_MIN}" max="${ELO_MAX}" step="50" value="${CFG.elo}">
                <div class="cm-elo-presets">
                  <button type="button" class="cm-ep" data-elo="400">400</button>
                  <button type="button" class="cm-ep" data-elo="1200">1200</button>
                  <button type="button" class="cm-ep" data-elo="2000">2000</button>
                  <button type="button" class="cm-ep" data-elo="3200">3200</button>
                </div>
              </div>
              <div class="cm-row" id="cm-ab-row"><div><span class="cm-rl">Anti Blunder</span><span class="cm-rs">Proteksi keculik &amp; mat paksa</span></div><label class="sw"><input type="checkbox" id="cm-ab"><span class="sl"></span></label></div>
              <div class="cm-row"><div><span class="cm-rl">Analisis Musuh</span><span class="cm-rs">Worker ke-2 paralel rencana lawan</span></div><label class="sw"><input type="checkbox" id="cm-en"><span class="sl"></span></label></div>
              <div class="cm-slr" id="cm-miss-wrap">
                <div class="cm-slr-top"><span class="cm-slr-lbl">Miss Level</span><span class="cm-slr-val" id="cm-mlv">M${CFG.missLevel}</span></div>
                <input type="range" id="cm-ml" min="1" max="4" step="1" value="${CFG.missLevel}">
              </div>
            </div>
            <div class="cm-pane" data-p="auto">
              <div class="cm-row"><div><span class="cm-rl">Auto Move</span><span class="cm-rs">Tap otomatis saat giliran kamu</span></div><label class="sw"><input type="checkbox" id="cm-am"><span class="sl"></span></label></div>
              <div class="cm-sec">Kecepatan</div>
              <div class="cm-pace">
                <button class="cm-pb" data-p="fast" type="button">Fast</button>
                <button class="cm-pb on" data-p="medium" type="button">Medium</button>
                <button class="cm-pb" data-p="human" type="button">Human</button>
              </div>
              <div style="margin-top:9px">
                <div class="cm-box"><span class="cm-box-h">Range aktif</span><div><span class="cm-stat" id="cm-pi">${PACE.medium.min}–${PACE.medium.max}ms</span></div></div>
                <div class="cm-box"><span class="cm-box-h">Batas sistem</span><div><span class="cm-stat">${SAFE_MIN}–${SAFE_MAX}ms</span> · Cooldown <span class="cm-stat">${COOLDOWN}ms</span></div></div>
              </div>
            </div>
            <div class="cm-pane" data-p="sliders">
              <div class="cm-sec">Delay Manual</div>
              <div class="cm-slr"><div class="cm-slr-top"><span class="cm-slr-lbl">Min</span><span class="cm-slr-val" id="cm-mnv">${CFG.delayMin}ms</span></div><input type="range" id="cm-mn" min="${SAFE_MIN}" max="${SAFE_MAX}" step="100" value="${CFG.delayMin}"></div>
              <div class="cm-slr"><div class="cm-slr-top"><span class="cm-slr-lbl">Max</span><span class="cm-slr-val" id="cm-mxv">${CFG.delayMax}ms</span></div><input type="range" id="cm-mx" min="${SAFE_MIN}" max="${SAFE_MAX}" step="100" value="${CFG.delayMax}"></div>
              <div class="cm-box" style="margin-top:7px">Range: <span class="cm-stat" id="cm-ri">${CFG.delayMin}–${CFG.delayMax}ms</span></div>
              <div class="cm-sec">Engine Params</div>
              <div class="cm-slr"><div class="cm-slr-top"><span class="cm-slr-lbl">Depth</span><span class="cm-slr-val" id="cm-dv">${CFG.depth}</span></div><input type="range" id="cm-d" min="5" max="18" value="${CFG.depth}"></div>
              <div class="cm-slr"><div class="cm-slr-top"><span class="cm-slr-lbl">Movetime</span><span class="cm-slr-val" id="cm-mtv">${CFG.movetime}ms</span></div><input type="range" id="cm-mt" min="250" max="1500" step="50" value="${CFG.movetime}"></div>
              <div class="cm-slr"><div class="cm-slr-top"><span class="cm-slr-lbl">MultiPV</span><span class="cm-slr-val" id="cm-pv">${CFG.multiPV}</span></div><input type="range" id="cm-pvr" min="1" max="5" value="${CFG.multiPV}"></div>
            </div>
            <div class="cm-pane" data-p="info">
              <div class="cm-sec">Dual Engine</div>
              <div class="cm-box"><div class="cm-box-h">Arsitektur</div>Engine 1 (<code>stockfish.asm.1abfa10c.js</code>) menghitung best move &amp; Mate Rush; Engine 2 (<code>stockfish.asm.js</code>) menganalisis langkah musuh &amp; blunder secara paralel.</div>
              <div class="cm-sec">Legend</div>
              <div class="cm-box">Bracket biru + % = best move<br>Merah = Mate Rush aktif<br>Abu = rencana lawan</div>
            </div>
          </div>
        </div>
        <div class="cm-foot">Latihan bot / unrated</div>
      `;
      (document.body || document.documentElement).appendChild(panel);

      makeDraggable(pill, pill.querySelector('.cm-pill-grip'));

      document.getElementById('cm-pill-pause').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const engEl = document.getElementById('cm-eng');
        if (running) { stopLoop(); if (engEl) engEl.checked = false; }
        else { startLoop(); if (engEl) engEl.checked = true; }
      });

      document.getElementById('cm-pill-gear').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        pill.classList.remove('mini');
        panel.classList.toggle('on');
      });

      document.getElementById('cm-mini-btn').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        panel.classList.remove('on');
        pill.classList.add('mini');
      });

      document.querySelectorAll('.cm-nb').forEach(b => {
        b.onclick = () => {
          document.querySelectorAll('.cm-nb').forEach(x => x.classList.remove('on'));
          document.querySelectorAll('.cm-pane').forEach(x => x.classList.remove('on'));
          b.classList.add('on');
          panel.querySelector(`.cm-pane[data-p="${b.dataset.t}"]`)?.classList.add('on');
        };
      });

      document.getElementById('cm-mate-rush-btn').onclick = () => toggleMateRush();
      document.querySelectorAll('.cm-pc').forEach(c => { c.onclick = () => applyProfile(c.dataset.prof); });
      document.getElementById('cm-eng').onchange = e => (e.target.checked ? startLoop() : stopLoop());

      const setEloValue = (val, commitInput = true) => {
        CFG.elo = clampElo(val); syncEloUI(commitInput); applyEloToEngine();
        if (running) { lastBoardHash = ''; bResult = null; tick(); }
      };
      const eloSlider = document.getElementById('cm-elo-r'), eloInput = document.getElementById('cm-elo-in');
      if (eloSlider) eloSlider.oninput = e => setEloValue(e.target.value, true);
      if (eloInput) {
        eloInput.oninput = e => { const r = parseInt(e.target.value, 10); if (!isNaN(r)) { CFG.elo = clampElo(r); syncEloUI(false); } };
        eloInput.onchange = e => setEloValue(e.target.value, true);
        eloInput.onblur = e => setEloValue(e.target.value, true);
      }
      document.querySelectorAll('.cm-ep').forEach(btn => { btn.onclick = () => setEloValue(btn.dataset.elo, true); });

      const mlEl = document.getElementById('cm-ml'), mlvEl = document.getElementById('cm-mlv');
      if (mlEl) { mlEl.value = String(CFG.missLevel); mlEl.oninput = e => { CFG.missLevel = parseInt(e.target.value, 10); if (mlvEl) mlvEl.textContent = 'M' + CFG.missLevel; }; }

      sw('cm-ab', 'antiBlunder', () => { if (CFG.profile === 'full') { CFG.antiBlunder = true; const el = document.getElementById('cm-ab'); if (el) el.checked = true; } if (running) { lastBoardHash = ''; bResult = null; tick(); } });
      sw('cm-en', 'showEnemy', v => { if (!v) { clearTimeout(enemyWatchdog); clearArrows('enemy'); lastEnemyMoves = []; lastEnemyBoardKey = ''; enemyAnalyzedForBoard = ''; } else if (running) { lastEnemyBoardKey = ''; enemyAnalyzedForBoard = ''; const cf = getFen(); if (cf) askEnemy(cf); } });
      sw('cm-am', 'autoMove', v => { if (!v) { clearTimeout(moveTmr); clearTimeout(retryTmr); autoMovePending = false; } else if (running && isMyTurn(getFen())) { autoMovePending = false; lastMovedBoard = ''; if (bResult && isMyTurn(bResult.fen)) scheduleAutoMove(bResult.mv, getFen(), ''); else { lastBoardHash = ''; tick(); } } });

      sl('cm-d', 'cm-dv', '', 'depth');
      sl('cm-mt', 'cm-mtv', 'ms', 'movetime');
      sl('cm-pvr', 'cm-pv', '', 'multiPV');
      ['cm-mn', 'cm-mx'].forEach(id => { const el = document.getElementById(id); if (!el) return; const key = id === 'cm-mn' ? 'delayMin' : 'delayMax'; el.oninput = e => { CFG[key] = parseInt(e.target.value, 10); syncDelays(); }; });
      document.querySelectorAll('.cm-pb').forEach(b => { b.onclick = () => applyPace(b.dataset.p); });

      document.querySelectorAll('input[type=range]').forEach(r => {
        const upd = () => r.style.setProperty('--pct', (((r.value - r.min) / (r.max - r.min)) * 100) + '%');
        r.addEventListener('input', upd); upd();
      });

      syncProfileUI();
    } catch (e) {}
  }

  function log(m) { try { console.log('[CM]', m); } catch (e) {} }
  function init() { buildUI(); initEngines().catch(() => {}); log('Ready v4 — Dynamic % + Dual Engine'); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
