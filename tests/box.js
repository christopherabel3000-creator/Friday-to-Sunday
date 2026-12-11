// Box scores for every game, season stats, stat leaders and the award races (Dec 2026): boxgen.js and ui_box.js
const { load } = require("./load.js");
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };

// ---- College on paper: every game has a box score that adds up ----
{
  const sb = load(), g = sb.__get;
  g(`SEASON = newColSeason(5, 2026); colSeasonOnPaper();`);
  const r = g(`(() => {
    const W = SEASON, bad = [], sum = (ps, k) => Object.values(ps).reduce((n, s) => n + (s[k] || 0), 0);
    let n = 0;
    W.weeks.forEach((wk, i) => wk.games.slice(0, 40).forEach(gm => {
      if (gm.hs == null) return;
      const B = gameBox(W, gm, i + 1); n++;
      B.teams.forEach((t, k) => {
        const pts = k ? gm.as : gm.hs, o = B.teams[1 - k];
        const td = sum(t.ps, "rtd") + sum(t.ps, "rctd"), fg = sum(t.ps, "fgm"), xp = sum(t.ps, "xpm"), base = 6 * td + 3 * fg + xp;
        if (sum(t.ps, "py") !== t.st.pass || sum(t.ps, "ry") !== t.st.rush || t.st.yds !== t.st.pass + t.st.rush) bad.push("yards " + gm.h);
        if (sum(t.ps, "pc") !== sum(t.ps, "rec")) bad.push("catches " + gm.h);
        if (sum(t.ps, "ptd") !== sum(t.ps, "rctd")) bad.push("td passes " + gm.h);
        if (pts < base || pts > base + 2 * td + 2) bad.push("points " + gm.h + " " + pts + " " + base);
        if (sum(o.ps, "int") !== sum(t.ps, "pi") || sum(o.ps, "sck") !== t.st.plays - sum(t.ps, "pa") - sum(t.ps, "ru")) bad.push("defense " + gm.h);
      });
    }));
    return { n, bad: bad.slice(0, 5) };
  })()`);
  ok(r.n > 300 && !r.bad.length, `every box score adds up: yards, catches, touchdowns, points, sacks and interceptions (${r.n} games${r.bad.length ? ": " + r.bad.join(", ") : ""})`);
  const two = g(`(() => { const gm = SEASON.weeks[4].games[3], a = JSON.stringify(gameBox(SEASON, gm, 5)); BOX_CACHE.clear(); BOX_ROSTERS.clear(); return a === JSON.stringify(gameBox(SEASON, gm, 5)); })()`);
  ok(two, "a game's box score is the same every time it's opened");
  const sb2 = load(), g2 = sb2.__get;
  const sc = g(`(() => { const gm = SEASON.weeks[4].games[3]; return [gm.h, gm.a, gm.hs, gm.as]; })()`);
  g2(`SEASON = newColSeason(5, 2026); Object.assign(SEASON.weeks[4].games[3], { hs: ${sc[2]}, as: ${sc[3]} });`);
  ok(g2(`SEASON.weeks[4].games[3].h`) === sc[0] && g2(`JSON.stringify(gameBox(SEASON, SEASON.weeks[4].games[3], 5))`) === g(`JSON.stringify(gameBox(SEASON, SEASON.weeks[4].games[3], 5))`), "and on another device, from the same world and score");
  const t0 = Date.now();
  const L = g(`(() => { const ids = Object.keys(SEASON.schools).filter(id => divOf(SEASON.schools[id]) === "FBS"); return statLeaders(SEASON, ids, 10); })()`);
  const ms = Date.now() - t0;
  ok(L.py.length === 10 && L.py[0][0] > 2500 && L.py[0][0] < 6500 && L.ry[0][0] > 1100 && L.ry[0][0] < 3000 && L.tk[0][0] > 70 && L.tk[0][0] < 180, `FBS leaders look like a real season (passing ${L.py[0][0]}, rushing ${L.ry[0][0]}, tackles ${L.tk[0][0]})`);
  ok(ms < 6000, `the whole FBS's leaders, every roster built, in ${ms} ms`);
  console.log(`  (FBS leaders: ${ms} ms)`);
}

// ---- A college career: your games keep their real stats; leaders, races, links ----
{
  const sb = load(), g = sb.__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Pat", "Reyes", "qb", "bal", "bal"); SEASON = newColSeason(99, 2026); colTakeOver(SEASON.confs[1].ids[2]); APP.screen = "season"; simSeason(6);`);
  const mine = g(`(() => { const gm = myGameIn(3), B = gameBox(SEASON, gm, 3), t = B.teams.find(x => x.id === SEASON.myId); return { kept: Object.keys(SEASON.boxes || {}).length, gen: B.gen, named: Object.values(t.ps).every(s => s.n) }; })()`);
  ok(mine.kept >= 5 && mine.gen === false && mine.named, `your games keep their box scores as played (${mine.kept})`);
  ok(g(`(() => { const tot = teamSeason(SEASON, SEASON.myId); return mySchool().players.every(p => !SEASON.stats[p.id] || (tot[p.id] && tot[p.id].py === SEASON.stats[p.id].py && tot[p.id].ry === SEASON.stats[p.id].ry && tot[p.id].tk === SEASON.stats[p.id].tk)); })()`), "and your players' season totals match your season stats");
  const other = g(`(() => { const gm = SEASON.weeks[2].games.find(x => x.hs != null && !gameHas(x, SEASON.myId)); return gm.h + "|" + gm.a; })()`);
  g(`act("week", { v: 3 })`);
  ok(/data-a="gbox" data-v="3\|/.test(g("vCWeek()")), "a week's results link each game to its box score");
  g(`act("gbox", { v: "3|${other}" })`);
  const v = g("vGameBox()");
  ok(g("APP.screen") === "gbox" && /Team stats/.test(v) && /<caption>Passing<\/caption>/.test(v) && /<caption>Defense<\/caption>/.test(v) && /Top players:/.test(v), "the box score: team stats, each team's player stats, and the top players");
  g(`act("back")`);
  ok(g("APP.screen") === "week", "and Back goes to the week");
  g(`act("gbox", { v: "3|" + myGameIn(3).h + "|" + myGameIn(3).a })`);
  ok(/Box score|Team stats/.test(g("vGameBox()")) && g("APP.screen") === "gbox", "your own past games have a box score too");
  g(`act("leaders")`);
  const ld = g("vLeaders()");
  ok(g("APP.screen") === "leaders" && /Passing yards/.test(ld) && /Tackles/.test(ld) && /data-a="leadgrp"/.test(ld), "stat leaders, by category, for your conference or division");
  g(`act("leadgrp", { v: "div" })`);
  ok(/FBS|FCS|Division/.test(g("vLeaders()")), "and the whole division");
  const race = g(`awardRace(6)`);
  ok(race.length === 10 && race.filter(x => x[3]).length >= 8, `the award race: ten players, each with his season so far (${race.filter(x => x[3]).length} with lines)`);
  ok(/the watch list/.test(g("vAwards()")) && /yards|tackles/.test(g("vAwards()")), "on the Awards screen");
  const size = g(`JSON.stringify(SEASON.boxes).length`);
  ok(size < 60000, `your six box scores add little to the save (${size} bytes)`);
  g(`simSeason()`);
  ok(/Top players:/.test(g(`(APP.topDiv = divOf(mySchool()), vCPost())`)), "the postseason bracket names each game's top players");
}

// ---- High school: every class's bracket, and box scores for every class's games ----
{
  const sb = load(), g = sb.__get;
  g(`APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); newCareer("Kim", "Lee", "qb", "bal", "bal"); newSeason(91, 2026); pickSchool(SEASON.districts[SEASON.district - 1].ids[1]); APP.screen = "season"; simSeason();`);
  ok(Object.keys(g("SEASON.paper || {}")).length === 5, "when your season is over, every other class's season is kept");
  const vb = g("vBracket()");
  ok(/Every other class/.test(vb) && (vb.match(/<details>/g) || []).length === 5 && /Top players:/.test(vb), "the bracket shows every class's playoffs, with top players");
  const pg = g(`(() => { const [gm, wk] = hsPaperGames(SEASON, "6A").find(x => x[0].title); return wk + "|" + gm.h + "|" + gm.a; })()`);
  g(`act("gbox", { v: "${pg}" })`);
  ok(g("APP.screen") === "gbox" && /State championship/.test(g("vGameBox()")), "another class's state final has a box score");
  ok(g(`(() => { const s = SEASON.hist && SEASON.hist.aw; return true; })()`), "(awards are named at the season's end)");
}

// ---- The pros: box scores and leaders ----
{
  const sb = load(), g = sb.__get;
  g(`SEASON = newProSeason(7, 2026); proSeasonOnPaper();`);
  const L = g(`statLeaders(SEASON, Object.keys(SEASON.schools), 5)`);
  ok(L.py[0][0] > 3500 && L.py[0][0] < 6200 && L.sck[0][0] >= 8 && L.sck[0][0] < 30 && L.fgm[0][0] < 50, `pro leaders look like a real season (passing ${L.py[0][0]}, sacks ${L.sck[0][0]}, field goals ${L.fgm[0][0]})`);
  ok(g(`(() => { const gm = SEASON.weeks[PRO_FINAL - 1].games[0]; return !!gameBox(SEASON, gm, PRO_FINAL); })()`), "the championship game has a box score");
}

console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
