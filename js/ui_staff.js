// Friday to Sunday: your coordinators' screens (Milestone 16): the staff page, the play-calling duties,
// and the stops in a game your coordinators are calling.
"use strict";

/* ---------- The staff page ---------- */
const staffStyle = (role, id) => ((role === "oc" ? OFF_STYLES : DEF_STYLES)[id] || {}).name || "Balanced";
// "Play-calling 52, game management 47, scouting 50, development 44."
const staffRatings = c => `${STAFF_RATINGS.map(([k, nm], i) => `${i ? nm.toLowerCase() : nm} ${c[k]}`).join(", ")}.`;
function staffSchemeText(c, role) {
  const sty = mySchool()[staffSide(role)], v = staffCall(c, sty), cur = staffStyle(role, sty);
  return c.sty === sty ? `Knows your scheme, ${cur}.` : v === c.call ? `Has learned your scheme, ${cur}.` : `Best in ${staffStyle(role, c.sty)}; still learning ${cur}, so for now it's play-calling ${v}.`;
}
// (terms: "$140,000 a year, 2 years left." for one of yours, "Wants $140,000 a year for 2 years." for a candidate)
const staffLine = (c, role, terms) => `${staffName(c)}, ${staffAge(c)}. ${staffRatings(c)} ${staffSchemeText(c, role)}${terms ? ` ${terms}` : ""}`;
const staffTerms = c => !c.pay ? "" : staffUp(c) ? `${moneyText(c.pay)} a year, and the contract is up.` : `${moneyText(c.pay)} a year, ${CT_WORDS(c.ct)} left.`;
const staffWants = (pay, yrs) => pay ? `Wants ${moneyText(pay)} a year for ${CT_WORDS(yrs)}.` : "";
function vStaff() {
  const T = myStaff(), s = mySchool(), open = staffOpen(), pays = staffPays(s), pro = isPro(s.cls), you = CAREER.coach;
  // An offer from a bigger program: match it, or let him go
  const offer = (c, role) => {
    const o = c.offer;
    if (!open || !o) return "";
    const x = jobSchool(o.id), can = offerCan(T, role), over = pays ? o.pay - staffRoom(T, role) : 0;
    return `<p>${esc(`The ${jobName(o.id)} (${jobPlace(o.id)}) want ${staffName(c)} as their ${COORD_ROLES[role].toLowerCase()}${pays ? `, at ${moneyText(o.pay)} a year` : ""}. ${can ? `If you ${pays ? "match it" : "ask"}, ${staffName(c)} ${offerOdds(o)}.${over > 0 && o.pay > staffRange(s)[0] ? ` It's ${moneyText(over)} over budget, and the school will cover it.` : ""}` : `That's more than the ${moneyText(Math.max(0, Math.floor(staffKeepRoom(T, role) / 5000) * 5000))} the school will go to.`}`)}</p>
        ${can ? `<button class="btn slim" data-a="staffmatch" data-v="${role}">${pays ? `Match the offer: ${moneyText(o.pay)} a year` : `Ask ${esc(staffName(c))} to stay`}</button>` : ""}
        <button class="btn ghost slim" data-a="staffgoes" data-v="${role}">Wish ${esc(staffName(c))} well</button>`;
  };
  // A contract that's up: what it takes to keep him
  const renew = (c, role) => {
    if (!open || !staffUp(c)) return "";
    const pay = staffRenewPay(c), yrs = staffRenewYears(c);
    return staffFitsKeep(T, role, pay) ? `${staffFits(T, role, pay) ? "" : `<p>${esc(`A new contract is ${moneyText(pay - staffRoom(T, role))} over budget, and the school will cover it.`)}</p>`}<button class="btn ghost slim" data-a="staffrenew" data-v="${role}">Renew ${esc(staffName(c))}: ${moneyText(pay)} a year for ${CT_WORDS(yrs)}</button>`
      : `<p>${esc(`A new contract would be ${moneyText(pay)} a year, more than the ${moneyText(Math.max(0, Math.floor(staffKeepRoom(T, role) / 5000) * 5000))} the school will go to.`)}</p>`;
  };
  const sec = role => {
    const c = T[role], title = COORD_ROLES[role], P = T.prev && T.prev[role], said = T.prev && T.prev.said[role];
    const now = c ? `<p>${esc(staffLine(c, role, staffTerms(c)))}${c.yrs ? ` ${esc(`With you ${plural(c.yrs, "season")}.`)}` : ""}</p>
        ${offer(c, role)}${renew(c, role)}
        ${open && staffBuyout(c) ? `<p>${esc(`Letting ${staffName(c)} go, or hiring over them, costs ${moneyText(staffBuyout(c))} a year for ${CT_WORDS(c.ct)} out of the staff budget.`)}</p>` : ""}
        ${open && !c.offer ? `<button class="btn ghost slim" data-a="stafffire" data-v="${role}">${confirming === `fire-${role}` ? `Tap again to let ${esc(c.last)} go` : `Let ${esc(staffName(c))} go`}</button>` : ""}`
      : `<p>This job is open. If you don't hire somebody by week 1, your staff does.</p>`;
    // The coordinator you left behind at your last school
    const pay = P ? staffFollowPay(P) : 0;
    const follow = open && P ? `<p class="sechead" role="heading" aria-level="4">From your last job</p><p>${esc(staffLine(P, role, said ? "" : staffWants(pay, staffRenewYears(P))))}</p>
        ${said ? `<p>${esc(`${staffName(P)} is staying put.`)}</p>` : staffFitsNew(T, role, pay) ? `<button class="btn ghost slim" data-a="stafffollow" data-v="${role}">Ask ${esc(staffName(P))} to come with you</button>` : `<p class="muted">That salary doesn't fit your staff budget.</p>`}` : "";
    const cand = (x, i) => {
      const why = !staffWilling(x) ? (pro ? "Wants a better roster, or a coach with a bigger reputation." : "Wants a coach with a bigger reputation, or a prouder program.") : !staffFitsNew(T, role, x.pay) ? `Costs more than the ${moneyText(Math.max(0, staffRoom(T, role) - staffBuyout(T[role])))} you have for this job${staffBuyout(T[role]) ? " after the buyout" : ""}.` : "";
      return `<li class="xprow"><span>${esc(staffLine(x, role, staffWants(x.pay, x.ct)))}${why ? ` ${esc(why)}` : ""}</span>${why ? "" : `<button class="btn ghost slim" data-a="staffhire" data-t="${role}" data-v="${i}">${confirming === `hire-${role}-${i}` ? "Tap again to hire" : "Hire"} ${esc(staffName(x))}</button>`}</li>`;
    };
    return `<section class="panel"><h3>${title}</h3>${now}${follow}
      ${open ? `<p class="sechead" role="heading" aria-level="4">Candidates</p><ul class="hlist xplist">${staffPool(T, role).map(cand).join("")}</ul>` : ""}</section>`;
  };
  return `
    <div class="masthead" style="--team:${s.color}">
      <p class="eyebrow">${esc(nameOf(s.id))}</p>
      <h2 data-focus tabindex="-1">Your coordinators</h2>
      <p class="muted">${esc(`A coordinator's Development helps the players on that side grow, whoever calls the plays. On a side you call yourself, scouting sharpens your film study of the other team, the offensive coordinator's game management helps with fourth downs, and one who knows your scheme teaches it faster. Play-calling only counts when you hand that side off. You call an offense at ${you.off} and a defense at ${you.def}.`)}</p>
      <p>${esc(open ? `Hiring is open until week 1.${pro ? " The team pays whatever they cost. Who'll come depends on your roster and your reputation." : pays ? ` Your staff budget is ${moneyText(staffBudget(s))} for the two of them${staffDead(T) ? `, with ${moneyText(staffDead(T))} of it going to buyouts this year` : ""}.${T.stretch ? ` After the season you had, the school will go up to ${Math.round(T.stretch * 100)} percent over it to keep a coordinator you have.` : ""}` : ""}` : "Hiring opens again after the season.")}</p>
    </div>
    ${T.log.length ? `<section class="panel"><h3>Staff news</h3><ul class="hlist">${T.log.map(x => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
    ${STAFF_ROLES.map(sec).join("")}
    <button class="btn ghost" data-a="duties">Who calls the plays</button>
    <button class="btn ghost" data-a="back">Back</button>`;
}
// The way in, on the offseason and Building screens, with any news
function coordsPanel() {
  const T = !leavingSchool() && myStaff();
  if (!T) return "";
  const one = role => T[role] ? `${COORD_ROLES[role]}: ${staffName(T[role])}, play-calling ${T[role].call}.` : `${COORD_ROLES[role]}: open.`;
  return `<section class="panel"><h3>Your coordinators</h3><p>${esc(STAFF_ROLES.map(one).join(" "))}</p>
    ${SEASON.phase === "offseason" && T.log.length ? `<ul class="hlist">${T.log.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
    <button class="btn ghost" data-a="staff">${staffOpen() ? "Hire and fire" : "Your coordinators"}</button></section>`;
}

/* ---------- Who calls the plays ---------- */
// In a game, the switches show (and change) what's true in that game; what you choose carries on
const dutyLive = () => APP.dutyBack === "game" && isMyGame() && S.phase !== "final";
const dutyTeam = () => S.teams[Math.max(0, S.teams.findIndex(t => !t.cpu))];
const dutyNow = () => dutyLive() ? dutyTeam().hand || Object.assign(clone(myDuty()), { off: false, def: false, all: false }) : myDuty();
// "You call the offense and the defense." / "Marcus Hill calls the offense. You call the defense."
function dutyLine() {
  const T = myStaff(), d = dutyNow();
  if (!T) return "";
  const who = role => T[role] ? staffName(T[role]) : `Your ${COORD_ROLES[role].toLowerCase()}`;
  if (!d.off && !d.def) return "You call the offense and the defense.";
  return `${d.off ? `${who("oc")} calls` : "You call"} the offense. ${d.def ? `${who("dc")} calls` : "You call"} the defense.${d.all ? " Your staff runs the whole game." : ""}`;
}
function vDuties() {
  const T = myStaff(), d = dutyNow(), any = d.off || d.def, live = dutyLive();
  const seg = (k, label, off, on, note) => `<div style="display:grid;gap:6px" role="group" aria-label="${label}"><span class="eyebrow" aria-hidden="true">${label}</span><div class="seg">
      <button data-a="duty" data-v="${k}" data-k="0" aria-pressed="${!d[k]}">${off}</button><button data-a="duty" data-v="${k}" data-k="1" aria-pressed="${!!d[k]}">${on}</button></div>${note ? `<p class="muted styledesc">${esc(note)}</p>` : ""}</div>`;
  const nm = role => T[role] ? esc(`${staffName(T[role])}, ${staffCall(T[role], mySchool()[staffSide(role)])}`) : "Your coordinator";
  return `
    <div class="masthead" style="--team:${mySchool().color}">
      <p class="eyebrow">${esc(nameOf(SEASON.myId))}</p>
      <h2 data-focus tabindex="-1">Who calls the plays</h2>
      <p class="muted">Hand either side to its coordinator and take it back any time. Your game plan still counts, and your choice stays from game to game. Sims use it too.</p>
    </div>
    <section class="panel">
      ${seg("off", "Offense", `You, ${CAREER.coach.off}`, nm("oc"))}
      ${seg("def", "Defense", `You, ${CAREER.coach.def}`, nm("dc"))}
    </section>
    <section class="panel"><h3>While a coordinator calls plays</h3>
      ${any ? `${seg("all", "Your other decisions", "Stop and ask me", "Staff runs it all", d.all ? "Nothing stops to ask you. You still hear the game a possession at a time, and can take over at any stop." : "With the offense handed off, real fourth-down decisions stop and ask you. A close game late asks once if you want the plays back.")}
      ${d.all ? "" : `${seg("clock", "Timeouts late in a half", "You", "Your staff", d.clock ? "" : "The last two minutes of each half stop after a play when the clock is running and you have a timeout.")}
      ${seg("misc", "Tries, penalties, the toss and onside kicks", "You", "Your staff")}`}` : `<p>You're calling both sides, so every decision is yours.</p>`}
    </section>
    <button class="btn" data-a="dutydone">${live ? "Back to the game" : "Done"}</button>`;
}

/* ---------- The stops in a game ---------- */
const handTeam = () => Math.max(0, S.teams.findIndex(t => !t.cpu));
const snName = side => { const T = S.teams[handTeam()]; return (T.snm && T.snm[side]) || (side === "off" ? "Your offensive coordinator" : "Your defensive coordinator"); };
// Quick ways back to calling your own plays
const takeBackBtns = () => ["off", "def"].filter(side => handed(handTeam(), side)).map(side => `<button class="btn ghost" data-a="takeback" data-v="${side}">Call the ${side === "off" ? "offense" : "defense"} yourself</button>`).join("");
function stopHead(eyebrow, title, text) {
  return `${board()}<div style="--team:${S.teams[handTeam()].color};display:grid;gap:14px">
    <div class="callhead" data-focus tabindex="-1"><p class="eyebrow">${esc(eyebrow)}</p><h2>${esc(title)}</h2><p class="muted">${esc(text)}</p></div>
    ${liveField()}`;
}
const stopWhere = () => S.twoPt ? "Two-point try" : `${downText()} at the ${spotText(S.poss, S.spot)}.`;
// Between possessions, when both coordinators are calling
function vDrive() {
  const me = handTeam(), mine = S.poss === me, side = mine ? "off" : "def";
  const who = handed(me, side) ? `${snName(side)} calls the ${mine ? "offense" : "defense"}.` : `You call the ${mine ? "offense" : "defense"}.`;
  return `${stopHead(`${tname(S.poss)} ball`, mine ? "Your possession" : "Their possession", `${stopWhere()} ${who}`)}
      ${S.banner ? `<p class="banner">${esc(S.banner)}</p>` : ""}
      <button class="btn team" data-a="drivego">${handed(me, side) ? "Play it out" : "Call the plays"}</button>
      ${takeBackBtns()}
    </div>`;
}
// Close late: offered once a game
function vClose() {
  const me = handTeam(), both = handed(me, "off") && handed(me, "def"), what = both ? "the plays" : handed(me, "off") ? "the offense" : "the defense";
  return `${stopHead("Close game", "Do you want the calls?", `${tname(S.poss)} ball, ${stopWhere()} ${both ? "Your coordinators are" : `${snName(handed(me, "off") ? "off" : "def")} is`} calling ${what}.`)}
      <button class="btn team" data-a="closetake">Take over ${what} for this game</button>
      <button class="btn ghost" data-a="closeleave">Leave it with your ${both ? "coordinators" : "coordinator"}</button>
    </div>`;
}
// A fourth down that's yours to decide
function vFourth() {
  const t = S.poss, kd = kickDist(), fg = fgAvailable(), punt = puntAvailable(), rec = cpuFourth();
  return `${stopHead("Fourth down", `4th and ${S.spot + S.toGo >= 100 ? "goal" : S.toGo}`, `${stopWhere()} ${fourthDownNote(t)}`)}
      <p>${esc(`${snName("off")} would ${rec === "fg" ? "kick it" : rec === "punt" ? "punt" : "go for it"}.`)}</p>
      <button class="btn team" data-a="fourth" data-v="go">Go for it</button>
      ${fg ? `<button class="btn team" data-a="fourth" data-v="fg">${kd}-yard field goal: ${esc(kickerOf(t).last)} makes it about ${Math.round(fgProbFor(t, kd) * 100)}% of the time</button>` : ""}
      ${punt ? `<button class="btn team" data-a="fourth" data-v="punt">Punt</button>` : ""}
      ${takeBackBtns()}
    </div>`;
}
// What the staff would do, the same each time the screen draws
function cpuFourth() {
  if (S.rec4 && S.rec4.at === S.log.length) return S.rec4.v;
  const k = cpuKickCall(), v = k === "fg" ? "fg" : k === "punt" ? "punt" : "go";
  S.rec4 = { at: S.log.length, v };
  return v;
}

/* ---------- Taps ---------- */
function staffAct(a, ds) {
  const live = APP.screen === "game" && S && S.teams;
  switch (a) {
    case "staff": if (myStaff()) { APP.staffBack = APP.screen; APP.screen = "staff"; scrollTop(); } return true;
    case "staffhire": {
      if (APP.screen !== "staff" || !staffOpen() || !STAFF_ROLES.includes(ds.t)) return true;
      const T = myStaff(), c = staffPool(T, ds.t)[+ds.v];
      if (!c || !staffCan(T, ds.t, c) || (T[ds.t] && !confirmed(`hire-${ds.t}-${+ds.v}`))) return true;
      announce(staffHire(ds.t, +ds.v)); focusNext = { a: "stafffire", v: ds.t };
      return true;
    }
    case "staffrenew": if (APP.screen === "staff") { const said = staffRenew(ds.v); if (said) { announce(said); focusNext = { a: "stafffire", v: ds.v }; } } return true;
    case "staffmatch": case "staffgoes": if (APP.screen === "staff" && STAFF_ROLES.includes(ds.v)) {
      const said = a === "staffmatch" ? staffMatch(ds.v) : staffGoes(ds.v);
      if (said) { announce(said); focusNext = myStaff()[ds.v] ? { a: "stafffire", v: ds.v } : { a: "staffhire", t: ds.v }; }
    } return true;
    case "stafffire": if (APP.screen === "staff" && staffOpen() && STAFF_ROLES.includes(ds.v) && confirmed(`fire-${ds.v}`)) { const said = staffFire(ds.v); if (said) { announce(said); focusNext = { a: "staffhire", t: ds.v }; } } return true;
    case "stafffollow": if (APP.screen === "staff") { const said = staffAskFollow(ds.v); if (said) { announce(said); focusNext = { a: "stafffire", v: ds.v }; } } return true;
    case "duties": if (myStaff() && (APP.screen !== "game" || isMyGame())) { APP.dutyBack = APP.screen; APP.screen = "duties"; scrollTop(); } return true;
    case "duty": {
      if (APP.screen !== "duties") return true;
      const d = clone(dutyNow()), T = dutyLive() ? dutyTeam() : null;
      if (!!d[ds.v] === (ds.k === "1")) return true;
      dutyFlip(d, ds.v);
      CAREER.duty = d;
      if (T) { T.hand = clone(d); S.staffed = true; S.dmark = driveNow(); }
      return true;
    }
    case "dutydone": if (APP.screen === "duties") { const b = APP.dutyBack; APP.screen = b === "game" ? (S && S.teams ? "game" : seasonScreen()) : SCREENS[b] && b !== "duties" ? b : seasonScreen(); scrollTop(); } return true;
    case "drivego": if (live && S.phase === "drive") { startPlay(); scrollTop(); } return true;
    case "fourth": if (live && fourthCall(ds.v)) scrollTop(); return true;
    case "closetake": if (live && S.phase === "close") { dutyTeam().hand = null; scrollTop(); } return true; // (settleDuty moves on)
    case "closeleave": if (live && S.phase === "close") { startPlay(); scrollTop(); } return true;
    // One side back to you, from now on
    case "takeback": if (live && ["off", "def"].includes(ds.v) && handed(handTeam(), ds.v)) {
      const T = dutyTeam(); dutyFlip(T.hand, ds.v); CAREER.duty = clone(T.hand);
      announce(`You call the ${ds.v === "off" ? "offense" : "defense"} now.`);
      const btn = S.phase === "drive" ? "drivego" : null; if (btn) focusNext = { a: btn };
    } return true;
  }
  return false;
}
