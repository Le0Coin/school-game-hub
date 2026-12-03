import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const PROJECT_ID = process.env.BALATRO_PROJECT_ID || "1148867458";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const Packager = require("@turbowarp/packager");
const fetch = require("cross-fetch").default;
const outDir = path.join(root, "data", "balatro");
const outFile = path.join(outDir, "play.html");
fs.mkdirSync(outDir, { recursive: true });

console.log(`Fetching Scratch project ${PROJECT_ID}…`);
const meta = await (await fetch(`https://trampoline.turbowarp.org/api/projects/${PROJECT_ID}`)).json();
const token = meta.project_token;
const projectData = await (
  await fetch(`https://projects.scratch.mit.edu/${PROJECT_ID}?token=${token}`)
).arrayBuffer();

console.log("Loading project into packager…");
const loadedProject = await Packager.loadProject(projectData, (type, a, b) => {
  if (type === "assets" && b) process.stdout.write(`\r  assets ${a}/${b}   `);
});
process.stdout.write("\n");

const packager = new Packager.Packager();
packager.project = loadedProject;
packager.options.turbo = true;
packager.options.autoplay = true;
packager.options.custom.css = "html,body{margin:0;height:100%;background:#0a0a0a;overflow:hidden}";

console.log("Packaging single-file HTML…");
const result = await packager.package();
const data = result.data;
const buf = Buffer.isBuffer(data) ? data : Buffer.from(await data.arrayBuffer?.() ?? data);
fs.writeFileSync(outFile, buf);
console.log(`Wrote ${outFile} (${Math.round(buf.length / 1e6)}MB)`);
