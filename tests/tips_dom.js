// Tips in the real page: none on the website; in the iPhone app (a stand-in for Apple's purchase
// plugin), the main menu offers them, the prices come from the store, and a tip, a cancel and a
// failure each say what happened.
// Usage: node tests/tips_dom.js   (needs jsdom: npm install)
const path = require("path"), fs = require("fs");
const { JSDOM, VirtualConsole, ResourceLoader } = require("jsdom");
const ROOT = path.join(__dirname, "..");
let fails = 0, checks = 0;
const ok = (c, msg) => { checks++; if (!c) { fails++; console.log("FAIL: " + msg); } };
const settle = () => new Promise(r => setTimeout(r, 0));

// The page is served from a made-up address (so it gets real storage), backed by the repo's files.
// Nothing loads from the network (no fonts).
const HOST = "https://fts.test/";
class LocalOnly extends ResourceLoader {
  fetch(url) {
    if (!url.startsWith(HOST)) return null;
    const p = Promise.resolve(fs.readFileSync(path.join(ROOT, url.slice(HOST.length).split("?")[0])));
    p.abort = () => {};
    return p;
  }
}
// extra: things to add to the page's window before it loads (the browser's compression helpers,
// stand-ins for the clipboard and the online database)
async function openPage(storage, extra) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", e => errors.push(e.message || String(e)));
  vc.on("error", e => errors.push(String(e)));
  const dom = new JSDOM(fs.readFileSync(path.join(ROOT, "index.html"), "utf8"), {
    runScripts: "dangerously", resources: new LocalOnly(), pretendToBeVisual: true, virtualConsole: vc, url: HOST + "index.html",
    beforeParse(window) {
      window.scrollTo = () => {};
      if (storage) for (const [k, v] of Object.entries(storage)) window.localStorage.setItem(k, v);
      if (extra) for (const [k, v] of Object.entries(extra)) {
        if (k === "clipboard") Object.defineProperty(window.navigator, "clipboard", { value: v, configurable: true });
        else window[k] = v;
      }
    }
  });
  await new Promise(r => dom.window.addEventListener("load", r));
  await settle();
  return { dom, w: dom.window, d: dom.window.document, errors };
}
const btn = (d, a, v) => [...d.querySelectorAll(`[data-a="${a}"]`)].find(b => v == null || b.dataset.v === String(v) || b.dataset.t === String(v));
function tap(page, a, v) {
  const b = btn(page.d, a, v);
  if (!b) throw new Error(`no button ${a} ${v == null ? "" : v}`);
  // A tap (or VoiceOver double-tap) puts focus on the button before it acts
  b.focus();
  b.click();
  return b;
}
// The element VoiceOver starts on after a tap
const focused = d => d.activeElement;
function checkScreen(page, label) {
  const d = page.d;
  ok(page.errors.length === 0, `${label}: no script errors (${page.errors.slice(0, 2).join(" | ")})`);
  [...d.querySelectorAll("button")].forEach(b => ok((b.textContent || "").trim().length > 0 || b.getAttribute("aria-label"), `${label}: every button has a name`));
  const ids = [...d.querySelectorAll("[id]")].map(e => e.id);
  ok(new Set(ids).size === ids.length, `${label}: no duplicate ids`);
  [...d.querySelectorAll("table")].forEach(t => ok(t.querySelectorAll("th").length > 0, `${label}: tables have headers`));
}



const IDS = ["small", "medium", "large", "generous", "huge", "massive"].map(k => "com.playbyear.fridaytosunday.tip." + k);
const PRICES = ["$1.99", "$4.99", "$9.99", "$19.99", "$49.99", "$99.99"];
function fakeApp(next) {
  const bought = [];
  return { bought, Capacitor: { isNativePlatform: () => true, Plugins: { NativePurchases: {
    getProducts: async o => ({ products: o.productIdentifiers.slice().reverse().map(id => ({ identifier: id, priceString: PRICES[IDS.indexOf(id)] })) }),
    purchaseProduct: async o => { bought.push(o.productIdentifier); const r = next.shift(); if (r) throw new Error(r); return { transactionId: "1" }; }
  } } } };
}
(async () => {
  // The website: no tips anywhere
  let p = await openPage();
  ok(!btn(p.d, "tips"), "the website's main menu has no tips");
  checkScreen(p, "website menu");
  // The app
  const next = [null, "User cancelled", "Something broke"], fake = fakeApp(next);
  p = await openPage(null, { Capacitor: fake.Capacitor });
  ok(!!btn(p.d, "tips"), "the app's main menu has Leave a tip");
  tap(p, "tips"); await settle(); await settle();
  const buys = [...p.d.querySelectorAll('[data-a="tipbuy"]')];
  ok(buys.length === 6, "six tips");
  ok(buys.map(b => b.textContent.trim()).join("|") === "Small tip, $1.99|Medium tip, $4.99|Large tip, $9.99|Generous tip, $19.99|Huge tip, $49.99|Massive tip, $99.99", "in order, with the store's prices: " + buys.map(b => b.textContent.trim()).join("|"));
  ok(/Leave a tip/.test(focused(p.d).textContent), "focus starts on the heading");
  checkScreen(p, "tips");
  tap(p, "tipbuy", IDS[2]); await settle(); await settle(); await settle();
  ok(fake.bought[0] === IDS[2], "the tapped tip is the one bought");
  ok(/Thank you/.test(p.d.getElementById("tipmsg").textContent) && focused(p.d).id === "tipmsg", "a tip is thanked, and the thank-you has focus");
  tap(p, "tipbuy", IDS[0]); await settle(); await settle(); await settle();
  ok(/cancelled/i.test(p.d.getElementById("tipmsg").textContent), "a cancel says so");
  tap(p, "tipbuy", IDS[5]); await settle(); await settle(); await settle();
  ok(/didn't go through/.test(p.d.getElementById("tipmsg").textContent), "a failure says so");
  ok(![...p.d.querySelectorAll('[data-a="tipbuy"]')].some(b => b.disabled), "the buttons work again after each try");
  checkScreen(p, "tips after buying");
  tap(p, "back"); await settle();
  ok(!!btn(p.d, "tips") && !p.d.getElementById("tipmsg"), "Back goes to the main menu");
  console.log(`${checks - fails}/${checks} checks passed`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log("FAIL: " + (e.stack || e)); process.exit(1); });
