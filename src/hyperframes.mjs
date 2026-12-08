import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";

// Projenin aynı çıktıyı haftalar sonra da üretmesi için HyperFrames sürümü sabitlenir.
// Yükseltmek için bu değeri değiştirin (veya HYPERFRAMES_VERSION ortam değişkenini verin).
export const HYPERFRAMES_VERSION = process.env.HYPERFRAMES_VERSION || "0.10.15";
const HF_PACKAGE = `hyperframes@${HYPERFRAMES_VERSION}`;

const PLUGIN_CLI_CANDIDATES = [
  process.env.HYPERFRAMES_CLI_PATH,
  path.join(
    os.homedir(),
    ".gemini",
    "config",
    "plugins",
    "hyperframes",
    "skills",
    "hyperframes",
    "scripts",
    "plugin-cli.mjs"
  )
].filter(Boolean);

export function resolveHyperframesCommand() {
  for (const candidate of PLUGIN_CLI_CANDIDATES) {
    if (fs.existsSync(candidate)) {
      return { cmd: process.execPath, prefixArgs: [candidate] };
    }
  }
  // Windows'ta Node >=18.20 `.cmd` dosyalarını shell olmadan başlatmaz (EINVAL).
  // Bu yüzden npm ile gelen npx-cli.js'i doğrudan node ile çalıştırıyoruz.
  const npxCli = path.join(path.dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
  if (fs.existsSync(npxCli)) {
    return { cmd: process.execPath, prefixArgs: [npxCli, "--yes", HF_PACKAGE] };
  }
  if (process.platform === "win32") {
    return { cmd: "npx.cmd", prefixArgs: ["--yes", HF_PACKAGE], shell: true };
  }
  return { cmd: "npx", prefixArgs: ["--yes", HF_PACKAGE] };
}

/**
 * HyperFrames CLI'ı çalıştırır.
 * allowFailure=true ise sıfır dışı çıkışta hata fırlatmaz; { status, stdout, stderr } döner.
 */
export function runHyperframes(
  args,
  { cwd = process.cwd(), inherit = false, allowFailure = false } = {}
) {
  const { cmd, prefixArgs, shell = false } = resolveHyperframesCommand();
  const fullArgs = [...prefixArgs, ...args];

  if (inherit) {
    const res = spawnSync(cmd, fullArgs, { cwd, stdio: "inherit", shell });
    if (res.error) throw res.error;
    if (res.status !== 0) {
      throw new Error(`HyperFrames komutu başarısız oldu (${args[0]}): exit ${res.status}`);
    }
    return "";
  }

  if (allowFailure) {
    const res = spawnSync(cmd, fullArgs, {
      cwd,
      encoding: "utf8",
      maxBuffer: 50 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
      shell
    });
    if (res.error) throw res.error;
    return { status: res.status, stdout: res.stdout || "", stderr: res.stderr || "" };
  }

  return execFileSync(cmd, fullArgs, {
    cwd,
    encoding: "utf8",
    maxBuffer: 50 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    shell
  });
}

export function getHyperframesVersion() {
  return runHyperframes(["--version"]).trim();
}
