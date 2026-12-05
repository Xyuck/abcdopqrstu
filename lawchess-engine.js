// ═══════════════════════════════════════════════════════════════════════════════
// lawchess-engine.js  –  LawChess Engine 1.0
//
// Primary  : Stockfish 16 WASM  (~3600 ELO, Magnus+ level)
// Fallback : abcdengine-ultra 4.0 (~2200 ELO, pure JS built-in)
//
// Drop-in UCI replacement for abcdengine.js
// Usage: const worker = new Worker("lawchess-engine.js");
// ═══════════════════════════════════════════════════════════════════════════════
"use strict";

const SF_SOURCES = [
  "https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-nnue-16-single.js",
  "https://cdn.jsdelivr.net/npm/stockfish@16.0.0/src/stockfish-16-single.js",
  "https://cdn.jsdelivr.net/npm/stockfish.wasm@0.6.0/stockfish.js",
  "https://cdn.jsdelivr.net/npm/stockfish@15.0.0/src/stockfish.js",
];

const CONFIG = {
  skillLevel: 20, limitStrength: false, elo: 3200,
  style: "god", gambitMode: false, rushMate: true,
  multiPV: 1, contempt: 20,
};
const STYLE_TO_SKILL = { noob:0, normal:5, human:8, pro:12, athlete:15, hacker:18, god:20 };

let sf = null, sfReady = false, initDone = false, useFallback = false;
const cmdQueue = [];

function cpToWinPct(cp) {
  return Math.max(1, Math.min(99, Math.round(50 + 50*(2/Math.PI)*Math.atan(cp/350))));
}

function handleSfOut(msg) {
  const line = typeof msg === "object" && msg.data ? msg.data : String(msg);
  if (line === "uciok" || line.startsWith("id ") || line.startsWith("option ")) return;
  if (line === "readyok") {
    if (!initDone) {
      initDone = true; sfReady = true;
      postMessage("readyok");
      cmdQueue.forEach(c => routeCmd(c)); cmdQueue.length = 0;
    } else postMessage("readyok");
    return;
  }
  if (line.startsWith("info") && !line.includes("string winpct")) {
    const m = line.match(/score\s+cp\s+(-?\d+)/);
    postMessage(m ? line + ` string winpct=${cpToWinPct(parseInt(m[1]))}` : line);
    return;
  }
  if (line.startsWith("info") || line.startsWith("bestmove")) { postMessage(line); return; }
}

function sfSend(cmd) {
  if (!sf) return;
  if (typeof sf.postMessage === "function") sf.postMessage(cmd);
  else if (typeof sf === "function") sf(cmd);
}

function applyConfigToSf() {
  const skill = STYLE_TO_SKILL[CONFIG.style] ?? CONFIG.skillLevel;
  sfSend(`setoption name Skill Level value ${skill}`);
  sfSend(`setoption name UCI_LimitStrength value ${CONFIG.limitStrength}`);
  if (CONFIG.limitStrength) sfSend(`setoption name UCI_Elo value ${CONFIG.elo}`);
  sfSend(`setoption name MultiPV value ${CONFIG.multiPV}`);
  sfSend(`setoption name Contempt value ${CONFIG.contempt}`);
}

function wireSf() {
  if (!sf) { activateFallback(); return; }
  const listen = handleSfOut;
  if (typeof sf.addMessageListener === "function") sf.addMessageListener(listen);
  else sf.onmessage = listen;
  sf.onerror = () => { if (!initDone) activateFallback(); };
  sfSend("uci");
  sfSend("setoption name Threads value 1");
  sfSend("setoption name Hash value 128");
  applyConfigToSf();
  sfSend("isready");
}

function loadStockfish(idx) {
  if (idx >= SF_SOURCES.length) { activateFallback(); return; }
  try { importScripts(SF_SOURCES[idx]); } catch(e) { loadStockfish(idx+1); return; }
  const F = (typeof Stockfish!=="undefined"&&Stockfish)||(typeof STOCKFISH!=="undefined"&&STOCKFISH)||(typeof stockfish!=="undefined"&&stockfish)||null;
  if (!F) { loadStockfish(idx+1); return; }
  try {
    sf = typeof F === "function" ? F() : F;
    if (sf && typeof sf.then === "function") sf.then(inst => { sf = inst; wireSf(); }).catch(() => loadStockfish(idx+1));
    else wireSf();
  } catch(e) { loadStockfish(idx+1); }
}

function updateConfig(line) {
  const nm = line.match(/name\s+(.+?)(?:\s+value\s+(.+))?$/i);
  if (!nm) return;
  const n = nm[1].trim().toLowerCase(), v = (nm[2]||"").trim();
  if (n==="skill level")           CONFIG.skillLevel    = Math.max(0,Math.min(20,parseInt(v)||20));
  else if(n==="uci_limitstrength") CONFIG.limitStrength = v.toLowerCase()==="true";
  else if(n==="uci_elo")           CONFIG.elo           = parseInt(v)||3200;
  else if(n==="style")             CONFIG.style         = v.toLowerCase();
  else if(n==="gambitmode")        CONFIG.gambitMode    = v.toLowerCase()==="true";
  else if(n==="rushmate")          CONFIG.rushMate      = v.toLowerCase()!=="false";
  else if(n==="multipv")           CONFIG.multiPV       = Math.max(1,Math.min(5,parseInt(v)||1));
  else if(n==="contempt")          CONFIG.contempt      = parseInt(v)||20;
}

function routeCmd(line) {
  if (!line) return;
  if (line === "isready")    { if (sfReady) postMessage("readyok"); else sfSend("isready"); return; }
  if (line === "ucinewgame") { sfSend("ucinewgame"); sfSend("isready"); return; }
  if (line === "stop")       { sfSend("stop"); return; }
  if (line.startsWith("setoption")) { updateConfig(line); applyConfigToSf(); return; }
  if (line.startsWith("position"))  { sfSend(line); return; }
  if (line.startsWith("go")) {
    if (CONFIG.gambitMode) sfSend("setoption name Contempt value 50");
    sfSend(line); return;
  }
  sfSend(line);
}

function sendUciInfo() {
  const name = useFallback ? "LawChess Engine 1.0 (built-in ~2200)" : "LawChess Engine 1.0 (Stockfish 16 ~3600)";
  postMessage(`id name ${name}`);
  postMessage("id author Xyuck / LawChess");
  postMessage("option name Skill Level type spin default 20 min 0 max 20");
  postMessage("option name UCI_LimitStrength type check default false");
  postMessage("option name UCI_Elo type spin default 3200 min 400 max 3200");
  postMessage("option name Style type combo default god var noob var normal var human var pro var athlete var hacker var god");
  postMessage("option name GambitMode type check default false");
  postMessage("option name RushMate type check default true");
  postMessage("option name MultiPV type spin default 1 min 1 max 5");
  postMessage("uciok");
}

self.onmessage = function(e) {
  const line = String(e.data||"").trim();
  if (!line) return;
  if (line === "uci") { sendUciInfo(); return; }
  if (useFallback)    { fallbackOnMessage(line); return; }
  if (!initDone)      { cmdQueue.push(line); return; }
  routeCmd(line);
};

// boot deferred — see end of file

// ════════════════════════════════════════════════════════════════════════════════
// FALLBACK: abcdengine-ultra 4.0 (runs when Stockfish WASM is unavailable)
// ════════════════════════════════════════════════════════════════════════════════

function activateFallback() {
  useFallback = true; initDone = true;
  postMessage("info string Stockfish WASM unavailable — using built-in engine (~2200 ELO)");
  fallbackInit();
  sfReady = true;
  postMessage("readyok");
  cmdQueue.forEach(c => fallbackOnMessage(c)); cmdQueue.length = 0;
}

// abcdengine.js - Maximum-Effort Pure JS UCI Chess Engine for LawChess
"use strict";

const ENGINE_NAME = "abcdengine-ultra 4.0";
const ENGINE_AUTHOR = "Xyuck / LawChess";

const EMPTY = 0;
const WP = 1, WN = 2, WB = 3, WR = 4, WQ = 5, WK = 6;
const BP = 9, BN = 10, BB = 11, BR = 12, BQ = 13, BK = 14;

const PIECE_CHARS = {
  P: WP, N: WN, B: WB, R: WR, Q: WQ, K: WK,
  p: BP, n: BN, b: BB, r: BR, q: BQ, k: BK
};
const CHAR_FROM_PIECE = [
  "", "P", "N", "B", "R", "Q", "K", "", "",
  "p", "n", "b", "r", "q", "k"
];

const SEE_VAL  = [0, 100, 320, 335, 500, 975, 20000, 0, 0, 100, 320, 335, 500, 975, 20000];
const MG_VAL   = [0,  82, 337, 365, 477,1025, 20000, 0, 0,  82, 337, 365, 477,1025, 20000];
const EG_VAL   = [0,  94, 281, 297, 512, 936, 20000, 0, 0,  94, 281, 297, 512, 936, 20000];
const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0, 0, 0, 0, 1, 1, 2, 4, 0];

// ── PST tables (same trusted values) ──────────────────────────────────────────
const MG_PAWN = [
   0,   0,   0,   0,   0,   0,   0,   0,
  98, 134,  61,  95,  68, 126,  34, -11,
  -6,   7,  26,  31,  65,  56,  25, -20,
 -14,  13,   6,  21,  23,  12,  17, -23,
 -27,  -2,  -5,  12,  17,   6,  10, -25,
 -26,  -4,  -4, -10,   3,   3,  33, -12,
 -35,  -1, -20, -23, -15,  24,  38, -22,
   0,   0,   0,   0,   0,   0,   0,   0
];
const EG_PAWN = [
   0,   0,   0,   0,   0,   0,   0,   0,
 178, 173, 158, 134, 147, 132, 165, 187,
  94, 100,  85,  67,  56,  53,  82,  84,
  32,  24,  13,   5,  -2,   4,  17,  17,
  13,   9,  -3,  -7,  -7,  -8,   3,  -1,
   4,   7,  -6,   1,   0,  -5,  -1,  -8,
  13,   8,   8,  10,  13,   0,   2,  -7,
   0,   0,   0,   0,   0,   0,   0,   0
];
const MG_KNIGHT = [
 -167, -89, -34, -49,  61, -97, -15, -107,
  -73, -41,  72,  36,  23,  62,   7,  -17,
  -47,  60,  37,  65,  84, 129,  73,   44,
   -9,  17,  19,  53,  37,  69,  18,   22,
  -13,   4,  16,  13,  28,  19,  21,   -8,
  -23,  -9,  12,  10,  19,  17,  25,  -16,
  -29, -53, -12,  -3,  -1,  18, -14,  -19,
 -105, -21, -58, -33, -17, -28, -19,  -23
];
const EG_KNIGHT = [
  -58, -38, -13, -28, -31, -27, -63, -99,
  -25,  -8, -25,  -2,  -9, -25, -24, -52,
  -24, -20,  10,   9,  -1,  -9, -19, -41,
  -17,   3,  22,  22,  22,  11,   8, -18,
  -18,  -6,  16,  25,  16,  17,   4, -18,
  -23,  -3,  -1,  15,  10,  -3, -20, -22,
  -42, -20, -10,  -5,  -2, -20, -23, -44,
  -29, -51, -23, -15, -22, -18, -50, -64
];
const MG_BISHOP = [
  -29,   4, -82, -37, -25, -42,   7,  -8,
  -26,  16, -18, -13,  30,  59,  18, -47,
  -16,  37,  43,  40,  35,  50,  37,  -2,
   -4,   5,  19,  50,  37,  37,   7,  -2,
   -6,  13,  13,  26,  34,  12,  10,   4,
    0,  15,  15,  15,  14,  27,  18,  10,
    4,  15,  16,   0,   7,  21,  33,   1,
  -33,  -3, -14, -21, -13, -12, -39, -21
];
const EG_BISHOP = [
  -14, -21, -11,  -8,  -7,  -9, -17, -24,
   -8,  -4,   7, -12,  -3, -13,  -4, -14,
    2,  -8,   0,  -1,  -2,   6,   0,   4,
   -3,   9,  12,   9,  14,  10,   3,   2,
   -6,   3,  13,  19,   7,  10,  -3,  -9,
  -12,  -3,   8,  10,  13,   3,  -7, -15,
  -14, -18,  -7,  -1,   4,  -9, -15, -27,
  -23,  -9, -23,  -5,  -9, -16,  -5, -17
];
const MG_ROOK = [
   32,  42,  32,  51,  63,   9,  31,  43,
   27,  32,  58,  62,  80,  67,  26,  44,
   -5,  19,  26,  36,  17,  45,  61,  16,
  -24, -11,   7,  26,  24,  35,  -8, -20,
  -36, -26, -12,  -1,   9,  -7,   6, -23,
  -45, -25, -16, -17,   3,   0,  -5, -33,
  -44, -16, -20,  -9,  -1,  11,  -6, -71,
  -19, -13,   1,  17,  16,   7, -37, -26
];
const EG_ROOK = [
   13,  10,  18,  15,  12,  12,   8,   5,
   11,  13,  13,  11,  -3,   3,   8,   3,
    7,   7,   7,   5,   4,  -3,  -5,  -3,
    4,   3,  13,   1,   2,   1,  -1,   2,
    3,   5,   8,   4,  -5,  -6,  -8, -11,
   -4,   0,  -5,  -1,  -7, -12,  -8, -16,
   -6,  -6,   0,   2,  -9,  -9, -11,  -3,
   -9,   2,   3,  -1,  -5, -13,   4, -20
];
const MG_QUEEN = [
  -28,   0,  29,  12,  59,  44,  43,  45,
  -24, -39,  -5,   1, -16,  57,  28,  54,
  -13, -17,   7,   8,  29,  56,  47,  57,
  -27, -27, -16, -16,  -1,  17,  -2,   1,
   -9, -26,  -9, -10,  -2,  -4,   3,  -3,
  -14,   2, -11,  -2,  -5,   2,  14,   5,
  -35,  -8,  11,   2,   8,  15,  -3,   1,
   -1, -18,  -9,  10, -15, -25, -31, -50
];
const EG_QUEEN = [
   -9,  22,  22,  27,  27,  19,  10,  20,
  -17,  20,  32,  41,  58,  25,  30,   0,
  -20,   6,   9,  49,  47,  35,  19,   9,
    3,  22,  24,  45,  57,  40,  57,  36,
  -18,  28,  19,  47,  31,  34,  39,  23,
  -16, -27,  15,   6,   9,  17,  10,   5,
  -22, -23, -30, -16, -16, -23, -36, -32,
  -33, -28, -22, -43,  -5, -32, -20, -41
];
const MG_KING = [
  -65,  23,  16, -15, -56, -34,   2,  13,
   29,  -1, -20,  -7,  -8,  -4, -38, -29,
   -9,  24,   2, -16, -20,   6,  22, -22,
  -17, -20, -12, -27, -30, -25, -14, -36,
  -49,  -1, -27, -39, -46, -44, -33, -51,
  -14, -14, -22, -46, -44, -30, -15, -27,
    1,   7,  -8, -64, -43, -16,   9,   8,
  -15,  36,  12, -54,   8, -28,  24,  14
];
const EG_KING = [
  -74, -35, -18, -18, -11,  15,   4, -17,
  -12,  17,  14,  17,  17,  38,  23,  11,
   10,  17,  23,  15,  20,  45,  44,  13,
   -8,  22,  24,  27,  26,  33,  26,   3,
  -18,  -4,  21,  24,  27,  23,   9, -11,
  -19,  -3,  11,  21,  23,  16,   7,  -9,
  -27, -11,   4,  13,  14,   4,  -5, -17,
  -53, -34, -21, -11, -28, -14, -24, -43
];

const MG_PST = [null, MG_PAWN, MG_KNIGHT, MG_BISHOP, MG_ROOK, MG_QUEEN, MG_KING];
const EG_PST = [null, EG_PAWN, EG_KNIGHT, EG_BISHOP, EG_ROOK, EG_QUEEN, EG_KING];

// ── Zobrist Keys ──────────────────────────────────────────────────────────────
const ZOBRIST_PIECE  = new Uint32Array(16 * 64 * 2);
const ZOBRIST_CASTLE = new Uint32Array(16 * 2);
const ZOBRIST_EP     = new Uint32Array(65 * 2);
const ZOBRIST_SIDE   = new Uint32Array(2);

(function initZobrist() {
  let seed = 0x9E3779B9;
  const rand32 = () => {
    seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
    return seed >>> 0;
  };
  for (let i = 0; i < ZOBRIST_PIECE.length;  i++) ZOBRIST_PIECE[i]  = rand32();
  for (let i = 0; i < ZOBRIST_CASTLE.length; i++) ZOBRIST_CASTLE[i] = rand32();
  for (let i = 0; i < ZOBRIST_EP.length;     i++) ZOBRIST_EP[i]     = rand32();
  ZOBRIST_SIDE[0] = rand32(); ZOBRIST_SIDE[1] = rand32();
})();

// ── Transposition Table (2^22 ≈ 4M entries) ──────────────────────────────────
const TT_SIZE  = 1 << 22;
const TT_MASK  = TT_SIZE - 1;
const TT_EXACT = 1, TT_ALPHA = 2, TT_BETA = 3;
const ttKeyHi  = new Uint32Array(TT_SIZE);
const ttKeyLo  = new Uint32Array(TT_SIZE);
const ttDepth  = new Int8Array(TT_SIZE);
const ttFlag   = new Uint8Array(TT_SIZE);
const ttScore  = new Int32Array(TT_SIZE);
const ttMove   = new Int32Array(TT_SIZE);
const ttAge    = new Uint8Array(TT_SIZE);  // ← NEW: for aging
let   currentAge = 0;

// ── Opening Book ──────────────────────────────────────────────────────────────
const OPENING_BOOK = {
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w": {
    normal: ["e2e4","d2d4","g1f3","c2c4"], gambit: ["e2e4","d2d4","f2f4"]
  },
  "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b": {
    normal: ["c7c5","e7e5","c7c6","e7e6"], gambit: ["e7e5","c7c5","d7d5"]
  },
  "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w": {
    normal: ["g1f3","f1c4","f1b5","b1c3"], gambit: ["f2f4","g1f3","b1c3"]
  },
  "rnbqkbnr/pppp1ppp/8/4p3/4PP2/8/PPPP2PP/RNBQKBNR b": {
    normal: ["e5f4","d7d5","f8c5"], gambit: ["e5f4","d7d5"]
  },
  "r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w": {
    normal: ["f1b5","f1c4","d2d4"], gambit: ["f1c4","d2d4"]
  },
  "r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w": {
    normal: ["d2d3","b1c3","c2c3"], gambit: ["b2b4","d2d4"]
  },
  "rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR w": {
    normal: ["g1f3","b1c3","c2c3"], gambit: ["d2d4","g1f3"]
  },
  "rnbqkbnr/pp1ppppp/2p5/8/4P3/8/PPPP1PPP/RNBQKBNR w": {
    normal: ["d2d4","b1c3"], gambit: ["d2d4"]
  },
  "rnbqkbnr/pp2pppp/2p5/3p4/3PP3/8/PPP2PPP/RNBQKBNR w": {
    normal: ["b1c3","e4d5","e4e5"], gambit: ["b1c3"]
  },
  "rnbqkb1r/pp2pppp/2p2n2/8/3PN3/8/PPP2PPP/R1BQKBNR w": {
    normal: ["e4f6","e4g3"], gambit: ["e4g5"]
  },
  "rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w": {
    normal: ["c2c4","g1f3","c1f4"], gambit: ["c2c4","e2e4"]
  }
};

// ── Engine Config ─────────────────────────────────────────────────────────────

// ── Board State ───────────────────────────────────────────────────────────────
const board    = new Uint8Array(64);
let turn       = 0;
let castle     = 0;
let epSq       = -1;
let halfMove   = 0;
let hashHi     = 0;
let hashLo     = 0;

const MAX_PLY  = 128;
const killer1  = new Int32Array(MAX_PLY);
const killer2  = new Int32Array(MAX_PLY);
// History indexed by [piece][to], capped to prevent overflow
const historyTable  = new Int32Array(16 * 64);
const counterMove   = new Int32Array(16 * 64);
// Continuation history [prevPiece*64+prevTo][piece*64+to]
const contHistory   = new Int32Array(16 * 64 * 16 * 64); // too big - use compact version
// Compact continuation: [prevPT][curPT] where PT = piece*64+to → 16384 entries, 2-ply
const contHist1     = new Int32Array(16 * 64);  // indexed by movePT of current
const contHist2     = new Int32Array(16 * 64);  // indexed by movePT from 2 plies back

const posHistoryHi  = new Uint32Array(1024);
const posHistoryLo  = new Uint32Array(1024);
let   posHistoryLen = 0;

let nodes         = 0;
let stopFlag      = false;
let searchStartTime = 0;
let softTimeLimit = 1000;
let hardTimeLimit = 2000;

// ── Move Encoding ─────────────────────────────────────────────────────────────
const FLAG_EP     = 1, FLAG_CASTLE = 2, FLAG_DOUBLE = 4;
const encodeMove  = (from, to, promo = 0, flags = 0) =>
  from | (to << 6) | (promo << 12) | (flags << 16);
const moveFrom    = (m) => m & 63;
const moveTo      = (m) => (m >>> 6) & 63;
const movePromo   = (m) => (m >>> 12) & 15;
const moveFlags   = (m) => (m >>> 16) & 15;

function sqToAlg(sq) {
  return String.fromCharCode(97 + (sq & 7)) + String(8 - (sq >> 3));
}
function algToSq(s) {
  const f = s.charCodeAt(0) - 97;
  const r = 8 - (s.charCodeAt(1) - 48);
  return (r >= 0 && r < 8 && f >= 0 && f < 8) ? (r << 3) | f : -1;
}
function moveToUci(m) {
  if (!m) return "0000";
  let s = sqToAlg(moveFrom(m)) + sqToAlg(moveTo(m));
  const pr = movePromo(m);
  if (pr) s += CHAR_FROM_PIECE[pr].toLowerCase();
  return s;
}

// ── Hash ──────────────────────────────────────────────────────────────────────
function computeHash() {
  let hi = 0, lo = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p) {
      const idx = ((p << 6) | sq) << 1;
      hi ^= ZOBRIST_PIECE[idx]; lo ^= ZOBRIST_PIECE[idx + 1];
    }
  }
  hi ^= ZOBRIST_CASTLE[castle << 1];
  lo ^= ZOBRIST_CASTLE[(castle << 1) + 1];
  const epIdx = (epSq >= 0 ? epSq : 64) << 1;
  hi ^= ZOBRIST_EP[epIdx]; lo ^= ZOBRIST_EP[epIdx + 1];
  if (turn === 1) { hi ^= ZOBRIST_SIDE[0]; lo ^= ZOBRIST_SIDE[1]; }
  hashHi = hi >>> 0; hashLo = lo >>> 0;
}

function loadFen(fen) {
  board.fill(EMPTY);
  const parts = fen.trim().split(/\s+/);
  const rows  = parts[0].split("/");
  for (let r = 0; r < 8; r++) {
    let f = 0;
    for (const ch of rows[r]) {
      if (ch >= "1" && ch <= "8") f += ch.charCodeAt(0) - 48;
      else { board[(r << 3) | f] = PIECE_CHARS[ch] || EMPTY; f++; }
    }
  }
  turn     = parts[1] === "b" ? 1 : 0;
  castle   = 0;
  const cs = parts[2] || "-";
  if (cs.includes("K")) castle |= 1;
  if (cs.includes("Q")) castle |= 2;
  if (cs.includes("k")) castle |= 4;
  if (cs.includes("q")) castle |= 8;
  epSq     = (parts[3] && parts[3] !== "-") ? algToSq(parts[3]) : -1;
  halfMove = parseInt(parts[4] || "0", 10) || 0;
  computeHash();
  posHistoryLen = 0;
  posHistoryHi[posHistoryLen] = hashHi;
  posHistoryLo[posHistoryLen] = hashLo;
  posHistoryLen++;
}

function getBookKey() {
  let out = "";
  for (let r = 0; r < 8; r++) {
    let emp = 0;
    for (let f = 0; f < 8; f++) {
      const p = board[(r << 3) | f];
      if (!p) emp++;
      else { if (emp) { out += emp; emp = 0; } out += CHAR_FROM_PIECE[p]; }
    }
    if (emp) out += emp;
    if (r < 7) out += "/";
  }
  return out + (turn === 0 ? " w" : " b");
}

// ── Attack Detection ──────────────────────────────────────────────────────────
const KNIGHT_OFFS = [-17,-15,-10,-6,6,10,15,17];
const KING_OFFS   = [-9,-8,-7,-1,1,7,8,9];
const BISHOP_DIRS = [-9,-7,7,9];
const ROOK_DIRS   = [-8,-1,1,8];

function isAttacked(sq, bySide) {
  const f = sq & 7;
  if (bySide === 0) {
    if (sq < 56) {
      if (f > 0 && board[sq + 7] === WP) return true;
      if (f < 7 && board[sq + 9] === WP) return true;
    }
  } else {
    if (sq >= 8) {
      if (f > 0 && board[sq - 9] === BP) return true;
      if (f < 7 && board[sq - 7] === BP) return true;
    }
  }
  const targetN = bySide === 0 ? WN : BN;
  for (let i = 0; i < 8; i++) {
    const tsq = sq + KNIGHT_OFFS[i];
    if (tsq >= 0 && tsq < 64 && Math.abs((tsq & 7) - f) <= 2 && board[tsq] === targetN) return true;
  }
  const targetK = bySide === 0 ? WK : BK;
  for (let i = 0; i < 8; i++) {
    const tsq = sq + KING_OFFS[i];
    if (tsq >= 0 && tsq < 64 && Math.abs((tsq & 7) - f) <= 1 && board[tsq] === targetK) return true;
  }
  const targetR = bySide === 0 ? WR : BR;
  const targetQ = bySide === 0 ? WQ : BQ;
  for (let d = 0; d < 4; d++) {
    const dir = ROOK_DIRS[d]; let cur = sq;
    while (true) {
      const pf = cur & 7; cur += dir;
      if (cur < 0 || cur >= 64 || Math.abs((cur & 7) - pf) > 1) break;
      const p = board[cur];
      if (p) { if (p === targetR || p === targetQ) return true; break; }
    }
  }
  const targetB = bySide === 0 ? WB : BB;
  for (let d = 0; d < 4; d++) {
    const dir = BISHOP_DIRS[d]; let cur = sq;
    while (true) {
      const pf = cur & 7; cur += dir;
      if (cur < 0 || cur >= 64 || Math.abs((cur & 7) - pf) !== 1) break;
      const p = board[cur];
      if (p) { if (p === targetB || p === targetQ) return true; break; }
    }
  }
  return false;
}

function findKingSq(side) {
  const k = side === 0 ? WK : BK;
  for (let i = 0; i < 64; i++) if (board[i] === k) return i;
  return -1;
}

// ── Proper Static Exchange Evaluation ────────────────────────────────────────
function see(to, target, frm, atkr) {
  // Returns SEE gain from side that just moved piece `atkr` from `frm` to `to`,
  // capturing `target`. Board is NOT modified.
  const gain = new Int32Array(32);
  let d = 0;
  gain[d] = SEE_VAL[target];
  let side = turn ^ 1;  // opponent recaptures

  // Build attacker lists per side using simple scan (accurate but not O(1))
  // We'll do the classic iterative approach
  const tmpBoard = new Uint8Array(board);
  tmpBoard[frm]  = EMPTY;
  tmpBoard[to]   = atkr;

  let atkrVal = SEE_VAL[atkr & 7];

  while (true) {
    d++;
    gain[d]   = atkrVal - gain[d - 1];
    // find least valuable attacker for `side` to `to`
    let lva = 0, lvaVal = 999999, lvaFrom = -1;
    for (let sq = 0; sq < 64; sq++) {
      const p = tmpBoard[sq];
      if (!p) continue;
      const pSide = (p & 8) ? 1 : 0;
      if (pSide !== side) continue;
      const pType = p & 7;
      if (SEE_VAL[pType] > lvaVal) continue;
      // Check if this piece attacks `to`
      if (pieceAttacksSquare(tmpBoard, sq, to, p)) {
        lva = p; lvaVal = SEE_VAL[pType]; lvaFrom = sq;
      }
    }
    if (!lva) break;
    tmpBoard[lvaFrom] = EMPTY;
    tmpBoard[to]      = lva;
    atkrVal = lvaVal;
    side ^= 1;
    if (d >= 31) break;
  }
  while (--d > 0) gain[d - 1] = -Math.max(-gain[d - 1], gain[d]);
  return gain[0];
}

function pieceAttacksSquare(brd, from, to, piece) {
  const pType = piece & 7;
  const ff = from & 7, ft = to & 7;
  const rf = from >> 3, rt = to >> 3;
  const df = ff - ft, dr = rf - rt;

  if (pType === 1) { // pawn
    const side = (piece & 8) ? 1 : 0;
    const dir  = side === 0 ? -1 : 1; // row direction from pawn to capture
    return dr === dir && Math.abs(df) === 1;
  }
  if (pType === 2) { // knight
    return Math.abs(df) * Math.abs(dr) === 2 && (Math.abs(df) + Math.abs(dr)) === 3;
  }
  if (pType === 6) { // king
    return Math.abs(df) <= 1 && Math.abs(dr) <= 1;
  }
  if (pType === 3 || pType === 5) { // bishop or queen
    if (Math.abs(df) === Math.abs(dr) && df !== 0) {
      const stepF = df > 0 ? -1 : 1, stepR = dr > 0 ? -1 : 1;
      let cf = ff + stepF, cr = rf + stepR;
      while (cf !== ft || cr !== rt) {
        if (brd[(cr << 3) | cf]) return false;
        cf += stepF; cr += stepR;
      }
      return true;
    }
  }
  if (pType === 4 || pType === 5) { // rook or queen
    if (df === 0 || dr === 0) {
      const stepF = df === 0 ? 0 : (df > 0 ? -1 : 1);
      const stepR = dr === 0 ? 0 : (dr > 0 ? -1 : 1);
      let cf = ff + stepF, cr = rf + stepR;
      while (cf !== ft || cr !== rt) {
        if (brd[(cr << 3) | cf]) return false;
        cf += stepF; cr += stepR;
      }
      return true;
    }
  }
  return false;
}

// Fast SEE approximation for move scoring (keeps speed)
function seeApprox(m) {
  const from = moveFrom(m), to = moveTo(m), flags = moveFlags(m);
  const attacker = board[from] & 7;
  const victim   = (flags & FLAG_EP) ? 1 : (board[to] & 7);
  let gain = SEE_VAL[victim];
  if (movePromo(m)) gain += SEE_VAL[movePromo(m) & 7] - SEE_VAL[1];
  if (isAttacked(to, turn ^ 1)) gain -= SEE_VAL[attacker];
  return gain;
}

// ── Move Generation ───────────────────────────────────────────────────────────
function generateMoves(capturesOnly = false) {
  const moves = [];
  const isBlack     = turn === 1;
  const friendlyMin = isBlack ? 9 : 1;
  const friendlyMax = isBlack ? 14 : 6;
  const enemyMin    = isBlack ? 1 : 9;
  const enemyMax    = isBlack ? 6 : 14;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (p < friendlyMin || p > friendlyMax) continue;
    const type = p & 7;
    const r = sq >> 3, f = sq & 7;

    if (type === 1) { // Pawn
      const dir    = isBlack ? 8 : -8;
      const startR = isBlack ? 1 : 6;
      const promoR = isBlack ? 7 : 0;
      const fwd    = sq + dir;
      if (!capturesOnly && fwd >= 0 && fwd < 64 && board[fwd] === EMPTY) {
        if ((fwd >> 3) === promoR) {
          moves.push(encodeMove(sq, fwd, isBlack ? BQ : WQ));
          moves.push(encodeMove(sq, fwd, isBlack ? BN : WN));
          moves.push(encodeMove(sq, fwd, isBlack ? BR : WR));
          moves.push(encodeMove(sq, fwd, isBlack ? BB : WB));
        } else {
          moves.push(encodeMove(sq, fwd));
          const fwd2 = fwd + dir;
          if (r === startR && board[fwd2] === EMPTY)
            moves.push(encodeMove(sq, fwd2, 0, FLAG_DOUBLE));
        }
      }
      const capOffsets = isBlack ? [7, 9] : [-9, -7];
      for (let i = 0; i < 2; i++) {
        const tsq = sq + capOffsets[i];
        if (tsq < 0 || tsq >= 64 || Math.abs((tsq & 7) - f) !== 1) continue;
        const tp = board[tsq];
        if (tp >= enemyMin && tp <= enemyMax) {
          if ((tsq >> 3) === promoR) {
            moves.push(encodeMove(sq, tsq, isBlack ? BQ : WQ));
            moves.push(encodeMove(sq, tsq, isBlack ? BN : WN));
            moves.push(encodeMove(sq, tsq, isBlack ? BR : WR));
            moves.push(encodeMove(sq, tsq, isBlack ? BB : WB));
          } else moves.push(encodeMove(sq, tsq));
        } else if (tsq === epSq) {
          moves.push(encodeMove(sq, tsq, 0, FLAG_EP));
        }
      }
    } else if (type === 2) { // Knight
      for (let i = 0; i < 8; i++) {
        const tsq = sq + KNIGHT_OFFS[i];
        if (tsq < 0 || tsq >= 64 || Math.abs((tsq & 7) - f) > 2) continue;
        const tp = board[tsq];
        if (!tp) { if (!capturesOnly) moves.push(encodeMove(sq, tsq)); }
        else if (tp >= enemyMin && tp <= enemyMax) moves.push(encodeMove(sq, tsq));
      }
    } else if (type === 3 || type === 4 || type === 5) { // B/R/Q
      if (type === 3 || type === 5) {
        for (let d = 0; d < 4; d++) {
          const dir = BISHOP_DIRS[d]; let cur = sq;
          while (true) {
            const pf = cur & 7; cur += dir;
            if (cur < 0 || cur >= 64 || Math.abs((cur & 7) - pf) !== 1) break;
            const tp = board[cur];
            if (!tp) { if (!capturesOnly) moves.push(encodeMove(sq, cur)); }
            else { if (tp >= enemyMin && tp <= enemyMax) moves.push(encodeMove(sq, cur)); break; }
          }
        }
      }
      if (type === 4 || type === 5) {
        for (let d = 0; d < 4; d++) {
          const dir = ROOK_DIRS[d]; let cur = sq;
          while (true) {
            const pf = cur & 7; cur += dir;
            if (cur < 0 || cur >= 64 || Math.abs((cur & 7) - pf) > 1) break;
            const tp = board[cur];
            if (!tp) { if (!capturesOnly) moves.push(encodeMove(sq, cur)); }
            else { if (tp >= enemyMin && tp <= enemyMax) moves.push(encodeMove(sq, cur)); break; }
          }
        }
      }
    } else if (type === 6) { // King
      for (let i = 0; i < 8; i++) {
        const tsq = sq + KING_OFFS[i];
        if (tsq < 0 || tsq >= 64 || Math.abs((tsq & 7) - f) > 1) continue;
        const tp = board[tsq];
        if (!tp) { if (!capturesOnly) moves.push(encodeMove(sq, tsq)); }
        else if (tp >= enemyMin && tp <= enemyMax) moves.push(encodeMove(sq, tsq));
      }
      if (!capturesOnly) {
        if (!isBlack && sq === 60 && !isAttacked(60, 1)) {
          if ((castle & 1) && !board[61] && !board[62] && !isAttacked(61, 1) && !isAttacked(62, 1))
            moves.push(encodeMove(60, 62, 0, FLAG_CASTLE));
          if ((castle & 2) && !board[59] && !board[58] && !board[57] && !isAttacked(59, 1) && !isAttacked(58, 1))
            moves.push(encodeMove(60, 58, 0, FLAG_CASTLE));
        } else if (isBlack && sq === 4 && !isAttacked(4, 0)) {
          if ((castle & 4) && !board[5] && !board[6] && !isAttacked(5, 0) && !isAttacked(6, 0))
            moves.push(encodeMove(4, 6, 0, FLAG_CASTLE));
          if ((castle & 8) && !board[3] && !board[2] && !board[1] && !isAttacked(3, 0) && !isAttacked(2, 0))
            moves.push(encodeMove(4, 2, 0, FLAG_CASTLE));
        }
      }
    }
  }
  return moves;
}

// ── Make / Unmake ─────────────────────────────────────────────────────────────
const CASTLE_MASK = new Uint8Array(64).fill(15);
CASTLE_MASK[60]=12; CASTLE_MASK[63]=14; CASTLE_MASK[56]=13;
CASTLE_MASK[4]=3;   CASTLE_MASK[7]=11;  CASTLE_MASK[0]=7;

function makeMove(m) {
  const from = moveFrom(m), to = moveTo(m), promo = movePromo(m), flags = moveFlags(m);
  const p        = board[from];
  const captured = (flags & FLAG_EP) ? (turn === 0 ? BP : WP) : board[to];
  const undo     = { captured, castle, epSq, halfMove, hashHi, hashLo };

  let hi = hashHi, lo = hashLo;
  const fIdx = ((p << 6) | from) << 1;
  hi ^= ZOBRIST_PIECE[fIdx]; lo ^= ZOBRIST_PIECE[fIdx + 1];
  if (board[to] !== EMPTY) {
    const cIdx = ((board[to] << 6) | to) << 1;
    hi ^= ZOBRIST_PIECE[cIdx]; lo ^= ZOBRIST_PIECE[cIdx + 1];
  }
  hi ^= ZOBRIST_CASTLE[castle << 1]; lo ^= ZOBRIST_CASTLE[(castle << 1) + 1];
  const oldEpIdx = (epSq >= 0 ? epSq : 64) << 1;
  hi ^= ZOBRIST_EP[oldEpIdx]; lo ^= ZOBRIST_EP[oldEpIdx + 1];

  board[from] = EMPTY;
  const placed = promo ? promo : p;
  board[to]   = placed;
  const tIdx  = ((placed << 6) | to) << 1;
  hi ^= ZOBRIST_PIECE[tIdx]; lo ^= ZOBRIST_PIECE[tIdx + 1];

  if (flags & FLAG_EP) {
    const capSq = turn === 0 ? to + 8 : to - 8;
    const epP   = board[capSq];
    hi ^= ZOBRIST_PIECE[((epP << 6) | capSq) << 1];
    lo ^= ZOBRIST_PIECE[(((epP << 6) | capSq) << 1) + 1];
    board[capSq] = EMPTY;
  } else if (flags & FLAG_CASTLE) {
    let rFrom = 0, rTo = 0;
    if (to === 62) { rFrom = 63; rTo = 61; }
    else if (to === 58) { rFrom = 56; rTo = 59; }
    else if (to === 6)  { rFrom = 7;  rTo = 5;  }
    else if (to === 2)  { rFrom = 0;  rTo = 3;  }
    const rp = board[rFrom];
    board[rFrom] = EMPTY; board[rTo] = rp;
    const rfIdx = ((rp << 6) | rFrom) << 1, rtIdx = ((rp << 6) | rTo) << 1;
    hi ^= ZOBRIST_PIECE[rfIdx] ^ ZOBRIST_PIECE[rtIdx];
    lo ^= ZOBRIST_PIECE[rfIdx + 1] ^ ZOBRIST_PIECE[rtIdx + 1];
  }

  castle   &= CASTLE_MASK[from] & CASTLE_MASK[to];
  epSq      = (flags & FLAG_DOUBLE) ? ((from + to) >> 1) : -1;
  halfMove  = ((p & 7) === 1 || captured !== EMPTY) ? 0 : halfMove + 1;

  hi ^= ZOBRIST_CASTLE[castle << 1]; lo ^= ZOBRIST_CASTLE[(castle << 1) + 1];
  const newEpIdx = (epSq >= 0 ? epSq : 64) << 1;
  hi ^= ZOBRIST_EP[newEpIdx]; lo ^= ZOBRIST_EP[newEpIdx + 1];
  hi ^= ZOBRIST_SIDE[0]; lo ^= ZOBRIST_SIDE[1];
  hashHi = hi >>> 0; hashLo = lo >>> 0;

  const moverSide = turn;
  turn ^= 1;
  const kSq = findKingSq(moverSide);
  if (kSq >= 0 && isAttacked(kSq, turn)) { unmakeMove(m, undo); return null; }

  posHistoryHi[posHistoryLen] = hashHi;
  posHistoryLo[posHistoryLen] = hashLo;
  posHistoryLen++;
  return undo;
}

function unmakeMove(m, undo) {
  posHistoryLen--;
  turn ^= 1;
  const from = moveFrom(m), to = moveTo(m), promo = movePromo(m), flags = moveFlags(m);
  board[from] = promo ? (turn === 0 ? WP : BP) : board[to];
  if (flags & FLAG_EP) {
    board[to] = EMPTY;
    board[turn === 0 ? to + 8 : to - 8] = undo.captured;
  } else {
    board[to] = undo.captured;
  }
  if (flags & FLAG_CASTLE) {
    if (to === 62) { board[63] = board[61]; board[61] = EMPTY; }
    else if (to === 58) { board[56] = board[59]; board[59] = EMPTY; }
    else if (to === 6)  { board[7]  = board[5];  board[5]  = EMPTY; }
    else if (to === 2)  { board[0]  = board[3];  board[3]  = EMPTY; }
  }
  castle = undo.castle; epSq = undo.epSq; halfMove = undo.halfMove;
  hashHi = undo.hashHi; hashLo = undo.hashLo;
}

function makeNullMove() {
  const undo = { epSq, hashHi, hashLo };
  let hi = hashHi, lo = hashLo;
  const oldEpIdx = (epSq >= 0 ? epSq : 64) << 1;
  hi ^= ZOBRIST_EP[oldEpIdx] ^ ZOBRIST_EP[64 << 1] ^ ZOBRIST_SIDE[0];
  lo ^= ZOBRIST_EP[oldEpIdx + 1] ^ ZOBRIST_EP[(64 << 1) + 1] ^ ZOBRIST_SIDE[1];
  epSq = -1; turn ^= 1;
  hashHi = hi >>> 0; hashLo = lo >>> 0;
  return undo;
}
function unmakeNullMove(undo) {
  turn ^= 1; epSq = undo.epSq; hashHi = undo.hashHi; hashLo = undo.hashLo;
}

function isRepetition(times = 1) {
  let count = 0;
  const start = Math.max(0, posHistoryLen - halfMove - 1);
  for (let i = posHistoryLen - 3; i >= start; i -= 2) {
    if (posHistoryHi[i] === hashHi && posHistoryLo[i] === hashLo) {
      count++;
      if (count >= times) return true;
    }
  }
  return false;
}

// ── Evaluation ────────────────────────────────────────────────────────────────
const ROOK_OPEN_MG = 25, ROOK_OPEN_EG = 15;
const ROOK_SEMI_MG = 12, ROOK_SEMI_EG = 7;
const KING_PAWN_SHIELD = [0, -20, -40, -50]; // 0,1,2,3+ missing shield pawns → penalty

function countBits(n) { let c=0; while(n){c+=n&1;n>>>=1;} return c; }

function evaluate() {
  let mgW=0, mgB=0, egW=0, egB=0, phase=0;
  let wBishops=0, bBishops=0;
  let wKingSq=-1, bKingSq=-1;
  const wPawnFiles = new Uint8Array(10);
  const bPawnFiles = new Uint8Array(10);
  const wPawnRanks = new Uint8Array(10);
  const bPawnRanks = new Uint8Array(10);
  // Mobility counts
  let wMob=0, bMob=0;

  for (let sq = 0; sq < 64; sq++) {
    const p = board[sq];
    if (!p) continue;
    const type   = p & 7;
    const isBlack = (p & 8) !== 0;
    const f      = (sq & 7) + 1;
    const r      = sq >> 3;
    phase += PHASE_WEIGHT[p];

    if (!isBlack) {
      if (type === 6) wKingSq = sq;
      mgW += MG_VAL[p] + MG_PST[type][sq];
      egW += EG_VAL[p] + EG_PST[type][sq];
      if (type === 1) {
        wPawnFiles[f]++;
        if (!wPawnRanks[f] || r < wPawnRanks[f]) wPawnRanks[f] = r;
      } else if (type === 3) wBishops++;
      // Rough mobility bonus (count empty squares the piece can go to)
      if (type === 2) {
        for (let i=0;i<8;i++){const t=sq+KNIGHT_OFFS[i]; if(t>=0&&t<64&&Math.abs((t&7)-(sq&7))<=2&&!board[t]) wMob++;}
      } else if (type === 3) {
        for(let d=0;d<4;d++){const dir=BISHOP_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)!==1)break;if(!board[c])wMob++;else break;}}
      } else if (type === 4) {
        for(let d=0;d<4;d++){const dir=ROOK_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)>1)break;if(!board[c])wMob++;else break;}}
      } else if (type === 5) {
        for(let d=0;d<4;d++){const dir=BISHOP_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)!==1)break;if(!board[c])wMob++;else break;}}
        for(let d=0;d<4;d++){const dir=ROOK_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)>1)break;if(!board[c])wMob++;else break;}}
      }
    } else {
      if (type === 6) bKingSq = sq;
      const mSq = sq ^ 56;
      mgB += MG_VAL[p] + MG_PST[type][mSq];
      egB += EG_VAL[p] + EG_PST[type][mSq];
      if (type === 1) {
        bPawnFiles[f]++;
        if (!bPawnRanks[f] || r > bPawnRanks[f]) bPawnRanks[f] = r;
      } else if (type === 3) bBishops++;
      if (type === 2) {
        for(let i=0;i<8;i++){const t=sq+KNIGHT_OFFS[i];if(t>=0&&t<64&&Math.abs((t&7)-(sq&7))<=2&&!board[t])bMob++;}
      } else if (type === 3) {
        for(let d=0;d<4;d++){const dir=BISHOP_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)!==1)break;if(!board[c])bMob++;else break;}}
      } else if (type === 4) {
        for(let d=0;d<4;d++){const dir=ROOK_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)>1)break;if(!board[c])bMob++;else break;}}
      } else if (type === 5) {
        for(let d=0;d<4;d++){const dir=BISHOP_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)!==1)break;if(!board[c])bMob++;else break;}}
        for(let d=0;d<4;d++){const dir=ROOK_DIRS[d];let c=sq;while(true){const pf=c&7;c+=dir;if(c<0||c>=64||Math.abs((c&7)-pf)>1)break;if(!board[c])bMob++;else break;}}
      }
    }
  }

  // Mobility bonus (2 cp per square, blended by phase)
  const mobMg = (wMob - bMob) * 2;
  mgW += mobMg > 0 ? mobMg : 0; mgB += mobMg < 0 ? -mobMg : 0;

  // Bishop pair
  if (wBishops >= 2) { mgW += 36; egW += 58; }
  if (bBishops >= 2) { mgB += 36; egB += 58; }

  // Pawn structure + passed pawns
  for (let f = 1; f <= 8; f++) {
    // doubled
    if (wPawnFiles[f] > 1) { mgW -= 12*(wPawnFiles[f]-1); egW -= 20*(wPawnFiles[f]-1); }
    if (bPawnFiles[f] > 1) { mgB -= 12*(bPawnFiles[f]-1); egB -= 20*(bPawnFiles[f]-1); }
    // isolated
    if (wPawnFiles[f] > 0 && !wPawnFiles[f-1] && !wPawnFiles[f+1]) { mgW -= 14; egW -= 18; }
    if (bPawnFiles[f] > 0 && !bPawnFiles[f-1] && !bPawnFiles[f+1]) { mgB -= 14; egB -= 18; }
    // passed
    if (wPawnFiles[f] > 0 && !bPawnFiles[f] && !bPawnFiles[f-1] && !bPawnFiles[f+1]) {
      const adv = 7 - (wPawnRanks[f] || 6);
      mgW += 15 + adv * 12; egW += 25 + adv * 22;
    }
    if (bPawnFiles[f] > 0 && !wPawnFiles[f] && !wPawnFiles[f-1] && !wPawnFiles[f+1]) {
      const adv = bPawnRanks[f] || 1;
      mgB += 15 + adv * 12; egB += 25 + adv * 22;
    }
    // rook on open/semi-open file
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (!p) continue;
      const type = p & 7;
      if (type !== 4) continue;
      const ff = (sq & 7) + 1;
      const isBlack = (p & 8) !== 0;
      if (!isBlack) {
        if (!wPawnFiles[ff] && !bPawnFiles[ff]) { mgW += ROOK_OPEN_MG; egW += ROOK_OPEN_EG; }
        else if (!wPawnFiles[ff]) { mgW += ROOK_SEMI_MG; egW += ROOK_SEMI_EG; }
      } else {
        if (!wPawnFiles[ff] && !bPawnFiles[ff]) { mgB += ROOK_OPEN_MG; egB += ROOK_OPEN_EG; }
        else if (!bPawnFiles[ff]) { mgB += ROOK_SEMI_MG; egB += ROOK_SEMI_EG; }
      }
    }
  }

  // King safety: pawn shield
  if (wKingSq >= 0) {
    const kf = (wKingSq & 7) + 1; const kr = wKingSq >> 3;
    if (kr >= 5) { // king on back ranks
      let shield = 0;
      for (let df = -1; df <= 1; df++) {
        const ff = kf + df;
        if (ff >= 1 && ff <= 8 && wPawnFiles[ff]) shield++;
      }
      const missing = 3 - Math.min(shield, 3);
      mgW += KING_PAWN_SHIELD[missing];
    }
  }
  if (bKingSq >= 0) {
    const kf = (bKingSq & 7) + 1; const kr = bKingSq >> 3;
    if (kr <= 2) {
      let shield = 0;
      for (let df = -1; df <= 1; df++) {
        const ff = kf + df;
        if (ff >= 1 && ff <= 8 && bPawnFiles[ff]) shield++;
      }
      const missing = 3 - Math.min(shield, 3);
      mgB += KING_PAWN_SHIELD[missing];
    }
  }

  const mgScore = mgW - mgB;
  const egScore = egW - egB;
  const clampedPhase = Math.min(phase, 24);
  const tapered = (((mgScore * clampedPhase) + (egScore * (24 - clampedPhase))) / 24) | 0;
  return turn === 0 ? tapered : -tapered;
}

// ── Move Scoring ──────────────────────────────────────────────────────────────
const HIST_MAX = 16384;

function scoreMoves(moves, ttBestMove, ply, prevMove) {
  const scores = new Int32Array(moves.length);
  const cmKey  = prevMove ? ((board[moveTo(prevMove)] << 6) | moveTo(prevMove)) : -1;
  const cmMove = cmKey >= 0 ? counterMove[cmKey] : 0;

  for (let i = 0; i < moves.length; i++) {
    const m    = moves[i];
    const from = moveFrom(m), to = moveTo(m);

    if (m === ttBestMove)                       { scores[i] = 2000000; continue; }
    const cap   = board[to];
    const promo = movePromo(m);
    const isEp  = (moveFlags(m) & FLAG_EP) !== 0;

    if (cap !== EMPTY || isEp) {
      const attacker = board[from] & 7;
      const victim   = cap ? (cap & 7) : 1;
      const seeVal   = seeApprox(m);
      scores[i] = (seeVal >= 0 ? 600000 : -100000) + victim * 100 - attacker;
    } else if (promo) {
      scores[i] = 500000 + (promo & 7) * 100;
    } else if (m === killer1[ply]) {
      scores[i] = 190000;
    } else if (m === killer2[ply]) {
      scores[i] = 170000;
    } else if (m === cmMove) {
      scores[i] = 150000;
    } else {
      const histKey = (board[from] << 6) | to;
      scores[i] = historyTable[histKey] + contHist1[histKey];
    }
  }
  return scores;
}

function pickBestMoveIndex(moves, scores, startIdx) {
  let bestIdx = startIdx, bestSc = scores[startIdx];
  for (let i = startIdx + 1; i < moves.length; i++) {
    if (scores[i] > bestSc) { bestSc = scores[i]; bestIdx = i; }
  }
  if (bestIdx !== startIdx) {
    const tm = moves[startIdx]; moves[startIdx] = moves[bestIdx]; moves[bestIdx] = tm;
    const ts = scores[startIdx]; scores[startIdx] = scores[bestIdx]; scores[bestIdx] = ts;
  }
  return moves[startIdx];
}

// ── History update ────────────────────────────────────────────────────────────
function updateHistory(m, depth) {
  const key = (board[moveFrom(m)] << 6) | moveTo(m);
  const bonus = depth * depth;
  historyTable[key] = Math.min(HIST_MAX, historyTable[key] + bonus);
}
function penalizeHistory(moves, count, depth) {
  const penalty = depth * depth;
  for (let i = 0; i < count; i++) {
    const m = moves[i];
    if (!board[moveTo(m)] && !movePromo(m)) {
      const key = (board[moveFrom(m)] << 6) | moveTo(m);
      historyTable[key] = Math.max(-HIST_MAX, historyTable[key] - penalty);
    }
  }
}

// ── Constants ─────────────────────────────────────────────────────────────────
const MATE_SCORE = 29000;
const INF        = 30000;

// ── Time Management ───────────────────────────────────────────────────────────
function checkTime() {
  if ((nodes & 4095) === 0) {
    const elapsed = performance.now() - searchStartTime;
    if (elapsed >= hardTimeLimit) stopFlag = true;
  }
}
function shouldStopIterating() {
  return (performance.now() - searchStartTime) >= softTimeLimit;
}

// ── Quiescence Search ─────────────────────────────────────────────────────────
function quiescence(alpha, beta, ply) {
  nodes++;
  checkTime();
  if (stopFlag) return 0;

  const standPat = evaluate();
  if (standPat >= beta) return beta;
  if (ply >= MAX_PLY - 1) return standPat;

  // Delta pruning
  const BIG_DELTA = 975 + (epSq >= 0 ? 100 : 0);
  if (standPat + BIG_DELTA < alpha) return alpha;
  if (standPat > alpha) alpha = standPat;

  const caps    = generateMoves(true);
  const scores  = scoreMoves(caps, 0, ply, 0);

  for (let i = 0; i < caps.length; i++) {
    const m = pickBestMoveIndex(caps, scores, i);
    // Skip bad captures (SEE < -50) unless promoting
    if (scores[i] < -100000 && !movePromo(m)) continue;
    // Static delta pruning per capture
    const victim = board[moveTo(m)] ? (board[moveTo(m)] & 7) : 1;
    if (standPat + SEE_VAL[victim] + 200 < alpha && !movePromo(m)) continue;

    const undo = makeMove(m);
    if (!undo) continue;
    const score = -quiescence(-beta, -alpha, ply + 1);
    unmakeMove(m, undo);
    if (stopFlag) return 0;
    if (score >= beta) return beta;
    if (score > alpha) alpha = score;
  }
  return alpha;
}

// ── Main Alpha-Beta (PVS + enhancements) ─────────────────────────────────────
function pvs(depth, alpha, beta, ply, allowNull, prevMove) {
  if (ply > 0 && (halfMove >= 100 || isRepetition())) return -CONFIG.contempt;

  const kSq     = findKingSq(turn);
  const inCheck = kSq >= 0 && isAttacked(kSq, turn ^ 1);

  // Check extension
  if (inCheck) depth = Math.min(depth + 1, MAX_PLY - 1);

  if (depth <= 0) return quiescence(alpha, beta, ply);

  nodes++;
  checkTime();
  if (stopFlag) return 0;

  const isRoot  = ply === 0;
  const isPv    = (beta - alpha) > 1;
  const origAlpha = alpha;
  const ttIdx   = hashLo & TT_MASK;
  let   ttBest  = 0;
  let   ttHit   = false;

  // TT Probe
  if (ttKeyHi[ttIdx] === hashHi && ttKeyLo[ttIdx] === hashLo) {
    ttBest = ttMove[ttIdx];
    ttHit  = true;
    if (!isRoot && ttDepth[ttIdx] >= depth) {
      let sc = ttScore[ttIdx];
      if (sc > MATE_SCORE - 200) sc -= ply;
      else if (sc < -MATE_SCORE + 200) sc += ply;
      const fl = ttFlag[ttIdx];
      if (fl === TT_EXACT) return sc;
      if (fl === TT_ALPHA && sc <= alpha) return alpha;
      if (fl === TT_BETA  && sc >= beta)  return beta;
    }
  }

  // Internal Iterative Deepening: if no TT move and deep node, search shallower
  if (!ttBest && depth >= 5 && isPv) {
    pvs(depth - 4, alpha, beta, ply, false, prevMove);
    if (ttKeyHi[ttIdx] === hashHi && ttKeyLo[ttIdx] === hashLo) ttBest = ttMove[ttIdx];
    if (stopFlag) return 0;
  }

  const staticEval = evaluate();

  // Razoring: if static eval very low at shallow depth, go straight to qsearch
  if (!isRoot && !isPv && !inCheck && depth <= 2) {
    const razorMargin = 350 + 150 * depth;
    if (staticEval + razorMargin < alpha) {
      const qscore = quiescence(alpha - razorMargin, alpha - razorMargin + 1, ply);
      if (qscore < alpha - razorMargin) return alpha;
    }
  }

  // Reverse Futility Pruning (RFP / static null move)
  if (!isRoot && !isPv && !inCheck && depth <= 7 && Math.abs(beta) < MATE_SCORE - 200) {
    const margin = 85 * depth;
    if (staticEval - margin >= beta) return staticEval - margin;
  }

  // Null Move Pruning with verification
  if (!isRoot && !isPv && allowNull && !inCheck && depth >= 3 && staticEval >= beta) {
    // Don't null-move in zugzwang-prone positions (only king+pawns)
    let nonPawnMaterial = false;
    const minP = turn === 0 ? WN : BN, maxP = turn === 0 ? WQ : BQ;
    for (let sq = 0; sq < 64; sq++) {
      const p = board[sq];
      if (p >= minP && p <= maxP) { nonPawnMaterial = true; break; }
    }
    if (nonPawnMaterial) {
      const R = 3 + Math.floor(depth / 4) + Math.min((staticEval - beta) / 150, 3) | 0;
      const nUndo = makeNullMove();
      let nScore  = -pvs(depth - 1 - R, -beta, -beta + 1, ply + 1, false, 0);
      unmakeNullMove(nUndo);
      if (stopFlag) return 0;
      if (nScore >= beta) {
        // Verification at high depth
        if (depth >= 10) {
          nScore = pvs(depth - 1 - R, beta - 1, beta, ply, false, prevMove);
          if (nScore < beta) goto_moves: { } // fall through
          else return beta;
        } else {
          return beta;
        }
      }
    }
  }

  const moves  = generateMoves(false);
  const scores = scoreMoves(moves, ttBest, ply, prevMove);

  let legalCount = 0;
  let bestScore  = -INF;
  let bestMove   = 0;
  const quietsTried = [];

  for (let i = 0; i < moves.length; i++) {
    const m          = pickBestMoveIndex(moves, scores, i);
    const to         = moveTo(m);
    const isCapture  = board[to] !== EMPTY || (moveFlags(m) & FLAG_EP) !== 0;
    const isPromo    = movePromo(m) !== 0;
    const isQuiet    = !isCapture && !isPromo;
    const givesCheck = false; // skip for speed

    // Futility pruning (quiet moves at shallow depth when hopeless)
    if (!isRoot && !isPv && !inCheck && isQuiet && depth <= 6 && legalCount > 0) {
      const futMargin = 80 * depth;
      if (staticEval + futMargin <= alpha) continue;
    }

    // Late Move Pruning
    if (!isRoot && !isPv && !inCheck && isQuiet && depth <= 4 && legalCount >= depth * 5 + 4) {
      continue;
    }

    // SEE pruning for bad captures at non-PV nodes
    if (!isRoot && !isPv && !inCheck && isCapture && depth <= 6 && scores[i] < -100000) {
      continue;
    }

    const undo = makeMove(m);
    if (!undo) continue;
    legalCount++;
    if (isQuiet) quietsTried.push(m);

    let score;
    if (legalCount === 1) {
      score = -pvs(depth - 1, -beta, -alpha, ply + 1, true, m);
    } else {
      // LMR: Stockfish-style formula
      let reduction = 0;
      if (depth >= 3 && legalCount > 2 && !inCheck && isQuiet) {
        reduction = Math.max(1, Math.round(0.75 + Math.log(depth) * Math.log(legalCount) / 2.25));
        if (isPv)         reduction--;
        if (m === killer1[ply] || m === killer2[ply]) reduction--;
        reduction = Math.max(0, Math.min(reduction, depth - 2));
      }

      score = -pvs(depth - 1 - reduction, -alpha - 1, -alpha, ply + 1, true, m);

      // Re-search if LMR raised alpha
      if (!stopFlag && score > alpha && reduction > 0) {
        score = -pvs(depth - 1, -alpha - 1, -alpha, ply + 1, true, m);
      }
      // PV re-search
      if (!stopFlag && score > alpha && score < beta) {
        score = -pvs(depth - 1, -beta, -alpha, ply + 1, true, m);
      }
    }

    unmakeMove(m, undo);
    if (stopFlag) return 0;

    if (score > bestScore) { bestScore = score; bestMove = m; }
    if (score > alpha) {
      alpha = score;
      if (isQuiet) updateHistory(m, depth);
    }
    if (alpha >= beta) {
      if (isQuiet) {
        // Update killers
        if (m !== killer1[ply]) { killer2[ply] = killer1[ply]; killer1[ply] = m; }
        // Counter-move
        if (prevMove) {
          const cmKey = (board[moveTo(prevMove)] << 6) | moveTo(prevMove);
          counterMove[cmKey] = m;
        }
        updateHistory(m, depth);
        // Penalize quiets that failed to cause cutoff
        penalizeHistory(quietsTried, quietsTried.length - 1, depth);
      }
      break;
    }
  }

  if (legalCount === 0) {
    return inCheck ? (-MATE_SCORE + ply) : 0;
  }

  // TT Store with aging
  let storeScore = bestScore;
  if (storeScore >  MATE_SCORE - 200) storeScore += ply;
  else if (storeScore < -MATE_SCORE + 200) storeScore -= ply;

  const replaceEntry = !ttHit || ttAge[ttIdx] !== currentAge || ttDepth[ttIdx] <= depth;
  if (replaceEntry) {
    ttKeyHi[ttIdx]  = hashHi; ttKeyLo[ttIdx] = hashLo;
    ttDepth[ttIdx]  = depth;
    ttScore[ttIdx]  = storeScore;
    ttMove[ttIdx]   = bestMove;
    ttAge[ttIdx]    = currentAge;
    ttFlag[ttIdx]   = bestScore <= origAlpha ? TT_ALPHA : (bestScore >= beta ? TT_BETA : TT_EXACT);
  }

  return bestScore;
}

// ── PV Extraction ─────────────────────────────────────────────────────────────
function extractPv(maxLen = 10) {
  const pv = [], undos = [], seen = new Set();
  for (let i = 0; i < maxLen; i++) {
    const key = `${hashHi}:${hashLo}`;
    if (seen.has(key)) break;
    seen.add(key);
    const idx = hashLo & TT_MASK;
    if (ttKeyHi[idx] !== hashHi || ttKeyLo[idx] !== hashLo) break;
    const m = ttMove[idx];
    if (!m) break;
    const legal = generateMoves(false);
    if (!legal.includes(m)) break;
    const u = makeMove(m);
    if (!u) break;
    pv.push(moveToUci(m));
    undos.push({ m, u });
  }
  for (let i = undos.length - 1; i >= 0; i--) unmakeMove(undos[i].m, undos[i].u);
  return pv;
}

// ── Skill / Style ─────────────────────────────────────────────────────────────
function getEffectiveMaxDepth(requestedDepth) {
  const styleCap = {
    noob: 1, normal: 3, human: 5, pro: 7,
    athlete: 10, hacker: 13, god: 20
  }[CONFIG.style] || 20;
  const skillCap = Math.max(1, Math.round((CONFIG.skillLevel / 20) * 20));
  return Math.min(requestedDepth || 20, styleCap, skillCap);
}

function cpToWinPct(cp) {
  return Math.max(1, Math.min(99, Math.round(50 + 50 * (2 / Math.PI) * Math.atan(cp / 350))));
}

// ── Root Search ───────────────────────────────────────────────────────────────
function searchRoot(maxDepth, timeSoft, timeHard) {
  nodes           = 0;
  stopFlag        = false;
  searchStartTime = performance.now();
  softTimeLimit   = timeSoft;
  hardTimeLimit   = timeHard;
  currentAge      = (currentAge + 1) & 255;

  // Book check
  const bKey      = getBookKey();
  const bookEntry = OPENING_BOOK[bKey];
  if (bookEntry && CONFIG.style !== "noob") {
    const list  = CONFIG.gambitMode ? bookEntry.gambit : bookEntry.normal;
    if (list && list.length > 0) {
      const pick  = CONFIG.gambitMode ? list[0] : list[Math.floor(Math.random() * list.length)];
      const legal = generateMoves(false);
      const found = legal.find(m => moveToUci(m) === pick);
      if (found) {
        const u = makeMove(found);
        if (u) {
          unmakeMove(found, u);
          postMessage(`info depth 1 multipv 1 score cp 35 nodes 1 nps 1000 time 1 pv ${pick} string winpct=56`);
          return pick;
        }
      }
    }
  }

  // Decay history
  for (let i = 0; i < historyTable.length; i++) historyTable[i] = (historyTable[i] * 3) >> 2;
  for (let i = 0; i < contHist1.length; i++)   contHist1[i]   = (contHist1[i]   * 3) >> 2;

  const effectiveDepth = getEffectiveMaxDepth(maxDepth);
  let bestMove  = 0;
  let bestScore = 0;

  // Aspiration windows with graduated widening
  let aspAlpha = -INF, aspBeta = INF;

  for (let d = 1; d <= effectiveDepth; d++) {
    if (stopFlag) break;

    if (d >= 5) {
      aspAlpha = Math.max(-INF, bestScore - 25);
      aspBeta  = Math.min(INF,  bestScore + 25);
    }

    let score;
    let aspDelta = 25;
    while (true) {
      score = pvs(d, aspAlpha, aspBeta, 0, true, 0);
      if (stopFlag) break;
      if (score <= aspAlpha) {
        aspAlpha = Math.max(-INF, aspAlpha - aspDelta);
        aspDelta *= 2;
      } else if (score >= aspBeta) {
        aspBeta  = Math.min(INF,  aspBeta  + aspDelta);
        aspDelta *= 2;
      } else break;
      if (aspAlpha <= -INF && aspBeta >= INF) { score = pvs(d, -INF, INF, 0, true, 0); break; }
    }
    if (stopFlag && d > 1) break;

    const idx = hashLo & TT_MASK;
    if (ttKeyHi[idx] === hashHi && ttKeyLo[idx] === hashLo && ttMove[idx]) {
      bestMove  = ttMove[idx];
      bestScore = score;
    }

    const elapsed = Math.max(1, Math.round(performance.now() - searchStartTime));
    const nps     = Math.round((nodes * 1000) / elapsed);
    const pvList  = extractPv(10);
    const pvStr   = pvList.length ? pvList.join(" ") : moveToUci(bestMove);

    let scoreStr, winPct;
    if (Math.abs(bestScore) >= MATE_SCORE - 200) {
      const matePlies = MATE_SCORE - Math.abs(bestScore);
      const mateMoves = Math.ceil(matePlies / 2) * (bestScore > 0 ? 1 : -1);
      scoreStr = `mate ${mateMoves}`; winPct = bestScore > 0 ? 99 : 1;
    } else {
      scoreStr = `cp ${bestScore}`; winPct = cpToWinPct(bestScore);
    }

    postMessage(`info depth ${d} multipv 1 score ${scoreStr} nodes ${nodes} nps ${nps} time ${elapsed} pv ${pvStr} string winpct=${winPct}`);

    if (CONFIG.rushMate && Math.abs(bestScore) >= MATE_SCORE - 200) break;
    if (shouldStopIterating()) break;
  }

  // Fallback
  if (!bestMove) {
    const all = generateMoves(false);
    for (const m of all) { const u = makeMove(m); if (u) { unmakeMove(m, u); bestMove = m; break; } }
  }

  // Skill-based randomization
  if (CONFIG.style === "noob" || CONFIG.skillLevel <= 3) {
    const legal = [];
    for (const m of generateMoves(false)) { const u = makeMove(m); if (u) { unmakeMove(m, u); legal.push(m); } }
    if (legal.length > 1 && Math.random() < 0.6) bestMove = legal[Math.floor(Math.random() * legal.length)];
  }

  return moveToUci(bestMove);
}


function fallbackInit() {
  loadFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
}

function fallbackOnMessage(line) {
  if (!line) return;
  if (line === "isready") { postMessage("readyok"); return; }
  if (line === "ucinewgame") {
    ttKeyHi.fill(0); ttKeyLo.fill(0); historyTable.fill(0); counterMove.fill(0);
    contHist1.fill(0); contHist2.fill(0); killer1.fill(0); killer2.fill(0);
    currentAge = 0;
    loadFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    return;
  }
  if (line === "stop") { stopFlag = true; return; }
  if (line.startsWith("setoption")) { updateConfig(line); return; }
  if (line.startsWith("position")) {
    const mi = line.indexOf(" moves ");
    const pp = mi >= 0 ? line.slice(0,mi) : line;
    const mp = mi >= 0 ? line.slice(mi+7).trim().split(/\s+/) : [];
    if (pp.includes("startpos")) loadFen("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    else { const fm = pp.match(/fen\s+(.+)$/); if (fm) loadFen(fm[1].trim()); }
    for (const uciMv of mp) {
      if (!uciMv) continue;
      const legal = generateMoves(false);
      for (const m of legal) { if (moveToUci(m)===uciMv) { makeMove(m); break; } }
    }
    return;
  }
  if (line.startsWith("go")) {
    const dM=line.match(/depth\s+(\d+)/), tM=line.match(/movetime\s+(\d+)/);
    const wtM=line.match(/wtime\s+(\d+)/), btM=line.match(/btime\s+(\d+)/);
    const wiM=line.match(/winc\s+(\d+)/), biM=line.match(/binc\s+(\d+)/);
    const maxDepth = dM ? parseInt(dM[1]) : 32;
    let timeSoft=0, timeHard=0;
    if (tM) { const mt=parseInt(tM[1]); timeSoft=mt; timeHard=mt*3; }
    else {
      const rem = turn===0 ? (wtM?parseInt(wtM[1]):15000):(btM?parseInt(btM[1]):15000);
      const inc = turn===0 ? (wiM?parseInt(wiM[1]):0):(biM?parseInt(biM[1]):0);
      timeSoft = Math.max(50, Math.min(rem/20+inc*0.6, rem*0.4));
      timeHard = Math.max(timeSoft*2, Math.min(rem*0.8, timeSoft*5));
    }
    postMessage(`bestmove ${searchRoot(maxDepth, timeSoft, timeHard)}`);
    return;
  }
}

// Boot — called after all declarations are ready
loadStockfish(0);
