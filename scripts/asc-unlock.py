"""Set up the College and Pros unlock in App Store Connect, through its API (Milestone 20).

Run by hand with .github/workflows/unlock.yml. It makes the in-app purchase if it isn't there yet
(non-consumable, so it's bought once and restores on a new phone; Family Sharing off), with its name and
description, the price in the US that Apple turns into every other country's, everywhere the App Store
sells, and the review screenshot. Each step checks what's already done, so running it again is safe. It
sends nothing for review: that happens together with the version (scripts/asc-tips.py, asc-submit.py).
"""
import hashlib, os, sys, time
import jwt, requests

API = "https://api.appstoreconnect.apple.com"
BUNDLE_ID = "com.playbyear.fridaytosunday"
PRODUCT = BUNDLE_ID + ".collegepros"
NAME, DESC, PRICE = "College and Pros", "Coach in college and the pros in every career", "4.99"
NOTE = ("Unlocks college and pro coaching jobs in every career. High school is free, and so is each player's first college season. "
        "To see it: Start a career, enter any name, choose Anywhere under Where to start, tap Find a job, choose Pros, open a division, and pick any team.")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOT = os.path.join(ROOT, "appstore", "unlock-review.png")


def call(method, path, body=None, params=None, ok=()):
    now = int(time.time())
    tok = jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"},
                     os.environ["ASC_KEY_P8"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})
    r = requests.request(method, path if path.startswith("http") else API + path, json=body, params=params,
                         headers={"Authorization": "Bearer " + tok}, timeout=60)
    if r.status_code in ok:
        return {}
    if r.status_code >= 400:
        sys.exit(f"::error::{method} {path} failed ({r.status_code}): {r.text[:1500]}")
    return r.json() if r.text else {}


def ref(kind, id_):
    return {"data": {"type": kind, "id": id_}}


app_id = call("GET", "/v1/apps", params={"filter[bundleId]": BUNDLE_ID})["data"][0]["id"]
have = call("GET", f"/v1/apps/{app_id}/inAppPurchasesV2", params={"filter[productId]": PRODUCT})["data"]
if have:
    iap = have[0]
    print(f"{PRODUCT} is already there.")
else:
    iap = call("POST", "/v2/inAppPurchases", {"data": {
        "type": "inAppPurchases",
        "attributes": {"name": NAME, "productId": PRODUCT, "inAppPurchaseType": "NON_CONSUMABLE", "familySharable": False, "reviewNote": NOTE},
        "relationships": {"app": ref("apps", app_id)}}})["data"]
    print(f"Made {PRODUCT}.")
iid = iap["id"]

locs = call("GET", f"/v2/inAppPurchases/{iid}/inAppPurchaseLocalizations")["data"]
print("Languages:", [(l["attributes"].get("locale"), l["attributes"].get("name"), l["attributes"].get("description"), l["attributes"].get("state")) for l in locs])
mine = next((l for l in locs if l["attributes"].get("locale") == "en-US"), None)
if mine and (mine["attributes"].get("name"), mine["attributes"].get("description")) != (NAME, DESC):
    call("PATCH", f"/v1/inAppPurchaseLocalizations/{mine['id']}", {"data": {
        "type": "inAppPurchaseLocalizations", "id": mine["id"], "attributes": {"name": NAME, "description": DESC}}})
    print("Name and description updated.")
if not mine:
    call("POST", "/v1/inAppPurchaseLocalizations", {"data": {
        "type": "inAppPurchaseLocalizations", "attributes": {"locale": "en-US", "name": NAME, "description": DESC},
        "relationships": {"inAppPurchaseV2": ref("inAppPurchases", iid)}}})
    print("Name and description set.")

if not call("GET", f"/v2/inAppPurchases/{iid}/inAppPurchaseAvailability", ok=(404,)).get("data"):
    lands = [t["id"] for t in call("GET", "/v1/territories", params={"limit": 200})["data"]]
    call("POST", "/v1/inAppPurchaseAvailabilities", {"data": {
        "type": "inAppPurchaseAvailabilities", "attributes": {"availableInNewTerritories": True},
        "relationships": {"inAppPurchase": ref("inAppPurchases", iid),
                          "availableTerritories": {"data": [{"type": "territories", "id": t} for t in lands]}}}})
    print(f"Available in {len(lands)} countries and regions, wherever the app is.")

# (a new purchase can have a price schedule with no price in it)
sched = call("GET", f"/v2/inAppPurchases/{iid}/iapPriceSchedule", ok=(404,)).get("data")
prices = call("GET", f"/v1/inAppPurchasePriceSchedules/{sched['id']}/manualPrices", params={"include": "inAppPurchasePricePoint"}, ok=(404,)) if sched else {}
print("Prices set by hand:", [p["attributes"].get("customerPrice") for p in prices.get("included", []) if p["type"] == "inAppPurchasePricePoints"])
if not prices.get("data"):
    page, point = call("GET", f"/v2/inAppPurchases/{iid}/pricePoints", params={"filter[territory]": "USA", "limit": 200}), None
    while True:
        point = next((p for p in page["data"] if float(p["attributes"]["customerPrice"]) == float(PRICE)), None)
        if point or not page.get("links", {}).get("next"):
            break
        page = call("GET", page["links"]["next"])
    if not point:
        sys.exit(f"::error::Apple has no ${PRICE} price point.")
    call("POST", "/v1/inAppPurchasePriceSchedules", {
        "data": {"type": "inAppPurchasePriceSchedules", "relationships": {
            "inAppPurchase": ref("inAppPurchases", iid), "baseTerritory": ref("territories", "USA"),
            "manualPrices": {"data": [{"type": "inAppPurchasePrices", "id": "${price}"}]}}},
        "included": [{"type": "inAppPurchasePrices", "id": "${price}", "attributes": {"startDate": None},
                      "relationships": {"inAppPurchaseV2": ref("inAppPurchases", iid),
                                        "inAppPurchasePricePoint": ref("inAppPurchasePricePoints", point["id"])}}]})
    print(f"Priced at ${PRICE}.")

shot = call("GET", f"/v2/inAppPurchases/{iid}/appStoreReviewScreenshot", ok=(404,)).get("data")
if not shot:
    data = open(SHOT, "rb").read()
    res = call("POST", "/v1/inAppPurchaseAppStoreReviewScreenshots", {"data": {
        "type": "inAppPurchaseAppStoreReviewScreenshots", "attributes": {"fileName": "unlock-review.png", "fileSize": len(data)},
        "relationships": {"inAppPurchaseV2": ref("inAppPurchases", iid)}}})["data"]
    for op in res["attributes"]["uploadOperations"]:
        r = requests.request(op["method"], op["url"], data=data[op["offset"]:op["offset"] + op["length"]],
                             headers={h["name"]: h["value"] for h in op.get("requestHeaders", [])}, timeout=120)
        if r.status_code >= 400:
            sys.exit(f"::error::Uploading the screenshot failed ({r.status_code}). Run this again.")
    call("PATCH", f"/v1/inAppPurchaseAppStoreReviewScreenshots/{res['id']}", {"data": {
        "type": "inAppPurchaseAppStoreReviewScreenshots", "id": res["id"],
        "attributes": {"uploaded": True, "sourceFileChecksum": hashlib.md5(data).hexdigest()}}})
    print("Review screenshot uploaded.")

for attempt in range(20):
    a = call("GET", f"/v2/inAppPurchases/{iid}")["data"]["attributes"]
    if a["state"] != "MISSING_METADATA":
        break
    time.sleep(10)
msg = f"{a['name']} ({a['productId']}): {a['state']}, {a['inAppPurchaseType']}, Family Sharing {'on' if a.get('familySharable') else 'off'}"
print(msg)
with open(os.environ.get("GITHUB_STEP_SUMMARY", os.devnull), "a") as f:
    f.write(msg + "\n")
if a["state"] == "MISSING_METADATA":
    sys.exit("::error::Something is still missing in App Store Connect.")
