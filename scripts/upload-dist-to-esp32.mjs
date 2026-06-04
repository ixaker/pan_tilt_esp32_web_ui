import { readdir, readFile, stat } from "fs/promises";
import { join, relative, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DIST_DIR = join(__dirname, "..", "dist");
const ESP32_URL = process.env.ESP32_URL ?? "http://192.168.55.12";

/** Returns all file paths under dir, recursively. */
async function getFilesRecursive(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await getFilesRecursive(full)));
    } else {
      results.push(full);
    }
  }
  return results;
}

/** Returns all directory paths under dir, recursively (not including dir itself). */
async function getDirectoriesRecursive(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const full = join(dir, entry.name);
      results.push(full);
      results.push(...(await getDirectoriesRecursive(full)));
    }
  }
  return results;
}

/** Converts an absolute local path inside dist/ to a /rooted ESP32 path. */
function toEspPath(localPath) {
  const rel = relative(DIST_DIR, localPath);
  return "/" + rel.split("\\").join("/");
}

/** Creates a directory on the ESP32 via POST /fs/mkdir?name=<dir>. */
async function createDirectoryOnEsp32(localDirPath) {
  const espPath = toEspPath(localDirPath);
  const url = `${ESP32_URL}/fs/mkdir?name=${encodeURIComponent(espPath)}`;
  const res = await fetch(url, { method: "POST" });
  if (!res.ok) {
    const body = await res.text().catch(() => "(no body)");
    throw new Error(`mkdir ${espPath} failed [HTTP ${res.status}]: ${body}`);
  }
}

/** Uploads a single file to the ESP32 via POST /fs/upload?name=<file> as multipart/form-data.
 *  Manually builds the multipart body so Node.js fetch handles it reliably.
 *  The full ESP path is used as `filename` in Content-Disposition so ESP32
 *  saves the file at the correct location even if it ignores the query param.
 */
async function uploadFileToEsp32(localFilePath) {
  const espPath = toEspPath(localFilePath);
  const url = `${ESP32_URL}/fs/upload?name=${encodeURIComponent(espPath)}`;
  const fileData = await readFile(localFilePath);

  const boundary = "----NodeUpload" + Date.now().toString(16);
  const CRLF = "\r\n";
  const partHeader = Buffer.from(
    `--${boundary}${CRLF}` +
      `Content-Disposition: form-data; name="file"; filename="${espPath}"${CRLF}` +
      `Content-Type: application/octet-stream${CRLF}${CRLF}`,
  );
  const partFooter = Buffer.from(`${CRLF}--${boundary}--${CRLF}`);
  const body = Buffer.concat([partHeader, fileData, partFooter]);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "Content-Length": String(body.length),
    },
    body,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "(no body)");
    throw new Error(`upload ${espPath} failed [HTTP ${res.status}]: ${text}`);
  }
}

async function main() {
  // Verify dist exists
  await stat(DIST_DIR).catch(() => {
    console.error("ERROR: dist/ not found. Run 'vite build' first.");
    process.exit(1);
  });

  console.log(`ESP32 target: ${ESP32_URL}`);
  console.log(`Source:       ${DIST_DIR}\n`);

  // ── Step 1: create directories ──────────────────────────────────
  const dirs = await getDirectoriesRecursive(DIST_DIR);
  if (dirs.length === 0) {
    console.log("No subdirectories to create.");
  } else {
    console.log(
      `Creating ${dirs.length} director${dirs.length === 1 ? "y" : "ies"} on ESP32...`,
    );
    for (const dir of dirs) {
      const espPath = toEspPath(dir);
      process.stdout.write(`  mkdir ${espPath} ... `);
      await createDirectoryOnEsp32(dir);
      console.log("OK");
    }
  }

  // ── Step 2: upload files ─────────────────────────────────────────
  const files = await getFilesRecursive(DIST_DIR);
  console.log(
    `\nUploading ${files.length} file${files.length === 1 ? "" : "s"} to ESP32...`,
  );
  for (const file of files) {
    const espPath = toEspPath(file);
    process.stdout.write(`  upload ${espPath} ... `);
    await uploadFileToEsp32(file);
    console.log("OK");
  }

  console.log("\nDone.");
}

main().catch((err) => {
  console.error(`\nERROR: ${err.message}`);
  process.exit(1);
});
