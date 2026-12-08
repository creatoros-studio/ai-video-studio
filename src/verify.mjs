import fs from "node:fs";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";

const CHUNK_SIZE = 1024 * 1024; // 1 MiB

// Dosyanın SHA-256 özetini hesaplar. Videolar birkaç GB olabileceği için dosyayı
// belleğe tamamen almak yerine 1 MiB'lik parçalar halinde senkron okur.
export function sha256File(filePath) {
  const hash = crypto.createHash("sha256");
  const buffer = Buffer.allocUnsafe(CHUNK_SIZE);
  const fd = fs.openSync(filePath, "r");
  try {
    let bytesRead;
    while ((bytesRead = fs.readSync(fd, buffer, 0, CHUNK_SIZE, null)) > 0) {
      hash.update(buffer.subarray(0, bytesRead));
    }
  } finally {
    fs.closeSync(fd);
  }
  return hash.digest("hex");
}

// "30/1", "30000/1001" ya da "30" biçimindeki kare hızını sayıya çevirir.
function parseFrameRate(value) {
  if (!value || typeof value !== "string") return null;
  if (value.includes("/")) {
    const [num, den] = value.split("/").map(Number);
    if (!Number.isFinite(num) || !Number.isFinite(den) || den <= 0) return null;
    return num / den;
  }
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toNumberOrNull(value) {
  if (value === undefined || value === null || value === "" || value === "N/A") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

// Render edilmiş videonun beklenen özelliklere uyup uymadığını ffprobe ile doğrular.
// Hata fırlatmaz; sonuç { ok, errors, checks, sha256 } olarak döner.
export function verifyRender(
  videoPath,
  { width, height, fps, duration, expectAudio = true, toleranceSec } = {}
) {
  const errors = [];
  const checks = {
    width: null,
    height: null,
    fps: null,
    duration: null,
    nbFrames: null,
    hasAudio: false
  };

  let info;
  try {
    const raw = execFileSync(
      "ffprobe",
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", videoPath],
      { encoding: "utf8", maxBuffer: 20 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }
    );
    info = JSON.parse(raw);
  } catch (err) {
    const detail = (err.stderr && String(err.stderr).trim()) || err.message;
    return {
      ok: false,
      errors: [`ffprobe çalıştırılamadı (${videoPath}): ${detail}`],
      checks,
      sha256: null
    };
  }

  const streams = info.streams || [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  const audioStream = streams.find((s) => s.codec_type === "audio");
  checks.hasAudio = Boolean(audioStream);

  if (!videoStream) {
    errors.push("Video akışı bulunamadı");
  } else {
    checks.width = toNumberOrNull(videoStream.width);
    checks.height = toNumberOrNull(videoStream.height);
    checks.fps = parseFrameRate(videoStream.avg_frame_rate);
    checks.nbFrames = toNumberOrNull(videoStream.nb_frames);
  }
  checks.duration =
    toNumberOrNull(info.format?.duration) ?? toNumberOrNull(videoStream?.duration);

  if (videoStream) {
    if (width !== undefined && checks.width !== width) {
      errors.push(`Genişlik ${width} bekleniyordu, ${checks.width} bulundu`);
    }
    if (height !== undefined && checks.height !== height) {
      errors.push(`Yükseklik ${height} bekleniyordu, ${checks.height} bulundu`);
    }
    if (fps !== undefined) {
      if (checks.fps === null) {
        errors.push(`Kare hızı okunamadı (avg_frame_rate: ${videoStream.avg_frame_rate})`);
      } else if (Math.abs(checks.fps - fps) > 0.01) {
        errors.push(`Kare hızı ${fps} fps bekleniyordu, ${checks.fps.toFixed(3)} fps bulundu`);
      }
    }
  }

  if (duration !== undefined) {
    const effectiveFps = fps || checks.fps || 30;
    const tolerance = toleranceSec ?? Math.max(1.5 / effectiveFps, 0.1);
    if (checks.duration === null) {
      errors.push("Süre okunamadı");
    } else if (Math.abs(checks.duration - duration) > tolerance) {
      errors.push(
        `Süre ${duration.toFixed(3)} sn bekleniyordu, ${checks.duration.toFixed(3)} sn bulundu (tolerans ±${tolerance.toFixed(3)} sn)`
      );
    }
  }

  if (checks.nbFrames !== null && checks.duration !== null) {
    const refFps = fps || checks.fps;
    if (refFps) {
      const expectedFrames = Math.round(checks.duration * refFps);
      if (Math.abs(checks.nbFrames - expectedFrames) > 2) {
        errors.push(
          `Kare sayısı yaklaşık ${expectedFrames} bekleniyordu, ${checks.nbFrames} bulundu`
        );
      }
    }
  }

  if (expectAudio && !checks.hasAudio) {
    errors.push("Ses akışı bekleniyordu, bulunamadı");
  }

  let sha256 = null;
  try {
    sha256 = sha256File(videoPath);
  } catch (err) {
    errors.push(`SHA-256 hesaplanamadı: ${err.message}`);
  }

  return { ok: errors.length === 0, errors, checks, sha256 };
}
