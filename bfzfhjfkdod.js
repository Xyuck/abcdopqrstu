(function () {
  const STORAGE_KEY = 'lawchess_state_v16_2';
  const EXT_VERSION = 'v16.2';
  const RELEASE_DATE = '4 Desember 2026';
  const DEV_NAME = 'XLaw (@nullxpointer)';
  const TG_URL = 'https://t.me/nfleep';

  if (typeof window.__lawchess_cleanup === 'function') {
    try { window.__lawchess_cleanup(); } catch (e) {}
  }
  if (typeof window.__chessmintpro_cleanup === 'function') {
    try { window.__chessmintpro_cleanup(); } catch (e) {}
  }
  window.__lawchess_loaded = true;

  const SAFE_MIN = 1200, SAFE_MAX = 6500, COOLDOWN = 1100;
  const FULL_MIN_DELAY = 380, FULL_MAX_DELAY = 720, FULL_COOLDOWN = 200;
  const ELO_MIN = 100, ELO_MAX = 10000;
  const ARROW_APPEAR_DELAY = 100;

  const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const FILE_MAP = { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 };
  const PIECE_VAL = { p: 1.0, n: 3.2, b: 3.35, r: 5.2, q: 9.5, k: 50.0 };

  const PACE = {
    fast:   { label: 'Fast',  min: 1200, max: 1900, hop: 80,  jitter: 20, jScale: 0.03 },
    medium: { label: 'Mid',   min: 1600, max: 3200, hop: 110, jitter: 35, jScale: 0.05 },
    human:  { label: 'Human', min: 2200, max: 4800, hop: 150, jitter: 60, jScale: 0.07 },
  };

  const PROFILES = {
    human:     { label: 'Human Priority', tag: 'SAFE' },
    stockfish: { label: 'Stockfish',      tag: 'ELO' },
    full:      { label: 'Full Mode',      tag: '10000 MAX' },
  };

  const NODE_PRESETS = {
    noob: {
      label: 'Noob',
      tag: 'LOW ELO',
      desc: 'Elo 350 · delay lebar, cocok pemanasan santai',
      elo: 350, depth: 2, movetime: 140, multiPV: 5, antiBlunder: false, antiDraw: false, alienGambit: false,
      delayMin: 1800, delayMax: 4200, cooldown: 1000, hop: 150, jitter: 70, jScale: 0.08,
    },
    human: {
      label: 'Human',
      tag: 'FLOW',
      desc: 'Elo 2200 · ritme natural + anti blunder & anti draw',
      elo: 2200, depth: 12, movetime: 520, multiPV: 4, antiBlunder: true, antiDraw: true, alienGambit: false,
      delayMin: 1100, delayMax: 2400, cooldown: 700, hop: 105, jitter: 40, jScale: 0.05,
    },
    atlet: {
      label: 'Atlet',
      tag: 'PRO PACE',
      desc: 'Elo 4500 · depth 16, respons cepat & anti draw',
      elo: 4500, depth: 16, movetime: 480, multiPV: 3, antiBlunder: true, antiDraw: true, alienGambit: false,
      delayMin: 480, delayMax: 980, cooldown: 280, hop: 65, jitter: 18, jScale: 0.03,
    },
    godmode: {
      label: 'God Mode',
      tag: '10000 MAX',
      desc: 'Elo 10000 · depth 19, tekanan maksimal & anti draw',
      elo: 10000, depth: 19, movetime: 700, multiPV: 1, antiBlunder: true, antiDraw: true, alienGambit: false,
      delayMin: 110, delayMax: 240, cooldown: 60, hop: 35, jitter: 8, jScale: 0.012,
    },
    hacker: {
      label: 'Hacker',
      tag: 'INSTANT',
      desc: 'Elo 10000 · depth 18, eksekusi taktis super cepat',
      elo: 10000, depth: 18, movetime: 420, multiPV: 2, antiBlunder: true, antiDraw: true, alienGambit: false,
      delayMin: 75, delayMax: 175, cooldown: 45, hop: 30, jitter: 6, jScale: 0.01,
    },
    fastgambit: {
      label: 'Fast Gambit',
      tag: 'ALIEN / BLITZ',
      desc: 'Elo 8500 · depth 16, Alien Gambit & anti draw',
      elo: 8500, depth: 16, movetime: 300, multiPV: 2, antiBlunder: true, antiDraw: true, alienGambit: true,
      delayMin: 95, delayMax: 210, cooldown: 50, hop: 34, jitter: 8, jScale: 0.012,
    },
  };

  const ALIEN_GAMBIT_MOVES = [
    { board: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR', move: 'e2e4', label: 'Alien 1.e4' },
    { board: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR', move: 'g1f3', label: 'Alien 2.Nf3' },
    { board: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R', move: 'f1c4', label: 'Alien 3.Bc4' },
    { board: 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R', move: 'f3g5', label: 'Alien 4.Ng5' },
    { board: 'r1bqkb1r/ppp2ppp/2n2n2/3pp3/2B1P1N1/8/PPPP1PPP/RNBQK2R', move: 'e4d5', label: 'Alien 5.exd5' },
    { board: 'r1bqkb1r/ppp2ppp/2n5/3np3/3P2N1/8/PPPP1PPP/RNBQK2R', move: 'g5f7', label: 'Alien 6.Nxf7!' },
    { board: 'r1bqkb1r/ppp2Kpp/2n5/3np3/3P4/8/PPPP1PPP/RNBQ1R2', move: 'd1f3', label: 'Alien 7.Qf3+' },
    { board: 'r1bqkb1r/ppp2Kpp/2n5/3np3/3P4/8/PPPP1PPP/RNBQ1R2', move: 'd1h5', label: 'Alien 7.Qh5+' },
    { board: 'r1bqkb1r/ppp3pp/2n1k3/3np3/3P4/5Q2/PPPP1PPP/RNB1K2R', move: 'b1c3', label: 'Alien 8.Nc3' },
    { board: 'r1bqkb1r/ppp3pp/2n1k3/3np3/3P4/7Q/PPPP1PPP/RNB1K2R', move: 'b1c3', label: 'Alien 8.Nc3' },
  ];

  const CFG = {
    profile: 'full',
    nodePreset: null,
    elo: 10000,
    depth: 14,
    movetime: 650,
    multiPV: 4,
    autoMove: false,
    autoStartEngine: false,
    pace: 'medium',
    antiBlunder: true,
    antiDraw: true,
    showEnemy: true,
    alienGambit: false,
    myColorHex: '#a78bfa',
    enemyColorHex: '#60a5fa',
    delayMin: 1600,
    delayMax: 3200,
    missLevel: 4,
    activeTab: 'engine',
  };

  let savedUiPos = { pill: null, panel: null };

  function sanitizeHex(val, fallback) {
    if (typeof val !== 'string') return fallback;
    const t = val.trim();
    return /^#[0-9a-fA-F]{6}$/.test(t) ? t : fallback;
  }

  function sanitizePos(pos) {
    if (!pos || typeof pos !== 'object') return null;
    if (typeof pos.left !== 'string' || typeof pos.top !== 'string') return null;
    if (!/^-?\d+(\.\d+)?px$/.test(pos.left) || !/^-?\d+(\.\d+)?px$/.test(pos.top)) return null;
    return { left: pos.left, top: pos.top };
  }

  function loadSavedState() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEY) ||
        localStorage.getItem('lawchess_state_v16_1') ||
        localStorage.getItem('lawchess_state_v16') ||
        localStorage.getItem('chessmint_pro_state_v16');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.cfg && typeof parsed.cfg === 'object') {
        Object.keys(CFG).forEach((k) => {
          if (k in parsed.cfg && parsed.cfg[k] !== undefined) {
            CFG[k] = parsed.cfg[k];
          }
        });
        CFG.myColorHex = sanitizeHex(CFG.myColorHex, '#a78bfa');
        CFG.enemyColorHex = sanitizeHex(CFG.enemyColorHex, '#60a5fa');
        if (CFG.nodePreset && !NODE_PRESETS[CFG.nodePreset]) CFG.nodePreset = null;
        if (!PROFILES[CFG.profile]) CFG.profile = 'full';
        if (!PACE[CFG.pace]) CFG.pace = 'medium';
        CFG.elo = clampElo(CFG.elo);
        CFG.depth = Math.max(5, Math.min(20, parseInt(CFG.depth, 10) || 14));
        CFG.movetime = Math.max(250, Math.min(1500, parseInt(CFG.movetime, 10) || 650));
        CFG.multiPV = Math.max(1, Math.min(5, parseInt(CFG.multiPV, 10) || 4));
        CFG.missLevel = Math.max(1, Math.min(4, parseInt(CFG.missLevel, 10) || 4));
        CFG.delayMin = Math.max(SAFE_MIN, Math.min(SAFE_MAX, parseInt(CFG.delayMin, 10) || 1600));
        CFG.delayMax = Math.max(CFG.delayMin + 300, Math.min(SAFE_MAX, parseInt(CFG.delayMax, 10) || 3200));
        CFG.autoMove = Boolean(CFG.autoMove);
        CFG.autoStartEngine = Boolean(CFG.autoStartEngine);
        CFG.antiBlunder = Boolean(CFG.antiBlunder);
        CFG.antiDraw = parsed.cfg.antiDraw === undefined ? true : Boolean(parsed.cfg.antiDraw);
        CFG.showEnemy = Boolean(CFG.showEnemy);
        CFG.alienGambit = Boolean(CFG.alienGambit);
        if (!['engine', 'node', 'auto', 'sliders', 'about'].includes(CFG.activeTab)) {
          CFG.activeTab = 'engine';
        }
      }
      if (parsed && parsed.uiPos && typeof parsed.uiPos === 'object') {
        savedUiPos = {
          pill: sanitizePos(parsed.uiPos.pill),
          panel: sanitizePos(parsed.uiPos.panel),
        };
      }
    } catch (e) {}
  }

  function saveState() {
    try {
      const pill = document.getElementById('lc-pill');
      const panel = document.getElementById('lc-panel');
      const pos = {
        pill: pill && pill.style.left && pill.style.top ? sanitizePos({ left: pill.style.left, top: pill.style.top }) : savedUiPos.pill,
        panel: panel && panel.style.left && panel.style.top ? sanitizePos({ left: panel.style.left, top: panel.style.top }) : savedUiPos.panel,
      };
      savedUiPos = pos;
      const cfgCopy = {
        ...CFG,
        myColorHex: sanitizeHex(CFG.myColorHex, '#a78bfa'),
        enemyColorHex: sanitizeHex(CFG.enemyColorHex, '#60a5fa'),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 16.2, updatedAt: Date.now(), cfg: cfgCopy, uiPos: pos }));
    } catch (e) {}
  }

  loadSavedState();

  function getActiveNodePreset() {
    return CFG.nodePreset && NODE_PRESETS[CFG.nodePreset] ? NODE_PRESETS[CFG.nodePreset] : null;
  }

  function isAlienGambitEnabled() {
    if (CFG.alienGambit) return true;
    const np = getActiveNodePreset();
    return Boolean(np && np.alienGambit);
  }

  function isAntiDrawEnabled() {
    if (mateRushActive || CFG.profile === 'full') return true;
    if (CFG.antiDraw === false) return false;
    const np = getActiveNodePreset();
    if (np && typeof np.antiDraw === 'boolean') return np.antiDraw;
    return Boolean(CFG.antiDraw);
  }

  // ── STATE ────────────────────────────────────────────────────────────────────
  let mateRushActive = false, mateRushSearching = false, mateRushTargetFen = '', mateRushDeepStage = false;
  let prevBestScoreForUs = null;
  let recentChecks = new Map(), movesSinceSlip = 4;
  let boardVisitCounts = new Map(), recentBoardSeq = [], recentOwnMoves = [];
  let watchdog = null, enemyWatchdog = null, moveTmr = null, retryTmr = null, bestAppearTmr = null, mateRetryTmr = null, promoTimers = [];
  let lastExec = 0, autoMovePending = false, lastMovedBoard = '', scheduledBoardHash = '';
  let atkCacheKey = '', atkCacheW = null, atkCacheB = null;
  let domSnapKey = '', domPieceMap = null;
  let reinitMainTmr = null, reinitSecTmr = null;
  let lastReachedDepth = 0, lastWinPct = '50.0';
  let boardResizeObs = null, boardMutObs = null, observedBoardEl = null;

  let prevBoardMap = null, prevBoardPart = '';
  let castlingRights = { wk: true, wq: true, bk: true, bq: true };
  let enPassantSq = '-';

  const ENGINE_URLS = [
    '/bundles/app/js/vendor/jschessengine/stockfish.asm.1abfa10c.js',
    '/bundles/app/js/vendor/jschessengine/stockfish.asm.js',
  ];
  let engMain = null, engSec = null;
  let mainBusy = false, mainStartedAt = 0;
  let bTok = 0, bFen = '', bLines = {}, bResult = null;
  let secBusy = false, secStartedAt = 0;
  let eTok = 0, eFen = '', eLines = {}, lastEnemyMoves = [], lastEnemyBoardKey = '', enemyAnalyzedForBoard = '';
  let lastOverlaySig = '';

  function recordBoardVisit(boardPart) {
    if (!boardPart) return;
    if (boardPart.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')) {
      boardVisitCounts.clear();
      recentBoardSeq = [];
      recentOwnMoves = [];
    }
    const lastSeq = recentBoardSeq[recentBoardSeq.length - 1];
    if (lastSeq !== boardPart) {
      recentBoardSeq.push(boardPart);
      if (recentBoardSeq.length > 40) recentBoardSeq.shift();
      const nextCount = (boardVisitCounts.get(boardPart) || 0) + 1;
      boardVisitCounts.set(boardPart, nextCount);
      if (boardVisitCounts.size > 60) {
        const firstKey = boardVisitCounts.keys().next().value;
        boardVisitCounts.delete(firstKey);
      }
    }
  }

  function recordOwnMove(mv, boardPart) {
    if (!mv || mv.length < 4) return;
    recentOwnMoves.push({ mv, boardPart: boardPart || '', at: Date.now() });
    if (recentOwnMoves.length > 16) recentOwnMoves.shift();
  }

  function predictNextBoardPart(board, mv, turn) {
    if (!board || !mv || mv.length < 4) return '';
    const from = mv.slice(0, 2).toLowerCase(), to = mv.slice(2, 4).toLowerCase();
    const ff = FILE_MAP[from[0]], fr = parseInt(from[1], 10);
    const tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (!ff || !fr || !tf || !tr) return '';
    const grid = [];
    for (let r = 8; r >= 1; r--) {
      const row = [];
      for (let f = 1; f <= 8; f++) {
        const p = scanBoardPieces(board).get(`${f}${r}`);
        row.push(p ? (p.color === 'w' ? p.type.toUpperCase() : p.type) : '');
      }
      grid.push(row);
    }
    const srcPiece = grid[8 - fr][ff - 1];
    if (!srcPiece) return '';
    grid[8 - fr][ff - 1] = '';
    const promoChar = mv[4] ? (turn === 'w' ? mv[4].toUpperCase() : mv[4].toLowerCase()) : '';
    grid[8 - tr][tf - 1] = promoChar || srcPiece;

    if (srcPiece.toLowerCase() === 'k' && Math.abs(tf - ff) === 2) {
      const rIdx = 8 - fr;
      if (tf === 7) {
        grid[rIdx][5] = grid[rIdx][7];
        grid[rIdx][7] = '';
      } else if (tf === 3) {
        grid[rIdx][3] = grid[rIdx][0];
        grid[rIdx][0] = '';
      }
    }

    const parts = [];
    for (let r = 0; r < 8; r++) {
      let s = '', emp = 0;
      for (let f = 0; f < 8; f++) {
        if (!grid[r][f]) emp++;
        else {
          if (emp > 0) { s += String(emp); emp = 0; }
          s += grid[r][f];
        }
      }
      if (emp > 0) s += String(emp);
      parts.push(s);
    }
    return parts.join('/');
  }

  function clampPct(v) {
    return Math.max(0.1, Math.min(99.9, Number(v))).toFixed(1);
  }

  function evalToWinPct(score, isMate, mateIn) {
    if (isMate) {
      if (mateIn > 0) return clampPct(100 - Math.min(3, mateIn * 0.15));
      if (mateIn < 0) return clampPct(Math.min(3, Math.abs(mateIn) * 0.15));
    }
    const s = Number(score) || 0;
    if (s >= 900) return '99.9';
    if (s <= -900) return '0.1';
    return clampPct(100 / (1 + Math.exp(-0.55 * s)));
  }

  function computeMoveWinPct(info, fen) {
    if (!info) return '50.0';
    let sc = Number(info.score) || 0;
    const isMate = Boolean(info.isMate);
    const mateIn = parseInt(info.mateIn || 0, 10);
    const turn = getTurn(fen || getFen());
    const mine = myColor();
    if (!isMate && turn !== mine && info._fromOppPov) sc = -sc;
    return evalToWinPct(sc, isMate, mateIn);
  }

  function updateTelemetryMeta(depthVal, winPctVal) {
    if (typeof depthVal === 'number' && depthVal > 0) lastReachedDepth = depthVal;
    if (winPctVal) lastWinPct = String(winPctVal);
    const dEl = document.getElementById('lc-meta-depth');
    const wEl = document.getElementById('lc-meta-win');
    if (dEl) dEl.textContent = lastReachedDepth > 0 ? `D${lastReachedDepth}` : '—';
    if (wEl) wEl.textContent = `${lastWinPct}%`;
  }

  function showToast(msg, type = 'info', duration = 2000) {
    let container = document.getElementById('lc-toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'lc-toast-container';
      container.style.cssText = 'position:fixed;bottom:72px;left:50%;transform:translate3d(-50%,0,0);z-index:2147483645;display:flex;flex-direction:column;align-items:center;gap:5px;pointer-events:none;max-width:92vw';
      (document.body || document.documentElement).appendChild(container);
    }
    const colors = {
      blunder:    { bg: '#221116', border: 'rgba(248,113,113,.32)', text: '#fca5a5', dot: '#f87171', label: 'BLUNDER' },
      mistake:    { bg: '#21180c', border: 'rgba(251,191,36,.30)', text: '#fcd34d', dot: '#fbbf24', label: 'MISTAKE' },
      inaccuracy: { bg: '#1e1c0e', border: 'rgba(250,204,21,.26)', text: '#fde047', dot: '#facc15', label: 'INACCURACY' },
      good:       { bg: '#0e1e19', border: 'rgba(52,211,153,.28)', text: '#6ee7b7', dot: '#34d399', label: 'GOOD' },
      best:       { bg: '#161326', border: 'rgba(167,139,250,.34)', text: '#ddd6fe', dot: '#a78bfa', label: 'BEST' },
      mate:       { bg: '#191229', border: 'rgba(167,139,250,.35)', text: '#c4b5fd', dot: '#a78bfa', label: 'MATE' },
      info:       { bg: '#14151b', border: 'rgba(255,255,255,.10)', text: '#cbd5e1', dot: '#94a3b8', label: '' },
      rush:       { bg: '#221116', border: 'rgba(248,113,113,.38)', text: '#fca5a5', dot: '#f87171', label: 'RUSH' },
    };
    const c = colors[type] || colors.info;
    const toast = document.createElement('div');
    toast.style.cssText = `background:${c.bg};border:1px solid ${c.border};border-radius:999px;padding:5px 12px;font:600 11px/1.2 system-ui,-apple-system,sans-serif;color:${c.text};display:flex;align-items:center;gap:6px;box-shadow:0 6px 16px rgba(0,0,0,.42);pointer-events:none;white-space:nowrap`;
    const dot = document.createElement('span');
    dot.style.cssText = `width:6px;height:6px;border-radius:50%;background:${c.dot};flex-shrink:0`;
    toast.appendChild(dot);
    if (c.label) {
      const lbl = document.createElement('span');
      lbl.style.cssText = `font-size:9px;font-weight:700;letter-spacing:.4px;color:${c.dot}`;
      lbl.textContent = c.label;
      toast.appendChild(lbl);
    }
    const txt = document.createElement('span');
    txt.textContent = msg;
    toast.appendChild(txt);
    while (container.children.length >= 2) container.firstChild.remove();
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

  function getBoard() {
    return document.querySelector('wc-chess-board') || document.querySelector('chess-board') || null;
  }

  function isPieceDragging(board) {
    if (!board) return false;
    const dragSelectors = ['.dragging', '.piece.dragging', '[data-dragging="true"]'];
    for (const sel of dragSelectors) {
      if (board.querySelector(sel)) return true;
      if (board.shadowRoot && board.shadowRoot.querySelector(sel)) return true;
    }
    const pieces = queryPieces(board);
    for (let i = 0; i < pieces.length; i++) {
      const tr = pieces[i].style && pieces[i].style.transform ? pieces[i].style.transform : '';
      if (tr && tr.includes('translate(')) return true;
    }
    return false;
  }

  function queryPieces(board) {
    if (!board) return [];
    const list = board.querySelectorAll('.piece');
    if (list.length > 0) return Array.from(list);
    if (board.shadowRoot) return Array.from(board.shadowRoot.querySelectorAll('.piece'));
    return [];
  }

  function scanBoardPieces(board) {
    if (!board) return new Map();
    const pieces = queryPieces(board);
    let sig = pieces.length + ':';
    const map = new Map();
    for (let i = 0; i < pieces.length; i++) {
      const el = pieces[i];
      const cls = el.classList;
      let pc = '', sq = '';
      for (let j = 0; j < cls.length; j++) {
        const c = cls[j];
        if (!pc && /^[wb][pnbrqk]$/i.test(c)) pc = c.toLowerCase();
        else if (!sq && /^square-[1-8][1-8]$/.test(c)) sq = c;
      }
      if (pc && sq) {
        const key = sq.slice(7);
        map.set(key, { el, color: pc[0], type: pc[1] });
        sig += key + pc + ';';
      }
    }
    if (sig === domSnapKey && domPieceMap) return domPieceMap;
    domSnapKey = sig;
    domPieceMap = map;
    return map;
  }

  function pieceAt(board, coord) {
    if (!coord || coord.length < 2) return null;
    const f = FILE_MAP[coord[0].toLowerCase()], r = parseInt(coord[1], 10);
    if (!f || !r) return null;
    const entry = scanBoardPieces(board).get(`${f}${r}`);
    return entry ? { color: entry.color, type: entry.type } : null;
  }

  function isMoveLegalOnBoard(board, mv, turn) {
    if (!board || !mv || mv.length < 4) return false;
    const from = mv.slice(0, 2).toLowerCase(), to = mv.slice(2, 4).toLowerCase();
    if (from === to) return false;
    const ff = FILE_MAP[from[0]], fr = parseInt(from[1], 10);
    const tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (!ff || !fr || !tf || !tr) return false;
    const m = scanBoardPieces(board);
    const src = m.get(`${ff}${fr}`);
    if (!src || src.color !== turn) return false;
    const dst = m.get(`${tf}${tr}`);
    if (dst && dst.color === turn) return false;

    const df = tf - ff, dr = tr - fr;
    const adf = Math.abs(df), adr = Math.abs(dr);
    const t = src.type;

    if (t === 'p') {
      const dir = turn === 'w' ? 1 : -1;
      const startRank = turn === 'w' ? 2 : 7;
      if (df === 0 && dr === dir && !dst) return true;
      if (df === 0 && dr === 2 * dir && fr === startRank && !dst && !m.get(`${ff}${fr + dir}`)) return true;
      if (adf === 1 && dr === dir && dst && dst.color !== turn) return true;
      if (adf === 1 && dr === dir && !dst && enPassantSq === to) return true;
      return false;
    }
    if (t === 'n') return (adf === 1 && adr === 2) || (adf === 2 && adr === 1);
    if (t === 'k') {
      if (adf <= 1 && adr <= 1) return true;
      if (adr === 0 && adf === 2 && fr === (turn === 'w' ? 1 : 8) && ff === 5) return true;
      return false;
    }

    const dirs = [];
    if (t === 'b' || t === 'q') dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1]);
    if (t === 'r' || t === 'q') dirs.push([1, 0], [-1, 0], [0, 1], [0, -1]);
    for (const [sdx, sdy] of dirs) {
      let step = 1;
      while (step <= 8) {
        const cf = ff + sdx * step, cr = fr + sdy * step;
        if (cf < 1 || cf > 8 || cr < 1 || cr > 8) break;
        if (cf === tf && cr === tr) return true;
        if (m.get(`${cf}${cr}`)) break;
        step++;
      }
    }
    return false;
  }

  function getAlienGambitMove(fen) {
    if (!isAlienGambitEnabled() || !fen) return null;
    if (myColor() !== 'w' || getTurn(fen) !== 'w') return null;
    const board = getBoard();
    if (!board) return null;
    const bPart = getBoardPart(fen);
    for (let i = 0; i < ALIEN_GAMBIT_MOVES.length; i++) {
      const item = ALIEN_GAMBIT_MOVES[i];
      if (bPart === item.board && isMoveLegalOnBoard(board, item.move, 'w')) {
        return item;
      }
    }
    return null;
  }

  function isCheckmateBannerVisible() {
    const txtEl = document.querySelector('.game-over-modal-component .game-over-header-title, .game-over-modal-content, [class*="game-over"] h1, [class*="game-over"] h2');
    const txt = txtEl ? (txtEl.textContent || '').toLowerCase() : '';
    if (txt.includes('checkmate') || txt.includes('skakmat') || txt.includes('won by checkmate')) return true;
    const endModal = document.querySelector('.game-over-modal-component, .board-modal-container .game-over-buttons-component, [class*="game-over-modal"]');
    return Boolean(endModal && endModal.offsetParent !== null);
  }

  function isGameOverBoard(board) {
    if (!board) return false;
    let kings = 0;
    scanBoardPieces(board).forEach((v) => { if (v.type === 'k') kings++; });
    if (kings < 2) return true;
    return isCheckmateBannerVisible();
  }

  function clampElo(val) {
    const n = parseInt(val, 10);
    return isNaN(n) ? CFG.elo : Math.max(ELO_MIN, Math.min(ELO_MAX, n));
  }

  function getActiveElo() {
    if (mateRushActive) return ELO_MAX;
    const np = getActiveNodePreset();
    if (np) return clampElo(np.elo);
    return CFG.profile === 'full' ? ELO_MAX : clampElo(CFG.elo);
  }

  function getEloTierLabel(elo) {
    if (elo < 600) return 'Beginner';
    if (elo < 1100) return 'Casual';
    if (elo < 1600) return 'Club';
    if (elo < 2200) return 'Tournament';
    if (elo < 2700) return 'Master';
    if (elo < 3500) return 'Grandmaster';
    if (elo < 7000) return 'Super GM';
    return '10000 Apex';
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

  async function createWorkerFromUrl(url) {
    const resolved = new URL(url, location.href).href;
    const res = await fetch(resolved, { credentials: 'same-origin' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const src = await res.text();
    if (!src || src.length < 200) throw new Error('Empty script');
    const blobUrl = URL.createObjectURL(new Blob([src], { type: 'application/javascript' }));
    const w = new Worker(blobUrl);
    setTimeout(() => { try { URL.revokeObjectURL(blobUrl); } catch (e) {} }, 4000);
    return w;
  }

  function scheduleWorkerReinit(slot) {
    if (slot === 'main') {
      clearTimeout(reinitMainTmr);
      reinitMainTmr = setTimeout(async () => {
        if (engMain || !window.__lawchess_loaded) return;
        try {
          const w1 = await createWorkerFromUrl(ENGINE_URLS[0]);
          w1.onmessage = onMainMsg;
          w1.onerror = () => { mainBusy = false; mateRushSearching = false; if (engMain === w1) engMain = null; updateEngineBadge(); scheduleWorkerReinit('main'); };
          engMain = w1;
          w1.postMessage('uci');
          applyEloToEngine();
          updateEngineBadge();
        } catch (e) {
          scheduleWorkerReinit('main');
        }
      }, 1500);
    } else if (slot === 'sec') {
      clearTimeout(reinitSecTmr);
      reinitSecTmr = setTimeout(async () => {
        if (engSec || !window.__lawchess_loaded) return;
        try {
          const w2 = await createWorkerFromUrl(ENGINE_URLS[1]);
          w2.onmessage = onSecMsg;
          w2.onerror = () => { secBusy = false; if (engSec === w2) engSec = null; updateEngineBadge(); scheduleWorkerReinit('sec'); };
          engSec = w2;
          w2.postMessage('uci');
          w2.postMessage('setoption name Skill Level value 20');
          updateEngineBadge();
        } catch (e) {
          scheduleWorkerReinit('sec');
        }
      }, 1800);
    }
  }

  async function initEngines() {
    try {
      const w1 = await createWorkerFromUrl(ENGINE_URLS[0]);
      w1.onmessage = onMainMsg;
      w1.onerror = () => { mainBusy = false; mateRushSearching = false; if (engMain === w1) engMain = null; updateEngineBadge(); scheduleWorkerReinit('main'); };
      engMain = w1;
      w1.postMessage('uci');
      applyEloToEngine();
    } catch (e) {
      engMain = null;
      scheduleWorkerReinit('main');
    }

    try {
      const w2 = await createWorkerFromUrl(ENGINE_URLS[1]);
      w2.onmessage = onSecMsg;
      w2.onerror = () => { secBusy = false; if (engSec === w2) engSec = null; updateEngineBadge(); scheduleWorkerReinit('sec'); };
      engSec = w2;
      w2.postMessage('uci');
      w2.postMessage('setoption name Skill Level value 20');
    } catch (e) {
      engSec = null;
      scheduleWorkerReinit('sec');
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
    const el = document.getElementById('lc-eng-count');
    if (!el) return;
    const count = (engMain ? 1 : 0) + (engSec && engSec !== engMain ? 1 : 0);
    el.textContent = count === 2 ? '2X ENGINE' : count === 1 ? '1X ENGINE' : 'FALLBACK';
  }

  function clampDelay() {
    if (getActiveNodePreset()) return;
    CFG.delayMin = Math.max(SAFE_MIN, Math.min(SAFE_MAX, CFG.delayMin));
    CFG.delayMax = Math.max(CFG.delayMin + 300, Math.min(SAFE_MAX, CFG.delayMax));
  }

  function safeDelay(info = null) {
    const urgentMate = Boolean(info && info.isMate && info.mateIn > 0 && info.mateIn <= 4);
    if (mateRushActive) return urgentMate ? 70 + Math.random() * 40 : 120 + Math.random() * 60;
    const np = getActiveNodePreset();
    if (np) {
      const factor = urgentMate ? 0.65 : 1;
      const lo = Math.max(35, Math.round(np.delayMin * factor));
      const hi = Math.max(lo + 20, Math.round(np.delayMax * factor));
      const raw = lo + Math.random() * (hi - lo);
      const cool = Math.max(0, Math.round((np.cooldown || 0) * factor) - (Date.now() - lastExec));
      return Math.round(raw + cool);
    }
    if (CFG.profile === 'full') {
      const lo = urgentMate ? Math.max(220, Math.round(FULL_MIN_DELAY * 0.65)) : FULL_MIN_DELAY;
      const hi = urgentMate ? Math.max(lo + 70, Math.round(FULL_MAX_DELAY * 0.65)) : FULL_MAX_DELAY;
      const raw = lo + Math.random() * (hi - lo);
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
    if (mateRushActive) {
      return mateRushDeepStage
        ? { depth: 20, movetime: 1050, multiPV: 4 }
        : { depth: 13, movetime: 380, multiPV: 4 };
    }
    const np = getActiveNodePreset();
    if (np) {
      const pv = isAntiDrawEnabled() ? Math.max(3, np.multiPV) : np.multiPV;
      return {
        depth: Math.max(1, Math.min(20, np.depth)),
        movetime: Math.max(80, Math.min(2000, np.movetime)),
        multiPV: Math.max(1, Math.min(5, pv)),
      };
    }
    const elo = getActiveElo();
    const eloNorm = (elo - ELO_MIN) / (ELO_MAX - ELO_MIN);
    if (CFG.profile === 'full') {
      return { depth: Math.max(CFG.depth, 17), movetime: Math.min(Math.max(CFG.movetime, 550), 950), multiPV: Math.max(CFG.multiPV, 4) };
    }
    const eloDepth = Math.max(2, Math.round(2 + eloNorm * 17));
    const eloTime = Math.max(120, Math.round(130 + eloNorm * 1250));
    if (CFG.profile === 'human') {
      return {
        depth: Math.max(3, Math.min(18, Math.round(CFG.depth * 0.35 + eloDepth * 0.65))),
        movetime: Math.max(220, Math.round(CFG.movetime * 0.35 + eloTime * 0.65)),
        multiPV: Math.max(CFG.multiPV, 4),
      };
    }
    return {
      depth: Math.max(2, Math.min(18, Math.round(CFG.depth * 0.3 + eloDepth * 0.7))),
      movetime: Math.max(150, Math.round(CFG.movetime * 0.3 + eloTime * 0.7)),
      multiPV: elo < 1320 ? Math.max(CFG.multiPV, 4) : (isAntiDrawEnabled() ? Math.max(CFG.multiPV, 3) : CFG.multiPV),
    };
  }

  function pickStrongMove(lines, fallbackUci, fen) {
    const valid = (Array.isArray(lines) ? lines : [])
      .filter(l => l && l.move)
      .sort((a, b) => {
        if (a.isMate && a.mateIn > 0 && b.isMate && b.mateIn > 0) return a.mateIn - b.mateIn;
        if (a.isMate && a.mateIn > 0) return -1;
        if (b.isMate && b.mateIn > 0) return 1;
        return (b.score || 0) - (a.score || 0);
      });

    const mateLine = valid.find(l => l.isMate && l.mateIn > 0);
    if (mateLine) return { move: mateLine.move, info: mateLine, isForcedMate: true };

    const board = getBoard(), turn = getTurn(fen);
    const eAtk = getAttacked(board, turn === 'w' ? 'b' : 'w', fen);
    const mAtk = getAttacked(board, turn, fen);

    const pool = valid.length
      ? valid
      : (fallbackUci && fallbackUci !== '(none)' ? [{ move: fallbackUci, score: 0, depth: 1, winPct: '50.0' }] : []);

    if (pool.length) {
      const ranked = pool
        .map(c => ({ c, adj: scoreMove(c, board, turn, eAtk, mAtk, fen) }))
        .sort((a, b) => b.adj - a.adj);
      return { move: ranked[0].c.move, info: ranked[0].c, isForcedMate: false };
    }

    const fb = fallbackMove(fen);
    return fb ? { move: fb, info: { score: 0, depth: 1, winPct: '50.0' }, isForcedMate: false } : null;
  }

  function armWatchdog(tok, fen) {
    clearTimeout(watchdog);
    const ep = getEffectiveEngineParams();
    const np = getActiveNodePreset();
    const waitMs = mateRushActive
      ? ep.movetime + 1400
      : np
        ? Math.max(550, ep.movetime + 450)
        : CFG.profile === 'full'
          ? Math.max(1200, ep.movetime + 600)
          : Math.max(1500, ep.movetime + 800);

    watchdog = setTimeout(() => {
      if (tok !== bTok || !running) return;
      mainBusy = false;
      mateRushSearching = false;
      const f = getFen();
      if (!f || !isMyTurn(f)) return;
      const alien = getAlienGambitMove(f);
      if (alien) {
        handleBest(alien.move, { score: 1.8, depth: 1, winPct: '65.0', tag: alien.label }, tok, f);
        return;
      }
      const lines = Object.values(bLines).filter(l => l && l.move);
      const picked = pickStrongMove(lines, '', fen || f);
      if (picked && picked.move) {
        handleBest(picked.move, picked.info || { score: 0, depth: 1, winPct: '50.0' }, tok, fen || f);
      }
      if (mateRushActive) scheduleMateRetry(200);
    }, waitMs);
  }

  function armEnemyWatchdog(tok, fenSnap) {
    clearTimeout(enemyWatchdog);
    enemyWatchdog = setTimeout(() => {
      if (tok !== eTok || !running || !CFG.showEnemy) return;
      secBusy = false;
      const f = getFen() || fenSnap;
      handleEnemy(fallbackEnemyMoves(f), tok, f);
    }, 850);
  }

  function extractMove(msg) {
    const m = msg.match(/\bpv\s+([a-h][1-8][a-h][1-8][qrbn]?)/i) || msg.match(/\bcurrmove\s+([a-h][1-8][a-h][1-8][qrbn]?)/i);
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
      mateRushSearching = false;

      if (tok !== bTok || !running) return;
      const curFen = getFen();
      if (isGameOverBoard(getBoard())) {
        if (mateRushActive) stopMateRush('Checkmate!');
        return;
      }
      if (!curFen || !isMyTurn(curFen)) {
        bResult = null;
        requestOverlaySync();
        return;
      }

      const alien = !mateRushActive ? getAlienGambitMove(fSnap || curFen) : null;
      if (alien) {
        handleBest(alien.move, { score: 1.8, depth: 1, winPct: '65.0', tag: alien.label }, tok, fSnap || curFen);
        return;
      }

      if (mateRushActive) {
        const picked = pickStrongMove(lines, mv, fSnap || curFen);
        const foundMate = Boolean(picked && picked.isForcedMate && picked.info && picked.info.mateIn > 0);

        if (!foundMate && !mateRushDeepStage && (fSnap || curFen) === mateRushTargetFen) {
          mateRushDeepStage = true;
          askMateRush(fSnap || curFen);
          return;
        }

        if (picked && picked.move) {
          const matIn = foundMate ? picked.info.mateIn : 0;
          if (matIn > 0) {
            setStatus(`M${matIn}`);
            updateMateRushButton(true, matIn);
          } else {
            setStatus('Hunt 10k...');
            updateMateRushButton(true, 0);
          }
          handleBest(picked.move, picked.info || { score: 9.5, depth: 18, winPct: '99.8', isForcedMate: foundMate }, tok, fSnap || curFen);
        } else {
          scheduleMateRetry(200);
        }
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

      if (mateRushActive && isMate && mateIn > 0 && mateIn <= 2 && engMain) {
        try { engMain.postMessage('stop'); } catch (e) {}
      }

      if ((idx === 1 || (isMate && mateIn > 0)) && isMyTurn(getFen())) {
        updateTelemetryMeta(depth, winPct);
        updatePillEval(mv, entry.score, entry.isMate, entry.mateIn);
      }
    }
  }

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
      const merged = lines.length ? lines : (mv && mv !== '(none)' ? [{ move: mv, score: 0, depth: 1 }] : fallbackEnemyMoves(fSnap));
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

  function scheduleMateRetry(delay = 200) {
    clearTimeout(mateRetryTmr);
    if (!mateRushActive || !running) return;
    mateRetryTmr = setTimeout(() => {
      if (!mateRushActive || !running) return;
      const b = getBoard();
      if (isGameOverBoard(b)) {
        stopMateRush('Checkmate!');
        return;
      }
      const f = getFen();
      if (f && isMyTurn(f) && !mateRushSearching && !autoMovePending) {
        askMateRush(f);
      } else if (mateRushActive) {
        scheduleMateRetry(240);
      }
    }, delay);
  }

  function askMateRush(fen) {
    if (!fen || !running || !mateRushActive || !isMyTurn(fen)) return;
    if (isGameOverBoard(getBoard())) {
      stopMateRush('Checkmate!');
      return;
    }
    if (mateRushSearching && mateRushTargetFen === fen && (Date.now() - mainStartedAt < 2200)) return;

    if (mateRushTargetFen !== fen) {
      mateRushDeepStage = false;
    }

    bTok++;
    bFen = fen;
    mateRushTargetFen = fen;
    bLines = {};
    mainBusy = true;
    mateRushSearching = true;
    mainStartedAt = Date.now();

    if (!engMain) {
      mainBusy = false;
      mateRushSearching = false;
      const picked = pickStrongMove([], '', fen);
      if (picked && picked.move) handleBest(picked.move, picked.info || { score: 9.5, depth: 1, winPct: '99.8' }, bTok, fen);
      return;
    }

    const ep = getEffectiveEngineParams();
    try {
      engMain.postMessage('stop');
      engMain.postMessage('setoption name Skill Level value 20');
      engMain.postMessage(`setoption name MultiPV value ${ep.multiPV}`);
      engMain.postMessage(`position fen ${fen}`);
      engMain.postMessage(`go depth ${ep.depth} movetime ${ep.movetime}`);
      armWatchdog(bTok, fen);
      setStatus(mateRushDeepStage ? 'Mate D20...' : 'Mate hunt...');
    } catch (e) {
      mainBusy = false;
      mateRushSearching = false;
      scheduleMateRetry(220);
    }
  }

  function stopMateRush(reasonStatus = 'Mate Rush Off', notify = true) {
    clearTimeout(mateRetryTmr);
    const wasActive = mateRushActive;
    mateRushActive = false;
    mateRushSearching = false;
    mateRushDeepStage = false;
    mateRushTargetFen = '';
    updateMateRushButton(false, 0);
    applyEloToEngine();
    syncEloUI(true);
    syncNodeUI();
    syncDelays();
    syncPace();
    if (running) setStatus(reasonStatus);
    if (notify && wasActive && reasonStatus.toLowerCase().includes('checkmate')) {
      showToast('Skakmat tercapai · Mate Rush selesai', 'mate', 2800);
    }
  }

  function toggleMateRush() {
    if (mateRushActive) {
      stopMateRush('Active', false);
      showToast('Mate Rush nonaktif · Mode & Node tetap', 'info', 1600);
      return;
    }
    mateRushActive = true;
    mateRushDeepStage = false;
    mateRushTargetFen = '';
    CFG.autoMove = true;
    const amEl = document.getElementById('lc-am');
    if (amEl) amEl.checked = true;
    saveState();

    if (!running) {
      startLoop(true);
      const engEl = document.getElementById('lc-eng');
      if (engEl) engEl.checked = true;
    }

    syncEloUI(true);
    syncNodeUI();
    syncDelays();
    syncPace();
    showToast('Mate Rush + Anti Draw aktif', 'rush', 1900);
    setStatus('Mate Rush');
    updateMateRushButton(true, 0);
    lastBoardHash = '';
    scheduledBoardHash = '';
    bResult = null;
    autoMovePending = false;
    const fen = getFen();
    if (fen && isMyTurn(fen)) askMateRush(fen);
    else scheduleMateRetry(220);
  }

  function updateMateRushButton(active, mateIn) {
    const btn = document.getElementById('lc-mate-rush-btn');
    if (!btn) return;
    if (active && mateIn > 0) {
      btn.textContent = `Mate Rush · M${mateIn} (Stop)`;
      btn.style.background = 'rgba(248,113,113,.18)';
      btn.style.borderColor = 'rgba(248,113,113,.45)';
      btn.style.color = '#fecaca';
    } else if (active) {
      btn.textContent = 'Mate Rush · Aktif (Stop)';
      btn.style.background = 'rgba(248,113,113,.13)';
      btn.style.borderColor = 'rgba(248,113,113,.35)';
      btn.style.color = '#fecaca';
    } else {
      btn.textContent = 'Mate Rush';
      btn.style.background = '';
      btn.style.borderColor = '';
      btn.style.color = '';
    }
  }

  function triggerEnemyEvalToast(enemyMove, currentBestScore, isMate, mateIn) {
    if (!CFG.showEnemy) return;
    if (prevBestScoreForUs === null) {
      prevBestScoreForUs = currentBestScore;
      return;
    }
    const type = classifyEnemyMove(prevBestScoreForUs, currentBestScore, isMate, mateIn);
    const evalNow = evalLabel(currentBestScore, isMate, mateIn);
    const msgs = {
      blunder: `${enemyMove} (${evalNow})`,
      mistake: `${enemyMove} (${evalNow})`,
      inaccuracy: `${enemyMove} (${evalNow})`,
      good: `${enemyMove} (${evalNow})`,
      best: `${enemyMove} (${evalNow})`,
      mate: `${enemyMove} · Checkmate`,
    };
    showToast(msgs[type] || `${enemyMove} (${evalNow})`, type, 1900);
    prevBestScoreForUs = currentBestScore;
  }

  function askBest(fen) {
    if (!fen || !running || !isMyTurn(fen)) return;
    if (isGameOverBoard(getBoard())) {
      if (mateRushActive) stopMateRush('Checkmate!');
      return;
    }
    if (mateRushActive) {
      askMateRush(fen);
      return;
    }

    const alien = getAlienGambitMove(fen);
    if (alien) {
      bTok++;
      handleBest(alien.move, { score: 1.8, depth: 1, winPct: '65.0', tag: alien.label }, bTok, fen);
      return;
    }

    bTok++;
    bFen = fen;
    bLines = {};
    mainBusy = true;
    mainStartedAt = Date.now();

    if (!engMain) {
      const fb = fallbackMove(fen);
      mainBusy = false;
      if (fb) handleBest(fb, { score: 0, depth: 1, winPct: '50.0' }, bTok, fen);
      return;
    }

    applyEloToEngine();
    const ep = getEffectiveEngineParams();
    const elo = getActiveElo();
    const np = getActiveNodePreset();
    const needMulti = np ? (np.multiPV > 1 || elo < 1320 || isAntiDrawEnabled()) : (CFG.profile !== 'stockfish' || CFG.antiBlunder || isAntiDrawEnabled() || elo < 1320);
    const pvN = needMulti ? Math.max(np ? np.multiPV : 4, ep.multiPV) : 1;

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
    const m = scanBoardPieces(board);

    const addCand = (fromSq, f, r, nf, nr) => {
      if (nf < 1 || nf > 8 || nr < 1 || nr > 8) return;
      const toSq = `${FILES[nf - 1]}${nr}`;
      const occ = m.get(`${nf}${nr}`);
      let capVal = 0;
      if (occ) {
        if (occ.color === opp) return;
        capVal = PIECE_VAL[occ.type] || 1;
      }
      const mp = m.get(`${f}${r}`);
      const pv = PIECE_VAL[mp ? mp.type : 'p'] || 1;
      let sc = capVal * 2.4 + (myAtk.has(toSq) ? -pv * 1.0 : 0.45);
      if (mp && mp.type === 'p' && ((opp === 'b' && nr <= 3) || (opp === 'w' && nr >= 6))) sc += 1.05;
      candidates.push({ move: `${fromSq}${toSq}`, score: sc, depth: 1, isMate: false, mateIn: 0 });
    };

    m.forEach((v, k) => {
      if (v.color !== opp) return;
      const f = parseInt(k[0], 10), r = parseInt(k[1], 10), t = v.type;
      const fromSq = `${FILES[f - 1]}${r}`;
      if (t === 'p') {
        const d = opp === 'w' ? 1 : -1;
        if (!m.get(`${f}${r + d}`)) addCand(fromSq, f, r, f, r + d);
        for (const df of [-1, 1]) {
          const nf = f + df, nr = r + d;
          if (nf >= 1 && nf <= 8 && nr >= 1 && nr <= 8 && m.get(`${nf}${nr}`)) addCand(fromSq, f, r, nf, nr);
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
            const occ = m.get(`${cf}${cr}`);
            addCand(fromSq, f, r, cf, cr);
            if (occ) break;
            cf += df; cr += dr;
          }
        }
      }
    });

    candidates.sort((a, b) => b.score - a.score);
    return candidates.slice(0, Math.max(1, CFG.multiPV || 3));
  }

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
    if (!worker) {
      enemyAnalyzedForBoard = bKey;
      return;
    }
    const oppFen = setFenTurn(rawFen, oppColor());
    eTok++;
    eFen = oppFen;
    lastEnemyBoardKey = bKey;
    eLines = {};
    secBusy = true;
    secStartedAt = Date.now();
    const ep = getEffectiveEngineParams();
    const enemyPv = mateRushActive ? 1 : Math.max(1, Math.min(3, ep.multiPV || 3));
    const enemyDepth = mateRushActive ? 5 : Math.min(ep.depth, 8);
    const enemyTime = mateRushActive ? 90 : 220;
    try {
      worker.postMessage('stop');
      worker.postMessage(`setoption name MultiPV value ${enemyPv}`);
      worker.postMessage(`position fen ${oppFen}`);
      worker.postMessage(`go depth ${enemyDepth} movetime ${enemyTime}`);
      armEnemyWatchdog(eTok, rawFen);
    } catch (e) {
      secBusy = false;
      enemyAnalyzedForBoard = bKey;
      handleEnemy(fbNow, eTok, rawFen);
    }
  }

  function computeAttacks(board, color) {
    const set = new Set();
    if (!board) return set;
    const m = scanBoardPieces(board);
    const add = (f, r) => {
      if (f >= 1 && f <= 8 && r >= 1 && r <= 8) set.add(`${FILES[f - 1]}${r}`);
    };
    const ray = (f, r, df, dr) => {
      let cf = f + df, cr = r + dr;
      while (cf >= 1 && cf <= 8 && cr >= 1 && cr <= 8) {
        set.add(`${FILES[cf - 1]}${cr}`);
        if (m.get(`${cf}${cr}`)) break;
        cf += df; cr += dr;
      }
    };

    m.forEach((v, k) => {
      if (v.color !== color) return;
      const f = parseInt(k[0], 10), r = parseInt(k[1], 10), t = v.type;
      if (t === 'p') {
        const d = color === 'w' ? 1 : -1;
        add(f - 1, r + d); add(f + 1, r + d);
      } else if (t === 'n') {
        for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) add(f + df, r + dr);
      } else if (t === 'b') {
        for (const [df, dr] of [[1,1],[1,-1],[-1,1],[-1,-1]]) ray(f, r, df, dr);
      } else if (t === 'r') {
        for (const [df, dr] of [[1,0],[-1,0],[0,1],[0,-1]]) ray(f, r, df, dr);
      } else if (t === 'q') {
        for (const [df, dr] of [[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]]) ray(f, r, df, dr);
      } else if (t === 'k') {
        for (let df = -1; df <= 1; df++) for (let dr = -1; dr <= 1; dr++) if (df || dr) add(f + df, r + dr);
      }
    });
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
    const m = scanBoardPieces(board);
    let found = null;
    m.forEach((v, k) => {
      if (!found && v.color === color && v.type === 'k') {
        const f = parseInt(k[0], 10), r = parseInt(k[1], 10);
        found = { f, r, onEdge: f === 1 || f === 8 || r === 1 || r === 8, inCorner: (f === 1 || f === 8) && (r === 1 || r === 8) };
      }
    });
    return found;
  }

  function givesCheck(board, mv, attacker) {
    if (!board || !mv || mv.length < 4) return false;
    const eK = kingInfo(board, attacker === 'w' ? 'b' : 'w');
    if (!eK) return false;
    const tc = FILE_MAP[mv[2]], tr = parseInt(mv[3], 10);
    const mp = pieceAt(board, mv.slice(0, 2));
    const t = mp ? mp.type : 'q';
    const df = Math.abs(tc - eK.f), dr = Math.abs(tr - eK.r);
    if (t === 'n') return (df === 1 && dr === 2) || (df === 2 && dr === 1);
    if (t === 'b') return df === dr && df > 0;
    if (t === 'r') return (tc === eK.f || tr === eK.r) && (df + dr > 0);
    if (t === 'q') return ((df === dr || tc === eK.f || tr === eK.r) && (df + dr > 0));
    if (t === 'p') {
      const d = attacker === 'w' ? 1 : -1;
      return dr === 0 && (tr - eK.r) === -d && df === 1;
    }
    return false;
  }

  function opensKingShield(mv, board, turn) {
    if (!board || !mv || mv.length < 4) return false;
    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from);
    if (!mp || mp.color !== turn) return false;
    const myK = kingInfo(board, turn);
    if (!myK) return false;
    const ff = FILE_MAP[from[0]], fr = parseInt(from[1], 10), tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (!ff || !fr || !tf || !tr) return false;
    const nearKing = Math.abs(ff - myK.f) <= 1 && Math.abs(fr - myK.r) <= 2;
    const homeRanks = turn === 'w' ? (fr === 2 || fr === 3) : (fr === 7 || fr === 6);
    if (!nearKing || !homeRanks) return false;
    if (mp.type === 'p' && (ff >= 6 || ff <= 3)) return true;
    if ((mp.type === 'n' || mp.type === 'b') && (Math.abs(tf - myK.f) >= 2 || Math.abs(tr - myK.r) >= 2)) return true;
    return false;
  }

  function countTacticalForkBonus(board, mv, turn) {
    if (!board || !mv || mv.length < 4) return 0;
    const mp = pieceAt(board, mv.slice(0, 2));
    if (!mp || mp.color !== turn) return 0;
    const tf = FILE_MAP[mv[2]], tr = parseInt(mv[3], 10);
    if (!tf || !tr) return 0;
    const t = mp.type;
    const m = scanBoardPieces(board);
    const targets = [];

    const checkSq = (cf, cr) => {
      const occ = m.get(`${cf}${cr}`);
      if (occ && occ.color !== turn && occ.type !== 'p') {
        targets.push(PIECE_VAL[occ.type] || 1);
      }
    };

    if (t === 'n') {
      for (const [df, dr] of [[1,2],[2,1],[2,-1],[1,-2],[-1,-2],[-2,-1],[-2,1],[-1,2]]) {
        const nf = tf + df, nr = tr + dr;
        if (nf >= 1 && nf <= 8 && nr >= 1 && nr <= 8) checkSq(nf, nr);
      }
    } else if (t === 'b' || t === 'r' || t === 'q') {
      const dirs = [];
      if (t === 'b' || t === 'q') dirs.push([1,1],[1,-1],[-1,1],[-1,-1]);
      if (t === 'r' || t === 'q') dirs.push([1,0],[-1,0],[0,1],[0,-1]);
      for (const [df, dr] of dirs) {
        let cf = tf + df, cr = tr + dr;
        while (cf >= 1 && cf <= 8 && cr >= 1 && cr <= 8) {
          const occ = m.get(`${cf}${cr}`);
          if (occ) {
            if (occ.color !== turn && occ.type !== 'p') targets.push(PIECE_VAL[occ.type] || 1);
            break;
          }
          cf += df; cr += dr;
        }
      }
    }

    if (targets.length >= 2) {
      targets.sort((a, b) => b - a);
      return Math.min(4.5, (targets[0] + targets[1]) * 0.32);
    }
    return 0;
  }

  // Anti-Draw tactical penalty when ahead or hunting checkmate
  function getAntiDrawAdjustment(cand, board, turn, fen) {
    if (!isAntiDrawEnabled() || !board || !cand || !cand.move) return 0;
    const mv = cand.move.toLowerCase();
    const score = Number(cand.score) || 0;
    const winning = (cand.isMate && cand.mateIn > 0) || score > 0.65;
    const crushing = (cand.isMate && cand.mateIn > 0) || score > 3.5;

    let pen = 0;
    const nextBoard = predictNextBoardPart(board, mv, turn);
    const visits = nextBoard ? (boardVisitCounts.get(nextBoard) || 0) : 0;

    // 1. Avoid repetition / perpetual check when ahead
    if (visits >= 2 && winning) {
      pen -= crushing ? 14.0 : 6.5;
    } else if (visits === 1 && crushing) {
      pen -= 3.2;
    }

    // 2. Avoid shuffling the same piece back-and-forth when winning
    const lastOwn = recentOwnMoves.length ? recentOwnMoves[recentOwnMoves.length - 1] : null;
    const prevOwn = recentOwnMoves.length >= 2 ? recentOwnMoves[recentOwnMoves.length - 2] : null;
    const isReversal = Boolean(
      lastOwn &&
      lastOwn.mv.slice(0, 2) === mv.slice(2, 4) &&
      lastOwn.mv.slice(2, 4) === mv.slice(0, 2)
    ) || Boolean(
      prevOwn &&
      prevOwn.mv === mv
    );

    const mp = pieceAt(board, mv.slice(0, 2));
    const tp = pieceAt(board, mv.slice(2, 4));
    const isPawnAdvance = Boolean(mp && mp.type === 'p');
    const isCapture = Boolean(tp && tp.color !== turn);
    const isCheck = givesCheck(board, mv, turn);

    if (isReversal && winning && !isCapture && !isPawnAdvance) {
      pen -= crushing ? 8.5 : 3.5;
    }

    // 3. Avoid passive shuffle in crushing positions; reward checks, captures & pawn pushes
    if (crushing && !isCapture && !isPawnAdvance && !isCheck && mp && mp.type !== 'q' && mp.type !== 'r') {
      pen -= 1.4;
    } else if (crushing && (isCheck || isPawnAdvance || isCapture)) {
      pen += isCheck ? 1.8 : 1.1;
    }

    // 4. Near-zero evaluation in non-losing positions can signal drawish trade/repetition
    if (!cand.isMate && Math.abs(score) < 0.15 && (visits >= 1 || isReversal)) {
      pen -= 2.2;
    }

    return pen;
  }

  function scoreMove(cand, board, turn, eAtk, mAtk, fen) {
    let adj = cand.score;
    const elo = getActiveElo();
    const np = getActiveNodePreset();
    if (!mateRushActive && !np && CFG.profile === 'stockfish' && !CFG.antiBlunder && !isAntiDrawEnabled()) return adj;
    if (!mateRushActive && np && !np.antiBlunder && !isAntiDrawEnabled()) return adj;
    const mv = cand.move;
    if (!mv || mv.length < 4) return adj;

    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from), tp = pieceAt(board, to);
    const pv = PIECE_VAL[mp ? mp.type : 'p'] || 1;
    const isApex = CFG.profile === 'full' || mateRushActive || CFG.nodePreset === 'godmode' || CFG.nodePreset === 'hacker' || elo >= 7000;
    const eloScale = isApex ? 1.75 : Math.max(0.25, Math.min(1.5, (elo - ELO_MIN) / 4500));

    if (mp && eAtk.has(from)) {
      if (!eAtk.has(to)) adj += pv * 1.55 * eloScale;
      else if (mAtk.has(to)) adj += pv * 0.55 * eloScale;
    }

    if (eAtk.has(to)) {
      if (!mAtk.has(to)) adj -= pv * 1.85 * eloScale;
      else {
        const cv = tp ? PIECE_VAL[tp.type] || 0 : 0;
        if (pv > cv + 0.25) adj -= (pv - cv) * 1.25 * eloScale;
      }
    }

    if (Array.isArray(lastEnemyMoves) && lastEnemyMoves.length) {
      const topOpp = lastEnemyMoves[0];
      if (topOpp && topOpp.isMate && topOpp.mateIn < 0) {
        if (!givesCheck(board, mv, turn)) adj -= 4.0 * eloScale;
      }
      const oppTargets = new Set(lastEnemyMoves.map(x => x.move && x.move.slice(2, 4)).filter(Boolean));
      if (oppTargets.has(from) && !oppTargets.has(to) && !eAtk.has(to)) {
        adj += pv * 0.8 * eloScale;
      }
    }

    if (tp && tp.color !== turn) {
      const tv = PIECE_VAL[tp.type] || 1;
      adj += Math.min(5.0, tv * 0.65 * eloScale);
      if (!eAtk.has(to)) adj += tv * 0.9 * eloScale;
    }

    const forkBonus = countTacticalForkBonus(board, mv, turn);
    if (forkBonus > 0) adj += forkBonus * eloScale;

    if ((isApex || elo >= 1900) && opensKingShield(mv, board, turn)) {
      adj -= isApex ? 2.1 : 0.95;
    }

    const tf = FILE_MAP[to[0]], tr = parseInt(to[1], 10);
    if (mp && mp.type === 'p' && tf && tr) {
      const advRank = turn === 'w' ? tr : (9 - tr);
      if (advRank >= 6) adj += (advRank - 5) * 1.15 * eloScale;
    }

    const eK = kingInfo(board, turn === 'w' ? 'b' : 'w');
    const myK = kingInfo(board, turn);
    const chk = givesCheck(board, mv, turn);
    if (eK && tf && tr) {
      const dist = Math.abs(tf - eK.f) + Math.abs(tr - eK.r);
      const aggBoost = (mateRushActive || CFG.nodePreset === 'fastgambit' || isAlienGambitEnabled()) ? 2.4 : 1.45;
      if (dist <= 2) adj += aggBoost * eloScale;
      else if (dist <= 4) adj += 0.8 * eloScale;
    }

    if (isApex && eK && myK && cand.score > 4.0 && !cand.isMate && mp && mp.type === 'k') {
      const curKingDist = Math.abs(myK.f - eK.f) + Math.abs(myK.r - eK.r);
      const nextKingDist = Math.abs(tf - eK.f) + Math.abs(tr - eK.r);
      if (nextKingDist < curKingDist) adj += 1.25;
      if (eK.onEdge || eK.inCorner) {
        const edgeDist = Math.abs(tf - eK.f) + Math.abs(tr - eK.r);
        if (edgeDist === 1 && !chk) adj -= 1.6;
      }
    }

    if (cand.isMate && cand.mateIn > 0) {
      adj += (isApex ? 75 : 42) - Math.min(cand.mateIn, 12);
    } else if (eK && (eK.onEdge || eK.inCorner)) {
      const fk = (fen || '').split(' ').slice(0, 2).join(' ');
      const prev = recentChecks.get(fk);
      if (chk) {
        if (prev === mv || (!cand.isMate && adj < 4.5)) adj -= 2.4;
        else adj += 1.05;
      }
    }

    adj += getAntiDrawAdjustment(cand, board, turn, fen);
    return adj;
  }

  function applyLowEloSelection(ranked, elo) {
    if (!ranked.length || ranked.length === 1) return ranked[0] ? ranked[0].c : null;
    const weakness = 1 - ((elo - ELO_MIN) / (1320 - ELO_MIN));
    const temp = 0.5 + weakness * 4.5;
    const maxScore = ranked[0].adj;
    const weights = ranked.map((item, idx) =>
      Math.exp(-Math.max(0, maxScore - item.adj) / temp) * (1 + weakness * idx * 0.35)
    );
    const total = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * total;
    for (let i = 0; i < ranked.length; i++) {
      r -= weights[i];
      if (r <= 0) return ranked[i].c;
    }
    return ranked[ranked.length - 1].c;
  }

  function classifyMissPattern(item, bestEntry, board, turn, eAtk, mAtk, maxLevel) {
    const mv = item.c.move;
    if (!board || !mv || mv.length < 4) return null;
    const from = mv.slice(0, 2), to = mv.slice(2, 4);
    const mp = pieceAt(board, from), tp = pieceAt(board, to);
    if (!mp || mp.color !== turn || mp.type === 'q' || mp.type === 'k') return null;
    if (item.c.isMate && item.c.mateIn < 0) return null;
    const pv = PIECE_VAL[mp.type] || 1;
    const rawDrop = bestEntry.c.score - item.c.score;
    if (maxLevel >= 4 && pv <= 3.35 && eAtk.has(to) && !mAtk.has(to) && rawDrop <= 3.6) return 'm4:hang';
    if (maxLevel >= 3 && pv >= 3 && pv <= 5.2 && eAtk.has(to)) {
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
    if (bestEntry.c.score < -2.5 && elo >= 1000) return { move: bestEntry.c, slipped: false, reason: '' };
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
    const np = getActiveNodePreset();

    if (!np && CFG.profile === 'stockfish' && !CFG.antiBlunder && !isAntiDrawEnabled() && elo >= 1320) {
      const top = lines[0] || { move: engineBest, score: 0, depth: 1, winPct: '50.0' };
      handleBest(engineBest || top.move, top, tok, fen);
      return;
    }

    const raw = lines.length ? lines.slice(0, 6) : [{ move: engineBest, score: 0, depth: 1, winPct: '50.0' }];
    const board = getBoard(), turn = getTurn(fen);
    const eAtk = getAttacked(board, turn === 'w' ? 'b' : 'w', fen);
    const mAtk = getAttacked(board, turn, fen);
    const ranked = raw
      .filter(c => c && c.move)
      .map(c => ({ c, adj: scoreMove(c, board, turn, eAtk, mAtk, fen) }))
      .sort((a, b) => b.adj - a.adj);

    if (!ranked.length) {
      handleBest(engineBest, { score: 0, depth: 1, winPct: '50.0' }, tok, fen);
      return;
    }

    let chosen = ranked[0].c, slipped = false, reason = '';
    if (np) {
      if (elo < 1100) {
        chosen = applyLowEloSelection(ranked, elo) || ranked[0].c;
        slipped = chosen.move !== ranked[0].c.move;
        reason = slipped ? `node:${CFG.nodePreset}` : '';
      } else {
        chosen = ranked[0].c;
      }
      movesSinceSlip = slipped ? 0 : movesSinceSlip + 1;
    } else if (CFG.profile === 'stockfish') {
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
    const board = getBoard();
    if (!board) return null;
    const turn = getTurn(fen);
    const eAtk = getAttacked(board, turn === 'w' ? 'b' : 'w', fen);
    const mAtk = getAttacked(board, turn, fen);
    const m = scanBoardPieces(board);
    const cands = [];

    const tryAdd = (fromSq, f, r, nf, nr, promo = '') => {
      if (nf < 1 || nf > 8 || nr < 1 || nr > 8) return;
      const tp = m.get(`${nf}${nr}`);
      if (tp && tp.color === turn) return;
      cands.push({ move: `${fromSq}${FILES[nf - 1]}${nr}${promo}`, score: 0, depth: 1, isMate: false, mateIn: 0, winPct: '50.0' });
    };

    m.forEach((v, k) => {
      if (v.color !== turn) return;
      const f = parseInt(k[0], 10), r = parseInt(k[1], 10), t = v.type;
      const fromSq = `${FILES[f - 1]}${r}`;
      if (t === 'p') {
        const d = turn === 'w' ? 1 : -1;
        const promo = (r + d === 8 || r + d === 1) ? 'q' : '';
        if (!m.get(`${f}${r + d}`)) tryAdd(fromSq, f, r, f, r + d, promo);
        for (const df of [-1, 1]) {
          const nf = f + df, nr = r + d;
          if (nf >= 1 && nf <= 8 && nr >= 1 && nr <= 8 && m.get(`${nf}${nr}`)) tryAdd(fromSq, f, r, nf, nr, promo);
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
            const occ = m.get(`${cf}${cr}`);
            tryAdd(fromSq, f, r, cf, cr);
            if (occ) break;
            cf += df; cr += dr;
          }
        }
      }
    });

    if (!cands.length) return null;
    cands.sort((a, b) => scoreMove(b, board, turn, eAtk, mAtk, fen) - scoreMove(a, board, turn, eAtk, mAtk, fen));
    return cands[0].move;
  }

  function isFlipped() {
    const b = getBoard();
    if (!b) return false;
    if (b.classList.contains('flipped') || b.hasAttribute('flipped')) return true;
    let bottomBlack = 0, bottomWhite = 0;
    scanBoardPieces(b).forEach((v, k) => {
      const rank = parseInt(k[1], 10);
      if (rank <= 2) {
        if (v.color === 'b') bottomBlack++;
        if (v.color === 'w') bottomWhite++;
      }
    });
    return bottomBlack > bottomWhite;
  }

  function myColor() { return isFlipped() ? 'b' : 'w'; }
  function oppColor() { return myColor() === 'w' ? 'b' : 'w'; }

  function updateBoardHistoryFlags(boardPart, curMap) {
    if (!boardPart || boardPart === prevBoardPart) return;

    if (boardPart.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR')) {
      castlingRights = { wk: true, wq: true, bk: true, bq: true };
      enPassantSq = '-';
    }

    enPassantSq = '-';
    if (prevBoardMap && prevBoardMap.size) {
      let departed = null, arrived = null;
      prevBoardMap.forEach((pv, k) => {
        const cv = curMap.get(k);
        if (!cv || cv.color !== pv.color || cv.type !== pv.type) {
          departed = { key: k, color: pv.color, type: pv.type };
        }
      });
      curMap.forEach((cv, k) => {
        const pv = prevBoardMap.get(k);
        if (!pv || pv.color !== cv.color || pv.type !== cv.type) {
          arrived = { key: k, color: cv.color, type: cv.type };
        }
      });

      if (departed && arrived) {
        const df = parseInt(departed.key[0], 10), dr = parseInt(departed.key[1], 10);
        const af = parseInt(arrived.key[0], 10), ar = parseInt(arrived.key[1], 10);
        if (departed.type === 'k') {
          if (departed.color === 'w') { castlingRights.wk = false; castlingRights.wq = false; }
          else { castlingRights.bk = false; castlingRights.bq = false; }
        } else if (departed.type === 'r') {
          if (departed.key === '81') castlingRights.wk = false;
          if (departed.key === '11') castlingRights.wq = false;
          if (departed.key === '88') castlingRights.bk = false;
          if (departed.key === '18') castlingRights.bq = false;
        } else if (departed.type === 'p' && df === af && Math.abs(ar - dr) === 2) {
          enPassantSq = `${FILES[af - 1]}${(dr + ar) / 2}`;
        }
      }
    }

    const wkPiece = curMap.get('51');
    if (!wkPiece || wkPiece.color !== 'w' || wkPiece.type !== 'k') { castlingRights.wk = false; castlingRights.wq = false; }
    const bkPiece = curMap.get('58');
    if (!bkPiece || bkPiece.color !== 'b' || bkPiece.type !== 'k') { castlingRights.bk = false; castlingRights.bq = false; }
    const wrk = curMap.get('81');
    if (!wrk || wrk.color !== 'w' || wrk.type !== 'r') castlingRights.wk = false;
    const wrq = curMap.get('11');
    if (!wrq || wrq.color !== 'w' || wrq.type !== 'r') castlingRights.wq = false;
    const brk = curMap.get('88');
    if (!brk || brk.color !== 'b' || brk.type !== 'r') castlingRights.bk = false;
    const brq = curMap.get('18');
    if (!brq || brq.color !== 'b' || brq.type !== 'r') castlingRights.bq = false;

    const snap = new Map();
    curMap.forEach((v, k) => snap.set(k, { color: v.color, type: v.type }));
    prevBoardMap = snap;
    prevBoardPart = boardPart;
  }

  function getCastlingFenStr() {
    const s = (castlingRights.wk ? 'K' : '') + (castlingRights.wq ? 'Q' : '') + (castlingRights.bk ? 'k' : '') + (castlingRights.bq ? 'q' : '');
    return s || '-';
  }

  function getStableTurn(boardFen) {
    if (!boardFen) return myColor();
    const mine = myColor(), opp = oppColor();
    if (lastMovedBoard) {
      if (boardFen === lastMovedBoard) return opp;
      lastMovedBoard = '';
    }
    const activeClock = document.querySelector('.clock-component.clock-player-turn, .player-turn .clock-component');
    if (activeClock) {
      const cls = (activeClock.className || '').toLowerCase();
      if (cls.includes('white')) return 'w';
      if (cls.includes('black')) return 'b';
    }
    return mine;
  }

  function fenFromDom(board) {
    const b = board || getBoard();
    if (!b) return null;
    const m = scanBoardPieces(b);
    if (!m.size) return null;
    let boardPart = '';
    for (let rank = 8; rank >= 1; rank--) {
      if (rank < 8) boardPart += '/';
      let emptyRun = 0;
      for (let file = 1; file <= 8; file++) {
        const entry = m.get(`${file}${rank}`);
        if (!entry) {
          emptyRun++;
        } else {
          if (emptyRun > 0) { boardPart += String(emptyRun); emptyRun = 0; }
          boardPart += entry.color === 'w' ? entry.type.toUpperCase() : entry.type;
        }
      }
      if (emptyRun > 0) boardPart += String(emptyRun);
    }
    updateBoardHistoryFlags(boardPart, m);
    recordBoardVisit(boardPart);
    return `${boardPart} ${getStableTurn(boardPart)} ${getCastlingFenStr()} ${enPassantSq} 0 1`;
  }

  function getFen() {
    const b = getBoard();
    return b ? fenFromDom(b) : null;
  }

  function getBoardPart(fen) { return fen ? (fen.split(' ')[0] || '') : ''; }
  function getTurn(fen) { return fen ? (fen.split(' ')[1] || myColor()) : myColor(); }
  function isMyTurn(fen) { return Boolean(fen) && getTurn(fen) === myColor(); }

  function ensureHighlightStyle() {
    if (document.getElementById('lc-hl-style')) return;
    const st = document.createElement('style');
    st.id = 'lc-hl-style';
    st.textContent = `
      .lc-hl-layer{position:absolute;pointer-events:none;overflow:visible;contain:layout style}
      .lc-hl-svg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible;transform:translate3d(0,0,0)}
      .lc-hl-pct{position:absolute;transform:translate3d(-50%,-100%,0);background:#14151b;color:#f8fafc;border:1px solid rgba(255,255,255,.16);border-radius:6px;padding:1px 6px;font:700 10px/1.25 system-ui,-apple-system,sans-serif;pointer-events:none;white-space:nowrap;box-shadow:0 3px 8px rgba(0,0,0,.35)}
    `;
    (document.head || document.documentElement).appendChild(st);
  }

  function getArrowHost(board) {
    if (!board) return null;
    const parent = board.parentElement;
    if (parent && parent !== document.body && parent !== document.documentElement) {
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      return parent;
    }
    if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
    return board;
  }

  function getOrCreateLayer(board) {
    ensureHighlightStyle();
    const host = getArrowHost(board);
    if (!host) return null;
    let layer = host.querySelector('.lc-hl-layer');
    if (!layer || !layer.isConnected) {
      layer = document.createElement('div');
      layer.className = 'lc-hl-layer';
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.classList.add('lc-hl-svg');
      layer.appendChild(svg);
      host.appendChild(layer);
    } else if (!layer.querySelector('.lc-hl-svg')) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.classList.add('lc-hl-svg');
      layer.appendChild(svg);
    }
    const bRect = board.getBoundingClientRect(), hRect = host.getBoundingClientRect();
    const W = Math.round(bRect.width || board.offsetWidth);
    const H = Math.round(bRect.height || board.offsetHeight);
    if (!W || !H) return null;
    const left = Math.round(bRect.left - hRect.left);
    const top = Math.round(bRect.top - hRect.top);
    layer.style.left = left + 'px';
    layer.style.top = top + 'px';
    layer.style.width = W + 'px';
    layer.style.height = H + 'px';
    layer.style.zIndex = '9999';
    return { layer, svg: layer.querySelector('.lc-hl-svg'), W, H, left, top };
  }

  let overlayRafPending = false;
  function requestOverlaySync() {
    if (!running || overlayRafPending) return;
    overlayRafPending = true;
    lastOverlaySig = '';
    requestAnimationFrame(() => {
      overlayRafPending = false;
      if (running) renderOverlays();
    });
  }

  function attachBoardObservers(board) {
    if (!board || observedBoardEl === board) return;
    if (boardResizeObs) { try { boardResizeObs.disconnect(); } catch (e) {} }
    if (boardMutObs) { try { boardMutObs.disconnect(); } catch (e) {} }
    observedBoardEl = board;

    if (typeof ResizeObserver === 'function') {
      boardResizeObs = new ResizeObserver(() => {
        if (running) requestOverlaySync();
      });
      boardResizeObs.observe(board);
    }

    if (typeof MutationObserver === 'function') {
      boardMutObs = new MutationObserver(() => {
        if (!running) return;
        const host = getArrowHost(board);
        const layerMissing = !(host && host.querySelector('.lc-hl-layer'));
        if (layerMissing) requestOverlaySync();
      });
      const target = getArrowHost(board) || board;
      boardMutObs.observe(target, { childList: true, subtree: false });
    }
  }

  function clearArrows(type = 'all') {
    if (type === 'all' || type === 'best') {
      clearTimeout(bestAppearTmr);
      bResult = null;
    }
    if (type === 'all' || type === 'enemy') {
      lastEnemyMoves = [];
    }
    lastOverlaySig = '';
    const board = getBoard();
    const ctx = board ? getOrCreateLayer(board) : null;
    if (!ctx || !ctx.svg) return;
    if (type === 'all') {
      ctx.svg.innerHTML = '';
      ctx.layer.querySelectorAll('.lc-hl-pct').forEach(el => el.remove());
    } else if (type === 'best') {
      ctx.svg.querySelectorAll('.lc-best-path').forEach(el => el.remove());
      ctx.layer.querySelectorAll('.lc-hl-pct').forEach(el => el.remove());
    } else if (type === 'enemy') {
      ctx.svg.querySelectorAll('.lc-enemy-path').forEach(el => el.remove());
    }
  }

  function sqTopLeft(file, rank, W, H, flipped) {
    const sw = W / 8, sh = H / 8;
    return { x: flipped ? (8 - file) * sw : (file - 1) * sw, y: flipped ? (rank - 1) * sh : (8 - rank) * sh, sw, sh };
  }

  function isEnemyMove(board, mv) {
    if (!board || !mv || mv.length < 4) return false;
    const from = mv.slice(0, 2).toLowerCase(), to = mv.slice(2, 4).toLowerCase();
    if (from === to) return false;
    const pc = pieceAt(board, from);
    return Boolean(pc && pc.color === oppColor());
  }

  function buildCornerPaths(sq, W, H, flipped) {
    if (!sq || sq.length < 2) return '';
    const fc = FILE_MAP[sq[0].toLowerCase()], fr = parseInt(sq[1], 10);
    if (!fc || !fr) return '';
    const { x, y, sw, sh } = sqTopLeft(fc, fr, W, H, flipped);
    const pad = sw * 0.06, arm = sw * 0.28;
    const x0 = x + pad, y0 = y + pad, x1 = x + sw - pad, y1 = y + sh - pad;
    return [
      `M${(x0 + arm).toFixed(1)},${y0.toFixed(1)} L${x0.toFixed(1)},${y0.toFixed(1)} L${x0.toFixed(1)},${(y0 + arm).toFixed(1)}`,
      `M${(x1 - arm).toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${y0.toFixed(1)} L${x1.toFixed(1)},${(y0 + arm).toFixed(1)}`,
      `M${(x1 - arm).toFixed(1)},${y1.toFixed(1)} L${x1.toFixed(1)},${y1.toFixed(1)} L${x1.toFixed(1)},${(y1 - arm).toFixed(1)}`,
      `M${(x0 + arm).toFixed(1)},${y1.toFixed(1)} L${x0.toFixed(1)},${y1.toFixed(1)} L${x0.toFixed(1)},${(y1 - arm).toFixed(1)}`,
    ].join(' ');
  }

  function renderOverlays() {
    if (!running) return;
    const board = getBoard();
    if (!board) return;
    attachBoardObservers(board);
    const ctx = getOrCreateLayer(board);
    if (!ctx || !ctx.svg) return;

    const fen = getFen();
    const mineTurn = isMyTurn(fen);
    const bestMv = (mineTurn && bResult && bResult.mv) ? bResult.mv : '';
    const bestPct = (mineTurn && bResult && bResult.info) ? (bResult.info.winPct || '') : '';
    const myCol = mateRushActive ? '#f87171' : sanitizeHex(CFG.myColorHex, '#a78bfa');
    const oppCol = sanitizeHex(CFG.enemyColorHex, '#60a5fa');
    const enemyList = (CFG.showEnemy && Array.isArray(lastEnemyMoves))
      ? lastEnemyMoves.slice(0, Math.max(1, Math.min(5, CFG.multiPV || 3)))
      : [];

    const sig = `${ctx.W}x${ctx.H}|${ctx.left},${ctx.top}|${isFlipped()}|${mineTurn}|${bestMv}|${bestPct}|${myCol}|${oppCol}|${enemyList.map(e => e.move).join(',')}`;
    if (sig === lastOverlaySig && ctx.layer.isConnected && ctx.svg.children.length > 0) return;
    lastOverlaySig = sig;

    const { layer, svg, W, H } = ctx;
    const thick = (W / 8) * 0.074;
    let svgHtml = '';

    enemyList.forEach((l, i) => {
      if (!l || !l.move || l.move.length < 4) return;
      const alpha = i === 0 ? 0.78 : i === 1 ? 0.48 : 0.30;
      const pFrom = buildCornerPaths(l.move.slice(0, 2), W, H, isFlipped());
      const pTo = buildCornerPaths(l.move.slice(2, 4), W, H, isFlipped());
      if (pFrom) svgHtml += `<path class="lc-enemy-path" d="${pFrom}" stroke="${oppCol}" stroke-width="${(thick * 0.85).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="${(alpha * 0.65).toFixed(2)}"/>`;
      if (pTo) svgHtml += `<path class="lc-enemy-path" d="${pTo}" stroke="${oppCol}" stroke-width="${thick.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="${alpha.toFixed(2)}"/>`;
    });

    layer.querySelectorAll('.lc-hl-pct').forEach(el => el.remove());
    if (bestMv && bestMv.length >= 4) {
      const pFrom = buildCornerPaths(bestMv.slice(0, 2), W, H, isFlipped());
      const pTo = buildCornerPaths(bestMv.slice(2, 4), W, H, isFlipped());
      if (pFrom) svgHtml += `<path class="lc-best-path" d="${pFrom}" stroke="${myCol}" stroke-width="${(thick * 0.85).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="0.70"/>`;
      if (pTo) svgHtml += `<path class="lc-best-path" d="${pTo}" stroke="${myCol}" stroke-width="${thick.toFixed(1)}" stroke-linecap="round" stroke-linejoin="round" fill="none" stroke-opacity="0.98"/>`;

      if (bestPct) {
        const fc = FILE_MAP[bestMv[2].toLowerCase()], fr = parseInt(bestMv[3], 10);
        if (fc && fr) {
          const { x, y, sw } = sqTopLeft(fc, fr, W, H, isFlipped());
          const badge = document.createElement('div');
          badge.className = 'lc-hl-pct';
          badge.style.left = Math.round(x + sw / 2) + 'px';
          badge.style.top = Math.max(12, Math.round(y + sw * 0.04)) + 'px';
          badge.style.borderColor = myCol;
          badge.textContent = bestPct + '%';
          layer.appendChild(badge);
        }
      }
    }

    svg.innerHTML = svgHtml;
  }

  function scheduleBestArrowAppear(mv, targetBoardHash, info) {
    clearTimeout(bestAppearTmr);
    const delayMs = mateRushActive ? 20 : getActiveNodePreset() ? 40 : CFG.profile === 'full' ? 50 : ARROW_APPEAR_DELAY;
    bestAppearTmr = setTimeout(() => {
      if (!running) return;
      const curFen = getFen();
      if (!curFen || !isMyTurn(curFen) || getBoardPart(curFen) !== targetBoardHash) return;
      requestOverlaySync();
    }, delayMs);
  }

  function renderEnemyArrows(lines) {
    if (!CFG.showEnemy || !running || !Array.isArray(lines)) return;
    lastEnemyMoves = lines;
    requestOverlaySync();
  }

  function syncArrowsNow(fen) {
    if (!running || !fen) return false;
    const bHash = getBoardPart(fen);
    if (!isMyTurn(fen)) {
      bResult = null;
      requestOverlaySync();
      return false;
    }
    if (bResult && getBoardPart(bResult.fen) === bHash && bResult.mv) {
      requestOverlaySync();
      return true;
    }
    return false;
  }

  function handleBest(mv, info, tok, fenSnap) {
    if (tok !== bTok || !running) return;
    const fen = fenSnap || getFen();
    if (!isMyTurn(fen)) {
      bResult = null;
      requestOverlaySync();
      return;
    }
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

    scheduleBestArrowAppear(mv, bHash, info);
    const sc = info.tag ? info.tag : (info.isMate ? `M${info.mateIn}` : (info.score >= 0 ? '+' : '') + info.score.toFixed(2));
    updateTelemetryMeta(info.depth ? info.depth : getEffectiveEngineParams().depth, info.winPct);
    updatePillEval(mv, info.score || 0, info.isMate || false, info.mateIn || 0);
    setStatus(`${formatMoveLabel(mv)} ${sc} · ${info.winPct}%`);
    if (CFG.autoMove || mateRushActive) scheduleAutoMove(mv, fen, '', info);
  }

  function handleEnemy(lines, tok, fenSnap) {
    if (!running || !CFG.showEnemy) return;
    if (tok && tok !== eTok && secBusy) return;
    const board = getBoard();
    if (!board) return;
    const fNow = getFen() || fenSnap;
    const bHash = getBoardPart(fNow);
    const seen = new Set();
    const sorted = (Array.isArray(lines) ? lines : [])
      .filter(l => l && l.move && l.move.length >= 4 && isEnemyMove(board, l.move) && !seen.has(l.move) && seen.add(l.move))
      .sort((a, b) => b.score - a.score);
    const picked = sorted.length ? sorted.slice(0, Math.max(1, CFG.multiPV || 3)) : fallbackEnemyMoves(fNow);

    lastEnemyMoves = picked;
    lastEnemyBoardKey = bHash;
    enemyAnalyzedForBoard = bHash;
    requestOverlaySync();

    if (picked.length && prevBestScoreForUs !== null) {
      const topLine = picked[0];
      triggerEnemyEvalToast(topLine.move, -(topLine.score || 0), topLine.isMate, topLine.mateIn);
    }
    if (!isMyTurn(fNow) && picked[0]) {
      const ev = evalLabel(-(picked[0].score || 0), picked[0].isMate, picked[0].mateIn);
      setStatus(`${formatMoveLabel(picked[0].move)} ${ev}`);
    }
  }

  function tapPoint(board, x, y, pointerId) {
    if (!board) return;
    let target = board;
    try {
      if (board.shadowRoot && typeof board.shadowRoot.elementFromPoint === 'function') {
        const sEl = board.shadowRoot.elementFromPoint(x, y);
        if (sEl && !sEl.closest('.lc-hl-layer')) target = sEl;
      }
    } catch (e) {}
    if (target === board) {
      try {
        const dEl = document.elementFromPoint(x, y);
        if (dEl && !dEl.closest('.lc-hl-layer')) target = dEl;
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
    const pt = sqTopLeft(fileNum, rankNum, rect.width, rect.height, fl);
    const jx = allowJitter ? (Math.random() - 0.5) * sw * p.jScale : 0;
    const jy = allowJitter ? (Math.random() - 0.5) * sh * p.jScale : 0;
    return {
      x: Math.min(rect.right - 2, Math.max(rect.left + 2, rect.left + pt.x + sw / 2 + jx)),
      y: Math.min(rect.bottom - 2, Math.max(rect.top + 2, rect.top + pt.y + sh / 2 + jy)),
    };
  }

  function clearPromoTimers() {
    while (promoTimers.length) clearTimeout(promoTimers.pop());
  }

  function execMove(mv, isRetry = false) {
    const board = getBoard();
    if (!board || isGameOverBoard(board)) {
      autoMovePending = false;
      scheduledBoardHash = '';
      if (mateRushActive) stopMateRush('Checkmate!');
      return;
    }
    if (isPieceDragging(board)) {
      autoMovePending = false;
      scheduledBoardHash = '';
      return;
    }
    const curFenNow = fenFromDom(board);
    if (!curFenNow || !isMyTurn(curFenNow)) {
      autoMovePending = false;
      scheduledBoardHash = '';
      return;
    }
    const beforeBoardHash = getBoardPart(curFenNow);
    if (!mv || mv.length < 4) {
      autoMovePending = false;
      scheduledBoardHash = '';
      return;
    }
    const fc = FILE_MAP[mv[0].toLowerCase()], fr = parseInt(mv[1], 10);
    const tc = FILE_MAP[mv[2].toLowerCase()], tr = parseInt(mv[3], 10);
    if (!fc || !fr || !tc || !tr) {
      autoMovePending = false;
      scheduledBoardHash = '';
      return;
    }
    const rect = board.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      autoMovePending = false;
      scheduledBoardHash = '';
      return;
    }

    const np = getActiveNodePreset();
    const p = mateRushActive
      ? { hop: 30, jitter: 4, jScale: 0.008 }
      : np
        ? { hop: np.hop, jitter: np.jitter, jScale: np.jScale }
        : CFG.profile === 'full'
          ? { hop: 55, jitter: 12, jScale: 0.02 }
          : (PACE[CFG.pace] || PACE.medium);

    const fl = isFlipped();
    const fromPt = computeSquareCenter(rect, fc, fr, fl, p, !isRetry);
    const toPtCoord = computeSquareCenter(rect, tc, tr, fl, p, !isRetry);
    const hop = Math.max(20, p.hop + Math.random() * p.jitter);

    tapPoint(board, fromPt.x, fromPt.y, 11);
    clearTimeout(moveTmr);
    moveTmr = setTimeout(() => {
      try {
        const curBoard = getBoard(), fCheck = curBoard ? fenFromDom(curBoard) : null;
        if (!curBoard || isGameOverBoard(curBoard) || isPieceDragging(curBoard) || !fCheck || !isMyTurn(fCheck)) {
          autoMovePending = false;
          scheduledBoardHash = '';
          if (mateRushActive && isGameOverBoard(curBoard)) stopMateRush('Checkmate!');
          return;
        }
        tapPoint(curBoard, toPtCoord.x, toPtCoord.y, 12);
        schedulePromoAttempts(mv[4] || 'q');

        clearTimeout(retryTmr);
        retryTmr = setTimeout(() => {
          try {
            const bAfter = getBoard();
            if (!bAfter) return;
            if (isGameOverBoard(bAfter)) {
              if (mateRushActive) stopMateRush('Checkmate!');
              return;
            }
            const afterFen = fenFromDom(bAfter), afterBoardHash = getBoardPart(afterFen);
            if (running && (CFG.autoMove || mateRushActive) && isMyTurn(afterFen) && afterBoardHash === beforeBoardHash && !isRetry && !isPieceDragging(bAfter)) {
              execMove(mv, true);
              return;
            }
            if (afterBoardHash && afterBoardHash !== beforeBoardHash) {
              recordOwnMove(mv, beforeBoardHash);
              lastMovedBoard = afterBoardHash;
              bResult = null;
              requestOverlaySync();
              if (mateRushActive) scheduleMateRetry(140);
            }
          } finally {
            autoMovePending = false;
            scheduledBoardHash = '';
          }
        }, 160);
      } catch (e) {
        autoMovePending = false;
        scheduledBoardHash = '';
      }
    }, hop);
  }

  function stepNow() {
    if (!running) {
      startLoop(true);
      const engEl = document.getElementById('lc-eng');
      if (engEl) engEl.checked = true;
    }
    const b = getBoard();
    if (!b || isGameOverBoard(b) || isPieceDragging(b)) return;
    const fen = fenFromDom(b);
    if (!fen || !isMyTurn(fen)) {
      showToast('Bukan giliranmu', 'info', 1400);
      return;
    }
    const alien = getAlienGambitMove(fen);
    const mv = alien
      ? alien.move
      : (bResult && getBoardPart(bResult.fen) === getBoardPart(fen) && bResult.mv)
        ? bResult.mv
        : fallbackMove(fen);
    if (!mv) return;
    clearTimeout(moveTmr);
    clearTimeout(retryTmr);
    autoMovePending = true;
    scheduledBoardHash = getBoardPart(fen);
    lastExec = Date.now();
    execMove(mv, false);
    setStatus(`${formatMoveLabel(mv)} · Step`);
  }

  function tryClickPromo(promoChar) {
    const ch = (promoChar || 'q').toLowerCase();
    const board = getBoard();
    const roots = [document];
    if (board && board.shadowRoot) roots.push(board.shadowRoot);
    const selectors = [
      `.promotion-piece.w${ch}`,
      `.promotion-piece.b${ch}`,
      `[data-piece="${ch}"]`,
      `[data-piece="${ch.toUpperCase()}"]`,
      '.promotion-piece',
    ];
    for (const root of roots) {
      for (const sel of selectors) {
        try {
          const el = root.querySelector(sel);
          if (el && el.offsetParent !== null) {
            el.click();
            return true;
          }
        } catch (e) {}
      }
    }
    return false;
  }

  function schedulePromoAttempts(promoChar) {
    clearPromoTimers();
    const delays = mateRushActive ? [30, 90, 170] : [80, 190, 340];
    delays.forEach(d => {
      const t = setTimeout(() => { tryClickPromo(promoChar); }, d);
      promoTimers.push(t);
    });
  }

  function scheduleAutoMove(mv, fen, tag, info = null) {
    if ((!CFG.autoMove && !mateRushActive) || !running || !mv || !fen || !isMyTurn(fen)) return;
    if (isGameOverBoard(getBoard())) {
      if (mateRushActive) stopMateRush('Checkmate!');
      return;
    }
    const bHash = getBoardPart(fen);
    if (!bHash || lastMovedBoard === bHash) return;
    if ((autoMovePending || scheduledBoardHash === bHash)) return;
    autoMovePending = true;
    scheduledBoardHash = bHash;
    const delay = safeDelay(info);
    clearTimeout(moveTmr);
    moveTmr = setTimeout(() => {
      try {
        const bNow = getBoard();
        if (!bNow || isGameOverBoard(bNow)) {
          autoMovePending = false;
          scheduledBoardHash = '';
          if (mateRushActive) stopMateRush('Checkmate!');
          return;
        }
        if (isPieceDragging(bNow)) {
          autoMovePending = false;
          scheduledBoardHash = '';
          return;
        }
        const cf = fenFromDom(bNow);
        if ((!CFG.autoMove && !mateRushActive) || !running || !cf || !isMyTurn(cf) || getBoardPart(cf) !== bHash) {
          autoMovePending = false;
          scheduledBoardHash = '';
          setStatus('Cancel');
          return;
        }
        lastExec = Date.now();
        execMove(mv, false);
        setStatus(`${formatMoveLabel(mv)} (${delay}ms)`);
      } catch (e) {
        autoMovePending = false;
        scheduledBoardHash = '';
        setStatus('Error');
      }
    }, delay);
  }

  let loopIv = null, rafPend = false, running = false, lastBoardHash = '';

  function tick() {
    if (!running || rafPend) return;
    rafPend = true;
    requestAnimationFrame(() => {
      rafPend = false;
      if (!running) return;
      const board = getBoard();
      const fen = board ? fenFromDom(board) : null;
      if (!fen) {
        bResult = null;
        requestOverlaySync();
        setStatus('No board');
        return;
      }

      attachBoardObservers(board);

      if (isGameOverBoard(board)) {
        if (mateRushActive) stopMateRush('Checkmate!');
        setStatus('Game Over');
        return;
      }

      const mainTimeoutMs = mateRushActive ? 2600 : 2000;
      if (mainBusy && Date.now() - mainStartedAt > mainTimeoutMs) {
        mainBusy = false;
        mateRushSearching = false;
      }
      if (secBusy && Date.now() - secStartedAt > 1200) secBusy = false;

      const bHash = getBoardPart(fen);
      const myTurnNow = isMyTurn(fen);

      if (CFG.showEnemy && enemyAnalyzedForBoard !== bHash && !secBusy) {
        askEnemy(fen);
      }

      if (!myTurnNow) {
        clearTimeout(moveTmr);
        clearTimeout(retryTmr);
        clearTimeout(bestAppearTmr);
        clearPromoTimers();
        autoMovePending = false;
        scheduledBoardHash = '';
        bResult = null;
        requestOverlaySync();
        const pred = lastEnemyMoves[0] ? `${formatMoveLabel(lastEnemyMoves[0].move)} · Opp` : 'Opp turn';
        setStatus(pred);
        if (mateRushActive) scheduleMateRetry(180);
        return;
      }

      if (mateRushActive) {
        if (!mateRushSearching && !autoMovePending && (bHash !== lastBoardHash || !bResult)) {
          lastBoardHash = bHash;
          askMateRush(fen);
        } else if ((CFG.autoMove || mateRushActive) && !autoMovePending && lastMovedBoard !== bHash && bResult && getBoardPart(bResult.fen) === bHash) {
          scheduleAutoMove(bResult.mv, fen, '', bResult.info);
        }
        requestOverlaySync();
        return;
      }

      const alien = getAlienGambitMove(fen);
      if (alien && (!bResult || getBoardPart(bResult.fen) !== bHash || bResult.mv !== alien.move)) {
        lastBoardHash = bHash;
        handleBest(alien.move, { score: 1.8, depth: 1, winPct: '65.0', tag: alien.label }, bTok, fen);
        return;
      }

      if (bHash === lastBoardHash) {
        const hasBest = syncArrowsNow(fen);
        if ((CFG.autoMove || mateRushActive) && !autoMovePending && lastMovedBoard !== bHash && bResult && getBoardPart(bResult.fen) === bHash) {
          scheduleAutoMove(bResult.mv, fen, '', bResult.info);
        } else if (!hasBest && !mainBusy) {
          bResult = null;
          setStatus(`d${getEffectiveEngineParams().depth} · ${getActiveElo()}`);
          askBest(fen);
        }
        return;
      }

      lastBoardHash = bHash;
      bResult = null;
      atkCacheKey = '';
      lastOverlaySig = '';
      setStatus(`d${getEffectiveEngineParams().depth} · ${getActiveElo()}`);
      askBest(fen);
    });
  }

  function getLoopMs() {
    if (mateRushActive) return 150;
    const np = getActiveNodePreset();
    if (np && (CFG.nodePreset === 'godmode' || CFG.nodePreset === 'hacker' || CFG.nodePreset === 'fastgambit')) return 190;
    if (CFG.profile === 'full') return 260;
    return 380;
  }

  function startLoop(persist = true) {
    if (running) return;
    clampDelay();
    running = true;
    if (persist) {
      CFG.autoStartEngine = true;
      saveState();
    }
    lastBoardHash = '';
    lastMovedBoard = '';
    scheduledBoardHash = '';
    lastEnemyBoardKey = '';
    enemyAnalyzedForBoard = '';
    lastEnemyMoves = [];
    lastOverlaySig = '';
    bResult = null;
    movesSinceSlip = 4;
    mainBusy = false;
    secBusy = false;
    mateRushSearching = false;
    mateRushDeepStage = false;
    prevBestScoreForUs = null;
    atkCacheKey = '';
    tick();
    loopIv = setInterval(tick, getLoopMs());
    setStatus(mateRushActive ? 'Mate Rush' : 'Active');
    const pBtn = document.getElementById('lc-pill-pause');
    if (pBtn) pBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="3.6" height="14" rx="1"/><rect x="14.4" y="5" width="3.6" height="14" rx="1"/></svg>';
    const d = document.getElementById('lc-pill-dot');
    if (d) d.classList.add('on');
  }

  function pauseLoopKeepRush(persist = true) {
    running = false;
    rafPend = false;
    overlayRafPending = false;
    if (persist) {
      CFG.autoStartEngine = false;
      saveState();
    }
    clearInterval(loopIv);
    clearTimeout(moveTmr);
    clearTimeout(retryTmr);
    clearTimeout(watchdog);
    clearTimeout(enemyWatchdog);
    clearTimeout(bestAppearTmr);
    clearTimeout(mateRetryTmr);
    clearPromoTimers();
    autoMovePending = false;
    scheduledBoardHash = '';
    mateRushSearching = false;
    mainBusy = false;
    secBusy = false;
    bTok++;
    eTok++;
    lastEnemyBoardKey = '';
    enemyAnalyzedForBoard = '';
    bResult = null;
    lastEnemyMoves = [];
    lastOverlaySig = '';
    prevBestScoreForUs = null;
    atkCacheKey = '';
    document.querySelectorAll('.lc-hl-layer').forEach(e => e.remove());
    if (engMain) { try { engMain.postMessage('stop'); } catch (e) {} }
    if (engSec) { try { engSec.postMessage('stop'); } catch (e) {} }
    setStatus(mateRushActive ? 'Rush Paused' : 'Paused');
    const pBtn = document.getElementById('lc-pill-pause');
    if (pBtn) pBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7,5 19,12 7,19"/></svg>';
    const d = document.getElementById('lc-pill-dot');
    if (d) d.classList.remove('on');
  }

  function fullCleanupReset() {
    stopMateRush('Mate Rush Off', false);
    pauseLoopKeepRush(false);
    setStatus('Paused');
  }

  function updatePillEval(mv, score, isMate, mateIn) {
    const pillText = document.getElementById('lc-pill-text');
    const evalEl = document.getElementById('lc-eval');
    const scStr = isMate ? `M${mateIn}` : score > 900 ? 'M#' : score < -900 ? '-M#' : (score >= 0 ? '+' : '') + score.toFixed(2);
    const mvStr = formatMoveLabel(mv);
    if (pillText) pillText.textContent = mvStr === '—' ? scStr : `${mvStr} · ${scStr}`;
    if (evalEl) {
      evalEl.textContent = scStr;
      evalEl.style.color = score > 0.3 ? CFG.myColorHex : score < -0.3 ? CFG.enemyColorHex : '#e2e8f0';
    }
    clampFloatingToViewport(document.getElementById('lc-pill'));
  }

  function setStatus(msg) {
    const sb = document.getElementById('lc-statusbar');
    if (sb) sb.textContent = msg;
    const pt = document.getElementById('lc-pill-text');
    if (pt && (!running || msg === 'Paused' || msg === 'Rush Paused' || msg === 'Opp turn' || msg === 'No board')) {
      pt.textContent = msg;
    }
    clampFloatingToViewport(document.getElementById('lc-pill'));
  }

  function clampFloatingToViewport(el) {
    if (!el || el.dataset.dragging === '1') return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const pad = 6;
    const maxLeft = Math.max(pad, window.innerWidth - rect.width - pad);
    const maxTop = Math.max(pad, window.innerHeight - rect.height - pad);
    if (rect.left < pad || rect.right > window.innerWidth - pad || rect.top < pad || rect.bottom > window.innerHeight - pad) {
      const clampedLeft = Math.min(maxLeft, Math.max(pad, rect.left));
      const clampedTop = Math.min(maxTop, Math.max(pad, rect.top));
      el.style.left = Math.round(clampedLeft) + 'px';
      el.style.top = Math.round(clampedTop) + 'px';
      el.style.right = 'auto';
      el.style.transform = 'translate3d(0,0,0)';
    }
  }

  function resetFloatingPositions() {
    const pill = document.getElementById('lc-pill');
    const panel = document.getElementById('lc-panel');
    savedUiPos = { pill: null, panel: null };
    if (pill) {
      pill.style.left = '50%';
      pill.style.top = '14px';
      pill.style.right = 'auto';
      pill.style.bottom = 'auto';
      pill.style.transform = 'translate3d(-50%,0,0)';
    }
    if (panel) {
      panel.style.left = '50%';
      panel.style.top = '66px';
      panel.style.right = 'auto';
      panel.style.bottom = 'auto';
      panel.style.transform = panel.classList.contains('on') ? 'translate3d(-50%,0,0)' : 'translate3d(-50%,-6px,0)';
    }
    saveState();
    showToast('Posisi UI di-reset', 'info', 1400);
  }

  function clearSavedStorage() {
    try {
      localStorage.removeItem(STORAGE_KEY);
      localStorage.removeItem('lawchess_state_v16_1');
      localStorage.removeItem('lawchess_state_v16');
      localStorage.removeItem('chessmint_pro_state_v16');
    } catch (e) {}
    savedUiPos = { pill: null, panel: null };
    showToast('Cache localStorage dihapus', 'info', 1500);
  }

  function syncColorUI() {
    CFG.myColorHex = sanitizeHex(CFG.myColorHex, '#a78bfa');
    CFG.enemyColorHex = sanitizeHex(CFG.enemyColorHex, '#60a5fa');
    const myInput = document.getElementById('lc-my-color');
    const enInput = document.getElementById('lc-en-color');
    const myHexLbl = document.getElementById('lc-my-color-hex');
    const enHexLbl = document.getElementById('lc-en-color-hex');
    if (myInput) myInput.value = CFG.myColorHex;
    if (enInput) enInput.value = CFG.enemyColorHex;
    if (myHexLbl) myHexLbl.textContent = CFG.myColorHex.toUpperCase();
    if (enHexLbl) enHexLbl.textContent = CFG.enemyColorHex.toUpperCase();
    document.querySelectorAll('.lc-swatch-my').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.col && btn.dataset.col.toLowerCase() === CFG.myColorHex.toLowerCase());
    });
    document.querySelectorAll('.lc-swatch-en').forEach(btn => {
      btn.classList.toggle('on', btn.dataset.col && btn.dataset.col.toLowerCase() === CFG.enemyColorHex.toLowerCase());
    });
  }

  function setColorValue(target, hexVal) {
    const clean = sanitizeHex(hexVal, target === 'my' ? '#a78bfa' : '#60a5fa');
    if (target === 'my') CFG.myColorHex = clean;
    else CFG.enemyColorHex = clean;
    saveState();
    syncColorUI();
    requestOverlaySync();
  }

  function syncEloUI(commitInput = true) {
    CFG.elo = clampElo(CFG.elo);
    const np = getActiveNodePreset();
    const activeElo = getActiveElo();
    const locked = CFG.profile === 'full' || mateRushActive || Boolean(np);
    const eloSlider = document.getElementById('lc-elo-r'), eloInput = document.getElementById('lc-elo-in');
    const eloTier = document.getElementById('lc-elo-tier'), eloBox = document.getElementById('lc-elo-box');
    if (eloSlider) {
      eloSlider.value = String(activeElo);
      eloSlider.disabled = locked;
      eloSlider.style.setProperty('--pct', (((activeElo - ELO_MIN) / (ELO_MAX - ELO_MIN)) * 100) + '%');
    }
    if (eloInput && commitInput) eloInput.value = String(activeElo);
    if (eloInput) eloInput.disabled = locked;
    if (eloTier) {
      if (mateRushActive) {
        eloTier.textContent = '10000 · Mate Rush Override';
      } else if (np) {
        eloTier.textContent = `${activeElo} · Node ${np.label}`;
      } else if (CFG.profile === 'full') {
        eloTier.textContent = '10000 · Locked Full';
      } else {
        eloTier.textContent = `${activeElo} · ${getEloTierLabel(activeElo)}`;
      }
    }
    if (eloBox) eloBox.style.opacity = locked ? '0.65' : '1';
  }

  function syncNodeUI() {
    document.querySelectorAll('.lc-nc').forEach(c => {
      c.classList.toggle('on', Boolean(CFG.nodePreset && c.dataset.node === CFG.nodePreset));
    });
    const st = document.getElementById('lc-node-active-lbl');
    const np = getActiveNodePreset();
    const alienTag = isAlienGambitEnabled() ? ' · Alien Gambit' : '';
    const rushTag = mateRushActive ? ' [Mate Rush]' : '';
    if (st) {
      if (np) st.textContent = `${np.label} · ${np.elo} Elo · d${np.depth}${alienTag}${rushTag}`;
      else st.textContent = `Standard (${PROFILES[CFG.profile]?.label || 'Full Mode'})${alienTag}${rushTag}`;
    }
    const agEl = document.getElementById('lc-alien');
    if (agEl) agEl.checked = isAlienGambitEnabled();
  }

  function syncParamsInputsUI() {
    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    setVal('lc-d', CFG.depth); setTxt('lc-dv', String(CFG.depth));
    setVal('lc-mt', CFG.movetime); setTxt('lc-mtv', CFG.movetime + 'ms');
    setVal('lc-pvr', CFG.multiPV); setTxt('lc-pv', String(CFG.multiPV));
    setVal('lc-ml', CFG.missLevel); setTxt('lc-mlv', 'M' + CFG.missLevel);
    const amEl = document.getElementById('lc-am'); if (amEl) amEl.checked = Boolean(CFG.autoMove);
    const abEl = document.getElementById('lc-ab'); if (abEl) abEl.checked = Boolean(CFG.antiBlunder);
    const adEl = document.getElementById('lc-ad'); if (adEl) adEl.checked = isAntiDrawEnabled();
    const enEl = document.getElementById('lc-en'); if (enEl) enEl.checked = Boolean(CFG.showEnemy);
    const asEl = document.getElementById('lc-autostart'); if (asEl) asEl.checked = Boolean(CFG.autoStartEngine);
  }

  function syncActiveTabUI() {
    const tab = ['engine', 'node', 'auto', 'sliders', 'about'].includes(CFG.activeTab) ? CFG.activeTab : 'engine';
    document.querySelectorAll('.lc-nb').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    document.querySelectorAll('.lc-pane').forEach(p => p.classList.toggle('on', p.dataset.p === tab));
  }

  function syncProfileUI() {
    document.querySelectorAll('.lc-pc').forEach(c => c.classList.toggle('on', c.dataset.prof === CFG.profile));
    const missWrap = document.getElementById('lc-miss-wrap');
    if (missWrap) missWrap.style.display = CFG.profile === 'human' ? 'block' : 'none';
    const abRow = document.getElementById('lc-ab-row');
    if (abRow) {
      if (CFG.profile === 'full') {
        CFG.antiBlunder = true;
        const abEl = document.getElementById('lc-ab');
        if (abEl) abEl.checked = true;
      }
      abRow.style.opacity = CFG.profile === 'full' ? '0.6' : '1';
    }
    const adRow = document.getElementById('lc-ad-row');
    if (adRow) {
      const forceAd = CFG.profile === 'full' || mateRushActive;
      if (forceAd) {
        CFG.antiDraw = true;
        const adEl = document.getElementById('lc-ad');
        if (adEl) adEl.checked = true;
      }
      adRow.style.opacity = forceAd ? '0.6' : '1';
    }
    syncParamsInputsUI();
    syncEloUI(true);
    syncNodeUI();
    syncColorUI();
    syncDelays();
    syncPace();
    syncActiveTabUI();
    document.querySelectorAll('#lc-panel input[type=range]').forEach(r => {
      const span = Math.max(1, Number(r.max) - Number(r.min));
      r.style.setProperty('--pct', (((Number(r.value) - Number(r.min)) / span) * 100) + '%');
    });
  }

  function applyProfile(key) {
    if (!PROFILES[key]) return;
    CFG.profile = key;
    CFG.nodePreset = null;
    if (key === 'full') {
      CFG.antiBlunder = true;
      CFG.antiDraw = true;
      CFG.elo = ELO_MAX;
    }
    saveState();
    syncProfileUI();
    applyEloToEngine();
    if (running) {
      clearInterval(loopIv);
      loopIv = setInterval(tick, getLoopMs());
      lastBoardHash = '';
      scheduledBoardHash = '';
      bResult = null;
      tick();
    }
  }

  function applyNodePreset(key) {
    if (!key || !NODE_PRESETS[key]) {
      CFG.nodePreset = null;
      CFG.alienGambit = false;
      saveState();
      syncProfileUI();
      applyEloToEngine();
      showToast('Mode standar aktif', 'info', 1400);
    } else {
      const np = NODE_PRESETS[key];
      CFG.nodePreset = key;
      CFG.antiBlunder = Boolean(np.antiBlunder);
      CFG.antiDraw = typeof np.antiDraw === 'boolean' ? np.antiDraw : true;
      CFG.alienGambit = Boolean(np.alienGambit);
      const abEl = document.getElementById('lc-ab');
      if (abEl) abEl.checked = CFG.antiBlunder;
      const adEl = document.getElementById('lc-ad');
      if (adEl) adEl.checked = isAntiDrawEnabled();
      saveState();
      syncProfileUI();
      applyEloToEngine();
      showToast(`${np.label} · ${np.elo} Elo${np.alienGambit ? ' · Alien Gambit' : ''}`, 'best', 1600);
    }
    if (running) {
      clearInterval(loopIv);
      loopIv = setInterval(tick, getLoopMs());
      lastBoardHash = '';
      scheduledBoardHash = '';
      bResult = null;
      tick();
    }
  }

  function syncDelays() {
    clampDelay();
    const np = getActiveNodePreset();
    const fields = { delayMin: 'lc-mn', delayMax: 'lc-mx' }, labels = { delayMin: 'lc-mnv', delayMax: 'lc-mxv' };
    for (const [k, id] of Object.entries(fields)) {
      const el = document.getElementById(id);
      if (el) el.value = String(np ? (k === 'delayMin' ? np.delayMin : np.delayMax) : CFG[k]);
    }
    for (const [k, id] of Object.entries(labels)) {
      const el = document.getElementById(id);
      if (el) el.textContent = (np ? (k === 'delayMin' ? np.delayMin : np.delayMax) : CFG[k]) + 'ms';
    }
    const ri = document.getElementById('lc-ri');
    if (ri) {
      ri.textContent = mateRushActive
        ? 'Mate Rush: 70–180ms'
        : np
          ? `${np.label}: ${np.delayMin}–${np.delayMax}ms`
          : CFG.profile === 'full'
            ? `Full: ${FULL_MIN_DELAY}–${FULL_MAX_DELAY}ms`
            : `${CFG.delayMin}–${CFG.delayMax}ms`;
    }
  }

  function syncPace() {
    document.querySelectorAll('.lc-pb').forEach(b => b.classList.toggle('on', !CFG.nodePreset && b.dataset.p === CFG.pace));
    const p = PACE[CFG.pace] || PACE.medium;
    const np = getActiveNodePreset();
    const pi = document.getElementById('lc-pi');
    if (pi) {
      pi.textContent = mateRushActive
        ? 'Mate Rush (70–180ms)'
        : np
          ? `${np.label} (${np.delayMin}–${np.delayMax}ms)`
          : CFG.profile === 'full'
            ? `Full (${FULL_MIN_DELAY}–${FULL_MAX_DELAY}ms)`
            : `${p.min}–${p.max}ms`;
    }
  }

  function applyPace(key) {
    const p = PACE[key];
    if (!p) return;
    CFG.pace = key;
    CFG.delayMin = p.min;
    CFG.delayMax = p.max;
    clampDelay();
    saveState();
    syncDelays();
    syncPace();
  }

  function sw(id, key, onChange) {
    const el = document.getElementById(id);
    if (!el) return;
    el.checked = Boolean(CFG[key]);
    el.onchange = e => { CFG[key] = e.target.checked; saveState(); if (onChange) onChange(e.target.checked); };
  }

  function sl(id, lbId, suf, key, onChange) {
    const el = document.getElementById(id), lb = document.getElementById(lbId);
    if (!el) return;
    el.value = String(CFG[key]);
    el.oninput = e => { CFG[key] = parseInt(e.target.value, 10); if (lb) lb.textContent = CFG[key] + suf; saveState(); if (onChange) onChange(); };
  }

  const boundWindowListeners = [];
  function addWinListener(type, fn, opts) {
    window.addEventListener(type, fn, opts);
    boundWindowListeners.push([type, fn, opts]);
  }

  function makeDraggable(el, handle) {
    if (!el || !handle) return;
    let dragging = false, rafDragId = 0;
    let startX = 0, startY = 0, origLeft = 0, origTop = 0, curDx = 0, curDy = 0;

    const applyGpuOffset = () => {
      rafDragId = 0;
      if (!dragging) return;
      el.style.transform = `translate3d(${Math.round(curDx)}px,${Math.round(curDy)}px,0)`;
    };

    const onDown = (e) => {
      if (e.target.closest('button, input, a')) return;
      if (e.type === 'mousedown' && e.button !== 0) return;
      const pt = e.touches ? e.touches[0] : e;
      const rect = el.getBoundingClientRect();
      dragging = true;
      el.dataset.dragging = '1';
      el.classList.add('lc-dragging');
      startX = pt.clientX;
      startY = pt.clientY;
      origLeft = rect.left;
      origTop = rect.top;
      curDx = 0;
      curDy = 0;
      el.style.left = Math.round(origLeft) + 'px';
      el.style.top = Math.round(origTop) + 'px';
      el.style.right = 'auto';
      el.style.bottom = 'auto';
      el.style.transform = 'translate3d(0,0,0)';
      if (e.cancelable) e.preventDefault();
    };

    const onMove = (e) => {
      if (!dragging) return;
      const pt = e.touches ? e.touches[0] : e;
      const pad = 6;
      const minDx = pad - origLeft;
      const maxDx = Math.max(minDx, window.innerWidth - el.offsetWidth - pad - origLeft);
      const minDy = pad - origTop;
      const maxDy = Math.max(minDy, window.innerHeight - el.offsetHeight - pad - origTop);
      curDx = Math.min(maxDx, Math.max(minDx, pt.clientX - startX));
      curDy = Math.min(maxDy, Math.max(minDy, pt.clientY - startY));
      if (!rafDragId) {
        rafDragId = requestAnimationFrame(applyGpuOffset);
      }
    };

    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      delete el.dataset.dragging;
      el.classList.remove('lc-dragging');
      if (rafDragId) {
        cancelAnimationFrame(rafDragId);
        rafDragId = 0;
      }
      const finalLeft = Math.round(origLeft + curDx);
      const finalTop = Math.round(origTop + curDy);
      el.style.left = finalLeft + 'px';
      el.style.top = finalTop + 'px';
      el.style.transform = 'translate3d(0,0,0)';
      clampFloatingToViewport(el);
      saveState();
    };

    handle.addEventListener('mousedown', onDown);
    handle.addEventListener('touchstart', onDown, { passive: false });
    addWinListener('mousemove', onMove, { passive: true });
    addWinListener('touchmove', onMove, { passive: true });
    addWinListener('mouseup', onUp);
    addWinListener('touchend', onUp);
    addWinListener('touchcancel', onUp);
    addWinListener('resize', () => {
      clampFloatingToViewport(el);
      if (running) requestOverlaySync();
    });
    addWinListener('scroll', () => {
      if (running) requestOverlaySync();
    }, { passive: true });
  }

  function buildUI() {
    try {
      if (document.getElementById('lc-pill')) return;
      clampDelay();
      const S = document.createElement('style');
      S.id = 'lc-style';
      S.textContent = `
        :root{
          --lc-bg:#0d0e12;
          --lc-surf:#13141a;
          --lc-surf2:#1c1e26;
          --lc-border:rgba(255,255,255,.07);
          --lc-border2:rgba(255,255,255,.14);
          --lc-acc:#a78bfa;
          --lc-acc2:#60a5fa;
          --lc-tx:#f4f4f8;
          --lc-tx2:#9fa5b4;
          --lc-tx3:#636978;
        }
        #lc-pill{
          position:fixed;top:14px;left:50%;transform:translate3d(-50%,0,0);z-index:2147483647;
          display:inline-flex;align-items:center;gap:9px;height:40px;padding:0 12px 0 10px;
          background:#13141a;
          border:1px solid var(--lc-border2);border-radius:999px;
          box-shadow:0 8px 20px rgba(0,0,0,.48);
          font:600 12.5px/1 system-ui,-apple-system,sans-serif;color:var(--lc-tx);
          user-select:none;-webkit-user-select:none;max-width:calc(100vw - 14px);box-sizing:border-box;
          contain:layout style;
        }
        #lc-pill.lc-dragging{will-change:transform}
        #lc-pill.mini{padding:0 10px;gap:7px;height:34px}
        #lc-pill.mini .lc-pill-collapse{display:none}
        .lc-pill-grip{display:inline-flex;align-items:center;justify-content:center;width:18px;height:24px;color:#8e95a5;cursor:grab;flex-shrink:0;touch-action:none}
        .lc-pill-grip:active{cursor:grabbing;color:#f4f4f8}
        .lc-pill-grip svg{width:13px;height:13px}
        #lc-pill-text{font-size:12px;font-weight:650;letter-spacing:-.01em;color:var(--lc-tx);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:152px;cursor:pointer}
        .lc-pill-collapse{display:inline-flex;align-items:center;gap:7px;flex-shrink:0}
        .lc-pill-btn{display:inline-flex;align-items:center;justify-content:center;width:27px;height:27px;border-radius:999px;background:transparent;border:none;color:#e2e6f0;cursor:pointer;padding:0;flex-shrink:0;transition:background-color .12s ease,color .12s ease}
        .lc-pill-btn:hover{background:rgba(167,139,250,.14);color:#ffffff}
        .lc-pill-btn svg{width:14px;height:14px}
        #lc-pill-dot{width:7.5px;height:7.5px;border-radius:50%;background:#525866;flex-shrink:0;transition:background-color .14s ease}
        #lc-pill-dot.on{background:#a78bfa}
        #lc-panel{
          position:fixed;top:62px;left:50%;transform:translate3d(-50%,-6px,0);z-index:2147483646;
          width:min(326px,calc(100vw - 16px));background:var(--lc-bg);
          border:1px solid var(--lc-border2);border-radius:16px;
          box-shadow:0 16px 36px rgba(0,0,0,.62);
          font:12px/1.45 system-ui,-apple-system,sans-serif;color:var(--lc-tx);
          opacity:0;pointer-events:none;transition:opacity .12s ease,transform .12s ease;
          overflow:hidden;box-sizing:border-box;contain:layout style;
        }
        #lc-panel.on{opacity:1;transform:translate3d(-50%,0,0);pointer-events:auto}
        #lc-panel.lc-dragging{will-change:transform;transition:none !important}
        .lc-hd{display:flex;align-items:center;justify-content:space-between;padding:10px 13px;border-bottom:1px solid var(--lc-border);background:var(--lc-surf)}
        .lc-brand{display:flex;align-items:center;gap:6px}
        .lc-brand-name{font-size:13px;font-weight:700;letter-spacing:-.01em;color:var(--lc-tx)}
        .lc-badge{font-size:9px;font-weight:700;letter-spacing:.4px;color:#c4b5fd;background:rgba(167,139,250,.14);border:1px solid rgba(167,139,250,.28);padding:1.5px 6px;border-radius:999px}
        .lc-badge.sub{color:#93c5fd;background:rgba(96,165,250,.12);border-color:rgba(96,165,250,.25)}
        .lc-tele{display:grid;grid-template-columns:64px 82px 1fr;border-bottom:1px solid var(--lc-border);background:#101116}
        .lc-tele-cell{padding:7px 9px;min-width:0}
        .lc-tele-cell+.lc-tele-cell{border-left:1px solid var(--lc-border)}
        .lc-tele-lbl{font-size:8.5px;font-weight:700;letter-spacing:.35px;color:var(--lc-tx3);text-transform:uppercase;display:block;margin-bottom:2px}
        #lc-eval,#lc-meta-win,#lc-meta-depth{font-size:11.5px;font-weight:700;color:var(--lc-tx2)}
        #lc-statusbar{font-size:10.5px;font-weight:600;color:var(--lc-tx2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}
        .lc-top-actions{display:grid;grid-template-columns:1fr 76px;gap:7px;margin:9px 13px 2px}
        #lc-mate-rush-btn{display:flex;align-items:center;justify-content:center;width:100%;padding:7px 10px;background:rgba(248,113,113,.09);border:1px solid rgba(248,113,113,.24);border-radius:10px;color:#fca5a5;font-size:11px;font-weight:650;cursor:pointer;transition:background-color .12s ease}
        #lc-mate-rush-btn:hover{background:rgba(248,113,113,.15)}
        #lc-step-now-btn{display:flex;align-items:center;justify-content:center;width:100%;padding:7px 8px;background:rgba(167,139,250,.13);border:1px solid rgba(167,139,250,.28);border-radius:10px;color:#ddd6fe;font-size:11px;font-weight:650;cursor:pointer;transition:background-color .12s ease}
        #lc-step-now-btn:hover{background:rgba(167,139,250,.2)}
        .lc-body{display:flex;min-height:0;margin-top:6px}
        .lc-nav{width:62px;flex-shrink:0;background:#111218;border-right:1px solid var(--lc-border);padding:7px 0;display:flex;flex-direction:column;gap:2px}
        .lc-nb{display:flex;flex-direction:column;align-items:center;gap:2.5px;padding:6.5px 3px;margin:0 5px;border-radius:9px;color:var(--lc-tx3);font-size:9px;font-weight:600;cursor:pointer;border:none;background:transparent;transition:background-color .12s ease,color .12s ease}
        .lc-nb svg{width:14px;height:14px}
        .lc-nb.on{color:var(--lc-tx);background:rgba(167,139,250,.16)}
        .lc-content{flex:1;min-width:0;max-height:368px;overflow-y:auto;scrollbar-width:none}
        .lc-content::-webkit-scrollbar{display:none}
        .lc-pane{display:none;padding:11px 12px 13px}
        .lc-pane.on{display:block}
        .lc-sec{font-size:9px;font-weight:700;letter-spacing:.45px;color:var(--lc-tx3);text-transform:uppercase;margin:10px 0 6px;padding-bottom:4px;border-bottom:1px solid var(--lc-border)}
        .lc-sec:first-child{margin-top:0}
        .lc-profs{display:flex;flex-direction:column;gap:5px;margin-bottom:8px}
        .lc-pc,.lc-nc{width:100%;text-align:left;background:var(--lc-surf);border:1px solid var(--lc-border);border-radius:10px;padding:7.5px 10px;cursor:pointer;transition:border-color .12s ease,background-color .12s ease}
        .lc-pc.on,.lc-nc.on{background:rgba(167,139,250,.11);border-color:rgba(167,139,250,.42)}
        .lc-pc-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:2px}
        .lc-pc-name{font-size:11px;font-weight:650;color:var(--lc-tx)}
        .lc-pc-tag{font-size:8.5px;font-weight:700;color:#c4b5fd;background:rgba(167,139,250,.14);padding:1px 6px;border-radius:999px}
        .lc-pc-desc{font-size:10px;color:var(--lc-tx2);line-height:1.32}
        .lc-node-reset{width:100%;margin-top:6px;background:var(--lc-surf2);border:1px solid var(--lc-border2);border-radius:10px;color:var(--lc-tx2);font-size:10.5px;font-weight:600;padding:6.5px 10px;cursor:pointer;transition:color .12s ease,background-color .12s ease}
        .lc-node-reset:hover{color:var(--lc-tx);background:rgba(255,255,255,.08)}
        .lc-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;border-bottom:1px solid var(--lc-border)}
        .lc-row:last-child{border-bottom:none}
        .lc-rl{font-size:11.5px;font-weight:600;color:var(--lc-tx);display:block}
        .lc-rs{font-size:10px;color:var(--lc-tx3);display:block}
        .sw{position:relative;width:36px;height:20px;display:inline-block;flex-shrink:0}
        .sw input{opacity:0;width:0;height:0;position:absolute}
        .sl{position:absolute;cursor:pointer;inset:0;background:var(--lc-surf2);border:1px solid var(--lc-border2);border-radius:999px;transition:background-color .14s ease,border-color .14s ease}
        .sl:before{content:'';position:absolute;height:14px;width:14px;left:2px;top:2px;background:#94a3b8;border-radius:50%;transition:transform .14s ease,background-color .14s ease}
        .sw input:checked+.sl{background:rgba(167,139,250,.32);border-color:rgba(167,139,250,.75)}
        .sw input:checked+.sl:before{transform:translate3d(16px,0,0);background:#f4f4f8}
        .lc-elo-wrap{background:var(--lc-surf);border:1px solid var(--lc-border);border-radius:10px;padding:9.5px 10px;margin-bottom:8px}
        .lc-elo-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;gap:8px}
        .lc-elo-label{font-size:11px;font-weight:650;color:var(--lc-tx)}
        .lc-elo-tier{font-size:9.5px;color:#c4b5fd;display:block;font-weight:600}
        #lc-elo-in{width:68px;background:var(--lc-bg);border:1px solid var(--lc-border2);border-radius:8px;color:var(--lc-tx);font-size:12px;font-weight:700;text-align:center;padding:3px 4px;outline:none}
        .lc-elo-presets{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-top:8px}
        .lc-ep{background:var(--lc-bg);border:1px solid var(--lc-border);border-radius:8px;color:var(--lc-tx2);font-size:9.5px;font-weight:650;padding:4px 2px;cursor:pointer;transition:border-color .12s ease,color .12s ease}
        .lc-ep:hover{border-color:rgba(167,139,250,.45);color:var(--lc-tx)}
        input[type=range]{width:100%;height:3px;cursor:pointer;-webkit-appearance:none;appearance:none;background:linear-gradient(to right,#a78bfa 0%,#a78bfa var(--pct,0%),#22242e var(--pct,0%),#22242e 100%);border-radius:999px;outline:none;touch-action:none;display:block}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;border-radius:50%;background:#f4f4f8;border:2px solid #a78bfa;cursor:pointer}
        .lc-slr{padding:7px 0;border-bottom:1px solid var(--lc-border)}
        .lc-slr:last-child{border-bottom:none}
        .lc-slr-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px}
        .lc-slr-lbl{font-size:11px;font-weight:600;color:var(--lc-tx)}
        .lc-slr-val{font-size:11px;font-weight:700;color:#e2e8f0}
        .lc-pace{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;margin-top:7px}
        .lc-pb{background:var(--lc-surf);border:1px solid var(--lc-border);border-radius:9px;color:var(--lc-tx3);font-size:10.5px;font-weight:650;padding:6px 4px;cursor:pointer}
        .lc-pb.on{background:rgba(167,139,250,.15);border-color:rgba(167,139,250,.42);color:var(--lc-tx)}
        .lc-color-card{background:var(--lc-surf);border:1px solid var(--lc-border);border-radius:10px;padding:8.5px 10px;margin-bottom:8px}
        .lc-color-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:7px}
        .lc-color-lbl{font-size:11px;font-weight:650;color:var(--lc-tx)}
        .lc-color-hex{font-size:10px;font-weight:700;color:var(--lc-tx2);font-family:ui-monospace,SFMono-Regular,Menlo,monospace}
        .lc-color-ctl{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
        input[type=color].lc-cpick{width:28px;height:22px;padding:0;border:1px solid var(--lc-border2);border-radius:6px;background:transparent;cursor:pointer}
        .lc-sw{width:18px;height:18px;border-radius:999px;border:1.5px solid rgba(255,255,255,.18);cursor:pointer;padding:0;transition:transform .12s ease,border-color .12s ease}
        .lc-sw.on{transform:scale(1.12);border-color:#ffffff}
        .lc-box{background:var(--lc-surf);border:1px solid var(--lc-border);border-radius:10px;padding:8.5px 10px;font-size:10px;color:var(--lc-tx2);margin-bottom:6px}
        .lc-box-h{font-size:10.5px;font-weight:650;color:var(--lc-tx);margin-bottom:3px}
        .lc-stat{font-size:10.5px;font-weight:700;color:var(--lc-tx)}
        .lc-meta-list{display:flex;flex-direction:column;gap:6px}
        .lc-meta-item{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--lc-border)}
        .lc-meta-item:last-child{border-bottom:none;padding-bottom:0}
        .lc-meta-k{font-size:10px;color:var(--lc-tx3)}
        .lc-meta-v{font-size:10.5px;font-weight:650;color:var(--lc-tx);text-align:right}
        .lc-tg-btn{display:flex;align-items:center;justify-content:center;gap:7px;width:100%;margin-top:6px;padding:8px 10px;border-radius:10px;background:rgba(167,139,250,.16);border:1px solid rgba(167,139,250,.38);color:#ede9fe;font-size:11px;font-weight:650;text-decoration:none;cursor:pointer;box-sizing:border-box;transition:background-color .12s ease,border-color .12s ease}
        .lc-tg-btn:hover{background:rgba(167,139,250,.25);border-color:rgba(167,139,250,.58);color:#ffffff}
        .lc-tg-btn svg{width:14px;height:14px;flex-shrink:0}
        .lc-foot{padding:7.5px 13px;border-top:1px solid var(--lc-border);font-size:9.5px;color:var(--lc-tx3);text-align:center;background:var(--lc-surf)}
      `;
      (document.head || document.documentElement).appendChild(S);

      const pill = document.createElement('div');
      pill.id = 'lc-pill';
      pill.innerHTML = `
        <span class="lc-pill-grip" title="Geser"><svg viewBox="0 0 16 16" fill="currentColor"><circle cx="5.5" cy="3.5" r="1.35"/><circle cx="5.5" cy="8" r="1.35"/><circle cx="5.5" cy="12.5" r="1.35"/><circle cx="10.5" cy="3.5" r="1.35"/><circle cx="10.5" cy="8" r="1.35"/><circle cx="10.5" cy="12.5" r="1.35"/></svg></span>
        <span id="lc-pill-text">Idle</span>
        <div class="lc-pill-collapse">
          <button id="lc-pill-pause" class="lc-pill-btn" type="button" title="Start / Pause"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7,5 19,12 7,19"/></svg></button>
          <span id="lc-pill-dot" title="Status"></span>
          <button id="lc-pill-gear" class="lc-pill-btn" type="button" title="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg></button>
        </div>
      `;
      (document.body || document.documentElement).appendChild(pill);

      const nodeButtonsHtml = Object.entries(NODE_PRESETS).map(([k, np]) => `
        <button type="button" class="lc-nc" data-node="${k}">
          <div class="lc-pc-h"><span class="lc-pc-name">${np.label}</span><span class="lc-pc-tag">${np.tag}</span></div>
          <div class="lc-pc-desc">${np.desc}</div>
        </button>
      `).join('');

      const mySwatches = ['#a78bfa', '#60a5fa', '#c084fc', '#34d399', '#f472b6'];
      const enSwatches = ['#60a5fa', '#f87171', '#fb923c', '#c084fc', '#94a3b8'];

      const panel = document.createElement('div');
      panel.id = 'lc-panel';
      panel.innerHTML = `
        <div class="lc-hd">
          <div class="lc-brand">
            <span class="lc-brand-name">LawChess</span>
            <span class="lc-badge">${EXT_VERSION}</span>
            <span class="lc-badge sub" id="lc-eng-count">INIT</span>
          </div>
          <button id="lc-mini-btn" class="lc-pill-btn" type="button" title="Minimize"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="5" y1="12" x2="19" y2="12"/></svg></button>
        </div>
        <div class="lc-tele">
          <div class="lc-tele-cell"><span class="lc-tele-lbl">Eval</span><span id="lc-eval">—</span></div>
          <div class="lc-tele-cell"><span class="lc-tele-lbl">Depth / Win</span><span id="lc-meta-depth">—</span> · <span id="lc-meta-win">50.0%</span></div>
          <div class="lc-tele-cell"><span class="lc-tele-lbl">Status</span><span id="lc-statusbar">Idle</span></div>
        </div>
        <div class="lc-top-actions">
          <button id="lc-mate-rush-btn" type="button">Mate Rush</button>
          <button id="lc-step-now-btn" type="button">Step Now</button>
        </div>
        <div class="lc-body">
          <nav class="lc-nav">
            <button class="lc-nb on" data-t="engine" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="3"/><path d="M12 2v2m0 16v2m7.07-5.07l-1.41-1.41M4.93 4.93l1.41 1.41M2 12h2m16 0h2"/></svg>Engine</button>
            <button class="lc-nb" data-t="node" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>Node</button>
            <button class="lc-nb" data-t="auto" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><polygon points="5,3 19,12 5,21"/></svg>Auto</button>
            <button class="lc-nb" data-t="sliders" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>Params</button>
            <button class="lc-nb" data-t="about" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="10"/><line x1="12" y1="10" x2="12" y2="16"/><circle cx="12" cy="7" r=".8" fill="currentColor"/></svg>About</button>
          </nav>
          <div class="lc-content">
            <div class="lc-pane on" data-p="engine">
              <div class="lc-row"><div><span class="lc-rl">Engine</span><span class="lc-rs">Dual worker analysis loop</span></div><label class="sw"><input type="checkbox" id="lc-eng"><span class="sl"></span></label></div>
              <div class="lc-row"><div><span class="lc-rl">Auto Start</span><span class="lc-rs">Lanjut jalan otomatis saat load</span></div><label class="sw"><input type="checkbox" id="lc-autostart"><span class="sl"></span></label></div>
              <div class="lc-sec">Profile</div>
              <div class="lc-profs">
                <button type="button" class="lc-pc" data-prof="human"><div class="lc-pc-h"><span class="lc-pc-name">Human Priority</span><span class="lc-pc-tag">SAFE</span></div><div class="lc-pc-desc">Safe mode, natural miss 1–4 sesuai Elo</div></button>
                <button type="button" class="lc-pc" data-prof="stockfish"><div class="lc-pc-h"><span class="lc-pc-name">Stockfish</span><span class="lc-pc-tag">ELO</span></div><div class="lc-pc-desc">Engine murni, ikuti Target Elo 100–10000</div></button>
                <button type="button" class="lc-pc" data-prof="full"><div class="lc-pc-h"><span class="lc-pc-name">Full Mode</span><span class="lc-pc-tag">10000 MAX</span></div><div class="lc-pc-desc">Anti miss, anti blunder, anti draw 10000</div></button>
              </div>
              <div class="lc-sec">Target Elo</div>
              <div class="lc-elo-wrap" id="lc-elo-box">
                <div class="lc-elo-top">
                  <div><span class="lc-elo-label">Kekuatan Engine</span><span class="lc-elo-tier" id="lc-elo-tier">${CFG.elo} · ${getEloTierLabel(CFG.elo)}</span></div>
                  <input type="number" id="lc-elo-in" min="${ELO_MIN}" max="${ELO_MAX}" step="100" value="${CFG.elo}">
                </div>
                <input type="range" id="lc-elo-r" min="${ELO_MIN}" max="${ELO_MAX}" step="100" value="${CFG.elo}">
                <div class="lc-elo-presets">
                  <button type="button" class="lc-ep" data-elo="800">800</button>
                  <button type="button" class="lc-ep" data-elo="2400">2400</button>
                  <button type="button" class="lc-ep" data-elo="5500">5500</button>
                  <button type="button" class="lc-ep" data-elo="10000">10000</button>
                </div>
              </div>
              <div class="lc-row"><div><span class="lc-rl">Alien Gambit</span><span class="lc-rs">6.Nxf7! &amp; serangan terbuka (Putih)</span></div><label class="sw"><input type="checkbox" id="lc-alien"><span class="sl"></span></label></div>
              <div class="lc-row" id="lc-ab-row"><div><span class="lc-rl">Anti Blunder</span><span class="lc-rs">Proteksi keculik &amp; mat paksa</span></div><label class="sw"><input type="checkbox" id="lc-ab"><span class="sl"></span></label></div>
              <div class="lc-row" id="lc-ad-row"><div><span class="lc-rl">Anti Draw</span><span class="lc-rs">Hindari repetition &amp; remis saat unggul</span></div><label class="sw"><input type="checkbox" id="lc-ad"><span class="sl"></span></label></div>
              <div class="lc-row"><div><span class="lc-rl">Analisis Musuh</span><span class="lc-rs">Worker ke-2 paralel rencana lawan</span></div><label class="sw"><input type="checkbox" id="lc-en"><span class="sl"></span></label></div>
              <div class="lc-slr" id="lc-miss-wrap">
                <div class="lc-slr-top"><span class="lc-slr-lbl">Miss Level</span><span class="lc-slr-val" id="lc-mlv">M${CFG.missLevel}</span></div>
                <input type="range" id="lc-ml" min="1" max="4" step="1" value="${CFG.missLevel}">
              </div>
            </div>
            <div class="lc-pane" data-p="node">
              <div class="lc-sec">Engine Node Presets</div>
              <div class="lc-box"><div class="lc-box-h">Mode Aktif</div><span class="lc-stat" id="lc-node-active-lbl">Standard Mode</span></div>
              <div class="lc-profs">${nodeButtonsHtml}</div>
              <button type="button" class="lc-node-reset" id="lc-node-clear">Kembali ke Mode Standar</button>
            </div>
            <div class="lc-pane" data-p="auto">
              <div class="lc-row"><div><span class="lc-rl">Auto Move</span><span class="lc-rs">Tap otomatis saat giliran kamu</span></div><label class="sw"><input type="checkbox" id="lc-am"><span class="sl"></span></label></div>
              <div class="lc-sec">Kecepatan</div>
              <div class="lc-pace">
                <button class="lc-pb" data-p="fast" type="button">Fast</button>
                <button class="lc-pb on" data-p="medium" type="button">Medium</button>
                <button class="lc-pb" data-p="human" type="button">Human</button>
              </div>
              <div style="margin-top:9px">
                <div class="lc-box"><span class="lc-box-h">Range aktif</span><div><span class="lc-stat" id="lc-pi">${PACE.medium.min}–${PACE.medium.max}ms</span></div></div>
                <div class="lc-box"><span class="lc-box-h">Batas sistem</span><div><span class="lc-stat">${SAFE_MIN}–${SAFE_MAX}ms</span> · Cooldown <span class="lc-stat">${COOLDOWN}ms</span></div></div>
              </div>
            </div>
            <div class="lc-pane" data-p="sliders">
              <div class="lc-sec">Warna Kotak</div>
              <div class="lc-color-card">
                <div class="lc-color-hd"><span class="lc-color-lbl">Kotak Kamu (Best)</span><span class="lc-color-hex" id="lc-my-color-hex">${CFG.myColorHex.toUpperCase()}</span></div>
                <div class="lc-color-ctl">
                  <input type="color" class="lc-cpick" id="lc-my-color" value="${CFG.myColorHex}">
                  ${mySwatches.map(col => `<button type="button" class="lc-sw lc-swatch-my" data-col="${col}" style="background:${col}" title="${col}"></button>`).join('')}
                </div>
              </div>
              <div class="lc-color-card">
                <div class="lc-color-hd"><span class="lc-color-lbl">Kotak Musuh (Opp)</span><span class="lc-color-hex" id="lc-en-color-hex">${CFG.enemyColorHex.toUpperCase()}</span></div>
                <div class="lc-color-ctl">
                  <input type="color" class="lc-cpick" id="lc-en-color" value="${CFG.enemyColorHex}">
                  ${enSwatches.map(col => `<button type="button" class="lc-sw lc-swatch-en" data-col="${col}" style="background:${col}" title="${col}"></button>`).join('')}
                </div>
              </div>
              <div class="lc-sec">Delay Manual</div>
              <div class="lc-slr"><div class="lc-slr-top"><span class="lc-slr-lbl">Min</span><span class="lc-slr-val" id="lc-mnv">${CFG.delayMin}ms</span></div><input type="range" id="lc-mn" min="${SAFE_MIN}" max="${SAFE_MAX}" step="100" value="${CFG.delayMin}"></div>
              <div class="lc-slr"><div class="lc-slr-top"><span class="lc-slr-lbl">Max</span><span class="lc-slr-val" id="lc-mxv">${CFG.delayMax}ms</span></div><input type="range" id="lc-mx" min="${SAFE_MIN}" max="${SAFE_MAX}" step="100" value="${CFG.delayMax}"></div>
              <div class="lc-box" style="margin-top:7px">Range: <span class="lc-stat" id="lc-ri">${CFG.delayMin}–${CFG.delayMax}ms</span></div>
              <div class="lc-sec">Engine Params</div>
              <div class="lc-slr"><div class="lc-slr-top"><span class="lc-slr-lbl">Depth</span><span class="lc-slr-val" id="lc-dv">${CFG.depth}</span></div><input type="range" id="lc-d" min="5" max="20" value="${CFG.depth}"></div>
              <div class="lc-slr"><div class="lc-slr-top"><span class="lc-slr-lbl">Movetime</span><span class="lc-slr-val" id="lc-mtv">${CFG.movetime}ms</span></div><input type="range" id="lc-mt" min="250" max="1500" step="50" value="${CFG.movetime}"></div>
              <div class="lc-slr"><div class="lc-slr-top"><span class="lc-slr-lbl">MultiPV</span><span class="lc-slr-val" id="lc-pv">${CFG.multiPV}</span></div><input type="range" id="lc-pvr" min="1" max="5" value="${CFG.multiPV}"></div>
            </div>
            <div class="lc-pane" data-p="about">
              <div class="lc-sec">Extension About</div>
              <div class="lc-box">
                <div class="lc-meta-list">
                  <div class="lc-meta-item"><span class="lc-meta-k">Extension</span><span class="lc-meta-v">LawChess</span></div>
                  <div class="lc-meta-item"><span class="lc-meta-k">Version</span><span class="lc-meta-v">${EXT_VERSION}</span></div>
                  <div class="lc-meta-item"><span class="lc-meta-k">Rilis</span><span class="lc-meta-v">${RELEASE_DATE}</span></div>
                  <div class="lc-meta-item"><span class="lc-meta-k">Developer</span><span class="lc-meta-v">${DEV_NAME}</span></div>
                </div>
              </div>
              <div class="lc-sec">Kontak &amp; Support</div>
              <div class="lc-box">
                <div class="lc-box-h">Telegram Official</div>
                <div>Info update, lisensi, dan bantuan langsung ke developer.</div>
                <a class="lc-tg-btn" href="${TG_URL}" target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M21.5 3.6a1.1 1.1 0 0 0-1.15-.18L2.78 10.64a1.1 1.1 0 0 0 .06 2.07l4.43 1.44 1.72 5.46a1.1 1.1 0 0 0 1.88.43l2.66-2.85 4.82 3.55a1.1 1.1 0 0 0 1.73-.67L22 4.72a1.1 1.1 0 0 0-.5-1.12zm-3.68 3.54-7.95 7.21-.31 3.22-1.22-3.88 9.48-6.55z"/></svg>
                  <span>Buka Telegram (@nfleep)</span>
                </a>
              </div>
              <div class="lc-sec">Storage &amp; Posisi UI</div>
              <div class="lc-box">
                <button type="button" class="lc-node-reset" id="lc-reset-ui-btn" style="margin-top:0">Reset Posisi Pill &amp; Panel</button>
                <button type="button" class="lc-node-reset" id="lc-clear-storage-btn">Hapus Cache localStorage</button>
              </div>
            </div>
          </div>
        </div>
        <div class="lc-foot">LawChess ${EXT_VERSION} · ${DEV_NAME}</div>
      `;
      (document.body || document.documentElement).appendChild(panel);

      if (savedUiPos.pill && savedUiPos.pill.left && savedUiPos.pill.top) {
        pill.style.left = savedUiPos.pill.left;
        pill.style.top = savedUiPos.pill.top;
        pill.style.right = 'auto';
        pill.style.bottom = 'auto';
        pill.style.transform = 'translate3d(0,0,0)';
      }
      if (savedUiPos.panel && savedUiPos.panel.left && savedUiPos.panel.top) {
        panel.style.left = savedUiPos.panel.left;
        panel.style.top = savedUiPos.panel.top;
        panel.style.right = 'auto';
        panel.style.bottom = 'auto';
        panel.style.transform = 'translate3d(0,0,0)';
      }

      makeDraggable(pill, pill.querySelector('.lc-pill-grip'));

      const openPanel = () => {
        pill.classList.remove('mini');
        panel.classList.add('on');
        clampFloatingToViewport(pill);
        clampFloatingToViewport(panel);
      };

      document.getElementById('lc-pill-text').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        if (panel.classList.contains('on')) panel.classList.remove('on');
        else openPanel();
      });

      document.getElementById('lc-pill-pause').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const engEl = document.getElementById('lc-eng');
        if (running) { pauseLoopKeepRush(true); if (engEl) engEl.checked = false; }
        else { startLoop(true); if (engEl) engEl.checked = true; }
      });

      document.getElementById('lc-pill-gear').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        pill.classList.remove('mini');
        panel.classList.toggle('on');
        if (panel.classList.contains('on')) {
          clampFloatingToViewport(pill);
          clampFloatingToViewport(panel);
        }
      });

      document.getElementById('lc-mini-btn').addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        panel.classList.remove('on');
        pill.classList.add('mini');
        clampFloatingToViewport(pill);
      });

      document.getElementById('lc-step-now-btn')?.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        stepNow();
      });

      document.getElementById('lc-reset-ui-btn')?.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        resetFloatingPositions();
      });

      document.getElementById('lc-clear-storage-btn')?.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        clearSavedStorage();
      });

      document.querySelectorAll('.lc-nb').forEach(b => {
        b.onclick = () => {
          CFG.activeTab = b.dataset.t;
          saveState();
          syncActiveTabUI();
        };
      });

      document.getElementById('lc-mate-rush-btn').onclick = () => toggleMateRush();
      document.querySelectorAll('.lc-pc').forEach(c => { c.onclick = () => applyProfile(c.dataset.prof); });
      document.querySelectorAll('.lc-nc').forEach(c => { c.onclick = () => applyNodePreset(c.dataset.node); });
      document.getElementById('lc-node-clear').onclick = () => applyNodePreset(null);
      document.getElementById('lc-eng').onchange = e => {
        if (e.target.checked) startLoop(true);
        else pauseLoopKeepRush(true);
      };
      sw('lc-autostart', 'autoStartEngine');

      sw('lc-alien', 'alienGambit', (v) => {
        syncNodeUI();
        showToast(v ? 'Alien Gambit aktif (Putih)' : 'Alien Gambit nonaktif', v ? 'best' : 'info', 1500);
        if (running) {
          lastBoardHash = '';
          scheduledBoardHash = '';
          bResult = null;
          tick();
        }
      });

      const myColorPick = document.getElementById('lc-my-color');
      const enColorPick = document.getElementById('lc-en-color');
      if (myColorPick) myColorPick.addEventListener('input', e => setColorValue('my', e.target.value));
      if (enColorPick) enColorPick.addEventListener('input', e => setColorValue('en', e.target.value));
      document.querySelectorAll('.lc-swatch-my').forEach(btn => {
        btn.onclick = () => setColorValue('my', btn.dataset.col);
      });
      document.querySelectorAll('.lc-swatch-en').forEach(btn => {
        btn.onclick = () => setColorValue('en', btn.dataset.col);
      });

      const setEloValue = (val, commitInput = true) => {
        CFG.elo = clampElo(val);
        saveState();
        syncEloUI(commitInput);
        applyEloToEngine();
        if (running) {
          lastBoardHash = '';
          scheduledBoardHash = '';
          bResult = null;
          tick();
        }
      };

      const eloSlider = document.getElementById('lc-elo-r'), eloInput = document.getElementById('lc-elo-in');
      if (eloSlider) eloSlider.oninput = e => setEloValue(e.target.value, true);
      if (eloInput) {
        eloInput.oninput = e => {
          const r = parseInt(e.target.value, 10);
          if (!isNaN(r)) { CFG.elo = clampElo(r); saveState(); syncEloUI(false); }
        };
        eloInput.onchange = e => setEloValue(e.target.value, true);
        eloInput.onblur = e => setEloValue(e.target.value, true);
      }

      document.querySelectorAll('.lc-ep').forEach(btn => { btn.onclick = () => setEloValue(btn.dataset.elo, true); });

      const mlEl = document.getElementById('lc-ml'), mlvEl = document.getElementById('lc-mlv');
      if (mlEl) {
        mlEl.value = String(CFG.missLevel);
        if (mlvEl) mlvEl.textContent = 'M' + CFG.missLevel;
        mlEl.oninput = e => { CFG.missLevel = parseInt(e.target.value, 10); if (mlvEl) mlvEl.textContent = 'M' + CFG.missLevel; saveState(); };
      }

      sw('lc-ab', 'antiBlunder', () => {
        if (CFG.profile === 'full') {
          CFG.antiBlunder = true;
          const el = document.getElementById('lc-ab');
          if (el) el.checked = true;
        }
        if (running) {
          lastBoardHash = '';
          scheduledBoardHash = '';
          bResult = null;
          tick();
        }
      });

      sw('lc-ad', 'antiDraw', () => {
        if (CFG.profile === 'full' || mateRushActive) {
          CFG.antiDraw = true;
          const el = document.getElementById('lc-ad');
          if (el) el.checked = true;
        }
        if (running) {
          lastBoardHash = '';
          scheduledBoardHash = '';
          bResult = null;
          tick();
        }
      });

      sw('lc-en', 'showEnemy', v => {
        if (!v) {
          clearTimeout(enemyWatchdog);
          clearArrows('enemy');
          lastEnemyBoardKey = '';
          enemyAnalyzedForBoard = '';
        } else if (running) {
          lastEnemyBoardKey = '';
          enemyAnalyzedForBoard = '';
          const cf = getFen();
          if (cf) askEnemy(cf);
        }
      });

      sw('lc-am', 'autoMove', v => {
        if (!v) {
          clearTimeout(moveTmr);
          clearTimeout(retryTmr);
          clearPromoTimers();
          autoMovePending = false;
          scheduledBoardHash = '';
        } else if (running && isMyTurn(getFen())) {
          autoMovePending = false;
          scheduledBoardHash = '';
          lastMovedBoard = '';
          if (bResult && isMyTurn(bResult.fen)) scheduleAutoMove(bResult.mv, getFen(), '', bResult.info);
          else { lastBoardHash = ''; tick(); }
        }
      });

      sl('lc-d', 'lc-dv', '', 'depth');
      sl('lc-mt', 'lc-mtv', 'ms', 'movetime');
      sl('lc-pvr', 'lc-pv', '', 'multiPV');

      ['lc-mn', 'lc-mx'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;
        const key = id === 'lc-mn' ? 'delayMin' : 'delayMax';
        el.oninput = e => { CFG[key] = parseInt(e.target.value, 10); saveState(); syncDelays(); syncPace(); };
      });

      document.querySelectorAll('.lc-pb').forEach(b => { b.onclick = () => applyPace(b.dataset.p); });
      document.querySelectorAll('input[type=range]').forEach(r => {
        const upd = () => r.style.setProperty('--pct', (((r.value - r.min) / (r.max - r.min)) * 100) + '%');
        r.addEventListener('input', upd);
        upd();
      });

      addWinListener('beforeunload', () => saveState());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) saveState();
      });

      syncProfileUI();
      clampFloatingToViewport(pill);

      if (CFG.autoStartEngine) {
        const engEl = document.getElementById('lc-eng');
        if (engEl) engEl.checked = true;
        startLoop(false);
      }
    } catch (e) {}
  }

  window.__lawchess_cleanup = function () {
    fullCleanupReset();
    clearTimeout(reinitMainTmr);
    clearTimeout(reinitSecTmr);
    if (boardResizeObs) { try { boardResizeObs.disconnect(); } catch (e) {} boardResizeObs = null; }
    if (boardMutObs) { try { boardMutObs.disconnect(); } catch (e) {} boardMutObs = null; }
    observedBoardEl = null;
    while (boundWindowListeners.length) {
      const [type, fn, opts] = boundWindowListeners.pop();
      try { window.removeEventListener(type, fn, opts); } catch (e) {}
    }
    try { if (engMain && typeof engMain.terminate === 'function') engMain.terminate(); } catch (e) {}
    try { if (engSec && engSec !== engMain && typeof engSec.terminate === 'function') engSec.terminate(); } catch (e) {}
    engMain = null;
    engSec = null;
    ['lc-pill', 'lc-panel', 'lc-style', 'lc-hl-style', 'lc-toast-container'].forEach((id) => {
      document.getElementById(id)?.remove();
    });
    document.querySelectorAll('.lc-hl-layer').forEach((el) => el.remove());
  };

  function log(m) { try { console.log('[LC]', m); } catch (e) {} }

  function init() {
    buildUI();
    initEngines().catch(() => {});
    log('Ready LawChess v16.2 — Anti-Draw + Locked Mode/Node + 10000 Tactical');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
