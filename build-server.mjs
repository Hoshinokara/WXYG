import { build } from "esbuild";

await build({
  entryPoints: ["src/server/network.ts"],
  outfile: "dist-server/network.js",
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  packages: "external",
  logLevel: "info",
});
