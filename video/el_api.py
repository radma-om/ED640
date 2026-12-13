"""Small helpers for ElevenLabs REST calls; key comes from E:/ED640/.env (never printed)."""
import json, os, pathlib, urllib.request, urllib.parse
from dotenv import load_dotenv
load_dotenv(pathlib.Path(__file__).resolve().parent.parent / ".env")
KEY = os.environ["ELEVENLABS_API_KEY"]

def get(path, **q):
    url = "https://api.elevenlabs.io" + path + ("?" + urllib.parse.urlencode(q) if q else "")
    req = urllib.request.Request(url, headers={"xi-api-key": KEY})
    with urllib.request.urlopen(req) as r:
        return json.load(r)
