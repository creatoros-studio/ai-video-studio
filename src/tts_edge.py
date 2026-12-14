import argparse
import asyncio
import json
import os
import edge_tts


async def synthesize(text: str, out_audio: str, out_json: str, voice: str, rate: str):
    communicate = edge_tts.Communicate(text, voice=voice, rate=rate, boundary="WordBoundary")
    words = []
    sentences = []
    os.makedirs(os.path.dirname(os.path.abspath(out_audio)), exist_ok=True)
    with open(out_audio, "wb") as f:
        async for chunk in communicate.stream():
            if chunk["type"] == "audio":
                f.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                start = round(chunk["offset"] / 10_000_000, 3)
                dur = round(chunk["duration"] / 10_000_000, 3)
                words.append({
                    "text": chunk["text"],
                    "start": start,
                    "end": round(start + dur, 3)
                })
            elif chunk["type"] == "SentenceBoundary":
                start = round(chunk["offset"] / 10_000_000, 3)
                dur = round(chunk["duration"] / 10_000_000, 3)
                sentences.append({
                    "text": chunk["text"],
                    "start": start,
                    "end": round(start + dur, 3)
                })

    payload = {
        "engine": "edge-tts",
        "voice": voice,
        "rate": rate,
        "text": text,
        "words": words,
        "sentences": sentences
    }
    if out_json:
        os.makedirs(os.path.dirname(os.path.abspath(out_json)), exist_ok=True)
        with open(out_json, "w", encoding="utf-8") as jf:
            json.dump(payload, jf, ensure_ascii=False, indent=2)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--text", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--json", default="")
    parser.add_argument("--voice", default="tr-TR-AhmetNeural")
    parser.add_argument("--rate", default="+6%")
    args = parser.parse_args()
    asyncio.run(synthesize(args.text, args.output, args.json, args.voice, args.rate))


if __name__ == "__main__":
    main()
