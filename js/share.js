// Friday to Sunday: sharing a big moment, Apple's rating prompt, the Settings screen and the list of
// Christopher's other apps (Milestone 18).
"use strict";

const APP_STORE_ID = "6835535305";
const STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;
const SHARE_NAME_KEY = "friday-to-sunday-sharename", RATE_KEY = "friday-to-sunday-rate", RATED_KEY = "friday-to-sunday-rate-first";
// Settings kept on the device (null when it has none, or can't say)
function devGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function devSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* this visit only */ } }

/* ---------- The moments ---------- */
// What can be shared: a title, an undefeated season without one, a new job, and a retired coach's
// career. Each is found again from the career itself by a key, so nothing extra is saved:
//   "now|title|3": the coach you have now, his fourth season's title ("perfect" and "job" the same way;
//   "now|newjob|0": the job just taken, before its first season)
//   "0|title|3": the same for the first coach on the coaches page; "0|retire|0": his career
const recordText = x => `${x.w}-${x.l}${x.t ? `-${x.t}` : ""}`;
const unbeaten = x => x.w > 0 && !x.l && !x.t;
const winsOf = ss => ss.reduce((r, x) => ({ w: r.w + (x.w || 0), l: r.l + (x.l || 0), t: r.t + (x.t || 0) }), { w: 0, l: 0, t: 0 });
const nthText = n => { const a = n % 100, b = n % 10; return `${n}${a > 10 && a < 14 ? "th" : b === 1 ? "st" : b === 2 ? "nd" : b === 3 ? "rd" : "th"}`; };
// The title a season won: "State champions", "Division III national champions", "Sunday Bowl champions"
function titleWords(x) {
  if (x.lvl === "pro") return /^Won the /.test(x.finish || "") ? `${x.finish.replace(/^Won the /, "")} champions` : "League champions";
  if (x.lvl === "col") return `${COL_LEVELS[x.cls] ? `${DIVS[divOf(x)].name} ` : ""}${COL_LEVELS[x.cls] ? "national" : "National"} champions`;
  return "State champions";
}
// Whether season i was a new job: another school than the season before, or another role there
function newJobAt(ss, i) {
  const a = ss[i - 1], b = ss[i];
  return !!(a && b) && ((a.sid && b.sid ? a.sid !== b.sid : a.school !== b.school) || (a.role || "") !== (b.role || ""));
}
// The keys for a coach's season
function seasonMoments(who, ss, i) {
  const x = ss[i], out = [];
  if (!x) return out;
  if (newJobAt(ss, i)) out.push([`${who}|job|${i}`, `Share the move to the ${x.school}`]);
  if (x.champ) out.push([`${who}|title|${i}`, `Share the ${x.year || `season ${i + 1}`} title`]);
  else if (unbeaten(x)) out.push([`${who}|perfect|${i}`, `Share the undefeated ${x.year || `season ${i + 1}`} season`]);
  return out;
}
// The job you just took: { school, role }, or null
function jobJustTaken() {
  if (!CAREER || CAREER.wait || !movedSchools()) return null;
  // (a job in another world waits in CAREER.next until the year turns over)
  const J = leavingSchool() ? CAREER.next : CAREER.job;
  return J && J.id != null ? { school: jobName(J.id), role: J.role || "" } : null;
}
// A moment from its key: { head, team, rec, who, posts: [each wording] }. head, team and rec are what
// the picture card says, and every wording says all three too.
// A season from the past opens by saying so.
function shareMoment(key) {
  const m = findMoment(key);
  if (!m) return null;
  const [who, kind, n] = key.split("|"), h = who === "now" ? null : CAREER.hall[+who], x = (h ? h.seasons : CAREER.seasons)[+n];
  if (kind === "retire") { if (!(CAREER.wait && +who === CAREER.hall.length - 1)) m.posts = m.posts.map(t => t.replace("I just retired", "I retired")); }
  else if (kind !== "newjob" && x.year && !(SEASON && x.seed === SEASON.seed)) m.posts = m.posts.map(t => `Throwback to ${x.year}: ${t}`);
  return m;
}
function findMoment(key) {
  const [who, kind, n] = String(key || "").split("|"), i = +n || 0;
  if (!CAREER) return null;
  const h = who === "now" ? null : (CAREER.hall || [])[+who], c = h || CAREER.coach;
  if (!c || (who !== "now" && !h)) return null;
  const ss = (h ? h.seasons : CAREER.seasons) || [], x = ss[i], name = coachFullName(c);
  if (kind === "retire") {
    if (!h || !ss.length) return null;
    const rec = recordText(h), won = (h.titles || []).length, yrs = plural(ss.length, "season"), T = won ? plural(won, "championship") : "";
    const team = `${yrs}${T ? `, ${T}` : ""}`;
    return { kind, head: "Retired", team, rec, who: name, posts: [
      `Retired after ${team}, with a career record of ${rec}. Time to hang up the whistle.`,
      `One last whistle. I just retired from coaching: ${team}, and a record of ${rec}.`,
      `Officially retired. My coaching career: ${team}, ${rec}. What a ride.`,
      `Every career ends sometime. Mine lasted ${team}, and I retired at ${rec}.`
    ] };
  }
  if (kind === "newjob" || kind === "job") {
    const J = kind === "newjob" ? jobJustTaken() : newJobAt(ss, i) ? x : null;
    if (!J) return null;
    const role = COORD_ROLES[J.role] ? COORD_ROLES[J.role].toLowerCase() : "head coach", past = winsOf(kind === "newjob" ? ss : ss.slice(0, i)), rec = recordText(past), school = J.school;
    return { kind, head: "New job", team: school, rec: `${rec} career record`, who: name, posts: [
      `New job! I'm the new ${role} of the ${school}. I bring a ${rec} career record with me.`,
      `Bags packed. I just took a new job as ${role} of the ${school}, with a ${rec} career record behind me.`,
      `The phone rang and I said yes: a new job as ${role} of the ${school}. I arrive with a ${rec} career record.`,
      `New job, new sideline. The ${school} just hired me as ${role}, ${rec} career record and all.`
    ] };
  }
  if (!x || (kind === "title" ? !x.champ : kind !== "perfect" || !unbeaten(x))) return null;
  const rec = recordText(x), role = x.role || "", nth = nthText(ss.slice(0, i + 1).filter(y => (y.role || "") === role).length);
  const job = COORD_ROLES[role] ? `as an ${COORD_ROLES[role].toLowerCase()}`.replace("as an defensive", "as a defensive") : "as a head coach", T = `the ${x.school}`;
  if (kind === "perfect") return { kind, head: "Perfect season", team: x.school, rec, who: name, posts: [
    `A perfect season. ${capFirst(T)} went ${rec} in my ${nth} season ${job}.`,
    `Nobody beat us. ${capFirst(T)} finished ${rec}, a perfect season.`,
    `${rec}. ${capFirst(T)} just finished a perfect season.`,
    `We played them all and lost to none: a perfect season for ${T}, ${rec}.`
  ] };
  const W = titleWords(x), wl = W.replace(/^(State|National|League) /, m => m.toLowerCase()), k = ss.slice(0, i + 1).filter(y => y.champ).length;
  const which = k === 1 ? "My first championship." : `Championship number ${k} for me.`;
  const posts = unbeaten(x) ? [
    `${W}, and undefeated! ${capFirst(T)} went ${rec} in my ${nth} season ${job}.`,
    `Perfect. ${capFirst(T)} finished ${rec} and we're ${wl}. ${which}`,
    `${rec}. Nobody beat us all year. ${capFirst(T)} are ${wl}.`,
    `We ran the table: ${T}, ${rec}, ${wl}.`
  ] : [
    `${W}! ${capFirst(T)} finished ${rec} and won the title in my ${nth} season ${job}.`,
    `We did it. ${capFirst(T)} are ${wl} at ${rec}. ${which}`,
    `We won the last game of the year. ${capFirst(T)} finished ${rec}, and we're ${wl}.`,
    `Bring out the trophy: ${T}, ${rec}, are ${wl}.`
  ];
  return { kind, head: W, team: x.school, rec, who: name, posts };
}

/* ---------- The Share screen ---------- */
// The post in the text box, the picture card (a PNG as a data address), and the last thing that
// happened. None of it is saved; APP.share is the moment's key and APP.shareBack where it was opened.
const shareNow = { key: "", say: 0, text: "", png: "", msg: "", busy: false };
const shareNamed = () => devGet(SHARE_NAME_KEY) === "on";
// The whole post: the words, your coach's name if you've turned that on, and the App Store link
const sharePost = m => `${m.posts[shareNow.say % m.posts.length]}${shareNamed() ? ` Signed, ${m.who}.` : ""}\n\nFriday to Sunday, free on the App Store: ${STORE_URL}`;
const cardAlt = m => `The picture card: ${m.head}. ${m.team}. ${m.rec}.${shareNamed() ? ` ${m.who}.` : ""} Friday to Sunday.`;
function openShare(key) {
  const m = shareMoment(key);
  if (!m) return false;
  if (APP.screen !== "share") APP.shareBack = APP.screen;
  APP.share = key; APP.screen = "share";
  Object.assign(shareNow, { key, say: Math.floor(Math.random() * m.posts.length), png: "", msg: "", busy: false });
  shareNow.text = sharePost(m);
  makeCard(m);
  return true;
}
const canSheet = () => !!nativeShare() || (typeof navigator !== "undefined" && typeof navigator.share === "function");
function vShare() {
  const m = shareMoment(APP.share);
  if (!m) return vHome();
  // (opened again from a save: the post is written again)
  if (shareNow.key !== APP.share) { Object.assign(shareNow, { key: APP.share, say: 0, png: "", msg: "", busy: false }); shareNow.text = sharePost(m); makeCard(m); }
  const dis = shareNow.busy ? " disabled" : "";
  return `
    <div class="masthead">
      <p class="eyebrow">Share</p>
      <h2 data-focus tabindex="-1">Share: ${esc(m.head)}</h2>
      <p class="muted">Post it, or send it to a friend. Change the words any way you like first.</p>
    </div>
    ${shareNow.msg ? `<p class="banner" id="sharemsg" tabindex="-1">${esc(shareNow.msg)}</p>` : ""}
    <section class="panel">
      <div class="form"><label for="sharetext">Your post</label><textarea id="sharetext" data-in="sharetext" rows="6">${esc(shareNow.text)}</textarea></div>
      <button class="btn ghost" data-a="sharesay">Try different words</button>
      ${canSheet() ? `<button class="btn" data-a="sharego"${dis}>Share</button>` : ""}
      <button class="btn ghost" data-a="sharecopy">Copy the text</button>
      ${isNativeApp() ? "" : `<button class="btn ghost" data-a="sharepic">Download the picture</button>`}
    </section>
    <img id="sharecard" class="sharecard" alt="${esc(cardAlt(m))}" width="1080" height="1080"${shareNow.png ? ` src="${shareNow.png}"` : ""}>
    <button class="btn ghost" data-a="back">Back</button>`;
}
// The card: the app icon's dark green field and yard lines, the headline in gold, then the team, the
// record and the game's name. 1080 pixels square.
function drawCard(m, cv) {
  const N = 1080, x = cv.getContext && cv.getContext("2d");
  if (!x) return false;
  cv.width = cv.height = N;
  for (let k = 0; k < 16; k++) { x.fillStyle = k % 2 ? "#11201B" : "#16291F"; x.fillRect(0, k * N / 16, N, N / 16 + 1); }
  x.fillStyle = "#2E4A3A";
  [150, 890].forEach(y => x.fillRect(0, y, N, 9));
  for (let k = 0; k < 18; k++) [330, 710].forEach(y => x.fillRect(22 + k * 60, y, 16, 4));
  const big = "'Big Shoulders Display', 'Arial Narrow', sans-serif", body = "Barlow, Arial, sans-serif", W = 940;
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  // Lines that fit: one line if it can be at least min tall, else two, shrunk until they do
  const fit = (text, max, min, font) => {
    const size = ls => { let s = max; for (; s > 24; s -= 2) { x.font = font(s); if (ls.every(l => x.measureText(l).width <= W)) break; } return s; };
    const one = size([text]), w = text.split(" ");
    if (one >= min || w.length < 2) return { s: one, ls: [text] };
    let best = null;
    for (let k = 1; k < w.length; k++) { const ls = [w.slice(0, k).join(" "), w.slice(k).join(" ")], s = size(ls); if (!best || s > best.s) best = { s, ls }; }
    return best.s > one ? best : { s: one, ls: [text] };
  };
  const H = fit(m.head.toUpperCase(), 230, 190, s => `800 ${s}px ${big}`), T = fit(m.team, 84, 60, s => `700 ${s}px ${body}`), R = fit(m.rec, 120, 60, s => `800 ${s}px ${big}`);
  const rows = [], put = (f, font, color, gap, lead) => f.ls.forEach((l, k) => rows.push({ l, font: font(f.s), color, h: f.s * lead, gap: k ? 0 : gap }));
  put(H, s => `800 ${s}px ${big}`, "#E9C23F", 0, .92);
  put(T, s => `700 ${s}px ${body}`, "#EEF3ED", 34, 1.08);
  put(R, s => `800 ${s}px ${big}`, "#EEF3ED", 22, .95);
  if (shareNamed()) put(fit(m.who, 46, 30, s => `600 ${s}px ${body}`), s => `600 ${s}px ${body}`, "#C9D6CC", 26, 1.1);
  const tall = rows.reduce((t, r) => t + r.h + r.gap, 0);
  let y = 159 + (731 - tall) / 2;
  rows.forEach(r => { y += r.gap + r.h; x.font = r.font; x.fillStyle = r.color; x.fillText(r.l, N / 2, y - r.h * .12); });
  x.font = `800 74px ${big}`; x.fillStyle = "#EEF3ED"; x.fillText("FRIDAY TO SUNDAY", N / 2, 1010);
  return true;
}
// Made as the screen opens, so it's ready when Share is tapped. The picture goes straight into the
// page: drawing the whole screen again would move the cursor out of the text box.
function makeCard(m) {
  if (typeof document === "undefined") return;
  const key = shareNow.key, F = document.fonts;
  const ready = F && F.load ? Promise.all([F.load("800 100px 'Big Shoulders Display'"), F.load("700 60px Barlow"), F.load("600 40px Barlow")]).catch(() => {}) : Promise.resolve();
  ready.then(() => {
    if (shareNow.key !== key) return;
    try { const cv = document.createElement("canvas"); if (drawCard(m, cv)) shareNow.png = cv.toDataURL("image/png"); } catch (e) { shareNow.png = ""; }
    const img = document.getElementById("sharecard");
    if (img && shareNow.png) img.src = shareNow.png;
  });
}
function cardFile() {
  const s = atob(shareNow.png.split(",")[1]), a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return new File([a], "friday-to-sunday.png", { type: "image/png" });
}
function shareSay(msg) { shareNow.msg = msg; shareNow.busy = false; if (APP.screen === "share") { focusNext = { id: "sharemsg" }; render(); } }
// The share sheet: the text and the card in the iPhone app, or whatever the browser can share
function sendShare() {
  const text = shareNow.text.trim(), sh = nativeShare(), fs = nativeFiles(), png = shareNow.png;
  if (!text && !png) { shareSay("There's nothing to share yet. Write something in the box first."); return; }
  shareNow.busy = true; shareNow.msg = "";
  let p;
  if (sh) {
    const file = png && fs ? fs.writeFile({ path: "friday-to-sunday.png", data: png.split(",")[1], directory: "CACHE" }).then(r => [r.uri], () => []) : Promise.resolve([]);
    p = file.then(files => sh.share(Object.assign({ title: "Friday to Sunday" }, text ? { text } : {}, files.length ? { files } : {})));
  } else {
    const data = text ? { text } : {};
    try { if (png) { const f = cardFile(); if (navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f]; } } catch (e) { /* the text goes alone */ }
    try { p = Promise.resolve(navigator.share(data)); } catch (e) { p = Promise.reject(e); }
  }
  p.then(() => shareSay("Done. Thanks for sharing."),
    e => shareSay(/cancel|abort/i.test(`${e && e.name} ${(e && e.message) || e}`) ? "Nothing was shared." : "That couldn't be shared. Copy the text instead."));
}
function copyShare() {
  const by = "The text couldn't be copied. Select it in the box and copy it.";
  let p = null;
  try { p = navigator.clipboard.writeText(shareNow.text); } catch (e) { p = null; }
  if (p && p.then) p.then(() => shareSay("The text is copied."), () => shareSay(by)); else shareSay(by);
}
function downloadCard() {
  if (!shareNow.png) { shareSay("The picture isn't ready. Try again in a moment."); return; }
  const a = document.createElement("a");
  a.href = shareNow.png; a.download = "friday-to-sunday.png";
  document.body.appendChild(a); a.click(); a.remove();
  shareSay("The picture should be downloading.");
}

/* ---------- Where the Share buttons are ---------- */
const shareBtn = (key, label) => `<button class="btn ghost" data-a="share" data-v="${esc(key)}">${esc(label)}</button>`;
// The season summary: under "You won it all", or a panel of its own for an undefeated season
function summaryShare(champ) {
  const i = CAREER ? CAREER.seasons.findIndex(x => x.seed === SEASON.seed) : -1, x = CAREER && CAREER.seasons[i];
  if (!x) return "";
  if (champ) return x.champ ? shareBtn(`now|title|${i}`, "Share this title") : "";
  return !x.champ && unbeaten(x) ? `<section class="panel"><h3>An undefeated season</h3><p>${esc(`${recordText(x)}. Nobody beat you.`)}</p>${shareBtn(`now|perfect|${i}`, "Share this season")}</section>` : "";
}
const newJobShare = () => (jobJustTaken() ? shareBtn("now|newjob|0", "Share your new job") : "");
// A career's seasons, latest last, each with what can be shared from it
const seasonList = (who, ss) => `<ul class="hlist">${ss.map((x, i) => `<li>${esc(careerLine(x, i))}${seasonMoments(who, ss, i).map(([k, l]) => `<br>${shareBtn(k, l).replace("btn ghost", "btn ghost slim")}`).join("")}</li>`).join("")}</ul>`;

/* ---------- Apple's rating prompt ---------- */
// Only in the iPhone app, and only Apple's own prompt: the App Store doesn't allow any other. It's asked
// for after the first season finished on this device, then after every title, as the player goes on
// from the season summary. Apple shows it at most three times a year, shows nothing in a TestFlight
// copy, and never says what the player did. Turning off "Ask me to rate the game", or using the Rate
// button, stops it for good.
function ratePlugin() {
  try { const C = typeof window !== "undefined" && window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.InAppReview || null; } catch (e) { return null; }
}
// (the save keeps a copy, in case the device's storage is cleared)
const rateAsk = () => (devGet(RATE_KEY) || (APP && APP.rate) || "on") !== "off";
function setRateAsk(on) { devSet(RATE_KEY, on ? "on" : "off"); if (APP) APP.rate = on ? "on" : "off"; }
let rateTimer = null;
// Called as the offseason starts, with the season just finished. Returns whether it will ask.
function rateAfterSeason() {
  const P = ratePlugin(), x = CAREER && SEASON && CAREER.seasons.find(y => y.seed === SEASON.seed);
  if (!P || !x || !rateAsk()) return false;
  const first = !devGet(RATED_KEY) && !(APP && APP.rateFirst);
  // (not on the screen that says you're fired: the first season's turn waits for the next one)
  if (!(first || x.champ) || (SEASON.review && SEASON.review.fired)) return false;
  devSet(RATED_KEY, "1"); APP.rateFirst = 1;
  clearTimeout(rateTimer);
  // A moment later, so the new screen's heading isn't cut off
  rateTimer = setTimeout(() => { try { Promise.resolve(P.requestReview()).catch(() => {}); } catch (e) { /* no prompt this time */ } }, 1500);
  return true;
}

/* ---------- Settings ---------- */
function vSettings() {
  const seg = (a, label, on) => `<div style="display:grid;gap:6px" role="group" aria-label="${label}"><span class="eyebrow" aria-hidden="true">${label}</span><div class="seg"><button data-a="${a}" data-v="1" aria-pressed="${on}">On</button><button data-a="${a}" data-v="0" aria-pressed="${!on}">Off</button></div></div>`;
  return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday</p>
      <h2 data-focus tabindex="-1">Settings</h2>
    </div>
    <section class="panel">
      <h3>Sharing</h3>
      ${seg("setname", "Include my coach's name", shareNamed())}
      <p class="muted">Puts your coach's name on the posts and pictures you share.</p>
    </section>
    ${ratePlugin() ? `<section class="panel">
      <h3>Ratings</h3>
      ${seg("setrate", "Ask me to rate the game", rateAsk())}
      <p class="muted">When it's on, Apple's rating prompt can appear after your first season and after a title.</p>
      <a class="btn ghost" data-a="ratego" href="${STORE_URL}?action=write-review" target="_blank" rel="noopener">Rate Friday to Sunday</a>
    </section>` : ""}
    ${unlockPanel()}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- More apps by me ---------- */
const MORE_APPS = [
  ["6839418589", "Gridiron Duel: Play Caller", "A football play-calling duel against the computer or a friend, where both sides pick their plays in secret."],
  ["6839331982", "Salvo Command", "Hide your five ships and hunt the enemy's, against the computer or a friend online."],
  ["6835720066", "Hidden Ranks", "A capture-the-flag strategy game of bluffing, where you don't know a piece's rank until it fights."],
  ["6835719601", "Shardkin: Eight Realms", "Catch, evolve and battle 120 monsters in a turn-based adventure."],
  ["6840161032", "Hull and Honor", "Captain one ship in a big galaxy: trade, smuggle, raid or hunt pirates."],
  ["6839382859", "What If I'd Invested", "Not a game: see what an investment in the past would be worth today."]
];
function vMoreApps() {
  return `
    <div class="masthead">
      <p class="eyebrow">Friday to Sunday</p>
      <h2 data-focus tabindex="-1">More apps by me</h2>
      <p class="muted">All for iPhone and iPad, and all made for VoiceOver.</p>
    </div>
    ${MORE_APPS.map(([id, nm, d]) => `<section class="panel"><h3>${esc(nm)}</h3><p>${esc(d)}</p><a class="btn ghost" href="https://apps.apple.com/app/id${id}" target="_blank" rel="noopener">${esc(nm)} on the App Store</a></section>`).join("")}
    <button class="btn ghost" data-a="back">Back</button>`;
}

/* ---------- The buttons ---------- */
const extraBack = k => { const b = APP[k]; return SCREENS[b] && !["share", "settings", "moreapps"].includes(b) ? b : "home"; };
function shareAct(a, ds) {
  const on = ds.v === "1";
  switch (a) {
    case "share": if (openShare(ds.v)) scrollTop(); return true;
    case "sharesay": {
      const m = APP.screen === "share" && shareMoment(APP.share);
      if (!m) return true;
      shareNow.say = (shareNow.say + 1) % m.posts.length; shareNow.text = sharePost(m); shareNow.msg = "";
      announce(m.posts[shareNow.say]);
      return true;
    }
    case "sharego": if (APP.screen === "share" && !shareNow.busy) sendShare(); return true;
    case "sharecopy": if (APP.screen === "share") copyShare(); return true;
    case "sharepic": if (APP.screen === "share") downloadCard(); return true;
    case "settings": case "moreapps": if (APP.screen !== a) APP[a + "Back"] = APP.screen; APP.screen = a; scrollTop(); return true;
    case "setname": devSet(SHARE_NAME_KEY, on ? "on" : "off"); return true;
    case "setrate": setRateAsk(on); return true;
    // The link itself opens the App Store. (The screen draws again a moment later, so the link isn't
    // taken away while it's being followed.)
    case "ratego": setRateAsk(false); setTimeout(() => { save(); if (APP.screen === "settings") render(); }, 600); return false;
  }
  return false;
}
