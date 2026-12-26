# Turns a list of the real college football alignment (levels, conferences with their member counts,
# then "Rivalry Games") into a Friday to Sunday names file for the 2026 college setup (layout 2).
# Usage: python3 scripts/realnames.py alignment.txt "names list.txt"
import re, json, sys
src = open(sys.argv[1], encoding="utf-8").read().splitlines()
TWO = {"Golden","Blue","Red","Black","Green","Fighting","Fightin'","Runnin'","Ragin'","Crimson","Scarlet","Yellow","Big","Mean","Great","Little","Flying","Battling",
       "Purple","Maroon","Demon","Tar","Nittany","Sun","Horned","Thundering","Wolf","Rainbow","Mountain","Polar","Prairie","Student","Savage","Wonder","Boll","Bald","Delta",
       "River","Garnet","War","The"}
THREE = {"Fightin' Blue Hens"}
LEVELS = [("Division I FBS — Power Four","P4"),("Division I FBS — Rest of FBS","G5"),("Division I FCS","FCS"),("Division II","D2"),("Division III","D3")]
rename = {"South Dakota School of Mines and Technology": "South Dakota Mines", "Missouri University of Science and Technology": "Missouri S&T"}
def split(t):
    w = t.split()
    for full in THREE:
        if t.endswith(" " + full): return t[:-len(full)-1], full
    if len(w) >= 3 and w[-2] in TWO and not (w[-2] == "Green" and w[-3] in ("Bowling",)): return " ".join(w[:-2]), " ".join(w[-2:])
    return " ".join(w[:-1]), w[-1]
# Parse levels, conferences and schools
lvl = None; confs = []; i = 0
riv_start = src.index("Rivalry Games")
for line in src[:riv_start]:
    t = line.strip()
    if not t: continue
    hit = [c for n, c in LEVELS if t == n]
    if hit: lvl = hit[0]; continue
    m = re.match(r"^(.*) \((\d+)\)$", t)
    if m: confs.append({"lvl": lvl, "name": m.group(1), "n": int(m.group(2)), "teams": [], "indep": m.group(1) == "Independents"}); continue
    confs[-1]["teams"].append(t)
for c in confs: assert len(c["teams"]) == c["n"], (c["name"], len(c["teams"]), c["n"])
# Layout 2 order: each level's conferences in the file's order, then its independents
order = {"P4": [17,18,16,16,1], "G5": [14,10,13,10,8,14,1], "FCS": [13,13,8,6,9,8,8,10,11,10,10,12,8,2], "D2": [15,14,13,12,11,10,10,10,10,10,9,9,8,8,7,3,1],
         "D3": [12,11,10,10,10,10,9,9,9,9,8,8,8,8,8,8,8,8,8,8,8,8,8,8,7,7,6,6,6,1]}
for L, sizes in order.items():
    got = [c["n"] for c in confs if c["lvl"] == L]
    assert got == sizes, (L, got)
# FBS details: abbreviation, prestige, color (the game's 16 colors)
FBS = {
 "Boston College":("BC",62,"Maroon"),"California":("CAL",58,"Navy"),"Clemson":("CLEM",88,"Orange"),"Duke":("DUKE",50,"Royal blue"),"Florida State":("FSU",86,"Maroon"),
 "Georgia Tech":("GT",64,"Gold"),"Louisville":("LOU",66,"Cardinal"),"Miami (FL)":("MIA",84,"Orange"),"NC State":("NCST",62,"Scarlet"),"North Carolina":("UNC",66,"Columbia blue"),
 "Pittsburgh":("PITT",62,"Royal blue"),"SMU":("SMU",66,"Navy"),"Stanford":("STAN",62,"Cardinal"),"Syracuse":("SYR",58,"Orange"),"Virginia":("UVA",50,"Navy"),
 "Virginia Tech":("VT",66,"Maroon"),"Wake Forest":("WAKE",48,"Gold"),
 "Illinois":("ILL",58,"Orange"),"Indiana":("IND",76,"Crimson"),"Iowa":("IOWA",72,"Gold"),"Maryland":("MD",56,"Scarlet"),"Michigan":("MICH",92,"Navy"),
 "Michigan State":("MSU",70,"Forest green"),"Minnesota":("MINN",60,"Maroon"),"Nebraska":("NEB",74,"Scarlet"),"Northwestern":("NW",52,"Purple"),"Ohio State":("OSU",96,"Scarlet"),
 "Oregon":("ORE",90,"Green"),"Penn State":("PSU",88,"Navy"),"Purdue":("PUR",52,"Gold"),"Rutgers":("RUTG",48,"Scarlet"),"UCLA":("UCLA",66,"Royal blue"),
 "USC":("USC",86,"Cardinal"),"Washington":("WASH",78,"Purple"),"Wisconsin":("WIS",72,"Cardinal"),
 "Arizona":("ARIZ",56,"Navy"),"Arizona State":("ASU",64,"Maroon"),"Baylor":("BAY",64,"Green"),"BYU":("BYU",70,"Navy"),"Cincinnati":("CIN",60,"Black"),
 "Colorado":("COLO",64,"Black"),"Houston":("HOU",56,"Scarlet"),"Iowa State":("ISU",62,"Cardinal"),"Kansas":("KU",52,"Royal blue"),"Kansas State":("KSU",70,"Purple"),
 "Oklahoma State":("OKST",68,"Orange"),"TCU":("TCU",70,"Purple"),"Texas Tech":("TTU",70,"Scarlet"),"UCF":("UCF",60,"Gold"),"Utah":("UTAH",74,"Scarlet"),
 "West Virginia":("WVU",64,"Navy"),
 "Alabama":("ALA",97,"Crimson"),"Arkansas":("ARK",64,"Cardinal"),"Auburn":("AUB",80,"Orange"),"Florida":("FLA",82,"Royal blue"),"Georgia":("UGA",96,"Scarlet"),
 "Kentucky":("UK",58,"Royal blue"),"LSU":("LSU",88,"Purple"),"Mississippi State":("MSST",58,"Maroon"),"Missouri":("MIZ",72,"Gold"),"Oklahoma":("OU",86,"Crimson"),
 "Ole Miss":("MISS",80,"Navy"),"South Carolina":("SC",64,"Maroon"),"Tennessee":("TENN",84,"Orange"),"Texas":("TEX",94,"Orange"),"Texas A&M":("TAMU",84,"Maroon"),
 "Vanderbilt":("VAN",56,"Black"),"Notre Dame":("ND",92,"Navy"),
 "Army":("ARMY",60,"Black"),"Charlotte":("CLT",38,"Green"),"East Carolina":("ECU",50,"Purple"),"Florida Atlantic":("FAU",44,"Navy"),"Memphis":("MEM",60,"Royal blue"),
 "Navy":("NAVY",60,"Navy"),"North Texas":("UNT",54,"Green"),"Rice":("RICE",42,"Navy"),"South Florida":("USF",54,"Green"),"Temple":("TEM",42,"Cardinal"),
 "Tulane":("TUL",62,"Green"),"Tulsa":("TLSA",46,"Royal blue"),"UAB":("UAB",46,"Forest green"),"UTSA":("UTSA",56,"Navy"),
 "Delaware":("DEL",50,"Royal blue"),"FIU":("FIU",40,"Navy"),"Jacksonville State":("JVST",52,"Scarlet"),"Kennesaw State":("KENN",42,"Black"),"Liberty":("LIB",58,"Navy"),
 "Middle Tennessee":("MTSU",46,"Royal blue"),"Missouri State":("MOST",46,"Maroon"),"New Mexico State":("NMSU",40,"Crimson"),"Sam Houston":("SHSU",48,"Orange"),
 "Western Kentucky":("WKU",54,"Scarlet"),
 "Akron":("AKR",36,"Navy"),"Ball State":("BALL",44,"Cardinal"),"Bowling Green":("BGSU",48,"Orange"),"Buffalo":("BUFF",44,"Royal blue"),"Central Michigan":("CMU",48,"Maroon"),
 "Eastern Michigan":("EMU",40,"Green"),"Kent State":("KENT",38,"Navy"),"Miami (OH)":("MIAOH",54,"Scarlet"),"Ohio":("OHIO",52,"Forest green"),
 "Sacramento State":("SAC",46,"Forest green"),"Toledo":("TOL",56,"Navy"),"UMass":("MASS",34,"Maroon"),"Western Michigan":("WMU",50,"Brown"),
 "Air Force":("AFA",60,"Royal blue"),"Hawaiʻi":("HAW",50,"Green"),"Nevada":("NEV",44,"Navy"),"New Mexico":("UNM",44,"Cardinal"),"North Dakota State":("NDSU",66,"Green"),
 "Northern Illinois":("NIU",54,"Cardinal"),"San Jose State":("SJSU",48,"Royal blue"),"UNLV":("UNLV",56,"Scarlet"),"UTEP":("UTEP",38,"Orange"),"Wyoming":("WYO",52,"Brown"),
 "Boise State":("BSU",72,"Royal blue"),"Colorado State":("CSU",52,"Green"),"Fresno State":("FRES",60,"Cardinal"),"Oregon State":("ORST",58,"Orange"),
 "San Diego State":("SDSU",58,"Scarlet"),"Texas State":("TXST",52,"Maroon"),"Utah State":("USU",52,"Navy"),"Washington State":("WSU",60,"Crimson"),
 "Appalachian State":("APP",60,"Black"),"Arkansas State":("ARST",50,"Scarlet"),"Coastal Carolina":("CCU",52,"Teal"),"Georgia Southern":("GASO",54,"Navy"),
 "Georgia State":("GAST",40,"Royal blue"),"James Madison":("JMU",62,"Purple"),"Louisiana":("ULL",54,"Scarlet"),"Louisiana Tech":("LT",50,"Royal blue"),
 "Marshall":("MRSH",56,"Green"),"Old Dominion":("ODU",46,"Navy"),"South Alabama":("SALA",48,"Navy"),"Southern Miss":("USM",52,"Gold"),"Troy":("TROY",56,"Cardinal"),
 "ULM":("ULM",34,"Maroon"),"UConn":("UCONN",44,"Navy"),
}
out = ["# Friday to Sunday: the real 2026 college football alignment, as a names list",
       "# College setup 2 (keep this line: it tells the game which conferences these are)",
       "# Upload it from Rename schools and teams, on the main menu. In a career started since December 10, 2026",
       "# every program, conference and rivalry lines up slot for slot. An older career has the older conferences,",
       "# so a few programs land in another one, and the game lists them.",
       "# FBS programs come with their scoreboard abbreviation, a prestige (how proud the program is: it sets",
       "# talent, boosters and facilities for a new career) and their main color. The rest keep the game's.",
       "# Real school names and nicknames are trademarks of their schools: this list is for your own play.", ""]
ids = {}  # full team text -> (id, level)
n = 0; k = 0
used_fbs = set()
for L, _ in order.items():
    lconfs = [c for c in confs if c["lvl"] == L]
    for c in [c for c in lconfs if not c["indep"]] + [c for c in lconfs if c["indep"]]:
        if c["indep"]: out.append(f"# {L} independents")
        else: out.append(f"conference k{k}: {c['name']}"); k += 1
        for t in c["teams"]:
            nm, ms = split(t)
            nm = rename.get(nm, nm)
            assert len(nm) <= 40 and len(ms) <= 40, (nm, ms)
            extra = ""
            if L in ("P4", "G5"):
                a, p, col = FBS[nm]; used_fbs.add(nm); extra = f" / {a} / prestige {p} / color {col}"
            out.append(f"school c{n}: {nm} / {ms}{extra}")
            ids[t] = (f"c{n}", L); n += 1
        out.append("")
missing = set(FBS) - used_fbs
assert not missing, missing
assert n == 670, n
# Rivalries
GROUP = {"FBS": ("P4","G5"), "FCS": ("FCS",), "Division II": ("D2",), "Division III": ("D3",)}
ALIAS = {"Louisiana–Monroe Warhawks": "ULM Warhawks", "San José State Spartans": "San Jose State Spartans", "Hawaii Rainbow Warriors": "Hawaiʻi Rainbow Warriors",
         "Mass Maritime Buccaneers": "Massachusetts Maritime Buccaneers", "SUNY Cortland Red Dragons": "Cortland Red Dragons"}
IGN = {"University","College","of","the","The","at","SUNY","and"}
def norm(s): return s.replace("–", "-").replace("—", "-").replace("−", "-")
def words(s): return [w for w in re.split(r"[\s\-]+", re.sub(r"\([^)]*\)", "", norm(s))) if w and w not in IGN]
def find(team, grp):
    team = ALIAS.get(team, team)
    if team in ids: return ids[team][0]
    nm, ms = split(team)
    paren = re.findall(r"\(([^)]*)\)", nm)
    cands = []
    for full, (id_, L) in ids.items():
        if L not in GROUP[grp]: continue
        fn, fm = split(full)
        if norm(fm) != norm(ms): continue
        fw = words(fn)
        if all(any(x == w or x.startswith(w) for x in fw) for w in words(nm)):
            if paren and paren[0] not in fn and any(p in fn for p in ["(SD)", "(IL)"]) : continue
            cands.append((len(fw) - len(words(nm)), id_, full))
    if not cands: return None
    cands.sort()
    return cands[0][1]
MARQUEE = ["Iron Bowl", "The Game", "Red River Rivalry", "Army–Navy Game", "Florida–Georgia", "Clean, Old-Fashioned Hate", "Egg Bowl", "Lone Star Showdown",
  "Apple Cup", "Holy War", "Big Game", "UCLA–USC", "Palmetto Bowl", "Florida–Florida State", "Third Saturday in October", "Florida State–Miami", "Duel in the Desert",
  "Michigan–Michigan State", "Bayou Classic", "Brawl of the Wild", "Magic City Classic", "Monon Bell Classic", "Biggest Little Game In America", "Deep South's Oldest Rivalry"]
riv = []; grp = None; miss = []
for line in src[riv_start + 1:]:
    t = line.strip()
    if not t: continue
    if t in GROUP: grp = t; continue
    m = re.match(r"^(.*?): (.*?) vs (.*?)(?: \(([^()]*)\))?$", t)
    if not m: miss.append(("parse", t)); continue
    name, a, b, trophy = m.groups()
    ia, ib = find(a, grp), find(b, grp)
    if not ia or not ib: miss.append((a if not ia else b, t)); continue
    gname = re.sub(r"\s*\(.*\)$", "", name).strip()
    # Biggest first: the marquee games in order, then trophy games, then named games, then the rest
    pri = 1000 - MARQUEE.index(gname) if gname in MARQUEE else 2 if trophy else 0 if re.search(r"[–−]", name) and " vs" not in name else 1
    riv.append((pri, len(riv), ia, ib, gname[:40]))
riv.sort(key=lambda r: (-r[0], r[1]))
count = {}; kept = []; dropped = []
for pri, _, a, b, nm in riv:
    if count.get(a, 0) >= 2 or count.get(b, 0) >= 2: dropped.append(nm); continue
    count[a] = count.get(a, 0) + 1; count[b] = count.get(b, 0) + 1; kept.append((a, b, nm))
out.append("# Rivalries. A school can have two rivals in the game, so a school with more keeps its two biggest.")
for a, b, nm in sorted(kept, key=lambda r: int(r[0][1:])):
    out.append(f"rivalry {a} {b}: {nm}")
open(sys.argv[2], "w", encoding="utf-8").write("\n".join(out) + "\n")
print("schools", n, "conferences", k, "rivalries kept", len(kept), "dropped", len(dropped), "unmatched", len(miss))
for x in miss: print("MISS", x)
print("dropped:", "; ".join(dropped[:60]))
