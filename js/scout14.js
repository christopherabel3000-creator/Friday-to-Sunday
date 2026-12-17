// Friday to Sunday: recruits and the draft pipeline (Milestone 14). Fuller recruit profiles, with
// personality, academics and development speed that matter; pitching early entrants to stay; pro days
// and workouts that move draft stock; mock drafts; your players in the pros; and the Hall of Fame.
"use strict";

/* ---------- Recruit profiles ---------- */
// Everything here comes from the prospect's id, so a profile never changes from one look to the next.
const US_STATES = ["Alabama", "Arizona", "Arkansas", "California", "Colorado", "Florida", "Georgia", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maryland",
  "Michigan", "Minnesota", "Mississippi", "Missouri", "Nebraska", "Nevada", "New Jersey", "North Carolina", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "South Carolina",
  "Tennessee", "Texas", "Utah", "Virginia", "Washington", "Wisconsin"];
// Height in inches and weight in pounds, low and high, by position
const BODY = { QB: [72, 77, 190, 230], RB: [68, 73, 185, 225], WR: [70, 76, 170, 210], TE: [75, 78, 230, 260], OL: [75, 79, 280, 330], DL: [74, 78, 255, 310],
  LB: [72, 76, 215, 245], CB: [69, 73, 170, 195], S: [70, 74, 185, 210], K: [69, 74, 170, 205], P: [71, 76, 180, 215] };
// Personality: what he cares about most (appealOf weighs it in crecruit.js; a loyal one rarely flips)
const PERS = { winner: ["A winner", "wants a program that wins"], money: ["Money first", "follows the NIL money"], play: ["Wants to play now", "wants to start early"],
  home: ["Close to home", "wants to stay near the people he knows"], loyal: ["Loyal", "rarely flips once he commits"] };
const PERS_IDS = Object.keys(PERS);
const persOf = p => PERS_IDS[hashSeed(`${p.id}:pers`) % PERS_IDS.length];
// Development speed: slow, normal or fast (a fast one works harder once he's yours: more work ethic)
const DEV = [["slow", -8], ["normal", 0], ["fast", 8]];
const devOf = p => { const x = hashSeed(`${p.id}:dev`) % 100; return x < 25 ? 0 : x < 80 ? 1 : 2; };
// Academics, 30 to 99. Under 45, about a third don't qualify on signing day.
const ACAD_MIN = 45, ACAD_FAIL = .35;
const acadOf = p => clamp(Math.round(68 + ((hashSeed(`${p.id}:acad`) % 1000) / 1000 - .5) * 2 * 30 + (p.r - 55) * .3), 30, 99);
const acadQualifies = p => acadOf(p) >= ACAD_MIN || (hashSeed(`${p.id}:qual`) % 100) / 100 >= ACAD_FAIL;
const inches = n => `${Math.floor(n / 12)}-${n % 12}`;
function recProfile(p) {
  const g = dice(hashSeed(`${p.id}:profile`)), b = BODY[p.pos] || BODY.WR;
  const ht = b[0] + g.i(0, b[1] - b[0]), wt = Math.round((b[2] + (b[3] - b[2]) * ((ht - b[0]) / Math.max(1, b[1] - b[0]) * .5 + g.f() * .5)) / 5) * 5;
  const H = p.hs && typeof hsWorld === "function" ? hsWorld() : null, hsSch = H && H.schools[p.hs];
  const state = p.hs ? "your old state" : g.pick(US_STATES), town = hsSch ? hsSch.town : p.hs ? hsHome(p) : townName(g, new Set());
  return { ht, wt, state, town, school: p.hs ? hsHome(p) : `${town} High`, pers: persOf(p), dev: devOf(p), acad: acadOf(p) };
}
// "No. 14 nationally, No. 3 at his position, No. 2 in his state"
function recRanks(rec, p) {
  const by = list => list.slice().sort((a, b) => b.r - a.r).indexOf(p) + 1, st = recProfile(p).state;
  return { nat: by(rec.pool), pos: by(rec.pool.filter(q => q.pos === p.pos)), state: by(rec.pool.filter(q => recProfile(q).state === st)) };
}
// What your staff knows: potential as a range and development speed, sharper with time on your board
function potRange(p) {
  const known = Math.min(6, p.pr ? Math.max(0, (SEASON.week || 1) - 1) : 0), w = 9 - known, mid = Math.round(p.r + 6 + ((hashSeed(`${p.id}:pot`) % 13) - 6));
  return [clamp(mid - w, 20, 99), clamp(mid + w, 20, 99)];
}
// A signed player's development speed shows in his work ethic (crecruit.js colSigningDay)
function devApply(c, p) { c.eth = clamp((c.eth || 50) + DEV[devOf(p)][1], 1, 99); return c; }

/* ---------- Staying in school ---------- */
// Your juniors and seniors who could leave early: a projection, and your pitch to stay. A pitch halves
// his chance of going (more with a strong Recruiting rating). Three pitches an offseason.
const STAY_PITCHES = 3;
// (his rating less his level's discount, against where drafted players with that grade really go)
const PROJ_R1 = 75, PROJ_R2 = 69, PROJ_MID = 64;
const draftGradeOf = (p, cls) => ovr(p, p.pos) - (DRAFT_DISC[cls] || 0);
function draftProjection(p, cls) {
  const o = draftGradeOf(p, cls);
  return o >= PROJ_R1 ? "a first-round pick" : o >= PROJ_R2 ? "a second- or third-round pick" : o >= PROJ_MID ? "a mid-round pick" : "a late-round pick or undrafted";
}
const stayLeft = () => STAY_PITCHES - ((SEASON.stay && SEASON.stay.y === SEASON.year ? SEASON.stay.ids : []).length);
function pitchStay(id) {
  const s = mySchool(), p = s.players.find(q => q.id === id);
  if (!p || p.stay === SEASON.year || stayLeft() <= 0) return "";
  if (!SEASON.stay || SEASON.stay.y !== SEASON.year) SEASON.stay = { y: SEASON.year, ids: [] };
  SEASON.stay.ids.push(id); p.stay = SEASON.year;
  return `You made your pitch to ${fullName(p)}. He's much less likely to leave. ${plural(stayLeft(), "pitch", "pitches")} left.`;
}
// (cyear.js leavesEarly: how much a pitch cuts his chance)
const stayMul = p => p.stay != null && p.stay >= (SEASON ? SEASON.year - 1 : 0) ? .5 - Math.min(.25, Math.max(0, ((CAREER && CAREER.coach && CAREER.coach.rct) || 40) - 40) / 160) : 1;

/* ---------- Workouts: the combine and pro days ---------- */
// The top 330 prospects by consensus go to the combine; the rest work out at their pro days. A workout
// better than his ratings promise raises his stock (cmbz, -2 to +2), which every team's grade counts.
const COMBINE_N = 330;
function workoutZ(p) {
  const e40 = 4.24 + (99 - p.r.spd) * .0125, eb = 4 + p.r.str * .3;
  return clamp(Math.round(((e40 - p.cmb.f40) * 25 + (p.cmb.bench - eb) * .25) * 10) / 10, -2, 2);
}
// (worked out from his ratings when needed, not stored: the draft class is a big part of the save)
const cmbzOf = p => (p.cmb ? workoutZ(p) : 0);
const shuttleOf = p => { const g = seededRandom(hashSeed(`${p.id}:shuttle`)); return Math.round((4.0 + (99 - p.r.spd) * .008 + (99 - (p.r.elu || 50)) * .004 + (g() - .5) * .08) * 100) / 100; };

/* ---------- Mock drafts ---------- */
// Two first-round mocks from the national writers: after the season, and after the workouts
function mockDraft(W, D, k) {
  const C = draftPlayers(D), picks = (D.picks || draftPicksFor(W)).filter(pk => pk.rd === 1);
  const g = seededRandom(hashSeed(`${D.year}:mock:${k}`)), val = id => { const p = C.by[id]; return ovr(p, p.pos) + (p.pot || 0) - 2 * discOf(p) + (k === 2 ? cmbzOf(p) * 2 : 0) + (g() - .5) * 8; };
  const order = C.order.slice(0, 60).map(id => [id, val(id)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  return picks.map((pk, i) => { const p = C.by[order[i]]; return p ? `${pk.n}. ${schoolName(W.schools[pk.team])}: ${fullName(p)}, ${posName(p.pos)}, ${p.col || "college"}${p.you ? " (you coached him)" : ""}` : ""; }).filter(Boolean);
}

/* ---------- Your players in the pros ---------- */
// CAREER.alumni: [{ pid, name, pos, col, year, rd, n, team }], noted as the draft takes them (pdraft.js makePick)
function noteAlum(W, D, pick, p) {
  if (typeof CAREER === "undefined" || !CAREER || !p || !p.you) return;
  const A = CAREER.alumni = CAREER.alumni || [];
  if (A.some(x => x.pid === p.id)) return;
  A.push({ pid: p.id, name: fullName(p), pos: p.pos, col: p.col || "", year: D.year, rd: pick.rd, n: pick.n, team: pick.team });
  if (A.length > 200) A.splice(0, A.length - 200);
}
// Where each one is now: his team and his rating, or out of the league
function alumniNow() {
  const W = typeof proWorld === "function" ? proWorld() : null, A = (CAREER && CAREER.alumni) || [];
  if (!W || !A.length) return [];
  const where = {};
  inWorld(W, () => Object.values(W.schools).forEach(s => { const list = isFull(s) ? s.players.concat(s.ps || []) : proRoster(s).players; list.forEach(p => { where[p.id] = [s, p]; }); }));
  return A.slice().reverse().map(a => {
    const x = where[a.pid], yrs = (W.year || a.year) - a.year + 1;
    return `${a.name}, ${posName(a.pos)}, from ${a.col}. Drafted in ${a.year}, round ${a.rd}, pick ${a.n}. ${x ? `Now with the ${schoolName(x[0])}, rated ${ovr(x[1], x[1].pos)}, in his ${ordinal(Math.max(1, yrs))} season.` : "Out of the league now."}`;
  });
}

/* ---------- The Hall of Fame ---------- */
// Each league year, up to three retiring players with long, strong careers (rating at the end plus
// 1.2 a season, 95 or more), and any retired coach with a great career (your own included).
// W.hof: [{ y, name, what, you }]
const HOF_BAR = 95, HOF_MAX = 3;
function hofConsider(W, p, team) {
  const v = ovr(p, p.pos) + 1.2 * (p.exp || 0);
  if (v < HOF_BAR || (p.exp || 0) < 8) return;
  (W.hofC = W.hofC || []).push({ v, name: fullName(p), what: `${posName(p.pos)}, ${plural(p.exp || 0, "season")}, last with the ${schoolName(team)}`, you: !!(CAREER && (CAREER.alumni || []).some(a => a.pid === p.id)) });
}
function hofInduct(W) {
  const C = (W.hofC || []).sort((a, b) => b.v - a.v).slice(0, HOF_MAX);
  W.hofC = [];
  W.hof = (W.hof || []).concat(C.map(x => ({ y: W.year + 1, name: x.name, what: x.what, you: x.you ? 1 : 0 })));
  if (W.hof.length > 150) W.hof.splice(0, W.hof.length - 150);
}
// A coach's Hall of Fame case when he retires: 200 wins, or 150 and three titles
function hofCoach(c, wins, titles) {
  const W = typeof proWorld === "function" ? proWorld() : null;
  if (!W || !(wins >= 200 || (wins >= 150 && titles >= 3))) return false;
  W.hof = (W.hof || []).concat([{ y: (W.year || 0) + 1, name: `Coach ${coachName(c)}`, what: `${wins} wins and ${plural(titles, "title")}`, you: 1, coach: 1 }]);
  return true;
}
