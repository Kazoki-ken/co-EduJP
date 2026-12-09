"""
Video file → Japanese transcript with the time of every word, on this PC, free
(faster-whisper + ffmpeg). Used by the video-paket skill
(.claude/skills/video-paket) to build a Darslar video file.

  # 1. What is said, with times (prints readable lines, writes JSON)
  python apps/backend/scripts/video-transcript.py transcribe <video.mp4> --out data/videos/<nom>.transcript.json

  # 2. After the video file (data/videos/<nom>.json) is written: put the time
  #    of each piece from the transcript into the file
  python apps/backend/scripts/video-transcript.py align data/videos/<nom>.json data/videos/<nom>.transcript.json

The video file is the user's own copy: nothing is downloaded from YouTube.
Times are the video's own time; if the file is only a part of the YouTube
video, --offset adds where that part starts (seconds).
"""
import argparse
import difflib
import json
import re
import sys
import unicodedata
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

DEFAULT_MODEL = "large-v3-turbo"


def clock(seconds: float) -> str:
    """75.43 → 1:15.43 (the file's time format, two decimals)."""
    seconds = max(0.0, seconds)
    m, s = divmod(round(seconds * 100) / 100, 60)
    if m >= 60:
        h, m = divmod(int(m), 60)
        return f"{h}:{int(m):02d}:{s:05.2f}"
    return f"{int(m)}:{s:05.2f}"


def parse_clock(text: str) -> float:
    total = 0.0
    for part in text.strip().split(":"):
        total = total * 60 + float(part)
    return total


def parse_range(text: str) -> tuple[float, float]:
    a, b = re.split(r"\s*[-–—]\s*", text.strip(), maxsplit=1)
    return parse_clock(a), parse_clock(b)


# ── 1. transcribe ──────────────────────────────────────────────────────────

def transcribe(args) -> None:
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("faster-whisper o'rnatilmagan: pip install faster-whisper")
    video = Path(args.video)
    if not video.exists():
        sys.exit(f"Fayl topilmadi: {video}")
    print(f"Model: {args.model} (birinchi marta yuklab olinadi) · CPU", file=sys.stderr)
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        str(video), language="ja", word_timestamps=True, vad_filter=True, beam_size=5,
        # Each segment on its own: fewer invented repeats in long videos.
        condition_on_previous_text=False,
    )
    out = {"source": video.name, "model": args.model, "offset": args.offset, "duration": round(info.duration + args.offset, 2), "segments": []}
    for seg in segments:
        words = [{"start": round(w.start + args.offset, 2), "end": round(w.end + args.offset, 2), "text": w.word.strip(), "p": round(w.probability, 2)}
                 for w in (seg.words or []) if w.word.strip()]
        item = {"start": round(seg.start + args.offset, 2), "end": round(seg.end + args.offset, 2), "text": seg.text.strip(), "words": words}
        out["segments"].append(item)
        unsure = [w["text"] for w in words if w["p"] < 0.5]
        print(f"{clock(item['start'])} - {clock(item['end'])}  {item['text']}" + (f"   [shubhali: {' '.join(unsure)}]" if unsure else ""))
    target = Path(args.out) if args.out else video.with_suffix(".transcript.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"\n{len(out['segments'])} ta gap · {sum(len(s['words']) for s in out['segments'])} ta so'z vaqti → {target}", file=sys.stderr)


# ── 2. align ───────────────────────────────────────────────────────────────

KATAKANA = re.compile(r"[ァ-ヶ]")
NOISE = re.compile(r"[\s、。，．,.!！?？「」『』（）()・…~〜～\"'“”‘’\-–—]")


def norm(ch: str) -> str:
    ch = unicodedata.normalize("NFKC", ch)
    return KATAKANA.sub(lambda m: chr(ord(m.group(0)) - 0x60), ch)


def plain_jp(marked: str) -> str:
    """私[わたし]の名前[なまえ] → 私の名前 (the line as shown)."""
    return re.sub(r"\[[^\]]*\]", "", marked)


def timed_chars(segments, start: float, end: float, margin: float = 0.6):
    """Every transcript character near the line, with the time of its word shared evenly."""
    chars = []
    for seg in segments:
        for w in seg["words"]:
            if w["end"] < start - margin or w["start"] > end + margin:
                continue
            text = [c for c in w["text"] if not NOISE.match(c)]
            if not text:
                continue
            step = (w["end"] - w["start"]) / len(text)
            for i, c in enumerate(text):
                chars.append((norm(c), w["start"] + i * step, w["start"] + (i + 1) * step))
    return chars


def align_line(line: dict, segments) -> tuple[int, int]:
    """Writes `time` into the line's pieces; returns (pieces timed, pieces)."""
    start, end = parse_range(line["time"])
    jp = plain_jp(line["jp"])
    heard = timed_chars(segments, start, end)
    pieces = line.get("words") or []
    if not heard or not pieces:
        return 0, len(pieces)
    # Character match between the corrected line and what Whisper heard.
    shown = [(i, norm(c)) for i, c in enumerate(jp) if not NOISE.match(c)]
    matcher = difflib.SequenceMatcher(a=[c for _, c in shown], b=[c for c, _, _ in heard], autojunk=False)
    at = {}
    for block in matcher.get_matching_blocks():
        for k in range(block.size):
            at[shown[block.a + k][0]] = heard[block.b + k][1:]
    if len(at) < 0.5 * len(shown):
        return 0, len(pieces)  # too different: better no time than a wrong one
    # Each piece's characters, in order.
    spans, cursor = [], 0
    for p in pieces:
        found = jp.find(p["text"], cursor)
        if found < 0:
            return 0, len(pieces)
        spans.append(range(found, found + len(p["text"])))
        cursor = found + len(p["text"])
    times = []
    for span in spans:
        hits = [at[i] for i in span if i in at]
        times.append((min(h[0] for h in hits), max(h[1] for h in hits)) if hits else None)
    # Partly heard (名前 heard as 名まえ): the unheard edge runs up to the neighbour.
    for i, span in enumerate(spans):
        if not times[i]:
            continue
        a, b = times[i]
        if span[-1] not in at:
            b = next((times[j][0] for j in range(i + 1, len(times)) if times[j]), b)
        if span[0] not in at:
            a = next((times[j][1] for j in range(i - 1, -1, -1) if times[j]), a)
        times[i] = (a, max(a, b))
    # A piece no character of which was matched sits between its neighbours.
    for i, t in enumerate(times):
        if t is None:
            before = next((times[j][1] for j in range(i - 1, -1, -1) if times[j]), start)
            after = next((times[j][0] for j in range(i + 1, len(times)) if times[j]), end)
            times[i] = (before, max(before, after)) if after > before else None
    done = 0
    for p, t in zip(pieces, times):
        if not t:
            p.pop("time", None)
            continue
        a, b = max(start, t[0]), min(end, t[1])
        a, b = round(a, 2), round(b, 2)
        if b <= a:
            b = min(end, a + 0.05)
        if b <= a:
            p.pop("time", None)
            continue
        p["time"] = f"{clock(a)} - {clock(b)}"
        done += 1
    return done, len(pieces)


def align(args) -> None:
    video_path, transcript_path = Path(args.video_file), Path(args.transcript)
    data = json.loads(video_path.read_text(encoding="utf-8"))
    segments = json.loads(transcript_path.read_text(encoding="utf-8"))["segments"]
    total_done = total = 0
    for n, line in enumerate(data.get("lines", []), 1):
        done, count = align_line(line, segments)
        total_done += done
        total += count
        if count and done < count:
            print(f"{n}-gap: {done}/{count} bo'lakka vaqt qo'yildi — «{plain_jp(line['jp'])}» (qolganini muharrirda «Vaqtni belgilash» bilan)")
    video_path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"✓ {total_done}/{total} bo'lakka so'z vaqti qo'yildi → {video_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Video → yaponcha matn va so'z vaqtlari (Darslar)")
    sub = parser.add_subparsers(dest="cmd", required=True)
    t = sub.add_parser("transcribe", help="videodan matn va so'z vaqtlari")
    t.add_argument("video")
    t.add_argument("--out")
    t.add_argument("--model", default=DEFAULT_MODEL, help=f"faster-whisper modeli (standart: {DEFAULT_MODEL}; tezroq: small)")
    t.add_argument("--offset", type=float, default=0.0, help="fayl YouTube videoning qaysi soniyasidan boshlanadi")
    t.set_defaults(run=transcribe)
    a = sub.add_parser("align", help="video fayldagi bo'laklarga so'z vaqtini qo'yish")
    a.add_argument("video_file")
    a.add_argument("transcript")
    a.set_defaults(run=align)
    args = parser.parse_args()
    args.run(args)


if __name__ == "__main__":
    main()
