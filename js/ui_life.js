// Friday to Sunday: the screens for the coach's life (Milestone 15): the skill tree, negotiating an
// offer, your money and home, and your college program's facilities and stadium.
"use strict";

/* ---------- The skill tree ---------- */
function treeHtml(c) {
  const style = coachStyle(c);
  const row = k => {
    const P = PERKS[k], has = coachHas(c, k), need = skillNeeds(c, k);
    const btn = has ? `<button class="btn ghost slim" data-a="perk" data-v="${k}" aria-pressed="true">${P.name}: learned</button>`
      : need ? `<p class="muted">After ${esc(PERKS[need].name)}.</p>` : `<button class="btn ghost slim" data-a="perk" data-v="${k}">Learn ${P.name}: ${P.cost} XP</button>`;
    return `<li class="xprow"><span><b>${P.name}.</b> ${esc(P.desc)}</span>${btn}</li>`;
  };
  return `<section class="panel">
      <h3>Skill tree</h3>
      <p class="muted">${esc(`Seven branches of five skills, learned in order down each branch, for 150 to 400 XP.${style ? ` Your style so far: ${style.toLowerCase()}.` : ""}${CAREER.treeBack ? ` The skill tree replaced perks: the ${CAREER.treeBack} XP you'd spent on perks came back to spend.` : ""}`)}</p>
      ${TREE.map(([id, nm, ids]) => `<p class="sechead" role="heading" aria-level="4">${esc(`${nm}: ${ids.filter(k => coachHas(c, k)).length} of 5`)}</p><ul class="hlist xplist">${ids.map(row).join("")}</ul>`).join("")}
      <p class="muted">XP comes from wins, upsets, playoff runs and titles, the snaps your calls win when you call the plays, and your players getting better.</p>
    </section>`;
}

/* ---------- Negotiating an offer ---------- */
function negHtml(M, fb) {
  const N = negOf(M);
  if (!N || M.counter || fb) return "";
  const left = NEG_ASKS - N.used;
  return `<div><p id="negline">${esc(`${termsText(N)} The school: ${patWord(N)}.${left ? ` You can ask for more ${plural(left, "time")}.` : " You've asked for all you can."}`)}</p>
    ${left ? `<div class="choices"><button class="btn ghost" data-a="negask" data-v="pay">Ask for more salary</button><button class="btn ghost" data-a="negask" data-v="yrs">Ask for another year</button>
      <button class="btn ghost" data-a="negask" data-v="bo">Ask for a bigger buyout</button>${N.inc ? "" : `<button class="btn ghost" data-a="negask" data-v="inc">Ask for incentives</button>`}</div>` : ""}</div>`;
}

/* ---------- Your money and home ---------- */
function vLife() {
  settleHome();
  const L = lifeOf(), s = mySchool(), cls = s.cls, J = CAREER.job, h = L.home, here = !leavingSchool();
  const homeRow = (x, t) => {
    if (!t) return "";
    const price = homePrice(t, cls), owned = h.t === t;
    return `<li class="xprow"><span><b>${x[1]}.</b> ${esc(`${moneyText(price)} here.${t >= 2 ? ` Room for ${t >= 3 ? "parties and recruits' visits" : "a team dinner"}.` : ""}`)}</span>
      ${owned ? `<p>Yours.</p>` : here ? `<div class="choices"><button class="btn ghost slim" data-a="buyhome" data-v="${t}">Buy it</button><button class="btn ghost slim" data-a="buyhome" data-v="${t}" data-k="m">Mortgage: ${esc(moneyText(Math.round(price * .2)))} down</button></div>` : ""}</li>`;
  };
  const carRow = (x, t) => `<li class="xprow"><span><b>${x[1]}.</b> ${esc(`${moneyText(x[2])}.${t >= 2 ? " Recruits and boosters notice." : ""}`)}</span>${L.car.t === t && (t || L.car.y) ? `<p>Yours.</p>` : `<button class="btn ghost slim" data-a="buycar" data-v="${t}">Buy it</button>`}</li>`;
  const ev = Object.keys(HOME_EVENTS).filter(k => k !== "visits" || SEASON.lvl === "col").map(k => {
    const E = HOME_EVENTS[k], cost = Math.round(E[2] * townMul(cls)), open = eventOpen(k), done = eventDone(k);
    const why = L.home.t < E[1] ? `Needs ${HOMES[E[1]][1].toLowerCase()} or bigger.` : done ? "Done this season." : !open ? (k === "dinner" ? "In the offseason or camp." : "Not right now.") : "";
    return `<li class="xprow"><span><b>${E[0]}.</b> ${esc(`${moneyText(cost)}. ${k === "dinner" ? "The team practices sharper through camp." : k === "party" ? "The boosters get more excited." : "Recruits' visits this season count more."}`)}</span>${why ? `<p class="muted">${esc(why)}</p>` : `<button class="btn ghost slim" data-a="homeev" data-v="${k}">Hold it</button>`}</li>`;
  }).join("");
  const pay = J ? (J.lvl === "col" || J.lvl === "pro" ? `Salary ${moneyText(J.pay)} a year.` : `Teaching ${moneyText(TEACH_PAY[cls] || 0)} and a coaching stipend of ${moneyText(J.pay)} a year.`) : "";
  return `
    <div class="masthead">
      <p class="eyebrow">${esc(coachFullName(CAREER.coach))}</p>
      <h2 data-focus tabindex="-1">Your money and home</h2>
      <p class="muted">${esc(`${moneyText(myCash())} in the bank. Net worth ${moneyText(netWorth())}.`)}</p>
    </div>
    <section class="panel"><h3>The books</h3><p>${esc(`${pay}${J && J.inc ? " Plus incentives for wins and titles." : ""} Each season's end pays you, takes out living costs and taxes (${moneyText(livingCost(J))} a year) and your home and car, and pays 3 percent on savings.`)}</p>
      ${L.log.length ? mList(L.log.slice(-6).reverse().map(x => x[1])) : ""}</section>
    <section class="panel"><h3>Your home</h3><p>${esc(h.t ? `${HOMES[h.t][1]}, worth about ${moneyText(h.val || h.price)}${h.owe ? `, with ${moneyText(h.owe)} left on the mortgage` : ""}.` : `You rent an apartment: ${moneyText(rentOf(cls))} a year. Taking a job in another town sells your home.`)}</p>
      <ul class="hlist xplist">${HOMES.map(homeRow).join("")}</ul>${h.t ? `<button class="btn ghost" data-a="sellhome">${confirming === "sellhome" ? "Tap again to sell your home" : "Sell your home"}</button>` : ""}</section>
    <section class="panel"><h3>At home</h3><ul class="hlist xplist">${ev}</ul></section>
    <section class="panel"><h3>Your car</h3><ul class="hlist xplist">${CARS.map(carRow).join("")}</ul></section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- College: facilities and the stadium ---------- */
function campusPanel() {
  const s = mySchool();
  if (!isCollege(s.cls)) return "";
  const d = stdOf(s), P = s.proj;
  return `<section class="panel"><h3>Facilities and the stadium</h3><p>${esc(`${d.name || "Your stadium"} holds ${d.cap.toLocaleString("en-US")}, about ${Math.round(d.fill * 100)} percent full last season.${P ? ` ${projLine(s)}` : " Pitch a project to the athletic director in the offseason."}`)}</p><button class="btn ghost" data-a="campus">Facilities and the stadium</button></section>`;
}
function projLine(s) {
  const P = s.proj, nm = (PROJECTS().find(x => x[0] === P.k) || [, "project"])[1].toLowerCase();
  return P.st === "campaign" ? `The ${nm} campaign has raised ${moneyText(P.raised)} of ${moneyText(P.goal)}.` : `The ${nm} is being built.`;
}
const LVL_WORDS = ["", "poor", "basic", "good", "great", "elite"];
function vCampus() {
  const s = mySchool(), d = stdOf(s), f2 = fac2Of(s), f = facOf(s), open = SEASON.phase === "offseason" && !leavingSchool() && !coordRole(), pitched = SEASON.pitched === SEASON.year;
  const facs = FACILITIES.map(([id, nm], i) => [`fac:${id}`, nm, f[i]]).concat(FAC2.map(([id, nm], i) => [`fac2:${id}`, nm, f2[i]]));
  const parts = STD_PARTS.map(([id, nm], i) => [`std:${id}`, nm, d.p[i]]);
  const row = ([k, nm, lv]) => `<li class="xprow"><span><b>${esc(nm)}: ${LVL_WORDS[lv]}.</b></span>${open && !s.proj && !pitched && !projectMaxed(s, k) ? `<button class="btn ghost slim" data-a="pitchproj" data-v="${k}">Pitch an upgrade: ${esc(moneyText(projectCost(s, k)))}</button>` : ""}</li>`;
  return `
    <div class="masthead">
      <p class="eyebrow">${esc(nameOf(s.id))}</p>
      <h2 data-focus tabindex="-1">Facilities and the stadium</h2>
      <p class="muted">${esc(`Your program's facilities change only through projects you pitch to the athletic director: one a year, paid for by a donor campaign. ${open ? (s.proj ? "One project at a time." : pitched ? "You've pitched this offseason." : "You can pitch one now.") : "Pitch in the offseason."}`)}</p>
    </div>
    ${s.proj ? `<section class="panel"><h3>Your project</h3><p>${esc(projLine(s))}</p></section>` : ""}
    <section class="panel"><h3>The stadium</h3>
      <p>${esc(`${d.name || "Your stadium"}: ${d.cap.toLocaleString("en-US")} seats, about ${Math.round(d.fill * 100)} percent full last season. Ticket money: about ${moneyText(gateOf(s))} a season, and ${moneyText(stadiumMoney(s))} of it goes to the football budget.${d.building ? " Construction is under way." : ""}`)}</p>
      <ul class="hlist xplist">${parts.map(row).concat(open && !s.proj && !pitched ? [["cap", "Expand the stadium (15 percent more seats)"], ["new", "Build a new stadium"]].filter(([k]) => !projectMaxed(s, k)).map(([k, nm]) => `<li class="xprow"><span><b>${esc(nm)}.</b> Two offseasons to build.</span><button class="btn ghost slim" data-a="pitchproj" data-v="${k}">Pitch it: ${esc(moneyText(projectCost(s, k)))}</button></li>`) : []).join("")}</ul>
      <div class="form"><label for="stdname">The stadium's name</label><input type="text" id="stdname" data-in="stdname" value="${esc(d.name || "")}" maxlength="40" autocomplete="off"></div></section>
    <section class="panel"><h3>Facilities</h3><ul class="hlist xplist">${facs.map(row).join("")}</ul></section>
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- Actions ---------- */
function lifeAct(a, ds) {
  switch (a) {
    case "life": case "campus": if (CAREER && SEASON && SEASON.myId) { APP.screen = a; scrollTop(); } return true;
    case "negask": { const r = negAsk(ds.v); if (r === "pulled") { marketMsg = "You pushed too hard. They pulled the offer."; announce(marketMsg); } else if (r === "ok") { focusNext = { id: "negline" }; announce(termsText(SEASON.market.neg)); } return true; }
    case "buyhome": { const t = buyHome(+ds.v, ds.k === "m"); if (t) announce(t); return true; }
    case "sellhome": if (confirmed("sellhome")) { const t = sellHome(); if (t) announce(t); } return true;
    case "buycar": { const t = buyCar(+ds.v); if (t) announce(t); return true; }
    case "homeev": { const t = holdEvent(ds.v); if (t) announce(t); return true; }
    case "pitchproj": { const t = pitchProject(ds.v); if (t) announce(t); return true; }
  }
  return false;
}
