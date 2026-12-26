// Friday to Sunday: the trade screen (ptrade.js). Pick a team, then add players and picks from both
// sides; the other team's answer reads out as you build. An offer from another team waits at the top.
"use strict";

const tradeTeamLine = (W, id) => {
  const s = W.schools[id], r = W.phase === "regular" ? ` (${proRecText(proRecord(id, W.week - 1))})` : "";
  return `${schoolName(s)}${r}`;
};
// One side's list: what's in the trade, with a button to take each out
function tradeSideList(W, T, side, full, holder, label) {
  const S = T[side], items = S.players.map(id => { const p = full.players.find(x => x.id === id); return [`p:${id}`, p ? `${fullName(p)}, ${posName(p.pos)} ${ovr(p, p.pos)}, ${yearName(p)}, ${proContractText(p)}` : "A player who's gone"]; })
    .concat(S.picks.map(k => [`k:${k}`, capFirst(pickName(W, k, holder))]));
  return `<p class="sechead" role="heading" aria-level="4">${label}</p>${items.length ? `<ul class="hlist">${items.map(([v, t]) => `<li class="xprow"><span>${esc(t)}</span><button class="btn ghost slim" data-a="trout" data-t="${side}" data-v="${v}">Take out</button></li>`).join("")}</ul>` : `<p class="muted">Nothing yet.</p>`}`;
}
// What a team can add: its players at one position, and its picks
function tradeAddList(W, T, side, full, holder, pos) {
  const S = T[side], ps = full.players.filter(p => p.pos === pos && !S.players.includes(p.id)).sort((a, b) => ovr(b, b.pos) - ovr(a, a.pos)).slice(0, 8);
  const picks = teamPicks(W, holder).filter(k => !S.picks.includes(k));
  return `<ul class="hlist">${ps.map(p => `<li class="xprow"><span>${esc(`${fullName(p)}, ${posName(p.pos)} ${ovr(p, p.pos)}, ${yearName(p)}, ${capHit(p) ? `${bigMoney(capHit(p))} this year, ` : ""}${plural(ctYears(p), "year")} left${p.ir ? ", on injured reserve" : ""}`)}</span><button class="btn ghost slim" data-a="trin" data-t="${side}" data-v="p:${p.id}">Add</button></li>`).join("") || `<li class="muted">No one at this position.</li>`}</ul>
    <details><summary>${esc(`Draft picks (${picks.length})`)}</summary><ul class="hlist">${picks.map(k => `<li class="xprow"><span>${esc(capFirst(pickName(W, k, holder)))}</span><button class="btn ghost slim" data-a="trin" data-t="${side}" data-v="k:${k}">Add</button></li>`).join("")}</ul></details>`;
}
function vTrade() {
  const W = SEASON, s = mySchool(), J = CAREER.job, O = W.tradeOffer, god = godOn(), open = tradesOpen(W);
  const head = `<div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">${esc(`Cap room ${bigMoney(capRoom(s))} · ${onActive(s).length} on the roster`)}</p>
      <h2 data-focus tabindex="-1">Trades</h2>
      <p class="muted">${esc(!open ? `Trades are closed until the season ends. The deadline was the Tuesday after week 9.${god ? " In God mode, you can still force one." : ""}` : W.phase === "regular" ? `Open until the deadline, the Tuesday after week ${TRADE_DEADLINE}.` : `Open now and through week ${TRADE_DEADLINE} of the season.`)}</p>
    </div>`;
  if (!J.ctl && !god) return `${head}<p>Your GM makes the trades. Ask him for a move from his screen.</p><button class="btn ghost" data-a="back">Back</button>`;
  const offer = O && J.ctl ? `<section class="panel"><h3 id="troffer" tabindex="-1">${esc(`An offer from the ${schoolName(W.schools[O.with])}`)}</h3><p>${esc(tradeText(W, O))}</p>
      <div class="choices"><button class="btn" data-a="tracc">Accept it</button><button class="btn ghost" data-a="trno">Turn it down</button></div></section>` : "";
  if (!open && !god) return `${head}<button class="btn ghost" data-a="back">Back</button>`;
  // (God mode: a trade for another team, T.from, between it and any other: god.js)
  const from = god && APP.trFrom && W.schools[APP.trFrom] ? APP.trFrom : W.myId, T = APP.trade && W.schools[APP.trade.with] && (god || !APP.trade.from) ? APP.trade : null;
  if (!T) {
    const ids = Object.keys(W.schools).sort((a, b) => schoolName(W.schools[a]).localeCompare(schoolName(W.schools[b])));
    const godPick = god ? `<section class="panel god"><h3>God mode</h3><p>${esc(from === W.myId ? (J.ctl ? "Trading for your team." : "Trading for your team. Your GM makes its trades, but a forced one goes through.") : `Trading for the ${schoolName(W.schools[from])}.`)}</p>
      ${from === W.myId ? `<details><summary>Trade for another team</summary><ul class="hlist">${ids.filter(id => id !== W.myId).map(id => `<li><button class="rowbtn" data-a="godtrfrom" data-v="${id}">${esc(schoolName(W.schools[id]))}</button></li>`).join("")}</ul></details>` : `<button class="btn ghost" data-a="godtrfrom" data-v="">Trade for your team instead</button>`}</section>` : "";
    return `${head}${offer}${godPick}<section class="panel"><h3>Trade with</h3><ul class="hlist">${ids.filter(id => id !== from).map(id => `<li><button class="rowbtn" data-a="trteam" data-v="${id}">${esc(tradeTeamLine(W, id))}</button></li>`).join("")}</ul></section><button class="btn ghost" data-a="back">Back</button>`;
  }
  const tf = T.from && W.schools[T.from] ? T.from : W.myId, mine = tf === W.myId, A = mine ? s : proRoster(W.schools[tf]);
  const B = T.with === W.myId ? s : proRoster(W.schools[T.with]), ans = tradeAnswer(W, T, tf), pos = APP.trpos && POS_INFO[APP.trpos] ? APP.trpos : (teamNeeds(B)[0] || "QB");
  const who = mine ? "You" : `The ${A.mascot}`, propose = mine && J.ctl && open;
  return `${head}${offer}
    <section class="panel"><h3>${esc(`${mine ? "With" : `The ${schoolName(A)}, with`} the ${schoolName(W.schools[T.with])}`)}</h3>
      <p class="muted">${esc(`Their needs: ${teamNeeds(B).map(posName).join(", ")}. Cap room ${bigMoney(capRoom(B))}.`)}</p>
      ${tradeSideList(W, T, "give", A, tf, `${who} give`)}
      ${tradeSideList(W, T, "get", B, T.with, `${who} get`)}
      <p id="trword" aria-live="polite">${esc(ans.word)}</p>
      <div class="choices">${propose ? `<button class="btn" data-a="trsend">Propose the trade</button>` : ""}${god ? `<button class="btn${propose ? " ghost" : ""}" data-a="godforce">Force this trade</button>` : ""}<button class="btn ghost" data-a="trclear">Start over</button><button class="btn ghost" data-a="trother">Another team</button></div>
    </section>
    <section class="panel"><h3 id="traddhead" tabindex="-1">Add to the trade</h3>
      <div class="seg wrap" role="group" aria-label="Position">${POS_IDS.map(x => `<button data-a="trpos" data-v="${x}" aria-pressed="${x === pos}">${capFirst(posName(x))}</button>`).join("")}</div>
      <p class="sechead" role="heading" aria-level="4">${mine ? "Yours" : esc(capFirst(`the ${possessive(A.mascot)}`))}</p>${tradeAddList(W, T, "give", A, tf, pos)}
      <p class="sechead" role="heading" aria-level="4">${mine ? "Theirs" : esc(capFirst(`the ${possessive(B.mascot)}`))}</p>${tradeAddList(W, T, "get", B, T.with, pos)}
    </section>
    <button class="btn ghost" data-a="back">Back</button>`;
}
function tradeAct(a, ds) {
  if (!inPros() || !SEASON.myId || !CAREER.job || CAREER.job.lvl !== "pro") return false;
  const W = SEASON, J = CAREER.job;
  switch (a) {
    case "trade": APP.trBack = APP.screen === "trade" ? APP.trBack : APP.screen; APP.screen = "trade"; scrollTop(); return true;
    case "trteam": {
      // (in God mode, the trade can be another team's: god.js)
      const from = godOn() && APP.trFrom && W.schools[APP.trFrom] ? APP.trFrom : W.myId;
      if (W.schools[ds.v] && ds.v !== from) { APP.trade = Object.assign(newTrade(ds.v), from !== W.myId ? { from } : {}); APP.trpos = null; scrollTop(); }
      return true;
    }
    case "trother": APP.trade = null; scrollTop(); return true;
    case "trclear": if (APP.trade) APP.trade = Object.assign(newTrade(APP.trade.with), APP.trade.from ? { from: APP.trade.from } : {}); announce("Nothing in the trade."); return true;
    case "trpos": if (POS_INFO[ds.v]) { APP.trpos = ds.v; focusNext = { id: "traddhead" }; } return true;
    case "trin": case "trout": {
      const T = APP.trade, S = T && T[ds.t];
      if (!S || !(J.ctl || godOn())) return true;
      const [kind, v] = [ds.v.slice(0, 1), ds.v.slice(2)], list = kind === "p" ? S.players : S.picks;
      if (a === "trin") { if (!list.includes(v)) list.push(v); } else list.splice(list.indexOf(v), 1);
      announce(tradeAnswer(W, T, T.from).word);
      return true;
    }
    case "trsend": {
      const T = APP.trade;
      if (!T || T.from || !J.ctl || !tradesOpen(W)) return true;
      const ans = tradeAnswer(W, T);
      if (!ans.ok) { announce(ans.word); return true; }
      const text = tradeText(W, T);
      doTrade(W, T);
      (W.off ? W.off.news : (W.news[Math.max(1, W.week - 1)] = W.news[Math.max(1, W.week - 1)] || [])).push(`You made a trade: ${text}`);
      APP.trade = null;
      announce(`Done. ${text}`);
      scrollTop();
      return true;
    }
    case "tracc": case "trno": {
      const O = W.tradeOffer;
      if (!O || !J.ctl) return true;
      W.tradeOffer = null;
      if (a === "trno") { announce("Turned down."); return true; }
      if (!tradeStands(W, O) || /cap|players/.test(tradeAnswer(W, O).word)) { announce("That deal can't happen now."); return true; }
      const text = tradeText(W, O);
      doTrade(W, O);
      (W.off ? W.off.news : (W.news[Math.max(1, W.week - 1)] = W.news[Math.max(1, W.week - 1)] || [])).push(`You made a trade: ${text}`);
      announce(`Done. ${text}`);
      return true;
    }
    // Draft day: move down
    case "dtrade": {
      const D = W.draft, offers = D ? tradeDownOffers(W, D) : [], T = offers.find(t => t.with === ds.v);
      if (!T || !J.ctl) return true;
      const text = tradeText(W, T);
      doTrade(W, T);
      D.log.push({ t: `You traded down: ${text}` });
      const next = runDraft(W, D, true);
      focusNext = { id: "clock" };
      announce(`Done. ${text} ${next ? `Next: ${pickText(next)}.` : "The draft is done."}`);
      return true;
    }
    // With a GM: a move at a position before the deadline
    case "gmmove": {
      if (J.ctl || !POS_INFO[ds.v]) return true;
      const R = myReq();
      R.move = R.move === ds.v ? null : ds.v;
      announce(R.move ? `You asked for a move at ${posName(R.move)}. He'll look before the deadline.` : "Request dropped.");
      return true;
    }
  }
  return false;
}
