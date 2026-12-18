"""Report where external TestFlight testing stands: the newest build's beta review, and each external
group's public link. Run by .github/workflows/testflight.yml with check_only. Changes nothing."""
import os, re, sys, time
import jwt, requests

API = "https://api.appstoreconnect.apple.com"
BUNDLE_ID = "com.playbyear.fridaytosunday"


def token():
    now = int(time.time())
    return jwt.encode({"iss": os.environ["ASC_ISSUER_ID"], "iat": now, "exp": now + 1000, "aud": "appstoreconnect-v1"},
                      os.environ["ASC_KEY_P8"], algorithm="ES256", headers={"kid": os.environ["ASC_KEY_ID"], "typ": "JWT"})


def get(path, params=None):
    r = requests.get(API + path, params=params, headers={"Authorization": "Bearer " + token()}, timeout=60)
    return r.json() if r.status_code < 400 else {"error": r.status_code, "text": r.text[:400]}


app_id = get("/v1/apps", {"filter[bundleId]": BUNDLE_ID})["data"][0]["id"]
for b in get("/v1/builds", {"filter[app]": app_id, "sort": "-uploadedDate", "limit": 3}).get("data", []):
    d = get(f"/v1/builds/{b['id']}/buildBetaDetail").get("data", {}).get("attributes", {})
    s = get(f"/v1/builds/{b['id']}/betaAppReviewSubmission").get("data") or {}
    print(f"Build {b['attributes']['version']}: processing {b['attributes']['processingState']}, expired {b['attributes'].get('expired')}, "
          f"external {d.get('externalBuildState')}, internal {d.get('internalBuildState')}, beta review {(s.get('attributes') or {}).get('betaReviewState')}")
for v in get(f"/v1/apps/{app_id}/appStoreVersions", {"filter[platform]": "IOS", "limit": 5}).get("data", []):
    print(f"App Store version {v['attributes']['versionString']}: {v['attributes'].get('appStoreState') or v['attributes'].get('appVersionState')}")
for g in get(f"/v1/apps/{app_id}/betaGroups", {"limit": 50}).get("data", []):
    a = g["attributes"]
    if a.get("isInternalGroup"):
        continue
    builds = get(f"/v1/betaGroups/{g['id']}/builds", {"limit": 10}).get("data", [])
    testers = get(f"/v1/betaGroups/{g['id']}/betaTesters", {"limit": 200}).get("data", [])
    print(f"Group {a['name']}: public link on {a.get('publicLinkEnabled')}, link {a.get('publicLink')}, limit on {a.get('publicLinkLimitEnabled')} "
          f"({a.get('publicLinkLimit')}), feedback {a.get('feedbackEnabled')}, builds {[x['attributes']['version'] for x in builds]}, testers {len(testers)}")
