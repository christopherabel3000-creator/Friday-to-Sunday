// The audibles and disguises switch: off, no stop at the line and neither team audibles or disguises.
const { load } = require("./load.js");
let checks = 0, fails = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const sb = load(), g = sb.__get;
const start = you => g(`(() => { APP = { v: 1, screen: "home", ex: null, view: null }; newExhibition(); APP.ex.you = ${JSON.stringify(you)}; startExhibition(); APP.screen = "game"; })()`);
// Anything but a play call: the computer decides, and the coin toss is answered
const step = () => g(`if (S.phase === "toss") { if (S.toss.step === "call") tossCall("heads"); else tossChoose(S.toss.hs ? "defense" : "receive"); tossNext(); } else autoStep();`);
// Plays a whole game as one team's coach. Counts stops at the line, audibles, disguises and snaps.
function play() {
  let n = 0, los = 0, aud = 0, fake = 0, snaps = 0, picker = 0;
  while (g("S.phase") !== "final" && n++ < 6000) {
    const ph = g("S.phase");
    if (ph === "los") { los++; g("audible(null)"); }
    else if (ph === "call") {
      if (g("S.side") === "def" && /Disguise it/.test(g("vCall()"))) picker++;
      g(`(() => { const off = S.side === "off", pk = pkgChoices(off).includes(S.pkgSel) ? S.pkgSel : pkgChoices(off)[0]; S.pkgSel = pk; S.sel = (off ? offCallsFor(pk) : defCallsFor())[0]; S.disgOn = true; lock(); })()`);
    } else {
      if (ph === "result" && g("!!OFFP[S.last.offId]")) { snaps++; if (g("!!S.last.aud")) aud++; if (g("!!(S.look && S.look.fake)")) fake++; }
      step();
    }
  }
  return { done: g("S.phase") === "final", los, aud, fake, snaps, picker };
}
start(0);
ok(g("audPref") === true && g("audiblesOn()") === true, "on by default");
const on = play();
ok(on.done && on.los > 10 && on.fake > 0 && on.picker > 0, `on: stops at the line and disguises (${JSON.stringify(on)})`);
start(0); g(`act("audtoggle")`);
ok(g("audPref") === false && g("audiblesOn()") === false, "the switch turns them off in the game being played");
const off = play();
ok(off.done && off.snaps > 50 && !off.los && !off.aud && !off.fake && !off.picker, `off: a whole game with none of it, for either team (${JSON.stringify(off)})`);
start(1);
ok(g("audiblesOn()") === false, "the next game remembers");
ok(/exaud" data-v="0" aria-pressed="true"/.test(g("vExhibition()")), "and so does the exhibition's setup");
start("watch");
ok(g("audiblesOn()") === true, "two computer teams always have them");
// Back on, then off at the line: this snap finishes, the next one doesn't stop
g(`act("exaud", { v: "1" })`); if (!g("audPref")) g("setAudibles(true, false)");
start(0);
let k = 0; while (g("S.phase") !== "los" && k++ < 500) { if (g("S.phase") === "call") g(`(() => { const off = S.side === "off", pk = pkgChoices(off)[0]; S.pkgSel = pk; S.sel = (off ? offCallsFor(pk) : defCallsFor())[0]; lock(); })()`); else step(); }
ok(g("S.phase") === "los" && /Audibles and disguises on</.test(g("vLOS()")), "the audible screen has the switch");
g(`act("audtoggle")`);
ok(g("S.phase") === "los" && /Audibles and disguises off</.test(g("vLOS()")), "turned off at the line, the read already on screen stays");
g(`act("audible")`);
ok(g("S.phase") !== "los" && play().los === 0, "and no snap after it stops there");
console.log(`${checks - fails}/${checks} checks passed`);
process.exit(fails ? 1 : 0);
