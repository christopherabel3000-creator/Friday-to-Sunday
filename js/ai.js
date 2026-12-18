// Friday to Sunday: scouting and the computer coordinator (from Gridiron Duel, with each team's coach
// in place of the difficulty setting, and kicking decisions that know their own kicker)
"use strict";

/* ---------- Scouting ---------- */
// Every snap is charted for both coaches: what the offense ran and what the defense played, by situation.
// Older snaps fade, so a coach who changes things up is noticed. Computer coordinators lean their calls
// toward whatever beats the opponent's habits, but never stop mixing, so a coach can counter them in turn.
const SCOUT_DECAY = .9;  // each new snap in a situation shrinks the weight of the older ones
// How fast a coach trusts a tendency, and how hard it counters, come from the coach's ratings (CP)
const scoutBucket = () => S.twoPt || S.toGo <= 3 ? "s" : S.toGo <= 7 ? "m" : "l";
const BUCKET_TEXT = { s: "short yardage", m: "medium-yardage downs", l: "long-yardage downs" };
function scoutOf(t) {
  S.scout = S.scout || [null, null];
  const s = S.scout[t] || (S.scout[t] = {});
  s.o = s.o || {}; s.d = s.d || {}; s.dp = s.dp || {};
  return s;
}
function bump(map, key, item) {
  const m = map[key] = map[key] || {};
  Object.keys(m).forEach(k => { m[k] *= SCOUT_DECAY; });
  m[item] = (m[item] || 0) + 1;
}
function scoutRecord() {
  if (isST(S.offPkg)) return;
  const b = scoutBucket(), opk = S.offPkg;
  if (OFFP[S.offCall] && S.offCall !== "hm") {
    const s = scoutOf(S.poss);
    bump(s.o, b, S.offCall); bump(s.o, b + "|" + opk, S.offCall); bump(s.o, "*", S.offCall);
  }
  if (isDefCall(S.defCall)) {
    const s = scoutOf(1 - S.poss);
    bump(s.d, b, S.defCall); bump(s.d, "*", S.defCall);
    if (DEF_PKGS[S.defPkg]) { bump(s.dp, b, S.defPkg); bump(s.dp, b + "|" + opk, S.defPkg); }
  }
}
// Blend charted situations (most specific first) into shares that add up to 1, plus how much coach
// t trusts them
function tendency(map, keys, t) {
  const f = {}; let n = 0;
  keys.forEach(([k, wt]) => { const m = map[k]; if (!m) return; for (const id in m) { f[id] = (f[id] || 0) + m[id] * wt; n += m[id] * wt; } });
  if (n < .5 || !CP(t).scout) return null;
  for (const id in f) f[id] /= n;
  return { f, conf: n / (n + CP(t).prior) };
}
const adaptMul = (e, t) => clamp(Math.exp(CP(t).adapt * e), .2, 5);
const clashFor = (off, opk, dpk) => { const cl = ((CLASH[opk] || {})[dpk]) || { run: 0, pass: 0 }; return OFFP[off].kind === "run" ? cl.run : cl.pass; };
// The offense's habits in this situation, given the personnel they just sent out, as the defense sees them
const offTend = () => tendency(scoutOf(S.poss).o, [[scoutBucket() + "|" + S.offPkg, 1], [scoutBucket(), .5], ["*", .15]], 1 - S.poss);
const topOf = f => Object.keys(f).sort((a, b) => f[b] - f[a])[0];

/* ---------- Computer coordinator ---------- */
// Lean on the run: tuned in Gridiron Duel so the computer runs on about 40% of its calls in a pro game
const RUN_BIAS = 3.3;
// Small schools run more. Each team also leans toward whatever its players do best: a team with a
// good back and a weak passer runs more, and the reverse.
const LEVEL_RUN = { hs: 2.2, pro: 1 };
function runLean(t) {
  const tm = S.teams[t];
  if (tm.rl == null) {
    const u = unitRatings(tm), run = (u.rb + u.runBlock) / 2, pass = (u.qb * 2 + u.wr + u.passPro) / 4;
    tm.rl = RUN_BIAS * (LEVEL_RUN[S.cfg.level] || 1) * clamp(Math.exp(.04 * (run - pass)), .55, 1.8);
  }
  return tm.rl;
}
// Team identity: the computer leans into its own style and away from what the other side's style does well
const STYLE_LEAN = 1.1, STYLE_COUNTER = .6;
function mixOf(ids, f) { const w = {}; let n = 0; ids.forEach(id => { w[id] = Math.exp(STYLE_LEAN * f(id)); n += w[id]; }); for (const id in w) w[id] /= n; return w; }
// How a defense with this style tends to call it, and how an offense with this style tends to call it
const defStyleMix = s => mixOf(DEF_IDS, d => ((DEF_STYLES[s] || DEF_STYLES.bal).calls || {})[d] || 0);
const offStyleMix = s => mixOf(OFF_IDS, p => offStyleEdge(p, s));
function cpuOffStyle(w) {
  const me = S.poss, os = offStyleOf(me), ds = defStyleOf(1 - me), mx = defStyleMix(ds), mx0 = defStyleMix("bal");
  Object.keys(w).forEach(k => {
    if (!M[k]) return;
    let e = 0, e0 = 0;
    for (const d in mx) e += mx[d] * (M[k][d] - defStyleEdge(k, d, ds));
    for (const d in mx0) e0 += mx0[d] * (M[k][d] - defStyleEdge(k, d, "bal"));
    w[k] *= clamp(Math.exp(STYLE_LEAN * (offStyleEdge(k, os) - offStyleEdge(k, "bal")) + STYLE_COUNTER * CP(me).counter * (e - e0)), .3, 3);
  });
}
function cpuDefStyle(w) {
  const ds = defStyleOf(1 - S.poss), os = offStyleOf(S.poss), q = offStyleMix(os), q0 = offStyleMix("bal");
  Object.keys(w).forEach(d => {
    if (!isDefCall(d)) return;
    let e = 0, e0 = 0;
    for (const p in q) e += q[p] * M[p][d];
    for (const p in q0) e0 += q0[p] * M[p][d];
    w[d] *= clamp(Math.exp(STYLE_LEAN * (((DEF_STYLES[ds].calls) || {})[d] || 0) - STYLE_COUNTER * CP(1 - S.poss).counter * (e - e0)), .3, 3);
  });
}
function cpuOffPkg() {
  const diff = S.teams[S.poss].score - S.teams[1 - S.poss].score, late = S.quarter >= 4 && S.clock <= 180 && !noClock();
  let w;
  if (S.twoPt) w = { p11: 2, p12: 2, p13: 1, jumbo: 1, p10: 1 };
  else if (S.toGo <= 1) w = { jumbo: 3, p13: 2, p21: 2, p12: 1 };
  else if (late && diff < 0) w = { p10: 3, p11: 4 };
  else if (S.toGo <= 3) w = { p12: 3, p21: 2, p13: 1, p11: 2, jumbo: .5 };
  else if (S.toGo >= 8) w = { p10: 3, p11: 5, p12: 1 };
  else w = { p11: 5, p12: 2, p21: 1, p10: 1, p13: .7 };
  // Send out the personnel that matches up best with the packages this defense has been using here
  const dp = scoutOf(1 - S.poss).dp, b = scoutBucket();
  Object.keys(w).forEach(pk => {
    const t = tendency(dp, [[b + "|" + pk, 1], [b, .4]], S.poss); if (!t) return;
    let e = 0;
    for (const d in t.f) { const cl = ((CLASH[pk] || {})[d]) || { run: 0, pass: 0 }; e += t.f[d] * Math.max(cl.run, cl.pass); }
    w[pk] *= clamp(Math.exp(.6 * t.conf * e), .3, 4);
  });
  return wpick(w);
}
function cpuDefPkg() {
  const w = ({ p10: { dime: 3, nickel: 3, base: .3 }, p11: { nickel: 5, base: 1.5, dime: 1 }, p12: { base: 4, nickel: 2 },
    p21: { base: 5, nickel: 1 }, p13: { base: 4, goal: 1 }, jumbo: { goal: 3, base: 2 },
    punt: { base: 3, nickel: 1 }, fgu: { base: 2, goal: 2 } })[S.offPkg || "p11"];
  const x = Object.assign({ base: 0, nickel: 0, dime: 0, goal: 0 }, w);
  if (S.toGo >= 8) { x.dime += 2; x.nickel += 1; x.goal = 0; }
  if (S.spot >= 95 || S.twoPt) x.goal += 2;
  if (S.toGo <= 1) x.goal += 1.5;
  // Match the package to what this offense actually runs from this personnel, not just the down and distance
  const t = !isST(S.offPkg) && offTend();
  if (t) Object.keys(x).forEach(pk => {
    let e = 0;
    for (const p in t.f) e += t.f[p] * pkgEdge(p, S.offPkg, pk);
    x[pk] = (x[pk] + .2) * adaptMul(-t.conf * e, 1 - S.poss);
  });
  return wpick(x);
}
// Scale play weights by how well each play suits the chosen package
function fitWeights(w) {
  const f = PKG_FIT[S.offPkg] || {};
  Object.keys(w).forEach(k => { w[k] *= Math.max(.12, 1 + .45 * (f[k] || 0)); });
  if (S.offPkg === "jumbo") w.te = 1.2;
  return w;
}
// Kicks and fourth downs, with this team's own kicker in mind
function cpuKickCall() {
  const me = S.poss, diff = S.teams[me].score - S.teams[1 - me].score;
  // (your head coach is going for it: the only other answer is a last heave)
  if (S.goNow) return hailOK() && S.clock <= 8 ? "hm" : null;
  const late = S.quarter >= 4 && S.clock <= 180 && !noClock();
  const kd = kickDist(), fgP = fgAvailable() ? fgProbFor(me, kd) : 0;
  // High school overtime: no punts. A field goal on the second series when it's enough, on the first
  // series on 4th down.
  if (hsOT()) {
    const second = S.ot.ser === 2, need = S.teams[1 - me].score - S.teams[me].score;
    if (second && need <= 2 && fgP >= .5 && S.down >= 3) return "fg";
    if (S.down === 4 && ((second && need <= 2 && fgP >= .12) || (second && need === 3 && fgP >= .2) || (!second && fgP >= .3))) return "fg";
    return null;
  }
  // Pro overtime: trailing on the answering possession means giving the ball back loses the game
  const ot = S.quarter >= 5 ? S.ot : null;
  const lastChance = !!ot && ot.ph === 2 && me !== ot.a && diff < 0;
  const needTD = (late || lastChance) && diff < -3;
  // End of a half: kick it on any down rather than let the clock run out
  if (fgAvailable() && S.down < 4 && endHalfKick() && !needTD && fgP >= .3) return "fg";
  // A free shot at the goal after a fair catch, late in a half
  if (fcKickNow() && fgAvailable() && endHalfKick() && fgP >= .35) return "fg";
  // Pro overtime walk-off: kick early only when it's close to automatic
  if (fgAvailable() && S.down < 4 && otFgWins() && (fgP >= .9 || (S.down === 3 && fgP >= .75))) return "fg";
  // Last snap of a half and out of field goal range: throw it up
  if (hailOK() && S.clock <= 8 && (S.quarter === 2 || diff <= 0) && !(fgP >= .3 && diff >= -3)) return "hm";
  if (S.down !== 4) return null;
  // Late and behind: a field goal when three points are enough, otherwise go for it
  if (lastChance || (late && diff < 0)) return !needTD && diff >= -3 && fgP >= .35 ? "fg" : null;
  // Fourth down. Small-school coaches go for it a lot more than the pros, and only kick when their
  // kicker is likely to make it.
  if (S.spot >= 80) {
    if (S.toGo <= 2 && fgP < .9) return null;
    if (S.toGo <= 5 && fgP < .75) return null;
    return fgP >= .5 ? "fg" : null;
  }
  if (S.spot >= 60) {
    if (S.toGo <= 2) return null;
    if (fgP >= .55) return "fg";
    if (S.toGo <= 4 && S.spot >= 65) return null;
  } else if (S.toGo <= 1 && S.spot >= 40) return null;
  // A rare fake when it's short yardage
  if (S.toGo <= 4 && rand() < .04) return S.spot < 62 || fgP < .3 ? "fp" : "ffg";
  return "punt";
}
// How the computer punts: pin them from around midfield, boom it when backed up deep. A coach with
// better Game management picks the situational punt more often.
function cpuPuntKind() {
  const c = S.teams[S.poss].coach || {}, sharp = clamp(.35 + .012 * ((c.gm || 42) - 20), .35, 1);
  if (S.spot >= 50 && rand() < sharp) return "pin";
  if (S.spot <= 20 && rand() < sharp * .8) return "boom";
  return "normal";
}
// The computer leans toward the plays its team knows
// A team's scheme plays join its call sheet, called in the same situations as the base play each is
// closest to (Milestone 7)
// (a base play and the scheme plays like it share its weight, a quarter more for each scheme play)
function schemeWeights(w, ids) {
  const by = {};
  ids.forEach(id => { const b = lk(id); if (w[b] != null) (by[b] = by[b] || []).push(id); });
  for (const b in by) { const n = by[b].length, each = w[b] * (1 + .25 * n) / (1 + n); w[b] = each; by[b].forEach(id => { w[id] = each; }); }
  return w;
}
function knownWeights(w, t) { Object.keys(w).forEach(k => { if (OFFP[k] || DEFP[k]) w[k] *= masteryPref(masteryOf(t, k)); }); return w; }
function cpuOff() {
  if (S.twoPt) return wpick(knownWeights(fitWeights(schemeWeights({ ir: 4, or: 1.5, sc: 1, sp: 3.5, ms: 2, dp: .3, pa: 2 }, schemePlaysAt(offStyleOf(S.poss), gameLvl()))), S.poss));
  if (kneelAvailable()) {
    const lead = S.teams[S.poss].score - S.teams[1 - S.poss].score;
    if (lead > 0 || (lead === 0 && S.spot < 50)) return "kneel";
  }
  const kick = cpuKickCall();
  if (kick) return kick;
  const me = S.poss, diff = S.teams[me].score - S.teams[1 - me].score;
  const late = S.quarter >= 4 && S.clock <= 180 && !noClock();
  const w = { ir: 3, or: 2, dr: .3, sc: 1.5, sp: 3, ms: 2, dp: 1.5, pa: 2 };
  if (sneakOK()) w.qs = 5;
  if (S.toGo >= 8) { w.ir = 1; w.or = 1; w.dr = .4; w.sc += 1; w.sp += 2; w.ms += 1; w.dp += 2; w.pa += 1; }
  if (S.toGo <= 2) { w.ir += 3; w.or += 1; w.dr = .3; w.dp = .7; }
  if (S.spot >= 88) { w.dp = .3; w.ir += 1; w.ms += 1; }
  if (late && diff < 0) { w.ir = .5; w.or = .5; w.dr = .2; w.dp += 2; w.sp += 1; w.ms += 1; }
  // Way ahead late: keep it on the ground and let the clock run
  if (S.quarter >= 4 && diff >= 17) { w.ir *= 2; w.or *= 1.5; w.dp *= .3; w.pa *= .5; }
  schemeWeights(w, schemePlaysAt(offStyleOf(me), gameLvl()));
  fitWeights(w);
  cpuOffStyle(w);
  const lean = late && diff < 0 ? RUN_BIAS : runLean(me);
  Object.keys(w).forEach(k => { if (k !== "qs" && OFFP[k] && OFFP[k].kind === "run") w[k] *= lean; });
  if (w.qs) w.qs *= Math.sqrt(lean);
  // Attack the defense's habits: its usual calls here, and the packages it sends out against this personnel
  const sc = scoutOf(1 - S.poss), b = scoutBucket();
  const td = tendency(sc.d, [[b, 1], ["*", .3]], me), tp = tendency(sc.dp, [[b + "|" + S.offPkg, 1], [b, .4]], me);
  const mul = {};
  Object.keys(w).forEach(k => {
    if (!M[k]) return;
    let e = 0;
    if (td) for (const d in td.f) e += td.conf * td.f[d] * M[k][d];
    if (tp) for (const pk in tp.f) e += tp.conf * tp.f[pk] * clashFor(k, S.offPkg, pk);
    w[k] *= (mul[k] = adaptMul(e, me));
  });
  planWeights(w, me, "off");
  knownWeights(w, me);
  const call = wpick(sharpen(w, me, true));
  if (td && mul[call] >= 2) {
    const top = topOf(td.f);
    if (td.f[top] >= .45 && M[call][top] >= 1) S.scoutNote = { side: "off", text: `Their offense has noticed you play ${DEFP[top].name} a lot on ${BUCKET_TEXT[b]}, and called ${OFFP[call].name} to beat it.` };
  }
  return call;
}
// Computer offenses work the sideline when they need to stop the clock
function cpuSide(id) {
  if (!sidelineOK() || !sideOn(id)) return false;
  const diff = S.teams[S.poss].score - S.teams[1 - S.poss].score;
  if (S.quarter >= 4 && diff <= 0) return rand() < .8;
  if (S.quarter === 2) return rand() < .6;
  return false;
}
function cpuDef() {
  // The kicking unit ran on: usually set up the return or go after the kick. Staying in a real
  // defense guards against the fake. Against regular personnel on 4th down they know it's a go.
  if (isST(S.offPkg)) {
    const x = rand(), fakeRisk = S.toGo <= 3 ? .1 : 0;
    if (S.offPkg === "punt") { if (x < .58 - fakeRisk) return "ret"; if (x < .72 - fakeRisk) return "blk"; }
    else if (x < .18 - fakeRisk / 2) return "blk";
  }
  const dt = 1 - S.poss;
  const w = { rb: 2, ba: 3, ma: 2, zo: 2, c3: 2, pr: 1, ab: 1, zb: 1 };
  if (S.toGo >= 8) { w.rb = .7; w.pr = 2.5; w.zo = 3; w.ab = 1.5; w.c3 = 2.5; w.zb = 1.5; }
  if (S.toGo <= 2) { w.rb = 4; w.ba = 3; w.pr = .3; w.c3 = 1.5; w.zb = .5; }
  if (S.spot >= 88) { w.pr = .2; w.ab = 2; w.zb = 1.5; }
  // Last snap of a half with the offense out of range: drop everyone deep for the Hail Mary
  if (hailOK() && S.clock <= 8 && !fgAvailable()) { w.pr += 6; w.zo += 1; }
  // Sit on the sideline when the offense needs to stop the clock
  if (sidelineOK() && S.teams[S.poss].score <= S.teams[dt].score && (S.quarter >= 4 || S.quarter === 2)) w.zo += 1.5;
  schemeWeights(w, schemeCallsAt(defStyleOf(dt), gameLvl()));
  cpuDefStyle(w);
  // Take away what this offense keeps running in this situation
  const t = !isST(S.offPkg) && offTend(), mul = {};
  if (t) Object.keys(w).forEach(d => {
    if (!isDefCall(d)) return;
    let e = 0;
    for (const p in t.f) e += t.f[p] * (M[p][d] || 0);
    w[d] = (w[d] + .15) * (mul[d] = adaptMul(-t.conf * e, dt));
  });
  planWeights(w, dt, "def");
  knownWeights(w, dt);
  const call = wpick(sharpen(w, dt, false));
  if (t && mul[call] >= 2) {
    const top = topOf(t.f);
    if (t.f[top] >= .45 && (M[top][call] || 0) <= -1) S.scoutNote = { side: "def", text: `The defense has seen a lot of ${OFFP[top].name} from you on ${BUCKET_TEXT[scoutBucket()]}, and called ${DEFP[call].name} to stop it.` };
  }
  return call;
}
// Point after: kick or go for two. The chart for the score late in the game, the kicker for the rest.
// A small school with a shaky kicker goes for two.
const TWO_P = .42; // about how often a high school two-point try from the 3 is good
function cpuPAT() {
  const t = S.patTeam, diff = S.teams[t].score - S.teams[1 - t].score, xp = fgProbFor(t, xpDist(R().tryTwo));
  if (mustGoForTwo()) return "two";
  if (hsOT()) {
    // The second series: tied after the touchdown, either one wins it; down 1, the kick only ties
    if (S.ot.ser === 2) { if (diff === 0) return xp >= .55 ? "kick" : "two"; if (diff === -1) return xp * .5 >= TWO_P ? "kick" : "two"; return "two"; }
    return xp >= .7 ? "kick" : "two";
  }
  if (S.quarter >= 4 && (diff === -2 || diff === 1 || diff === -5)) return "two";
  return xp >= .66 ? "kick" : "two";
}
// After a penalty moved the try: go for two only if it's still a decent bet from there
function cpuTry(c) {
  const wantTwo = cpuPAT() === "two", p2 = Math.max(.15, TWO_P + .02 - (R().tryTwo - c.spot) * .025);
  return wantTwo && p2 >= .25 ? "two" : "kick";
}

// The odds of converting a fourth down from here, for team t's offense
const CONVERT = [0, .64, .6, .56, .48, .41, .38, .32, .27, .21, .18];
function convertOdds(t) {
  const base = S.toGo <= 10 ? CONVERT[Math.max(1, S.toGo)] : S.toGo <= 15 ? .12 : .07;
  return clamp(base + .0065 * (sideRating(S.teams[t], "off") - sideRating(S.teams[1 - t], "def") + 1), .03, .9);
}

/* ---------- Simming ---------- */
// One step of a game in which the computer makes every decision (sims, and games nobody watches)
function autoStep() {
  switch (S.phase) {
    case "call": if (S.side === "off") startPlay(); else defStep(); break;
    case "los": cpuAudible(); resolve(); break;
    case "pat": doPAT(cpuPAT()); break;
    case "trychoice": { const c = S.tryChoice; S.tryChoice = null; S.patTeam = c.team; if (cpuTry(c) === "two") startTwo(c.spot); else doPAT("kick", xpDist(c.spot)); break; }
    case "kickchoice": doKickChoice(cpuWantsOnside(S.kickChoice.team) ? "onside" : "deep"); break;
    case "penalty": { const P = S.pen; if (P.two) chooseTwoPenalty(penOf(P.code).on === "off" ? P.good : !P.good); else choosePenalty(stateValue(P.acc, P.chooser) > stateValue(P.post, P.chooser)); break; }
    case "toss": tossNext(); break;
    case "hcask": askPass(); break;
    case "halftime": case "drive": case "close": case "fourth": startPlay(); break;
    default: cont();
  }
}
// Sim to the end: every remaining decision goes to the computer, using each team's own coach
function simToEnd() {
  if (!S || S.phase === "final") return;
  const keep = [S.teams[0].cpu, S.teams[1].cpu];
  S.teams[0].cpu = S.teams[1].cpu = true;
  S.halftimeShow = false;
  for (let i = 0; i < 5000 && S.phase !== "final"; i++) autoStep();
  S.teams[0].cpu = keep[0]; S.teams[1].cpu = keep[1];
  S.simmed = true;
}
/* ---------- Sim ahead: a possession, a quarter or a half ---------- */
// The computer calls both sides for a stretch, then the game comes back to you, with each possession
// summed up in a line (S.sum, as in a coordinator's game). Snaps count for XP like any others.
// Nothing left over from the last play: no try, kickoff or flag still to come
const settled = () => S.phase === "result" && !S.needPAT && !S.tryChoice && !S.retryTwo && !S.kickChoice && !S.twoPt;
// The quarter a sim would play: the next one, if this one has just run out
const simQuarter = () => S.quarter + (S.periodOver && settled() ? 1 : 0);
// What can be simmed from here: [[kind, label]]. The second and fourth quarters end with their halves,
// so they're offered once. Overtime goes a possession at a time.
function simChoices() {
  if (!S || !S.teams || S.phase === "final") return [];
  const q = simQuarter(), out = [["poss", "Sim this possession"]];
  if (q === 1 || q === 3) out.push(["quarter", `Sim to the end of the ${ord(q)} quarter`]);
  if (q <= 4) out.push(["half", q <= 2 ? "Sim to halftime" : "Sim to the end of regulation"]);
  return out;
}
function simAhead(kind) {
  if (!simChoices().some(x => x[0] === kind)) return false;
  const s0 = [S.teams[0].score, S.teams[1].score], q0 = simQuarter(), endQ = kind === "quarter" ? q0 : q0 <= 2 ? 2 : 4;
  // A possession that hasn't begun: the toss, a kickoff or a new period comes first
  let fresh = ["toss", "kickchoice"].includes(S.phase) || !!S.kickChoice || !!S.otEnd || (settled() && S.periodOver && S.quarter % 2 === 0);
  // With only a try left, the possession ends with it
  const otTwo = () => ncaaOT() && S.ot.n >= 3; // college's third overtime on: a two-point play is the possession
  const tryLeft = !otTwo() && (["pat", "trychoice"].includes(S.phase) || !!(S.needPAT || S.tryChoice || S.retryTwo || S.twoPt));
  let p0 = S.poss, sc = s0;
  const keep = [S.teams[0].cpu, S.teams[1].cpu], tempo = (S.tempo || [false, false]).slice(), rows = [];
  S.teams[0].cpu = S.teams[1].cpu = true;
  S.halftimeShow = false;
  // Asked by the engine before each snap, and before an overtime toss (startPlay, tossNext)
  simStop = toss => {
    // (a try belongs to its possession; from college's third overtime on, a two-point play is one)
    if (S.twoPt && !otTwo()) return false;
    if (q0 <= 4 && S.quarter > endQ) return true;
    if (toss) return !fresh && !!S.toss.ot;
    if (kind !== "poss") return false;
    if (fresh) { fresh = false; p0 = S.poss; sc = [S.teams[0].score, S.teams[1].score]; return false; }
    return tryLeft || S.poss !== p0 || S.teams[0].score !== sc[0] || S.teams[1].score !== sc[1];
  };
  try {
    for (let i = 0; i < 4000 && S.phase !== "final" && S.phase !== "simstop"; i++) {
      const last = S.last, mark = coordMark();
      autoStep();
      if (S.last !== last && S.last) rows.push(snapRow(mark));
    }
  } finally { simStop = null; S.teams[0].cpu = keep[0]; S.teams[1].cpu = keep[1]; S.tempo = tempo; }
  // On to your next decision: the halftime report, an overtime toss, or the next snap
  if (S.phase === "simstop") {
    if (q0 <= 2 && S.quarter === 3 && !(keep[0] && keep[1])) { S.hready = null; S.phase = "halftime"; }
    else if (S.toss) tossNext();
    else startPlay();
  }
  const lines = driveLines(rows, s0);
  S.sum = { at: S.log.length, lines: lines.length ? lines : ["Time ran out before another play."], sim: true };
  return true;
}
/* ---------- A coordinator's game (Milestone 6) ---------- */
// The snaps a coordinator doesn't call (the other side of the ball, and the head coach's kicks) are
// played without stopping and read as one summary when his next call comes up, at halftime or at the
// end. S.everyPlay turns that off: every play is shown. S.sum: { at: the play-by-play's length when
// it was written, lines: sentences to read }
// (or the head coach whose coordinators call the plays: the snaps he doesn't call go the same way)
const coordTeam = () => (S && S.teams ? [0, 1].findIndex(t => roleOf(t) || handing(t)) : -1);
const gameSecs = () => (noClock() ? 0 : (S.quarter <= 4 ? (4 - S.quarter) * S.cfg.qLen : 0) + S.clock);
// Where the game stood before a snap: taken by cont() (and at kickoff) in a coordinator's game, so each
// skipped play can be measured against it
function coordMark() { return { yds: [S.teams[0].st.yds, S.teams[1].st.yds], plays: [S.teams[0].st.plays, S.teams[1].st.plays], secs: gameSecs(), q: S.quarter, score: [S.teams[0].score, S.teams[1].score] }; }
// One skipped play, measured against where the game stood before it
function snapRow(mark) {
  const r = S.last, now = coordMark(), t = r.team;
  return { t, id: r.offId, scrim: !r.pat && (!!OFFP[r.offId] || r.offId === "kneel" || r.offId === "spike"), head: r.head, text: r.text, sub: r.sub || "", inj: r.injNote || "",
    yds: now.yds[t] - mark.yds[t], plays: now.plays[t] - mark.plays[t], secs: now.q === mark.q || now.q <= 4 ? Math.max(0, mark.secs - now.secs) : 0 };
}
function coordRun() {
  if (!S || !S.teams || coordTeam() < 0 || S.everyPlay) return false;
  // (a sim that stopped where his side of the ball isn't up runs on into the next summary)
  const rows = [], simmed = S.sum && S.sum.sim && S.sum.at === S.log.length ? S.sum.lines : [];
  let scores = null;
  for (let i = 0; i < 600 && S.phase === "result" && !S.youCalled && !clockStop(); i++) {
    const mark = S.cpre || coordMark();
    scores = scores || mark.score;
    rows.push(snapRow(mark));
    cont();
  }
  if (!rows.length) return false;
  const lines = simmed.concat(driveLines(rows, scores));
  // (the head coach's answer to "go for it", when he said no)
  if (S.askSaid) { lines.unshift(S.askSaid); S.askSaid = ""; }
  S.sum = { at: S.log.length, lines, clock: S.phase === "result" };
  return true;
}
// One sentence a possession ("Chargers drive: 9 plays, 62 yards, 4:10."), with how it ended when that
// wasn't a kick, then each kick as the game told it, and the score if it changed
const SIT_TAIL = /(?:^|\s)(?:[^.!]* ball\. )?\d(?:st|nd|rd|th) & [^.]*\.\s*$/;
function driveLines(rows, scores) {
  const me = S.teams.findIndex(t => !t.cpu), lines = [];
  const kick = r => r && !r.scrim && (r.id === "punt" || r.id === "fg");
  let d = null;
  const close = next => {
    if (!d) return;
    const len = `${plural(d.n, "play")}, ${d.yds < 0 ? "minus " + -d.yds : d.yds} ${Math.abs(d.yds) === 1 ? "yard" : "yards"}${d.secs ? `, ${fmtClock(d.secs)}` : ""}`;
    const how = kick(next) && next.t === d.t ? "" : " " + `${d.last.text}${d.last.sub ? " " + d.last.sub : ""}`.replace(SIT_TAIL, "").trim();
    lines.push(`${d.t === me ? "Your offense" : `${S.teams[d.t].name} drive`}: ${len}.${how}`.trim());
    d.inj.forEach(x => lines.push(x));
    d = null;
  };
  rows.forEach(r => {
    if (r.scrim) {
      if (d && d.t !== r.t) close(r);
      d = d || { t: r.t, n: 0, yds: 0, secs: 0, inj: [] };
      d.n += Math.max(1, r.plays); d.yds += r.yds; d.secs += r.secs; d.last = r;
      if (r.inj) d.inj.push(r.inj);
    } else {
      close(r);
      lines.push(`${r.text}${r.sub ? " " + r.sub : ""}`.replace(SIT_TAIL, "").trim());
      if (r.inj) lines.push(r.inj);
    }
  });
  close(null);
  if (scores && (scores[0] !== S.teams[0].score || scores[1] !== S.teams[1].score)) lines.push(`${S.teams[0].name} ${S.teams[0].score}, ${S.teams[1].name} ${S.teams[1].score}.`);
  return lines;
}

/* ---------- Key moments ---------- */
// The computer calls both sides until the game is close late (the fourth quarter or overtime, with
// the score within 8), then the coach takes over from the next snap to the end. If it never gets
// close, the game sims to the end. Returns true when it's handed over. The snaps the computer called
// earn snap XP like your own. S.key: { at: the play-by-play's length when it was handed over, note, scores }
const KEY_MARGIN = 8;
const closeLate = () => S.quarter >= 4 && Math.abs(S.teams[0].score - S.teams[1].score) <= KEY_MARGIN;
function simToMoment() {
  if (!S || !S.teams || S.phase === "final") return false;
  const keep = [S.teams[0].cpu, S.teams[1].cpu];
  S.teams[0].cpu = S.teams[1].cpu = true;
  S.halftimeShow = false;
  let close = false;
  for (let i = 0; i < 5000 && S.phase !== "final"; i++) {
    if (S.phase === "result" && closeLate()) { close = true; break; }
    autoStep();
  }
  S.teams[0].cpu = keep[0]; S.teams[1].cpu = keep[1];
  if (!close) { S.simmed = true; S.key = { at: S.log.length, note: "It never got close late, so the game was simmed to the end.", scores: scoringPlays() }; return false; }
  // (key moments hand you the plays, whoever called them until now: for this game)
  S.teams.forEach(t => { if (!t.cpu && t.hand) t.hand = null; });
  cont();
  S.key = { at: S.log.length, note: keyNote(), scores: scoringPlays() };
  return true;
}
// Where things stand when you take over: "Key moment. 4th quarter, 9:12 left. You trail 14 to 10, ball on your 35, 1st and 10."
function keyNote() {
  const me = S.teams[0].cpu ? 1 : 0, mine = S.teams[me].score, theirs = S.teams[1 - me].score;
  const when = S.quarter <= 4 ? `${ord(S.quarter)} quarter, ${fmtClock(S.clock)} left` : S.quarter === 5 ? "Overtime" : `Overtime ${S.quarter - 4}`;
  const score = mine === theirs ? `Tied ${mine} to ${theirs}` : mine > theirs ? `You lead ${mine} to ${theirs}` : `You trail ${theirs} to ${mine}`;
  const own = S.spot === 50 ? "the 50" : (S.spot < 50) === (S.poss === me) ? `your ${S.spot < 50 ? S.spot : 100 - S.spot}` : `their ${S.spot < 50 ? S.spot : 100 - S.spot}`;
  const ball = S.poss === me ? `your ball on ${own}` : `their ball on ${own}`;
  const dn = S.phase === "call" || S.phase === "los" ? `, ${ord(S.down)} and ${S.spot + S.toGo >= 100 ? "goal" : S.toGo}` : "";
  return `Key moment. ${when}. ${score}, ${ball}${dn}.`;
}
// The scoring plays so far, oldest first: "Q2 4:12, HAR: Hill runs 12 yards for a touchdown."
function scoringPlays() {
  const out = [];
  let prev = "0-0";
  S.log.slice().reverse().forEach(e => {
    if (e.score === prev) return;
    prev = e.score;
    const first = String(e.text || "").split(/(?<=\.)\s/)[0], [h, a] = e.score.split("-"), sc = `${S.teams[0].abbr} ${h}, ${S.teams[1].abbr} ${a}.`;
    // A try goes with its touchdown
    const isTry = /Extra point|Two-point/.test(e.sit || ""), last = out[out.length - 1];
    if (isTry && last) last[1] += ` ${first}`, last[2] = sc;
    else out.push([`${qLabel(e.q)}${e.q <= 4 ? " " + fmtClock(e.clock) : ""}, ${S.teams[e.team].abbr}:`, first, sc]);
  });
  return out.map(x => x.join(" ")).slice(-10);
}
