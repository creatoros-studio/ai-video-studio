import json
import os
import subprocess
import argparse
import numpy as np
from faster_whisper import WhisperModel

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")


def decode_audio_ffmpeg(path: str, sample_rate: int = 16000) -> np.ndarray:
    cmd = [
        "ffmpeg",
        "-nostdin",
        "-i",
        path,
        "-f",
        "s16le",
        "-ac",
        "1",
        "-acodec",
        "pcm_s16le",
        "-ar",
        str(sample_rate),
        "-",
    ]
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg audio decode failed: {proc.stderr.decode('utf-8', 'ignore')}")
    return np.frombuffer(proc.stdout, np.int16).astype(np.float32) / 32768.0


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("audio_path")
    parser.add_argument("--output", required=True)
    parser.add_argument("--model", default="medium")
    parser.add_argument("--language", default="tr")
    parser.add_argument("--hotwords", default="")
    args = parser.parse_args()

    audio = decode_audio_ffmpeg(args.audio_path, sample_rate=16000)
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        audio,
        language=args.language if args.language else None,
        hotwords=args.hotwords if args.hotwords else None,
        beam_size=5,
        word_timestamps=True,
        vad_filter=True,
    )

    words = []
    seg_list = []
    for seg in segments:
        seg_words = []
        if seg.words:
            for w in seg.words:
                txt = (w.word or "").strip()
                if not txt:
                    continue
                item = {
                    "text": txt,
                    "start": round(float(w.start), 3),
                    "end": round(float(w.end), 3),
                    "probability": round(float(getattr(w, "probability", 1.0)), 3),
                }
                words.append(item)
                seg_words.append(item)
        seg_list.append(
            {
                "start": round(float(seg.start), 3),
                "end": round(float(seg.end), 3),
                "text": (seg.text or "").strip(),
                "words": seg_words,
            }
        )

    payload = {
        "engine": "faster-whisper",
        "model": args.model,
        "language": getattr(info, "language", args.language),
        "duration": round(float(getattr(info, "duration", 0.0)), 3),
        "text": " ".join(w["text"] for w in words),
        "words": words,
        "segments": seg_list,
    }

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)

    print(json.dumps({"ok": True, "outputPath": args.output, "wordCount": len(words)}))


if __name__ == "__main__":
    main()
