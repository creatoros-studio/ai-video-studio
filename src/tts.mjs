import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";

function probeAudioDuration(filePath) {
  const raw = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", filePath],
    { encoding: "utf8" }
  ).trim();
  return Number(parseFloat(raw) || 0);
}

function getVenvPython() {
  const candidates = [
    path.join(BRAND.root, ".venv", "Scripts", "python.exe"),
    path.join(BRAND.root, ".venv", "bin", "python")
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

export function generateVoiceover({
  text,
  outputAudioPath,
  outputJsonPath,
  voice = "tr-TR-AhmetNeural",
  rate = "+6%"
}) {
  const py = getVenvPython();
  if (!py) throw new Error(".venv Python bulunamadı.");
  const script = path.join(BRAND.root, "src", "tts_edge.py");
  const args = [
    script,
    "--text",
    text,
    "--output",
    outputAudioPath,
    "--json",
    outputJsonPath,
    "--voice",
    voice,
    "--rate",
    rate
  ];
  const res = spawnSync(py, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
  if (res.status !== 0) {
    throw new Error(`TTS seslendirme hatası:\n${res.stderr || res.stdout}`);
  }
  const duration = probeAudioDuration(outputAudioPath);
  const data = JSON.parse(fs.readFileSync(outputJsonPath, "utf8"));
  return {
    audioPath: outputAudioPath,
    jsonPath: outputJsonPath,
    duration,
    voice,
    words: data.words || [],
    sentences: data.sentences || []
  };
}
