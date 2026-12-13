"""Assemble video/intro.mp4 from scene frames, AI clips, Omani narration and caption overlays.
Run from E:\\ED640\\video:  python build_video.py
"""
import subprocess, pathlib, json

ROOT = pathlib.Path(__file__).parent
OUT = ROOT / "build"; OUT.mkdir(exist_ok=True)
FPS = 30

# (scene, source, length seconds, clip start offset, voice line or None)
SCENES = [
    (1, "frames/s1.png", 6.0, 0, "vo/v4/vo1.mp3"),
    (2, "clips/v2.mp4", 8.0, 0, "vo/v4/vo2.mp3"),
    (3, "clips/v3.mp4", 7.0, 0, "vo/v4/vo3.mp3"),
    (4, "frames/s4.png", 9.2, 0, "vo/v4/vo4.mp3"),
    (5, "clips/v5.mp4", 5.5, 0, None),
    (6, "clips/v6.mp4", 6.6, 0, "vo/v4/vo6.mp3"),
    (7, "clips/v7.mp4", 7.6, 0, "vo/v4/vo7.mp3"),
    (8, "frames/s8.png", 6.4, 0, "vo/v4/vo8.mp3"),
    (9, "clips/v9.mp4", 6.0, 0, "vo/v4/vo9.mp3"),
    (10, "cap/end.png", 9.0, 0, "vo/v4/vo10.mp3"),
]
VO_DELAY = 0.45
FADE = 0.35


def run(args):
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", *args], check=True)


def seg(n, src, L, off, vo):
    """Render one scene: 1920x1080, captions, fades, silent."""
    out = OUT / f"seg{n:02d}.mp4"
    cap = ROOT / f"cap/c{n}.png"
    is_img = src.endswith(".png")
    frames = int(round(L * FPS))
    if is_img and n != 10:
        # slow Ken Burns push-in
        base = (f"[0]scale=3840:-2,zoompan=z='1+0.06*on/{frames}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'"
                f":d={frames}:s=1920x1080:fps={FPS},setsar=1[v0]")
        inputs = ["-loop", "1", "-t", str(L), "-i", str(ROOT / src)]
    elif is_img:
        base = f"[0]scale=1920:1080,fps={FPS},setsar=1[v0]"
        inputs = ["-loop", "1", "-t", str(L), "-i", str(ROOT / src)]
    else:
        base = f"[0]scale=1920:1080:flags=lanczos,fps={FPS},setsar=1,tpad=stop_mode=clone:stop_duration=3[v0]"
        inputs = ["-ss", str(off), "-i", str(ROOT / src)]
    fc = base
    last = "v0"
    if vo and cap.exists():
        inputs += ["-loop", "1", "-i", str(cap)]
        vlen = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                              "-of", "csv=p=0", str(ROOT / vo)]).decode())
        a, b = VO_DELAY - 0.1, min(L - 0.15, VO_DELAY + vlen + 0.35)
        fc += f";[1]format=rgba,fade=in:st={a}:d=0.25:alpha=1,fade=out:st={b-0.25}:d=0.25:alpha=1[c];[v0][c]overlay=shortest=1:enable='between(t,{a},{b})'[v1]"
        last = "v1"
    fc += f";[{last}]trim=duration={L},fade=in:st=0:d={FADE},fade=out:st={L-FADE}:d={FADE},format=yuv420p[v]"
    run([*inputs, "-filter_complex", fc, "-map", "[v]", "-an", "-r", str(FPS),
         "-c:v", "libx264", "-preset", "medium", "-crf", "20", str(out)])
    return out


def music(total):
    """Soft synthesized pad: Am - F - C - G, 8 s per chord."""
    chords = [(220, 261.63, 329.63), (174.61, 220, 261.63), (130.81, 196, 261.63), (196, 246.94, 293.66)]
    parts = []
    for i, ch in enumerate(chords):
        p = OUT / f"ch{i}.wav"
        expr = "+".join(f"0.18*sin(2*PI*{f}*t)*(0.85+0.15*sin(2*PI*0.25*t))" for f in ch) + \
               f"+0.06*sin(2*PI*{ch[0]/2}*t)"
        run(["-f", "lavfi", "-i", f"aevalsrc='{expr}':s=44100:d=8",
             "-af", "afade=in:d=1.5,afade=out:st=6.3:d=1.7,lowpass=f=1800,aecho=0.6:0.5:180:0.25",
             str(p)])
        parts.append(p)
    lst = OUT / "music.txt"
    reps = int(total // 32) + 2
    lst.write_text("".join(f"file '{p.as_posix()}'\n" for _ in range(reps) for p in parts))
    m = OUT / "music.wav"
    run(["-f", "concat", "-safe", "0", "-i", str(lst), "-t", str(total),
         "-af", f"volume=-24dB,afade=in:d=2,afade=out:st={total-3}:d=3", str(m)])
    return m


def main():
    segs, t, vo_inputs, delays = [], 0.0, [], []
    for n, src, L, off, vo in SCENES:
        segs.append(seg(n, src, L, off, vo))
        if vo:
            vo_inputs.append(ROOT / vo); delays.append(t + VO_DELAY)
        t += L
    total = t
    lst = OUT / "segs.txt"
    lst.write_text("".join(f"file '{s.as_posix()}'\n" for s in segs))
    video = OUT / "video.mp4"
    run(["-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(video)])
    m = music(total)
    # narration track
    args = ["-i", str(video), "-i", str(m)]
    for v in vo_inputs: args += ["-i", str(v)]
    fc = []
    for k, d in enumerate(delays):
        ms = int(d * 1000)
        fc.append(f"[{k+2}]aresample=44100,adelay={ms}|{ms},volume=1.0[n{k}]")
    fc.append("".join(f"[n{k}]" for k in range(len(delays))) + f"amix=inputs={len(delays)}:normalize=0[vo]")
    fc.append("[1][vo]amix=inputs=2:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[a]")
    final = ROOT / "intro.mp4"
    run([*args, "-filter_complex", ";".join(fc), "-map", "0:v", "-map", "[a]",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-t", str(total), str(final)])
    print(json.dumps({"seconds": round(total, 2), "file": str(final), "mb": round(final.stat().st_size / 1e6, 1)}))


if __name__ == "__main__":
    main()
