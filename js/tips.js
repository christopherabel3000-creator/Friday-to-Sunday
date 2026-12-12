// Friday to Sunday: tips for the developer, in the iPhone app only (never on the website). Six
// optional tips, sold as consumable in-app purchases through Apple. A tip unlocks nothing: the game
// says thank you, and that's all. The prices come from the App Store, in the player's own currency.
"use strict";

const TIP_KEYS = ["small", "medium", "large", "generous", "huge", "massive"];
const TIP_IDS = TIP_KEYS.map(k => `com.playbyear.fridaytosunday.tip.${k}`);
const TIP_NAMES = { small: "Small tip", medium: "Medium tip", large: "Large tip", generous: "Generous tip", huge: "Huge tip", massive: "Massive tip" };
// list: the products from the App Store (null until asked, false if they couldn't be loaded);
// busy: a purchase sheet is open; msg: the last result, read out and shown
const tipState = { list: null, loading: false, busy: false, msg: "", thanked: false };

// The in-app purchase plugin, only inside the iPhone app
function tipsPlugin() {
  try {
    const C = typeof window !== "undefined" && window.Capacitor;
    return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.NativePurchases || null;
  } catch (e) { return null; }
}
const tipsOn = () => !!tipsPlugin();

// The main menu and the Career tab show this panel in the app only
function tipsPanel() {
  if (!tipsOn()) return "";
  return `<section class="panel">
      <span class="eyebrow">Support</span>
      <p class="muted">Friday to Sunday is free, with no ads. If you enjoy it, an optional tip helps pay for new features, new sounds and more games.</p>
      <button class="btn ghost" data-a="tips">Leave a tip</button>
    </section>`;
}

// Asks the App Store for the tips and their prices, then draws the screen again
function loadTips() {
  const P = tipsPlugin();
  if (!P || tipState.loading) return;
  tipState.loading = true;
  Promise.resolve()
    .then(() => P.getProducts({ productIdentifiers: TIP_IDS, productType: "inapp" }))
    .then(r => {
      const got = (r && r.products) || [];
      const list = TIP_IDS.map(id => got.find(p => p.identifier === id)).filter(Boolean);
      tipState.list = list.length ? list : false;
    })
    .catch(() => { tipState.list = false; })
    .then(() => {
      tipState.loading = false;
      if (APP.screen === "tips") { render(); if (tipState.list === false) announce("Tips couldn't be loaded."); }
    });
}

// One tip: Apple's purchase sheet opens; a cancel says nothing was charged
function buyTip(id) {
  const P = tipsPlugin();
  if (!P || tipState.busy || !TIP_IDS.includes(id)) return;
  tipState.busy = true; tipState.msg = "";
  render();
  announce("Opening the App Store.");
  Promise.resolve()
    .then(() => P.purchaseProduct({ productIdentifier: id, productType: "inapp", quantity: 1 }))
    .then(() => {
      tipState.thanked = true;
      tipState.msg = "Thank you! Your tip means a lot, and it helps keep Friday to Sunday growing.";
      try { localStorage.setItem("fts-tips", String((+localStorage.getItem("fts-tips") || 0) + 1)); } catch (e) {}
    })
    .catch(e => {
      const m = String((e && (e.message || e.errorMessage)) || e || "");
      tipState.msg = /cancel/i.test(m) ? "Tip cancelled. You weren't charged."
        : /pending/i.test(m) ? "Your tip is waiting for approval. Thank you!"
        : "The tip didn't go through, and you weren't charged. Please try again later.";
    })
    .then(() => {
      tipState.busy = false;
      if (APP.screen === "tips") { focusNext = { id: "tipmsg" }; render(); }
    });
}

function vTips() {
  if (tipState.list === null && !tipState.loading) loadTips();
  const L = tipState.list, dis = tipState.busy ? " disabled" : "";
  let body;
  if (L === null) body = `<p>Loading the tips from the App Store.</p>`;
  else if (L === false) body = `<p>Tips couldn't be loaded. Check your internet connection and try again.</p>
      <button class="btn ghost" data-a="tipsretry">Try again</button>`;
  else body = `<div class="choices">${L.map(p => {
      const k = TIP_KEYS[TIP_IDS.indexOf(p.identifier)];
      return `<button class="btn" data-a="tipbuy" data-v="${esc(p.identifier)}"${dis}>${esc(TIP_NAMES[k])}, ${esc(p.priceString || "")}</button>`;
    }).join("")}</div>`;
  return `
    <div class="masthead">
      <p class="eyebrow">Support</p>
      <h2 data-focus tabindex="-1">Leave a tip</h2>
      <p class="muted">Friday to Sunday is made by one developer. It's free, with no ads, and tips help pay for new features, new sounds and more games.</p>
    </div>
    ${tipState.msg ? `<section class="panel"><p id="tipmsg" tabindex="-1">${esc(tipState.msg)}</p></section>` : ""}
    <section class="panel">
      ${body}
      <p class="muted">Tips are optional and don't unlock anything. Apple handles the payment.</p>
    </section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

// The buttons
function tipsAct(a, ds) {
  switch (a) {
    case "tips":
      if (!tipsOn()) return true;
      if (APP.screen !== "tips") APP.tipsBack = APP.screen;
      tipState.msg = ""; APP.screen = "tips"; scrollTop(); return true;
    case "tipsretry": tipState.list = null; loadTips(); return true;
    case "tipbuy": buyTip(ds.v); return true;
  }
  return false;
}
