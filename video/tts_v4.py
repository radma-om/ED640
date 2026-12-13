"""Narration with ElevenLabs eleven_v4_turbo (Text-to-Dialogue WebSocket).
usage: python tts_v4.py VOICE_ID OUT_DIR [line numbers...]   (reads vo/lines_v4.txt)"""
import asyncio, base64, json, sys, pathlib
import websockets
from el_api import KEY
ROOT = pathlib.Path(__file__).parent
URI = ("wss://api.elevenlabs.io/v1/text-to-dialogue/stream-input"
       "?model_id=eleven_v4_turbo&output_format=mp3_44100_128")

async def say(voice, text, out):
    async with websockets.connect(URI, max_size=None) as ws:
        await ws.send(json.dumps({"voices": [voice], "xi_api_key": KEY}))
        await ws.send(json.dumps({"inputs": [{"text": text + " ", "voice_id": voice, "new_turn": True}]}))
        await ws.send(json.dumps({"close_socket": True}))
        buf = bytearray()
        while True:
            try:
                msg = json.loads(await ws.recv())
            except websockets.ConnectionClosedOK:
                break
            if msg.get("error"): raise RuntimeError(msg)
            if msg.get("audio"): buf += base64.b64decode(msg["audio"])
            if msg.get("is_final"): break
        out.write_bytes(bytes(buf))

def main():
    voice, outdir, *nums = sys.argv[1:]
    outdir = ROOT / outdir; outdir.mkdir(parents=True, exist_ok=True)
    lines = dict(l.strip().split("|", 1) for l in open(ROOT / "vo/lines_v4.txt", encoding="utf8") if l.strip())
    for n in (nums or lines):
        p = outdir / f"vo{n}.mp3"
        asyncio.run(say(voice, lines[n], p))
        print(n, p.stat().st_size)

if __name__ == "__main__":
    main()
