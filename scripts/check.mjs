// Is the shipped JavaScript the one that src/index.mts makes? Is the schema readable? Needs `npm install` once.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const tsc = createRequire(import.meta.url).resolve("typescript/bin/tsc");
const fresh = mkdtempSync(join(tmpdir(), "scene-build-"));
try {
  execFileSync(process.execPath, [tsc, "-p", "tsconfig.build.json", "--outDir", fresh], { cwd: root, stdio: "inherit" });
  for (const file of ["index.mjs", "index.d.mts"]) {
    const text = (path) => readFileSync(path, "utf8").replaceAll("\r\n", "\n");
    if (text(join(fresh, file)) !== text(join(root, "src", file))) {
      throw new Error(`src/${file} is not up to date. Run: npm run build`);
    }
  }
} finally {
  rmSync(fresh, { recursive: true, force: true });
}
JSON.parse(readFileSync(join(root, "scene-manifest.schema.json"), "utf8"));
console.log("The shipped JavaScript and types match src/index.mts, and the schema is valid JSON.");
