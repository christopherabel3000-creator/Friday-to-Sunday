// Friday to Sunday: the questions reporters ask, and what you can say (Milestone 17). press.js picks
// from this list, works out who reacts, and keeps what you said.
"use strict";

// Each question: [id, reporter, priority, topic, whose, when, the question, the answers, flags]
//   reporter: 0 the friendly one, 1 the tough one, 2 the stats one
//   topic: a press conference never asks two on the same topic
//   whose: "h" head coaches only, "o" and "d" also the coordinator of that side, "x" either one
//   when, the question and an answer's words can use the facts of the game and season (press.js pcFacts)
//   flags: hard (a reporter who dislikes you asks these more), rep (names someone, so it can come back
//   later in a season)
// Each answer: [words, what it does, the Media rating it needs]
//   t the team, b the boosters, j the boss, r the reporter who asked. d: a dodge. p: promises a win.
//   v: two wins in the next three games. s: remembered under that name (w: who it was about)
const PRESS_Q = [
  /* ---------- Your first day ---------- */
  ["in1", 0, 100, "in1", "x", F => F.intro, F => F.role ? `Welcome to ${F.town}. What do you bring to this ${F.sideWord}?` : `Welcome to ${F.town}. What do you bring to this program?`, [
    ["I bring wins. That's why I was hired.", { b: 1, t: -.5, s: "swagger" }],
    ["I bring work. We'll outwork everybody on our schedule.", { t: -.5, j: 1 }],
    ["I bring people who care about these players. The rest follows from that.", { t: 1.5, b: -.4 }],
    ["Ask me again when we've played a game.", { d: 1, r: -.5 }]]],
  ["in2", 1, 98, "in2", "h", F => F.intro, F => `What should the fans expect this year?`, [
    ["We're going to win right away, starting with week 1.", { p: 1, b: 1, t: .5, j: -.4, s: "winnow" }],
    ["Expect us to get better every week. Building something takes time.", { j: .7, b: -.7, s: "patience" }],
    ["Expect a team that plays hard for each other.", { t: 1, b: .2 }],
    ["I don't do predictions.", { d: 1, r: -.7 }]]],
  ["in3", 2, 96, "in3", "h", F => F.intro, F => `You inherited a roster you didn't pick. Is there enough talent here?`, [
    ["There's plenty. I like this team just the way it is.", { t: 1.5, j: .3, b: -.3 }],
    ["Not yet. We need more players, and we'll go get them.", { b: .7, t: -2 }],
    ["Every job is open. We'll find out who wants one.", { b: .5, j: .5, t: -.7 }],
    ["I need to see them practice before I answer that.", { d: 1 }]]],
  ["in4", 1, 94, "in4", "h", F => F.intro, F => `Coaches come and go. How long do you plan to be in ${F.town}?`, [
    ["As long as they'll have me. This is home now.", { b: 1, t: .7, s: "home" }],
    ["As long as it takes to win a championship.", { b: .7, j: -.4 }],
    ["Nobody knows that in this business, and I won't pretend to.", { r: 1.5, b: -.7 }],
    ["I just got here. Let's talk about football.", { d: 1, r: -.7 }]]],

  /* ---------- What you said before ---------- */
  ["cbbroke", 1, 97, "promise", "x", F => F.broke != null, F => `You promised a win and you lost. Why should fans believe you now?`, [
    ["Because I'd say it again. I believe in these guys.", { t: 1.7, b: -.8, r: -.5 }],
    ["They shouldn't take my word for it. We have to show them.", { b: .8, r: 1, t: -.4 }],
    ["I said it to take the pressure off my players. It's on me, not them.", { t: 1.5, r: .5, j: -.5 }, 50],
    ["I'm not going to relive that.", { d: 1, r: -1.5 }]], { hard: 1, rep: 1 }],
  ["cbkept", 0, 88, "promise", "x", F => F.kept != null, F => `You called your shot and backed it up. How sure were you?`, [
    ["Completely. I know what's in that locker room.", { t: 1.5, r: .3, j: -.3 }],
    ["Honestly? Not very. They made me look smart.", { t: 1, r: 1.5, j: -.4 }],
    ["I shouldn't have said it. I don't plan to make a habit of it.", { j: .8, b: -.5 }],
    ["Next question.", { d: 1, r: -1 }]], { rep: 1 }],
  ["cbvow", 1, 99, "promise", "x", F => F.vowBad != null, F => `You told us to judge you on three games. You won ${numWords(F.vowBad)} of them. So how should we judge you?`, [
    ["Harshly. That wasn't good enough, and it starts with me.", { r: 1.5, t: .8, j: -.4 }],
    ["Judge the whole season. Three games was my mistake.", { t: .3, b: -.6, r: .3 }],
    ["We're closer than the record says, and the players know it.", { t: 1.3, b: -.7 }],
    ["You can write whatever you want.", { d: 1, r: -2 }]], { hard: 1, rep: 1 }],
  ["cbvowok", 0, 90, "promise", "x", F => F.vowGood != null, F => `You asked to be judged on three games, and you delivered. Does that quiet the critics?`, [
    ["They had a point. Now we've answered it.", { r: 1.2, j: .4, t: -.2 }],
    ["The players quieted them. I just talked.", { t: 1.7 }],
    ["I hope they were watching.", { b: .7, r: -.8, t: .5 }]], { rep: 1 }],
  ["cbqb", 1, 86, "qb", "o", F => F.qbBad && F.saidWho("backqb", F.qbId), F => `You stood behind ${F.qb} ${F.ago("backqb")}. He threw ${plural(F.qbInt, "interception")} today. Do you still?`, [
    ["I don't change my mind over one bad day.", { t: 1.7, b: -.8 }],
    ["I do, but he has to take care of the football.", { b: .3, j: .4, t: -.3 }],
    ["We'll look at everything this week, that job included.", { b: .8, t: -1.7, s: "openqb", w: "qb" }],
    ["You already know my answer.", { d: 1, r: -1.2 }]], { hard: 1, rep: 1 }],
  ["cbqbup", 0, 84, "qb", "o", F => F.qbGood && F.saidWho("openqb", F.qbId), F => `You put ${F.qb}'s job up for grabs ${F.ago("openqb")}, and look at him today. Did he need that?`, [
    ["I was hard on him. He answered it like a man.", { t: 1.2, r: .5, b: .2 }],
    ["Competition works. It'll stay that way.", { b: .7, j: .4, t: -.8 }],
    ["No. He was always this good, and I should have said so.", { t: 2, j: -.4 }]], { rep: 1 }],
  ["cbcall", 0, 82, "star", "x", F => F.star && F.saidWho("called", F.starId), F => `You were critical of ${F.star} ${F.ago("called")}. He just had ${F.starLine}. What changed?`, [
    ["He did. Give him all the credit.", { t: 1.7, r: .3 }],
    ["He got the message.", { b: .6, j: .4, t: -.7 }],
    ["Me, probably. I put him in better spots today.", { t: 1.5, r: .5, j: -.4 }]], { rep: 1 }],
  ["cbnow", 1, 78, "intro", "h", F => F.gp >= 4 && F.l > F.w && F.said("winnow"), F => `On your first day you said you'd win right away. You're ${F.rec}. What happened?`, [
    ["I was wrong about how long it would take, not about where we're going.", { r: 1, j: .4, b: -.6 }],
    ["We've been close every week. The players deserve better than that record.", { t: 1.5, b: -.7 }],
    ["We haven't been good enough, and some people need to play better.", { b: .7, t: -1.6 }],
    ["The season isn't over.", { d: 1, r: -.8 }]], { hard: 1 }],
  ["cbpat", 2, 74, "intro", "h", F => F.gp >= 4 && F.w >= F.l + 3 && F.said("patience"), F => `You asked for patience on your first day. You're ${F.rec}. Were you underselling this team?`, [
    ["Maybe a little. They've gone past what I expected.", { t: 1.3, r: .7, j: -.3 }],
    ["No. We still have a long way to go.", { j: .7, t: -.4 }],
    ["Now you can expect more from us.", { b: 1, t: .3, j: -.4 }]]],
  ["cbco", 1, 80, "co", "h", F => F.coBad && F.saidWho("backco", F.coBad.nm), F => `You defended ${F.coBad.nm} ${F.ago("backco")}. The ${F.coBad.side} struggled again. Is it time for a change?`, [
    ["No. We win together and we lose together.", { t: 1, j: -.8, b: -.5, r: .3 }],
    ["Everything is on the table, and that includes the staff.", { b: .7, j: .7, t: -1 }],
    ["The plan was mine too. If you want to blame somebody, blame me.", { t: 1.7, j: -.8 }],
    ["I don't talk about my staff in public.", { d: 1, r: -1 }]], { hard: 1, rep: 1 }],
  ["cbhome", 1, 60, "home", "h", F => F.won && F.ten >= 1 && F.w >= F.l + 4, F => `You're winning, and bigger jobs are going to call. Are you staying?`, [
    ["I'm not going anywhere.", { t: 1.5, b: .8, j: -.3, s: "home" }],
    ["I'd be lying if I said I never thought about it.", { r: 1.8, t: -1.5, b: -.6 }],
    ["I have a game to get ready for. That's the only job on my mind.", { j: .4, d: 1, r: -.5 }]], { hard: 1 }],

  /* ---------- Titles, the postseason, the rivalry ---------- */
  ["title", 0, 120, "title", "x", F => F.champ, F => `You're champions. What do you want people to remember about this team?`, [
    ["That they loved each other. That's why we won.", { t: 2 }],
    [F => `That they did it for ${F.place}. This belongs to everybody here.`, { b: 1, t: .7 }],
    ["That nobody thought we could, and we never listened.", { t: 1.5, r: -.7, b: .4 }]]],
  ["title2", 2, 112, "title2", "x", F => F.champ, F => `Can you do it again?`, [
    ["Yes. Write it down.", { b: 1, t: .5, j: -.5 }],
    ["Let us enjoy this one for a night first.", { t: 1.3 }],
    ["Repeating is harder than winning the first one. We'll have to earn it all over.", { j: .8, r: .4 }]]],
  ["tlost", 0, 118, "title", "x", F => F.title && !F.won, F => `You were one win away from a championship. What did you tell your players?`, [
    ["That I've never been prouder of a team.", { t: 2 }],
    ["To remember how this feels, and use it.", { t: .5, j: .7, b: .3 }],
    ["That we let one get away.", { b: .4, r: .8, t: -1.3 }],
    ["That stays in the locker room.", { d: 1, t: .7, r: -.8 }]]],
  ["powin", 0, 90, "po", "x", F => F.po && F.won && !F.champ, F => `You're moving on. What got you through that one?`, [
    [F => `Our ${F.vets}. They weren't ready to be done.`, { t: 1.5 }],
    ["Preparation. The staff was terrific this week.", { j: .8, t: .3 }],
    [F => `${capFirst(F.place)}. Our crowd travels, and we heard them.`, { b: .9 }],
    ["We'll enjoy it when it's over.", { d: 1 }]], { rep: 1 }],
  ["powin2", 2, 84, "po2", "x", F => F.po && F.won && !F.champ, F => `Everyone left can play. Are you the team to beat?`, [
    ["Yes. Why would I say anything else?", { t: 1, b: .8, j: -.5 }],
    ["No. We're the team that has to play better than that.", { j: .7, t: -.6 }],
    ["We're one of the last ones standing, and we earned it.", { t: .8, b: .3, r: -.3 }]], { rep: 1 }],
  ["polost", 1, 92, "po", "x", F => F.po && !F.won && !F.tie && !F.title, F => `Your season just ended. Was it a success?`, [
    ["Yes. Look at how far these players came.", { t: 1.7, b: -.6 }],
    ["No. We came here to win it all.", { b: .8, t: -.7, r: .5 }],
    ["It was a step. The next one is the hard one.", { j: .8, r: -.2 }],
    ["Ask me in a month.", { d: 1, r: -.7 }]]],
  ["polost2", 0, 88, "po2", "x", F => (F.po || F.bowl) && !F.won && !F.tie && !F.title, F => `What do you say to the players who just played their last game for you?`, [
    ["Thank you. This program is better because of them.", { t: 1.8 }],
    ["That I wish I'd coached them better tonight.", { t: 1.5, j: -.5, r: .5 }],
    ["That they set the standard everyone else has to meet now.", { t: .8, j: .5 }]]],
  ["bowlw", 0, 90, "po", "x", F => F.bowl && F.won, F => `You finish the season with a bowl win, at ${F.rec}. What will this do for the program?`, [
    ["It sends our seniors out the right way. That's what I'll remember.", { t: 1.7 }],
    ["It gives us momentum. Next year starts now.", { j: .7, b: .5, t: -.2 }],
    ["It's a nice trophy. I want a bigger one.", { b: .8, t: -.4, j: -.2 }]]],
  ["bowll", 1, 90, "po", "x", F => F.bowl && !F.won && !F.tie, F => `You lost the bowl game. Did your team want to be here?`, [
    ["They earned this trip, and they wanted it badly.", { t: 1.6, r: -.4, b: -.2 }],
    ["Some did. Not enough of them.", { b: .6, r: .8, t: -1.7 }],
    ["That's a question about the coach. I should have had them sharper.", { t: 1, j: -.6, r: .6 }]], { hard: 1 }],
  ["ctw", 0, 100, "po", "x", F => F.ctitle && F.won, F => `You're conference champions. What does this one mean?`, [
    ["It means these players will always have a ring together.", { t: 1.8 }],
    [F => `It means ${F.place} gets a banner. They've waited for it.`, { b: 1, t: .3 }],
    ["It means we get to keep playing for more.", { j: .8, t: .2, b: -.2 }]]],
  ["ctl", 1, 96, "po", "x", F => F.ctitle && !F.won, F => `You came up short in the conference championship game. What was missing?`, [
    ["Nothing I'd blame on the players. They got us here.", { t: 1.6, b: -.6 }],
    ["Toughness. We got pushed around.", { b: .7, r: .4, t: -1.6 }],
    ["Experience in a game that big. Now we have some.", { j: .6, t: .3, b: -.3 }]], { hard: 1 }],
  ["rwin", 0, 86, "rival", "x", F => F.rival && F.won, F => `You beat your rival and you keep ${F.rival}. What does that mean to ${F.place}?`, [
    ["Everything. They get to hear about it for a whole year.", { b: 1, t: .7, r: .3, j: -.3 }],
    [F => `It means a lot. ${capFirst(F.opp)} played hard, and they're a class act.`, { j: .7, b: -.3, r: .4 }],
    ["It's for the players. I never had to motivate them this week.", { t: 1.5 }],
    ["It counts the same as the rest of them.", { d: 1, b: -.7 }]]],
  ["rwin2", 1, 70, "rival2", "x", F => F.rival && F.won, F => `Is the gap between you and ${F.opp} getting wider?`, [
    ["It looked pretty wide from where I was standing.", { b: .9, t: .4, j: -.6 }],
    ["Next year they'll want it more than we do. That worries me.", { j: .7, t: -.4, r: .4 }],
    ["I respect them too much to answer that.", { d: 1, j: .3, r: -.5 }]]],
  ["rlost", 1, 90, "rival", "x", F => F.rival && !F.won && !F.tie, F => `${capFirst(F.rival)} is leaving with ${F.opp}. How much does that hurt?`, [
    ["More than any other loss we'll have. We'll get it back.", { b: .8, r: .4, t: -.3 }],
    ["It hurts for my players. They gave me all they had.", { t: 1.6, b: -.6 }],
    ["We got outcoached. I'll own that one.", { t: 1.4, b: .3, j: -.9 }],
    ["It's one game.", { d: 1, b: -.9 }]], { hard: 1 }],
  ["rlost2", 0, 72, "rival2", "x", F => F.rival && !F.won && !F.tie, F => `What do you say to the fans tonight?`, [
    ["I'm sorry. They deserved better than that.", { b: 1, t: -.5 }],
    ["Stay with us. This team isn't finished.", { t: 1, b: .3, j: -.2 }],
    ["Nobody in the stands feels worse than those players do.", { t: 1.5, b: -.7 }]]],
  ["rnext", 0, 77, "next", "x", F => F.nx && F.nx.rival, F => `It's rivalry week. ${capFirst(F.nx.the)} are next. Is this one different?`, [
    ["Of course it is. Anybody who says it isn't has never played in one.", { t: 1, b: .7, r: .5, j: -.3 }],
    ["We're going to beat them. How's that?", { p: 1, b: 1, t: .5, j: -.5 }],
    ["The hard part is keeping calm. We'll prepare like it's any other week.", { j: .8, b: -.4 }],
    ["It's the next game on the schedule.", { d: 1, b: -.5, r: -.4 }]]],

  /* ---------- Players ---------- */
  ["qbbig", 0, 72, "qb", "o", F => F.qbGood && F.won, F => `${F.qb} threw for ${F.qbYds} yards and ${plural(F.qbTd, "touchdown")}. How good can he be?`, [
    ["As good as anybody we'll play. I wouldn't trade him.", { t: 1.2, b: .5, j: -.2, s: "backqb", w: "qb" }],
    ["Look at the time he had. Those linemen won that game.", { t: 1.7, r: -.2, b: -.2 }],
    ["He left some throws out there. He knows it, too.", { j: .8, t: -.9 }],
    ["It's one game. Let him play.", { d: 1 }]], { rep: 1 }],
  ["qbbad", 1, 82, "qb", "o", F => F.qbBad, F => `${F.qb} threw ${plural(F.qbInt, "interception")}. Is he still your quarterback?`, [
    ["He's my guy. That doesn't change.", { t: 1.5, b: -.7, s: "backqb", w: "qb" }],
    ["Those are on me. I put him in bad spots.", { t: 2, j: -.8 }],
    ["Everybody competes for his job, every week.", { b: .8, t: -1.6, s: "openqb", w: "qb" }],
    ["He'll learn more from today than from any win. I've seen how he works.", { t: 1.5, b: .3 }, 50],
    ["I'll watch the film first.", { d: 1, r: -.8 }]], { hard: 1, rep: 1 }],
  ["qbloss", 0, 64, "qb", "o", F => F.qbGood && !F.won && !F.tie, F => `${F.qb} threw for ${F.qbYds} yards and still lost. How hard is that on him?`, [
    ["He did everything we asked. The rest of us let him down.", { t: .5, r: .5, b: .2 }],
    ["He'd trade every yard for the win. That's who he is.", { t: 1.3 }],
    ["Yards don't matter if you don't score with them.", { j: .5, b: .4, t: -1.2 }]], { rep: 1 }],
  ["rbbig", 2, 70, "star", "o", F => F.rb, F => `${F.rb} ran for ${F.rbYds} yards on ${F.rbAtt} carries. Is that workload the plan from here?`, [
    ["If it keeps working, he'll keep getting it.", { b: .6, t: .2, j: -.3 }],
    ["I have to be careful with him. It's a long season.", { t: 1, b: -.5, j: .4 }],
    ["Ask the five guys in front of him. They'd run it every snap.", { t: 1.6, r: -.2 }],
    ["I'm not giving away our game plan.", { d: 1, r: -.6 }]], { rep: 1 }],
  ["wrbig", 0, 68, "star", "o", F => F.wr, F => `${F.wr} had ${plural(F.wrRec, "catch", "catches")} for ${F.wrYds} yards. Does anybody cover him?`, [
    ["Not one on one. I'd like to see somebody try.", { t: 1.2, b: .6, j: -.4 }],
    ["He makes it look easy, but nobody stays later after practice.", { t: 1.5, r: .2 }],
    ["They'll double him now. The other guys have to be ready.", { j: .6, t: -.4 }]], { rep: 1 }],
  ["dfbig", 0, 70, "star", "d", F => F.df, F => `${F.df} was all over the field: ${F.dfLine}. What makes him special?`, [
    ["He sees the play before it happens. You can't teach that.", { t: 1.4, r: .3, b: -.1 }],
    ["He'd tell you it was the ten guys around him, and he'd be right.", { t: 1.6, r: -.3 }],
    ["He can play even better than that. He took some plays off.", { j: .5, b: .3, t: -1.4, s: "called", w: "df" }]], { rep: 1 }],
  ["young", 0, 66, "young", "x", F => F.young, F => `${F.young} is only ${F.youngYr}, and he had ${F.youngLine}. Are you surprised?`, [
    ["No. He's been doing that in practice since the first day.", { t: 1.2, r: .2 }],
    ["Yes, and so was he. You should have seen his face.", { t: .7, r: 1.2, j: -.2 }],
    ["Slow down. He's had one good game.", { j: .6, t: -.6 }]], { rep: 1 }],
  ["kick", 1, 72, "kick", "h", F => F.k && !F.won, F => `${F.k} missed ${plural(F.kMiss, "field goal")} in a loss. Do you still trust your kicker?`, [
    ["I'd send him out there again right now.", { t: 1.6, b: -.6 }],
    ["Nobody should lose a game on a kick. We had plenty of chances before that.", { t: 1.2, j: -.4, r: .4 }],
    ["We'll hold a competition this week.", { b: .7, j: .3, t: -1.4 }],
    ["No comment.", { d: 1, r: -1.2 }]], { hard: 1, rep: 1 }],
  ["hurt", 0, 74, "hurt", "x", F => F.hurt, F => `${F.hurt} left hurt. How is he, and how do you replace him?`, [
    ["He's hurting, and so are we. I care about him before I care about any game.", { t: 1.8, r: .4, b: -.2 }],
    ["Next man up. That's why we practice everybody.", { j: .7, b: .3, t: -.7 }],
    ["We'll play for him until he's back.", { t: 1.3, b: .3, j: -.2 }],
    ["I don't have an update.", { d: 1, r: -.5 }]], { rep: 1 }],
  ["ostar", 1, 74, "ostar", "d", F => F.os && !F.won, F => `Their ${F.osPos}, ${F.os}, had ${F.osYds} yards. Why couldn't you stop him?`, [
    ["He's a great player. Give him credit.", { j: -.4, r: .4, t: .4 }],
    ["We missed tackles. That's effort, and it isn't acceptable.", { b: .7, j: .5, t: -1.8 }],
    ["I didn't give our guys a good enough plan for him.", { t: 1.8, j: -.8, r: .4 }],
    ["We'll look at it.", { d: 1, r: -.7 }]], { hard: 1, rep: 1 }],
  ["seniors", 0, 78, "senior", "h", F => F.sn, F => `That was the last home game for your seniors. What have they meant to you?`, [
    ["I'll measure every class after this one against them.", { t: 1.5, r: .2 }],
    ["They built this. We're just borrowing it from them.", { t: 1.4, b: .4 }],
    ["They still have work to do. They can get sentimental when it's over.", { j: .7, t: -.7 }]]],

  /* ---------- How the game went: wins ---------- */
  ["blowout", 0, 62, "game", "x", F => F.won && F.m >= 24, F => `That was over early. Did you expect it to be that easy?`, [
    ["We played our best game. I hope people were watching.", { b: .8, t: .8, j: -.4 }],
    ["It's never easy. The players made it look that way.", { t: 1.3 }],
    ["We got sloppy at the end, and I didn't like it.", { j: .8, t: -1 }],
    ["I got to play everybody. That's my favorite kind of night.", { t: 1.5, b: -.2 }]]],
  ["runup", 1, 60, "runup", "o", F => F.won && F.m >= 35, F => `You won by ${F.m}. Did you run up the score?`, [
    ["It's not my job to stop us. It's theirs.", { b: .9, t: .5, j: -1 }],
    ["No, and I told their coach so. We were running the ball by the end.", { j: .8, r: .4, b: -.2 }],
    ["My backups practice all week too. I won't tell them not to play.", { t: 1.7, j: -.5 }],
    ["I'm not getting into that.", { d: 1, r: -1 }]], { hard: 1 }],
  ["shutout", 2, 74, "def", "d", F => F.won && F.them === 0, F => `You shut them out. Is this the best defense you've coached?`, [
    ["It might be. They have a chance to prove it.", { t: 1.4, b: .5, j: -.2 }],
    ["Ask me after we play somebody better.", { j: .4, t: -1.2, r: .5 }],
    ["It was all eleven of them, on every snap. Write down every name.", { t: 1.7, r: -.3 }]]],
  ["comeback", 0, 80, "game", "x", F => F.won && F.dfc >= 10, F => `You were down ${F.dfc}. What did you say to bring them back?`, [
    ["Nothing special. They never thought they were losing.", { t: 1.8 }],
    ["I can't repeat it, but they heard me.", { b: .7, r: .6, t: -.2, j: -.2 }],
    ["I told them I'd messed up the plan, and we fixed it.", { t: 1.3, r: .6, j: -.3 }],
    ["I'd rather not be down in the first place.", { j: .6, t: -.4 }]]],
  ["close", 2, 58, "game", "x", F => F.won && F.m <= 3, F => `You won by ${numWords(F.m)}. Good team, or lucky team?`, [
    ["Good teams win close games.", { t: 1, b: .3, r: -.3 }],
    ["A little of both. I'll take it.", { r: 1.2, j: .2, t: -.4 }],
    ["We shouldn't have let it get close.", { j: .7, b: .3, t: -.9 }]], { rep: 1 }],
  ["otwin", 0, 76, "game", "x", F => F.won && F.ot, F => `You won it in overtime. How did they find anything left?`, [
    ["They looked at each other, not at me. That's a team.", { t: 1.8, j: -.2 }],
    ["Conditioning. They hated me for it in August.", { j: .7, t: .3 }],
    ["The crowd carried us. I've never heard it like that.", { b: 1 }]]],
  ["upset", 0, 84, "game2", "x", F => F.won && F.fav <= -7, F => `Hardly anybody picked you to win. Did your team hear that?`, [
    ["Every word. I made sure of it.", { t: 1.3, r: -.5, b: .4 }],
    ["The people in our building believed it. That's enough for me.", { t: 1.7, r: -.2 }],
    ["If we play like that every week, nobody will be surprised again.", { b: .7, j: .5, t: -.4 }]]],
  ["ugly", 1, 58, "game2", "x", F => F.won && F.fav >= 10 && F.m <= 8, F => `You were supposed to win that easily. Should fans be worried?`, [
    ["A win is a win. I'm not apologizing for one.", { t: .9, b: -.5, r: -.3 }],
    ["They should be. That won't beat a good team.", { b: .6, j: .6, t: -1.3, r: .5 }],
    ["We found a way when we weren't at our best. That counts for something.", { t: 1, j: .2, b: -.2 }],
    ["I'll let you worry about that.", { d: 1, r: -1 }]], { hard: 1 }],
  ["towin", 2, 64, "to", "d", F => F.won && F.toT >= 3 && F.toT > F.toU, F => `You forced ${plural(F.toT, "turnover")}. Is that skill, or is it luck?`, [
    ["It's skill. We work on it every single day.", { t: 1.2, j: .3, r: -.3 }],
    ["The ball bounced our way. It won't every week.", { r: .8, j: .5, t: -.7 }],
    ["It's effort. You get lucky when eleven guys run to the ball.", { t: 1.4 }]]],
  ["hcoming", 0, 60, "home2", "h", F => F.hc && F.won, F => `A homecoming win, with that many old players in the stands. How did it feel?`, [
    ["It felt like the whole town was on our sideline.", { b: 1, t: .2 }],
    ["I told our guys that's them in twenty years. They played like it.", { t: 1.3, b: .3 }],
    ["Good, but homecoming is a distraction, and I'm glad it's over.", { j: .5, r: .8, b: -.8 }]]],
  ["winany", 0, 40, "gen1", "x", F => F.won, F => `Who deserves the credit for this one?`, [
    ["The scout team. Nobody ever writes about them.", { t: 1.7, r: -.1, b: -.2 }],
    ["The coaches. They had us ready.", { j: .8, t: -.2 }],
    ["The fans. They were loud all night.", { b: .9 }]]],
  ["winany2", 1, 38, "gen2", "x", F => F.won && !F.champ, F => `What didn't you like out there?`, [
    ["Our focus. We'll be running for it this week.", { j: .7, b: .3, t: -1.2 }],
    ["The parts I coached. The players were fine.", { t: 1.5, j: -.4 }],
    ["Plenty, and the team will hear it before you do.", { t: .7, r: -.7 }]]],
  ["winany3", 2, 37, "gen3", "x", F => F.won && F.gp >= 3 && F.w > F.l && !F.champ, F => `You're ${F.rec}. Is this team as good as its record?`, [
    ["Better. We haven't played our best game yet.", { b: .7, t: .6, j: -.4 }],
    ["You are what your record says you are.", { r: .3, j: .3 }],
    ["Not yet, and they know it.", { j: .7, t: -.8, r: .4 }]]],
  ["winany4", 0, 36, "gen4", "x", F => F.won, F => `What was the mood like in there just now?`, [
    ["Loud. I got soaked. It was great.", { t: 1.2, r: .5, j: -.2 }],
    ["Good for about five minutes. Then we talked about next week.", { j: .7, t: -.3 }],
    ["You'd have to ask them.", { d: 1, r: -.4 }]]],

  /* ---------- How the game went: losses ---------- */
  ["blown", 1, 86, "game", "x", F => !F.won && !F.tie && F.l4 >= 7, F => `You led by ${F.l4} going into the fourth quarter. How do you lose that game?`, [
    ["I got conservative. That's my fault.", { t: 1.6, j: -.9, r: .6 }],
    ["We stopped playing. You can't do that.", { b: .7, j: .3, t: -1.6 }],
    ["They made the plays at the end. Credit to them.", { j: .3, b: -.7, t: .2 }],
    ["You trust each other when it gets tight. We'll learn how, and I'll teach it.", { t: 1, j: .4, r: .3 }, 50],
    ["You saw it. You tell me.", { d: 1, r: -1.7 }]], { hard: 1 }],
  ["routed", 1, 80, "game", "x", F => !F.won && F.m >= 24, F => `You lost by ${F.m}. Did your team quit?`, [
    ["Never. Don't you put that on them.", { t: 2, r: -1.2, b: -.2 }],
    ["Some of them did, and I'll find out who.", { b: .8, r: .7, t: -2 }],
    ["If it looked that way, it's my job to fix it.", { t: .7, b: .4, j: -.4, r: .5 }],
    ["Next question.", { d: 1, r: -1.4 }]], { hard: 1 }],
  ["closel", 0, 66, "game", "x", F => !F.won && !F.tie && F.m <= 3, F => `You lost by ${numWords(F.m)}. How do you get over one like that?`, [
    ["You don't. You carry it until you win again.", { b: .5, r: .7, t: -.3 }],
    ["You remind them how good they were for most of the night.", { t: 1.6, b: -.3 }],
    ["You find one more play. There were five that would have won it.", { j: .7, t: -.6 }]], { rep: 1 }],
  ["otlost", 0, 76, "game", "x", F => !F.won && !F.tie && F.ot, F => `You lost in overtime. Would you coach the end any differently?`, [
    ["One call. I'll be thinking about it all night.", { r: 1.3, t: 1, j: -.6 }],
    ["No. We did it right, and it didn't go our way.", { t: .5, j: .3, r: -.4, b: -.3 }],
    ["We should have won it before then.", { j: .5, b: .3, t: -.8 }]]],
  ["badloss", 1, 82, "game2", "x", F => !F.won && !F.tie && F.fav >= 7, F => `You were favored, and you lost. Did you take ${F.opp} lightly?`, [
    ["I didn't, but I think some of our players did.", { b: .5, r: .8, t: -1.8 }],
    ["No. They were better than us today, simple as that.", { j: -.3, r: .5, b: -.4, t: .4 }],
    ["If we did, that's coaching. I'll take it.", { t: 1.6, j: -.8, b: .2 }],
    ["Favorites are your thing, not mine.", { d: 1, r: -1 }]], { hard: 1 }],
  ["tolost", 2, 76, "to", "o", F => !F.won && F.toU >= 3, F => `You turned it over ${numWords(F.toU)} times. How do you fix that?`, [
    ["We sit the players who can't hold on to it.", { b: .8, t: -1.6, j: .2 }],
    ["Same drills, better coaching. That's my department.", { t: 1.3, j: -.5, r: .2 }],
    ["We were trying to make a play. I won't coach that out of them.", { t: 1.6, b: -.6, j: -.2 }],
    ["Hang on to the ball. What else is there to say?", { d: 1, r: -.8 }]], { rep: 1 }],
  ["pens", 2, 66, "pen", "x", F => F.pen >= 9 && F.nx, F => `${numWords(F.pen, 1)} penalties for ${F.penY} yards. Is this team disciplined enough?`, [
    ["No, and they'll be running for it.", { j: .8, b: .4, t: -1.3 }],
    ["I thought a few of those were awful calls.", { t: 1.4, b: .4, j: -1 }],
    ["We play hard, and sometimes that costs us. I can live with it.", { t: 1.2, j: -.6 }],
    ["We'll send the film in and see what they say.", { d: 1, r: -.3 }]], { rep: 1 }],
  ["third", 2, 58, "third", "o", F => !F.won && F.d3 >= 8 && F.d3c / F.d3 <= .25, F => `You were ${F.d3c} of ${F.d3} on third down. What's the problem?`, [
    ["Third and long. We have to be better on first down.", { r: 1, j: .4, t: -.2 }],
    ["My calls. I got predictable.", { t: 1.4, j: -.7, r: .4 }],
    ["Somebody has to get open and somebody has to block.", { b: .5, t: -1.4 }]], { rep: 1 }],
  ["yards", 2, 56, "yards", "x", F => !F.won && F.yds > F.oyds + 60, F => `You outgained them by ${F.yds - F.oyds} yards and lost. How does that happen?`, [
    ["Points win games, and we settled for yards.", { j: .5, b: .3, t: -.6, r: .3 }],
    ["It means we're close. That's what I told the team.", { t: 1.3, b: -.4 }],
    ["Mistakes at the worst times. Some were mine.", { t: .8, r: .7, j: -.4 }]], { rep: 1 }],
  ["coo", 1, 77, "co", "h", F => F.oc && !F.won && F.us <= F.lowPts, F => `You scored ${F.us || "no"} ${F.us === 1 ? "point" : "points"}. Is ${F.oc} the right person to run this offense?`, [
    [F => `${F.oc} is my guy, and I'd pick him again tomorrow.`, { t: .7, b: -.7, j: -.3, r: .2, s: "backco", w: "oc" }],
    ["We're going to look hard at how we call plays.", { b: .7, j: .5, t: -.8 }],
    ["Blame me. It's my offense.", { t: 1.5, j: -.8 }],
    ["That's between me and my staff.", { d: 1, r: -.9 }]], { hard: 1, rep: 1 }],
  ["cod", 1, 77, "co", "h", F => F.dc && !F.won && F.them >= F.highPts, F => `You gave up ${F.them} points. Is ${F.dc} still the right person to run this defense?`, [
    ["Yes. One bad night doesn't change what I know.", { t: .7, b: -.7, j: -.3, r: .2, s: "backco", w: "dc" }],
    ["Nobody's job is safe when you give up that many. Mine included.", { b: .8, r: .6, t: -.9 }],
    ["We left them on the field all night. That's not on the defense.", { t: .4, r: .3, j: -.3 }],
    ["I'm not doing this through the media.", { d: 1, r: -1 }]], { hard: 1, rep: 1 }],
  ["lossany", 1, 44, "gen1", "x", F => !F.won && !F.tie, F => `What went wrong?`, [
    ["I did. I didn't have them ready.", { t: 1.7, j: -.8 }],
    ["We got beat up front, and that's not acceptable here.", { b: .6, j: .4, t: -1.4 }],
    ["A few plays. We're not far off.", { t: .8, b: -.6 }],
    ["I'll know more when I've seen the film.", { d: 1, r: -.6 }]]],
  ["lossany2", 0, 42, "gen2", "x", F => !F.won && !F.tie, F => `How are the players taking it?`, [
    ["Hard. I'd be worried if they weren't.", { t: .7, r: .5 }],
    ["They're hurting, and I told them I love them.", { t: 1.6, b: -.2 }],
    ["They can feel bad tonight. Tomorrow we work.", { j: .7, b: .2, t: -.4 }]]],
  ["lossany3", 2, 41, "gen3", "x", F => !F.won && !F.tie && F.nx, F => `What will you change this week?`, [
    ["The lineup. Some people had their chance.", { b: .7, t: -1.6, j: .2 }],
    ["Nothing big. We trust what we do.", { t: .9, b: -.5 }],
    ["How we practice. It's going to be a hard week.", { j: .7, b: .3, t: -.9 }],
    ["We'll beat the next one. Watch.", { p: 1, b: .8, t: .5, j: -.4 }]]],
  ["lossany4", 1, 40, "gen4", "x", F => !F.won && !F.tie && F.gp >= 3 && F.nx, F => `You're ${F.rec}. Is this who you are?`, [
    ["No. This team is better than that, and I'll keep saying it.", { t: 1.5, b: -.4 }],
    ["Right now, yes. We have to change it.", { r: 1.2, j: .3, t: -.8 }],
    ["Come back in a month and ask me again.", { d: 1, r: -.6, b: -.1 }]], { hard: 1 }],
  ["tie", 1, 90, "game", "x", F => F.tie, F => `A tie. What do you even say after one of those?`, [
    ["That we should have won it.", { b: .6, j: .3, t: -.6 }],
    ["That they fought for every minute of it.", { t: 1.4 }],
    ["I've got nothing. You write something.", { d: 1, r: .6, j: -.3 }]]],

  /* ---------- The season ---------- */
  ["wstreak", 0, 66, "streak", "x", F => F.stk >= 4 && F.l > 0, F => `That's ${numWords(F.stk)} wins in a row. What's different about this team now?`, [
    ["They trust each other. You can see it on every snap.", { t: 1.5, r: .1 }],
    ["Nothing. You're just noticing now.", { t: .8, r: -1, b: .3 }],
    ["We're healthy, and we've had a kind schedule.", { r: 1, j: .4, t: -.9 }]]],
  ["lstreak", 1, 84, "streak", "x", F => F.stk <= -3, F => `You've lost ${numWords(-F.stk)} in a row. Have you lost this team?`, [
    ["Come to practice and watch them. Then ask me that.", { t: 1.7, r: -.5 }],
    ["I'm not sure I'm reaching everybody, and I have to fix it.", { r: 1.7, b: .2, t: -.5, j: -.8 }],
    ["Anybody who doesn't want to be here can leave.", { b: .8, t: -1.8 }],
    ["Judge me on the next three games.", { v: 1, j: .5, b: .4, r: .7 }],
    ["No.", { d: 1, r: -.8 }]], { hard: 1, rep: 1 }],
  ["skid", 0, 70, "streak", "x", F => F.won && F.before <= -3, F => `You finally got one after ${numWords(-F.before)} straight losses. What's that feeling?`, [
    ["Relief. I won't lie to you.", { r: 1.2, t: .3, j: -.2 }],
    ["Pride. They kept coming to work when nobody was watching.", { t: 1.8 }],
    ["It's one win. We dug a deep hole.", { j: .6, t: -.7 }]]],
  ["unbeat", 2, 68, "record", "h", F => F.l === 0 && !F.t && F.w >= 5, F => `You're ${F.rec}. Are you thinking about a perfect season?`, [
    ["Every coach who says no is lying to you.", { r: 1.5, b: .5, j: -.5 }],
    ["The players talk about it. I try not to.", { t: .7, r: .5 }],
    ["The next one is the only one that can ruin it.", { j: .7, b: -.2 }],
    ["Yes, and we can do it.", { b: 1, t: .6, j: -.7 }]]],
  ["winless", 1, 82, "record", "h", F => F.w === 0 && !F.t && F.l >= 4, F => `You're ${F.rec}. Can this team win a game?`, [
    ["Yes. We win the next one.", { p: 1, t: 1, b: .3, j: -.3 }],
    ["If I didn't believe it, I wouldn't be standing here.", { t: 1.3, r: -.1 }],
    ["Not playing like this.", { b: .3, r: 1, t: -1.6 }],
    ["What kind of question is that?", { d: 1, t: .5, r: -1.8 }]], { hard: 1 }],
  ["half", 2, 46, "record", "x", F => F.gp === F.halfAt, F => `You're halfway through the season at ${F.rec}. What grade would you give your team?`, [
    ["An A for effort. The rest will come.", { t: 1.1, b: -.3 }],
    ["A C. We haven't done anything yet.", { j: .6, r: .4, t: -.7 }],
    ["Grade me, not them. I've been a B at best.", { t: 1.3, r: .8, j: -.4 }]]],
  ["race", 2, 54, "race", "x", F => F.late && F.w > F.l && !F.po, F => `The postseason is close. Is this a team that can win when it matters?`, [
    ["That's when we're at our best.", { b: .7, t: .7, j: -.3 }],
    ["We have to get there first, and we haven't.", { j: .7, t: -.3 }],
    [F => `I'd put our ${F.vets} up against anybody's.`, { t: 1.4 }]]],
  ["pride", 0, 56, "race", "x", F => F.late && F.l >= F.w + 4 && F.nx, F => `The season hasn't gone the way you wanted. What are you playing for now?`, [
    ["Each other. That's always enough.", { t: 1.4, b: -.3 }],
    ["Jobs. I'm watching who competes.", { b: .5, j: .5, t: -1.1 }],
    ["Next year. It starts now.", { j: .6, b: .2, t: -.2 }]]],
  ["lastgood", 0, 58, "race", "h", F => F.done && !F.po && F.w > F.l, F => `You finish the regular season ${F.rec}. Did you get everything out of this team?`, [
    ["Everything and more. I'd coach them forever.", { t: 1.6, b: .1, j: -.2 }],
    ["Not quite, and that's on me.", { r: .8, t: .7, j: -.5 }],
    ["I hope we have more football left. Ask me then.", { d: 1, j: .3 }]]],
  ["lastbad", 1, 66, "race", "h", F => F.done && !F.po && F.l >= F.w, F => `You finish the regular season ${F.rec}. Why will next year be any better?`, [
    ["Because the young players took their lumps this year.", { t: .9, j: .3, b: -.2 }],
    ["Because we'll bring in better players.", { b: .7, t: -1.7 }],
    ["Because I'll be better. I learned a lot.", { r: .9, t: .7, j: -.3 }],
    ["I'm not looking that far ahead.", { d: 1, r: -.9 }]], { hard: 1 }],

  /* ---------- Who's next ---------- */
  ["nxgood", 2, 68, "next", "x", F => F.nx && !F.nx.rival && F.nx.gp >= 3 && F.nx.w >= F.nx.gp - 1, F => `${capFirst(F.nx.the)} are next, and they're ${F.nx.rec}. Can you beat them?`, [
    ["Yes. We're going to.", { p: 1, b: .8, t: .7, j: -.5 }],
    ["It'll take our best game. I think we have one in us.", { t: .8, j: .2 }],
    ["They're better than we are on paper. I like that.", { r: .9, t: .2, b: -.3 }],
    ["We'll show up.", { d: 1, r: -.4 }]], { rep: 1 }],
  ["nxbad", 1, 57, "next", "x", F => F.nx && !F.nx.rival && F.nx.gp >= 3 && F.nx.w <= 1, F => `${capFirst(F.nx.the)} are ${F.nx.rec}. How do you keep your team from looking past them?`, [
    ["We've got no business looking past anybody.", { j: .8, t: -.4 }],
    ["I trust my leaders. They won't let it happen.", { t: 1.3 }],
    ["Honestly, we should win. I'll be upset if we don't.", { p: 1, r: .8, b: .5, j: -.6 }]], { rep: 1 }],
  ["nxany", 0, 52, "next", "x", F => F.nx && !F.nx.rival, F => `${capFirst(F.nx.the)} are up next. What do you know about them?`, [
    ["That they're well coached and they'll be ready.", { j: .5, r: -.1 }],
    ["Not as much as I will by tomorrow night.", { j: .3, r: .6 }],
    ["That they have to play us.", { p: 1, b: .8, t: .7, r: .2, j: -.5 }]], { rep: 1 }],

  /* ---------- You ---------- */
  ["hs1", 1, 88, "seat", "x", F => F.hot, F => F.nx3 ? `There's talk about your job. Do you expect to be here next year?` : `There's talk about your job. Will you be back?`, [
    ["Give me three more games, and judge me on those.", { v: 1, b: .5, j: .5, r: .8 }],
    ["That's not my decision. Coaching is.", { j: 1, r: -.2, t: -.2 }],
    ["I do. We're building something, and I'm not leaving it half done.", { t: 1.2, b: -.4, r: .3 }],
    ["Judge me by the men my players turn into. I'm at peace with that.", { t: 1.4, b: .4, r: .4 }, 70],
    ["I'm not discussing that.", { d: 1, r: -1.3 }]], { hard: 1 }],
  ["hs2", 0, 68, "seat2", "x", F => F.hot, F => `How are you holding up through all this?`, [
    ["I'm fine. Worry about the players, not me.", { t: 1.4 }],
    ["It's hard. My family reads what you write.", { r: 1.8, j: -.4 }],
    ["This is the job. I knew that when I took it.", { j: .8, r: .1, t: -.1 }]]],
  ["hs3", 1, 64, "seat3", "x", F => F.hot && !F.won, F => `Have you spoken with ${F.boss} about your future?`, [
    ["Yes, and it was a good, honest talk.", { j: .7, r: .7, t: -.2 }],
    ["We talk every week. This week was no different.", { j: .4, r: -.3 }],
    ["Not yet. I expect we will.", { r: 1.2, j: -.6 }],
    ["If I had, you'd be the last to know.", { d: 1, r: -1.7, t: .5 }]], { hard: 1 }],
  ["hs4", 2, 60, "seat4", "x", F => F.hot && F.gp >= 2, F => `You're ${F.rec}. Is that good enough to keep this job?`, [
    ["No, and nobody has to tell me.", { r: 1, b: .6, j: -.3, t: -.2 }],
    ["The record doesn't show what these players have been through.", { t: 1.3, b: -.6 }],
    ["Not yet. We have time to change it.", { j: .5, b: .2, r: -.2 }]], { hard: 1 }],
  ["media", 0, 33, "you", "x", F => F.gp >= 2, F => `One for fun. What do you do to get away from football?`, [
    ["I fish. Badly.", { r: 1.2, b: .2, j: -.1 }],
    ["I watch more football. My family has given up on me.", { j: .5, r: .8, t: .1 }],
    ["I cook for the players when I can. They eat everything.", { t: 1.2, r: .3 }],
    ["Get away from it?", { d: 1, r: .3 }]]],
  ["style", 2, 35, "you", "o", F => F.gp >= 3, F => `Do you ever think about opening up the offense more?`, [
    ["Every day. We're going to let it rip.", { b: .8, t: .5, j: -.6 }],
    ["We are who we are, and we're good at it.", { t: .7, j: .3, b: -.5 }],
    ["Drop off some plays. I'll look at them.", { d: 1, r: .7, b: -.1 }]]],
  ["dstyle", 2, 35, "you", "d", F => F.gp >= 3, F => `Would you rather your defense attacked more, or gave up less?`, [
    ["Attack. I'd rather get beat trying something.", { t: .9, b: .5, j: -.6 }],
    ["Give up less. Boring wins football games.", { j: .8, b: -.4 }],
    ["Both. I'm greedy.", { r: .7, t: -.1 }]]],
  ["lead", 0, 35, "you2", "x", F => F.gp >= 2, F => `Who's the leader in that locker room when you're not around?`, [
    ["Too many to name, and that's a good sign.", { t: 1, r: -.3 }],
    [F => `The ${F.vets}. I just stay out of their way.`, { t: 1.3, j: -.2 }],
    ["We're still looking for one, to tell you the truth.", { r: 1.2, j: .2, t: -1.3 }]]],
  ["learn", 0, 34, "you2", "x", F => F.gp >= 4, F => `What have you learned about yourself this season?`, [
    ["That I don't sleep much.", { r: 1, j: -.1 }],
    ["That I have to listen more. The players taught me that.", { t: 1.4, r: .3, j: -.2 }],
    ["That I hate losing even more than I thought.", { b: .7, t: -.1 }]]],
  ["pressure", 1, 39, "you3", "x", F => F.gp >= 3, F => `Do people around here expect too much?`, [
    ["No. I expect more than they do.", { b: .8, j: .5, t: -.6 }],
    ["Sometimes. These are young people out there.", { t: 1.4, b: -.8, r: .4 }],
    ["I'd rather coach somewhere they care.", { b: .8, r: .2, j: -.2 }],
    ["I don't pay attention to it.", { d: 1, r: -.5 }]], { hard: 1 }],
  ["practice", 2, 36, "you3", "x", F => F.gp >= 2, F => `How was practice leading up to this one?`, [
    ["The best we've had. You could see it coming.", { t: 1, r: .1, j: -.1 }],
    ["Not good, and I told them so.", { j: .6, r: .5, t: -.9 }],
    ["Short. They needed their legs more than they needed me.", { t: 1.3, j: -.3 }]]]
];

// A dodge can bring a follow-up from the same reporter
const PRESS_FU = [
  ["fu1", `With respect, that didn't answer the question. Do you want to try again?`, [
    ["Fair enough. The honest answer is that we have to be better, starting with me.", { r: 1.7, t: .5, j: -.5 }],
    ["I answered it. You didn't like the answer.", { t: .6, r: -1.5 }],
    ["No, thank you.", { r: -.6 }]]],
  ["fu2", `People are going to want more than that. Is there something you're not telling us?`, [
    ["Yes, and it stays in our building. My players come first.", { t: 1.3, r: -.8 }],
    ["No. I'm just tired, and I'm being short with you. I'm sorry.", { r: 1.8, j: -.3 }],
    ["If there's something to say, you'll hear it from me first.", { r: .7, b: .3, t: -.4 }]]]
];
