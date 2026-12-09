"""Give the newest iPhone build to every external TestFlight group, through the App Store Connect API.

Run by .github/workflows/testflight.yml. It:
  1. waits for the newest processed build of the version in the Xcode project (MARKETING_VERSION),
  2. sets its "What to Test" from that version's What's New in appstore/listing.md,
  3. fills in the beta review contact and the test information, copying from the App Store review
     contact, if they're empty,
  4. adds the build to every external tester group (the internal ones get every build anyway),
  5. sends it to Apple's beta review, which external testers need (the first build of a version takes
     about a day; later builds usually go through right away).
Each step checks what's already done, so running it again is safe.
"""
import os, re, sys, time
import jwt, requests

API = "https://api.appstoreconnect.apple.com"
BUNDLE_ID = "com.playbyear.fridaytosunday"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"},
                      os.environ["ASC_KEY_P8"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})


def call(method, path, body=None, params=None, ok=()):
    r = requests.request(method, API + path, json=body, params=params,
                         headers={"Authorization": "Bearer " + token()}, timeout=60)
    if r.status_code in ok:
        return None
    if r.status_code >= 400:
        sys.exit(f"::error::{method} {path} failed ({r.status_code}): {r.text[:1500]}")
    return r.json() if r.text else {}


def ref(kind, id_):
    return {"data": {"type": kind, "id": id_}}


version = re.search(r"MARKETING_VERSION = ([\d.]+);",
                    open(os.path.join(ROOT, "ios/App/App.xcodeproj/project.pbxproj")).read()).group(1)
listing = open(os.path.join(ROOT, "appstore/listing.md")).read()
m = re.search(r"^## Version " + re.escape(version) + r": What's New[^\n]*\n(.*?)(?=^## |\Z)", listing, re.S | re.M)
what_to_test = (m.group(1).strip() if m else f"Version {version}.")[:4000]
print(f"Version {version}")

app_id = call("GET", "/v1/apps", params={"filter[bundleId]": BUNDLE_ID})["data"][0]["id"]

# The newest build of this version, once Apple has finished processing it
build = None
for attempt in range(60):
    builds = call("GET", "/v1/builds", params={"filter[app]": app_id, "filter[preReleaseVersion.version]": version,
                                               "sort": "-uploadedDate", "limit": 5})["data"]
    if builds:
        b = builds[0]
        st = b["attributes"]["processingState"]
        if st == "VALID":
            build = b
            break
        if st in ("FAILED", "INVALID"):
            sys.exit(f"::error::Build {b['attributes']['version']} is {st} in App Store Connect.")
        print(f"Build {b['attributes']['version']} is still {st}; waiting.")
    else:
        print("No build of this version yet; waiting.")
    time.sleep(30)
if not build:
    sys.exit("::error::No processed build turned up within 30 minutes. Run this again later.")
bid = build["id"]
print(f"Using build {build['attributes']['version']}.")
if build["attributes"].get("usesNonExemptEncryption") is None:
    call("PATCH", f"/v1/builds/{bid}", {"data": {"type": "builds", "id": bid, "attributes": {"usesNonExemptEncryption": False}}})

# What to Test
locs = call("GET", f"/v1/builds/{bid}/betaBuildLocalizations")["data"]
if locs:
    for loc in locs:
        call("PATCH", f"/v1/betaBuildLocalizations/{loc['id']}", {"data": {"type": "betaBuildLocalizations", "id": loc["id"],
                                                                           "attributes": {"whatsNew": what_to_test}}})
else:
    call("POST", "/v1/betaBuildLocalizations", {"data": {"type": "betaBuildLocalizations",
                                                        "attributes": {"locale": "en-US", "whatsNew": what_to_test},
                                                        "relationships": {"build": ref("builds", bid)}}})
print("What to Test is set.")

# The App Store review contact, to copy into the beta review contact if that's empty
contact = None
for v in call("GET", f"/v1/apps/{app_id}/appStoreVersions", params={"filter[platform]": "IOS", "limit": 20})["data"]:
    d = call("GET", f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail", ok=(404,))
    if d and d.get("data") and d["data"]["attributes"].get("contactEmail"):
        contact = d["data"]["attributes"]
        break

detail = call("GET", f"/v1/apps/{app_id}/betaAppReviewDetail")["data"]
if not detail["attributes"].get("contactEmail"):
    if not contact:
        sys.exit("::error::No review contact to copy. Fill in the beta review contact under TestFlight, Test Information.")
    attrs = {k: contact[k] for k in ("contactFirstName", "contactLastName", "contactPhone", "contactEmail", "notes") if contact.get(k)}
    attrs["demoAccountRequired"] = False
    call("PATCH", f"/v1/betaAppReviewDetails/{detail['id']}", {"data": {"type": "betaAppReviewDetails", "id": detail["id"], "attributes": attrs}})
    print("Copied the review contact into the beta review contact.")

# Test information: a feedback email and a description
blocs = call("GET", f"/v1/apps/{app_id}/betaAppLocalizations")["data"]
email = contact.get("contactEmail") if contact else None
desc = "A football coaching career from a small-town high school to college and the pros. Call every play, run practice and build the program. Screen reader friendly."
if not blocs:
    if email:
        call("POST", "/v1/betaAppLocalizations", {"data": {"type": "betaAppLocalizations",
                                                          "attributes": {"locale": "en-US", "feedbackEmail": email, "description": desc},
                                                          "relationships": {"app": ref("apps", app_id)}}})
        print("Test information filled in.")
else:
    for loc in blocs:
        a = loc["attributes"]
        fix = {}
        if not a.get("feedbackEmail") and email:
            fix["feedbackEmail"] = email
        if not a.get("description"):
            fix["description"] = desc
        if fix:
            call("PATCH", f"/v1/betaAppLocalizations/{loc['id']}", {"data": {"type": "betaAppLocalizations", "id": loc["id"], "attributes": fix}})
            print("Test information filled in.")

# Every external group
groups = [g for g in call("GET", f"/v1/apps/{app_id}/betaGroups", params={"limit": 50})["data"] if not g["attributes"].get("isInternalGroup")]
if not groups:
    sys.exit("::error::There's no external tester group for this app yet.")
for g in groups:
    call("POST", f"/v1/betaGroups/{g['id']}/relationships/builds", {"data": [{"type": "builds", "id": bid}]})
    print(f"Added to the group {g['attributes']['name']}.")

# Apple's beta review
sub = call("GET", f"/v1/builds/{bid}/betaAppReviewSubmission", ok=(404,))
if sub and sub.get("data"):
    print(f"Already sent to beta review ({sub['data']['attributes'].get('betaReviewState')}).")
else:
    r = call("POST", "/v1/betaAppReviewSubmissions", {"data": {"type": "betaAppReviewSubmissions",
                                                              "relationships": {"build": ref("builds", bid)}}}, ok=(409,))
    print("Sent to beta review." if r is not None else "Beta review: Apple says it's already in or not needed.")
state = call("GET", f"/v1/builds/{bid}/buildBetaDetail")["data"]["attributes"]
print(f"External testing state: {state.get('externalBuildState')}.")
