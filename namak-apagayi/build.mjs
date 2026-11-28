// Wraps the shared page (index.html, also published as a Claude Artifact) into a
// standalone document that talks to the server API at /api.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const page = readFileSync(new URL("./index.html", import.meta.url), "utf8");
const html = `<!doctype html><html lang="hy"><head><meta charset="utf-8">` +
  `<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">` +
  `<script>window.NAMAK_BACKEND="http"</script></head><body>${page}</body></html>`;
mkdirSync(new URL("./public/", import.meta.url), { recursive: true });
writeFileSync(new URL("./public/index.html", import.meta.url), html);
console.log("public/index.html written");
