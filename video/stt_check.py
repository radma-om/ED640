"""Transcribe narration with ElevenLabs Scribe and diff it against the script (diacritics stripped).
usage: python stt_check.py DIR [line numbers...]"""
import sys, re, json, pathlib, difflib, uuid, urllib.request, urllib.error
from el_api import KEY

ROOT = pathlib.Path(__file__).parent
DIAC = re.compile(r"[ً-ْٰـ]")


def norm(s):
    s = DIAC.sub("", s)
    s = re.sub("[إأآٱ]", "ا", s).replace("ى", "ي").replace("ة", "ه")
    return re.sub(r"[^\w\s]", " ", s).split()


def stt(p):
    last = None
    for m in ("scribe_v2", "scribe_v1"):
        b = uuid.uuid4().hex
        body = b""
        for k, v in (("model_id", m), ("language_code", "ara"), ("tag_audio_events", "false")):
            body += f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
        body += (f'--{b}\r\nContent-Disposition: form-data; name="file"; filename="a.mp3"\r\n'
                 f"Content-Type: audio/mpeg\r\n\r\n").encode()
        body += open(p, "rb").read() + f"\r\n--{b}--\r\n".encode()
        req = urllib.request.Request("https://api.elevenlabs.io/v1/speech-to-text", data=body,
                                     headers={"xi-api-key": KEY, "Content-Type": f"multipart/form-data; boundary={b}"})
        try:
            with urllib.request.urlopen(req) as r:
                return json.load(r)["text"]
        except urllib.error.HTTPError as e:
            last = e.read()[:300]
    raise RuntimeError(last)


d, *nums = sys.argv[1:]
lines = dict(l.strip().split("|", 1) for l in open(ROOT / "vo/lines_v4.txt", encoding="utf8") if l.strip())
for n in (nums or lines):
    got = stt(ROOT / d / f"vo{n}.mp3")
    a, b = norm(lines[n]), norm(got)
    ratio = difflib.SequenceMatcher(None, a, b).ratio()
    diff = [x for x in difflib.ndiff(a, b) if x[0] in "+-"]
    print(f"{d} #{n} match={ratio:.2f} | {got}" + (f" | diff: {' '.join(diff)}" if diff else ""))
