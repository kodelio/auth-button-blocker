import { mkdir, readFile, rm } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packageJson = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const outputDirectory = join(root, "dist");
const outputFile = join(outputDirectory, `auth-button-blocker-${packageJson.version}.zip`);
const archivePath = relative(root, outputFile);
const bundledFiles = [
  "manifest.json",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "icons/icon128.png",
  "src",
  "popup",
  "options"
];

await mkdir(outputDirectory, { recursive: true });
await rm(outputFile, { force: true });

const result = spawnSync("zip", ["-qr", archivePath, ...bundledFiles], {
  cwd: root,
  stdio: "inherit"
});

if (result.status !== 0) {
  throw new Error("Unable to create the Chrome Web Store ZIP package.");
}

console.log(`Created ${archivePath}`);
