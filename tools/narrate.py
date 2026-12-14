"""Generate slide narration with ElevenLabs (eleven_v4_turbo) from tools/narration.json.

    python tools/narrate.py            # only new or changed texts
    python tools/narrate.py --force    # everything
    python tools/narrate.py cover gap  # these slide ids

The API key is read from the ELEVENLABS_API_KEY environment variable (or a .env file
next to the repo); it is never printed. Output: audio/<id>.mp3 + audio/manifest.json.
Run `python build.py` afterwards so the deck knows which slides have audio.
"""
import hashlib, json, os, pathlib, sys, urllib.request, urllib.error

ROOT = pathlib.Path(__file__).resolve().parent.parent
NARR = json.loads((ROOT / "tools" / "narration.json").read_text(encoding="utf-8"))
OUT = ROOT / "audio"; OUT.mkdir(exist_ok=True)
MAN = OUT / "manifest.json"
man = json.loads(MAN.read_text(encoding="utf-8")) if MAN.exists() else {}

key = os.environ.get("ELEVENLABS_API_KEY")
if not key and (ROOT / ".env").exists():
    for line in (ROOT / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("ELEVENLABS_API_KEY="): key = line.split("=", 1)[1].strip().strip('"')
if not key: sys.exit("ELEVENLABS_API_KEY is not set")

v = NARR["_voice"]
args = [a for a in sys.argv[1:] if not a.startswith("--")]
force = "--force" in sys.argv
ids = args or [k for k in NARR if not k.startswith("_")]

def tts(text):
    body = json.dumps({"text": text, "model_id": v["model_id"], "language_code": v["language_code"]}).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{v['voice_id']}?output_format=mp3_44100_128",
        data=body, headers={"xi-api-key": key, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()

done = 0
for sid in ids:
    text = NARR[sid]
    h = hashlib.sha1(f"{v['voice_id']}|{v['model_id']}|{text}".encode()).hexdigest()[:12]
    mp3 = OUT / f"{sid}.mp3"
    if not force and mp3.exists() and man.get(sid) == h:
        continue
    try:
        mp3.write_bytes(tts(text))
    except urllib.error.HTTPError as e:
        sys.exit(f"{sid}: HTTP {e.code} {e.read()[:300]!r}")
    man[sid] = h; done += 1
    MAN.write_text(json.dumps(man, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{sid}: {mp3.stat().st_size // 1024} KB, {len(text)} chars", flush=True)
print(f"generated {done}, total with audio {len(man)}")
