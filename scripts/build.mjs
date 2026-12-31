// Standalone build for sagolunden.axenhorn.app.
//
// Bundles index.html (React client) to app/ with Bun.build, mirroring
// the Space SDK's buildClient config (production mode, tailwind
// plugin, hashed assets), but without any Space runtime: the app is
// fully static and stores progress in localStorage (see
// src/local-store.ts). Run: `bun run build` — output lands in app/.
// The built files in app/ are committed to the repo, so the GitHub
// deploy workflow only SFTPs them to One.com (no build step there).

import { rm } from "node:fs/promises";
import { basename } from "node:path";
import tailwindPlugin from "bun-plugin-tailwind";

if (typeof Bun === "undefined" || typeof Bun.build !== "function") {
  throw new Error("build.mjs must run under Bun");
}

const OUTDIR = "./app";
// app/.htaccess is a hand-written webroot file, not part of the bundle:
// preserve it across the clean rebuild.
const htaccess = await Bun.file(`${OUTDIR}/.htaccess`)
  .text()
  .catch(() => null);
await rm(OUTDIR, { force: true, recursive: true });

const result = await Bun.build({
  entrypoints: ["./index.html"],
  outdir: OUTDIR,
  minify: true,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  naming: {
    asset: "assets/[name]-[hash].[ext]",
    chunk: "assets/[name]-[hash].[ext]",
    entry: "[name].[ext]",
  },
  plugins: [tailwindPlugin],
});

if (!result.success) {
  for (const log of result.logs) console.error(log);
  throw new Error("build failed; see logged diagnostics");
}

// Bun emits imported-asset URLs as bare `./<name>-<hash>.<ext>`; the
// files live under assets/, so re-prefix them (same fix as the SDK).
const assetFiles = result.outputs
  .filter((o) => o.kind === "asset")
  .map((o) => basename(o.path));
for (const output of result.outputs) {
  if (!/\.(js|css|html)$/.test(output.path)) continue;
  let text = await output.text();
  let changed = false;
  for (const name of assetFiles) {
    const bare = `./${name}`;
    if (text.includes(bare)) {
      text = text.split(bare).join(`./assets/${name}`);
      changed = true;
    }
  }
  if (changed) await Bun.write(output.path, text);
}

// icon.webp is imported by index.html, so Bun already emits it as a
// hashed asset under assets/ and rewrites the <link> tags.
if (htaccess !== null) {
  await Bun.write(`${OUTDIR}/.htaccess`, htaccess);
} else {
  console.warn("WARNING: app/.htaccess is missing — the .se redirect is not deployed!");
}
console.log("Built app/ OK");
