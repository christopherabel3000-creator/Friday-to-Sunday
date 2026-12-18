// Sim ahead: a possession, a quarter or a half, from every kind of moment in a game.
const { load } = require("./load.js");
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const LV = ["hs", "col", "pro"];
const game = (lvl, you, role) => { const g = load().__get; g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition("${lvl}"); APP.ex.you = ${JSON.stringify(you)}; APP.ex.role = "${role || ""}"; startExhibition(); APP.screen = "game";`); return g; };
const st = g => JSON.parse(g(`JSON.stringify({ ph: S.phase, q: S.quarter, clock: S.clock, poss: S.poss, sc: [S.teams[0].score, S.teams[1].score], n: S.log.length, po: S.periodOver, cpu: S.teams.map(t => t.cpu), sum: S.sum || null, youOff: youCallOff(S.poss), sq: simQuarter(), ch: simChoices().map(x => x[0]) })`));
const one = g => g(`(() => { const p = S.phase;
  if (p === "toss") { if (S.toss.step === "call") tossCall("heads"); else tossChoose(S.toss.hs ? "defense" : "receive"); tossNext(); }
  else if (p === "call") { const off = S.side === "off", pk = pkgChoices(off).includes(S.pkgSel) ? S.pkgSel : pkgChoices(off)[0], ids = off ? offCallsFor(pk) : defCallsFor(); S.pkgSel = pk; S.sel = ids[Math.floor(Math.random() * ids.length)]; lock(); }
  else if (p === "los") audible(null);
  else if (p === "result") cont();
  else autoStep(); })()`);
const DECIDE = ["call", "toss", "halftime", "final", "result", "hcask"];
// Whole games a possession at a time
LV.forEach(lvl => [0, 1].forEach(you => {
  const g = game(lvl, you); let n = 0, bad = 0, both = 0;
  while (st(g).ph !== "final" && n++ < 120) {
    const a = st(g); g(`act("simto", { v: "poss" })`); const b = st(g);
    if (!DECIDE.includes(b.ph) || (b.n <= a.n && !/Time ran out/.test(b.sum.lines[0])) || !b.sum || b.sum.at !== b.n || !b.sum.lines.length || b.cpu[you] || !b.cpu[1 - you]) bad++;
    if (b.ph === "call" && a.ph === "call" && a.poss !== b.poss) both++;
    if ((b.sum.lines.join(" ").match(/(drive|Your offense): /g) || []).length > 1 && !/Fake!|gets run into/.test(b.sum.lines.join(" "))) bad++;
  }
  ok(st(g).ph === "final" && !bad && n >= 12 && n < 70 && both > 5, `${lvl}: a game by possessions (${n} of them, ${bad} bad)`);
}));
// Quarters and halves
LV.forEach(lvl => {
  const g = game(lvl, 0);
  while (g("S.phase") === "toss") one(g);
  ok(st(g).ch.join() === "poss,quarter,half", "the first quarter offers all three");
  g(`act("simto", { v: "quarter" })`); let x = st(g);
  ok(x.q === 2 && x.ph === "call" && x.clock > 300 && x.ch.join() === "poss,half", `${lvl}: the quarter ends in the second, at your call (${x.q}, ${x.ph}, ${x.clock})`);
  ok(/id="drivesum"/.test(g("drivePanel()")), "with the summary on the screen");
  g(`act("simto", { v: "half" })`); x = st(g);
  ok(x.ph === "halftime" && x.q === 3, `${lvl}: simming the half stops at halftime (${x.ph})`);
  g(`act("simto", { v: "quarter" })`); x = st(g);
  ok(x.q === 4 && x.ph === "call", `${lvl}: the third quarter`);
  g(`act("simto", { v: "half" })`); x = st(g);
  ok(x.ph === "final" ? x.sc[0] !== x.sc[1] : x.q >= 5 && x.sc[0] === x.sc[1], `${lvl}: the rest of regulation ends the game or goes to overtime (${x.ph}, ${x.sc})`);
});
// From any moment of a game being played, every choice works and hands the game back
LV.forEach(lvl => {
  const seen = {}; let bad = 0, tries = 0;
  for (let k = 0; k < 5; k++) {
    const g = game(lvl, k % 2);
    for (let n = 0; n < 700 && g("S.phase") !== "final"; n++) {
      if (n % 9 === 4 || ["pat", "trychoice", "kickchoice", "penalty", "los"].includes(g("S.phase")) || g("S.periodOver")) {
        const back = g("JSON.stringify(S)"), a = st(g); seen[a.ph] = 1;
        for (const c of a.ch) {
          g(`act("simto", { v: "${c}" })`); tries++;
          const b = st(g), q0 = a.sq;
          const fine = DECIDE.includes(b.ph) && b.n >= a.n && b.cpu.join() === a.cpu.join() && (c !== "quarter" || b.ph === "final" || (b.q === q0 + 1 && b.clock > 300)) && (c !== "half" || b.ph === "final" || b.ph === "halftime" || b.q >= 5);
          if (!fine) { bad++; if (bad < 4) console.log(lvl, c, a.ph, a.q, a.clock, a.po, "->", b.ph, b.q, b.clock); }
          g(`S = JSON.parse(${JSON.stringify(back)})`);
        }
      }
      one(g);
    }
  }
  ok(!bad && tries > 300, `${lvl}: ${tries} sims from ${Object.keys(seen).join(", ")}`);
});
// Coordinators, hearing summaries or every play, and a game you're only watching
["oc", "dc", "watch"].forEach(r => [false, true].forEach(every => {
  const g = game("hs", r === "watch" ? "watch" : 0, r === "watch" ? "" : r); g(`S.everyPlay = ${every}`);
  let n = 0, bad = 0;
  while (st(g).ph !== "final" && n++ < 200) {
    g(`act("simto", { v: "poss" })`); const b = st(g);
    if (!b.sum || !b.sum.lines.length || b.sum.at !== b.n || !g("drivePanel()")) bad++;
  }
  ok(st(g).ph === "final" && !bad, `${r}${every ? ", every play" : ""}: a game by possessions (${n}, ${bad} bad)`);
}));
// College's third overtime: each series is one two-point play, and simming a possession plays one
{
  let n = 0, bad = 0;
  for (let k = 0; k < 12; k++) {
    const g = game("col", k % 2);
    g(`S.phase = "result"; S.last = { offId: "ir", team: 0 }; S.toss = null; S.quarter = 7; S.clock = 0; S.ot = { kind: "ncaa", n: 3, ser: 1, first: 0, toss: 0 }; S.teams[0].score = S.teams[1].score = 20; hsotSeries(0, ""); startPlay();`);
    const a = g("S.log.length"); g(`act("simto", { v: "poss" })`); n++;
    if (g("S.log.length") - a > 3 || g("S.ot.n") !== 3 || (g("S.phase") !== "final" && g("S.poss") !== 1)) bad++;
  }
  ok(!bad, `college's third overtime goes a play at a time (${bad} of ${n} bad)`);
}
{
  const g = game("hs", 0); while (g("S.phase") === "toss") one(g);
  ok(/data-a="simahead" aria-expanded="false"/.test(g("vExtras()")) && !/data-a="simto"/.test(g("vExtras()")), "Sim ahead is closed until it's opened");
  g(`act("simahead")`);
  ok((g("vExtras()").match(/data-a="simto"/g) || []).length === 3, "then shows its choices");
  g(`act("simto", { v: "quarter" })`);
  ok(!/data-a="simto"/.test(g("vExtras()")), "and closes after a sim");
  if (process.env.SHOW) console.log(g("S.sum.lines.join('\\n')"));
}
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
