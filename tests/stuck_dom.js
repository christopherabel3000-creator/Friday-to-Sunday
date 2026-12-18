// The player report of Dec 17 2026: after the season, Home could open a dead screen, and the job market's
// filters could hide every job and then disappear. Also: an error in the middle of a sim. Tapped through the
// real page in jsdom, in high school, college and the pros.
// Usage: node tests/stuck_dom.js   (needs jsdom: npm install)
const path = require("path"), fs = require("fs");
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const ROOT = path.join(__dirname, ".."), HOST = "https://fts.test/";
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } else if (process.env.VERBOSE) console.log("ok: " + msg); };
const wait = ms => new Promise(r => setTimeout(r, ms));
class LocalOnly extends ResourceLoader {
  fetch(url) {
    if (!url.startsWith(HOST)) return null;
    const p = Promise.resolve(fs.readFileSync(path.join(ROOT, url.slice(HOST.length).split("?")[0])));
    p.abort = () => {};
    return p;
  }
}
async function openPage() {
  const errors = [], vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message || String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), { runScripts: "dangerously", resources: new LocalOnly(), pretendToBeVisual: true, virtualConsole: vc, url: HOST + "index.html", beforeParse(w) { w.scrollTo = () => {}; } });
  await new Promise(r => dom.window.addEventListener("load", r));
  await wait(0);
  const d = dom.window.document, btn = (a, v) => [...d.querySelectorAll(`#app [data-a="${a}"]`)].find(b => v == null || b.dataset.v === v);
  return { dom, d, errors, btn, ev: x => dom.window.eval(x), tap(a, v) { const b = btn(a, v); if (!b) throw new Error(`no button ${a} ${v || ""}`); b.focus(); b.click(); } };
}
const JOB = { hs: "SEASON.districts[SEASON.district - 1].ids[0]", col: '"c0"', pro: '"p9"' };
const career = (p, lv, stop) => p.ev(`newCareer("Al", "Fox", "qb", "bal", "bal"); newSeason(5151, 2026); startAt(${JOB[lv]}); simSeason(${stop || ""}); APP.screen = "season"; render();`);

(async () => {
  for (const lv of ["hs", "col", "pro"]) {
    const p = await openPage(), { ev, tap, btn } = p;
    career(p, lv);
    ev(`APP.jobRole = "co"; APP.jobCls = "6A"`);
    tap("tab", "schedule"); tap("tab", "home");
    ok(ev("APP.screen") === "season" && btn("summary"), `${lv}: with the season over, Home is still the season, with its summary`);
    tap("summary"); tap("offseason");
    ok(ev("APP.jobRole") === "all" && ev("APP.jobCls") === "all", `${lv}: last year's job filters are cleared for the new market`);
    if (ev("APP.screen") === "signing") tap("adreview");
    const there = { review: "carousel", carousel: "market", market: "stay", offseason: "nextyear" };
    for (const [screen, go] of Object.entries(there)) {
      ok(ev("APP.screen") === screen, `${lv}: the ${screen} screen`);
      for (const t of ["schedule", "roster", "build", "career"]) {
        tap("tab", t); tap("tab", "home");
        ok(ev("APP.screen") === screen && btn(go) && !btn("simweek") && !btn("simseason"), `${lv}: ${screen}, then ${t}, then Home comes back to it (${ev("APP.screen")})`);
      }
      // (any other way to the old screen, and a save left on it)
      ev(`APP.screen = "season"; render()`);
      ok(ev("APP.screen") === screen, `${lv}: the season screen leads to ${screen} in the offseason`);
      ok(ev(`(() => { APP.screen = "season"; return APP.screen = startScreen(); })()`) === screen, `${lv}: a save left on the season screen opens on ${screen}`);
      tap(go);
    }
    ok(!p.errors.length, `${lv}: no script errors (${p.errors.slice(0, 2).join(" | ")})`);
    p.dom.window.close();
  }

  // ---- The job market's filters ----
  {
    const p = await openPage(), { ev, tap, btn, d } = p;
    career(p, "hs");
    tap("summary"); tap("offseason"); if (btn("adreview")) tap("adreview"); tap("carousel"); tap("market");
    ok(ev("hcJobs().length") > 0 && ev("coordJobs().length") > 1, "head coaching and coordinator jobs to choose from");
    tap("jobrole", "hc");
    const said = () => d.getElementById("app").textContent;
    ev(`hcJobs().forEach(id => { SEASON.market.tried[id] = "no"; }); render()`);
    const left = ev("marketJobs().length");
    ok(ev("sortedJobs().length") === 0 && btn("jobrole", "hc") && btn("jobrole", "hc").getAttribute("aria-pressed") === "true" && btn("jobrole", "all"), "with the last head coaching job gone, the Role buttons stay");
    ok(said().includes(`No school wants you as its head coach right now. ${left} coordinator jobs are interested in you.`) && btn("joball"), "the market says which jobs are left, with a way to show them");
    tap("joball");
    ok(ev("sortedJobs().length") === left && d.querySelectorAll('#app [data-a="pursue"]').length === left && !btn("joball"), "Show all jobs lists every one");
    ok(d.activeElement && d.activeElement !== d.body, "and focus stays on the page");
    const gone = ev(`CLASSES.find(c => !marketJobs().some(id => jobSchool(id).cls === c))`);
    if (gone) { ev(`APP.jobCls = "${gone}"; render()`); ok(btn("jobcls", gone) && btn("jobcls", gone).getAttribute("aria-pressed") === "true" && btn("joball"), "a class with no jobs left keeps its button while it's chosen"); tap("jobcls", "all"); ok(ev("sortedJobs().length") === left, "and All brings the rest back"); }
    // One job left, and a filter hiding it
    ev(`marketJobs().slice(1).forEach(id => { SEASON.market.tried[id] = "no"; }); APP.jobRole = "hc"; render()`);
    ok(/1 coordinator job is interested in you/.test(said()) && btn("jobrole", "all") && btn("joball"), "one hidden job can be found too");
    ok(!p.errors.length, `the market: no script errors (${p.errors.slice(0, 2).join(" | ")})`);
    p.dom.window.close();
  }

  // ---- An error in the middle of a sim ----
  for (const lv of ["hs", "col", "pro"]) {
    const p = await openPage(), { ev, tap, btn, d } = p;
    career(p, lv, 4);
    // (the third week fails partway, after its games are in)
    ev(`window.__end = endOfWeek; window.__n = 0; endOfWeek = function () { if (++window.__n === 3) throw new Error("made-up error"); return window.__end(); }`);
    tap("simseason"); tap("simseason");
    for (let i = 0; i < 600 && ev("APP.screen") === "simming"; i++) await wait(25);
    ok(ev("APP.screen") === "season" && !ev("!!simJob"), `${lv}: an error mid-sim goes back to the season`);
    ok(ev("SEASON.week") === 6 && !ev("weekGames(6).some(played)"), `${lv}: at the start of the week that failed, with none of it played (week ${ev("SEASON.week")})`);
    ok(d.getElementById("acterr") && /The sim hit an error and stopped\. You're back at the start of the week.*made-up error/.test(d.getElementById("acterr").textContent) && d.activeElement.id === "acterr", `${lv}: the message has focus`);
    ok(ev("mySchool().coach === CAREER.coach"), `${lv}: your coach is still yours`);
    ev("endOfWeek = window.__end");
    tap("simseason"); tap("simseason");
    for (let i = 0; i < 1200 && ev("APP.screen") === "simming"; i++) await wait(25);
    ok(ev("SEASON.phase") === "playoffs", `${lv}: and simming works again`);
    p.dom.window.close();
  }
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})();
