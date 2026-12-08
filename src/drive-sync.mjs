import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { BRAND } from "../brand.config.mjs";

function loadDriveConfig() {
  const candidates = [
    path.join(BRAND.root, "drive.config.json"),
    path.resolve(BRAND.root, "..", "drive.config.json")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      return JSON.parse(fs.readFileSync(p, "utf8"));
    }
  }
  return null;
}

function copyDir(src, dst) {
  if (!fs.existsSync(src)) return 0;
  fs.mkdirSync(dst, { recursive: true });
  let count = 0;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      count += copyDir(s, d);
    } else {
      fs.copyFileSync(s, d);
      count += 1;
    }
  }
  return count;
}

function psQuote(arg) {
  return `'${String(arg).replace(/'/g, "''")}'`;
}

function runGdrive(args) {
  const command = `$ErrorActionPreference = 'Stop'; & gdrive ${args.map(psQuote).join(" ")}; exit $LASTEXITCODE`;
  return execFileSync("powershell.exe", ["-NoProfile", "-Command", command], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });
}

function listFolderItemsMap(folderId) {
  const raw = runGdrive(["readonly", "ls", folderId, "--max", "200", "--json"]);
  const parsed = JSON.parse(raw || "[]");
  const items = Array.isArray(parsed) ? parsed : parsed.files || [];
  const map = new Map();
  for (const item of items) {
    if (!item.trashed) map.set(item.name, item);
  }
  return map;
}

function ensureDriveSubfolder(name, parentId) {
  const map = listFolderItemsMap(parentId);
  const existing = map.get(name);
  if (existing && existing.mimeType === "application/vnd.google-apps.folder") {
    return existing.id;
  }
  runGdrive(["mutate", "mkdir", name, "--parent", parentId]);
  const refreshed = listFolderItemsMap(parentId);
  const created = refreshed.get(name);
  if (!created) throw new Error(`Drive klasörü oluşturulamadı: ${name}`);
  return created.id;
}

export function pullBrandAssets() {
  const dstAssets = path.join(BRAND.root, "assets");
  fs.mkdirSync(dstAssets, { recursive: true });

  // 1. Sync from sibling carousel-studio if available
  const siblingAssets = path.resolve(BRAND.root, "..", "carousel-studio", "assets");
  let synced = 0;
  if (fs.existsSync(siblingAssets)) {
    synced += copyDir(path.join(siblingAssets, "fonts"), path.join(dstAssets, "fonts"));
    synced += copyDir(
      path.join(siblingAssets, "images", "kidiman"),
      path.join(dstAssets, "images", "kidiman")
    );
    const av = path.join(siblingAssets, "avatar.png");
    if (fs.existsSync(av)) {
      fs.copyFileSync(av, path.join(dstAssets, "avatar.png"));
      synced += 1;
    }
  }

  return { synced, assetsDir: dstAssets };
}

export function pushVideoToDrive(slug) {
  const config = loadDriveConfig();
  if (!config?.folders?.videos?.ready) {
    throw new Error("drive.config.json içinde folders.videos.ready tanımlı değil.");
  }

  const outDir = path.join(BRAND.root, "output", slug);
  const finalMp4 = path.join(outDir, `${slug}.mp4`);
  if (!fs.existsSync(finalMp4)) {
    throw new Error(`Yüklenecek final video bulunamadı: ${finalMp4}`);
  }

  const localMount = process.env.CREATOROS_DRIVE_PATH || config.localMountPath;
  if (localMount && fs.existsSync(localMount)) {
    const destDir = path.join(localMount, "02_Videos", "01_Ready", slug);
    fs.mkdirSync(destDir, { recursive: true });
    fs.copyFileSync(finalMp4, path.join(destDir, `${slug}.mp4`));
    return { mode: "local-mount", destination: path.join(destDir, `${slug}.mp4`) };
  }

  const readyFolderId = config.folders.videos.ready;
  const slugFolderId = ensureDriveSubfolder(slug, readyFolderId);
  const existingMap = listFolderItemsMap(slugFolderId);
  const fileName = path.basename(finalMp4);
  const existing = existingMap.get(fileName);

  if (existing) {
    runGdrive(["mutate", "update", existing.id, finalMp4]);
    return { mode: "gdrive", action: "updated", fileName, folderId: slugFolderId };
  }
  runGdrive(["mutate", "upload", finalMp4, "--parent", slugFolderId]);
  return { mode: "gdrive", action: "uploaded", fileName, folderId: slugFolderId };
}
