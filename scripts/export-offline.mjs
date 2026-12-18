import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outDir = path.join(root, "offline", "dist");
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  absWorkingDir: root,
  entryPoints: ["offline/main.tsx"],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2022"],
  jsx: "automatic",
  minify: true,
  legalComments: "none",
  outfile: path.join(outDir, "app.js"),
  define: {
    "process.env.NODE_ENV": '"production"',
    "process.env.JIAZHI_OFFLINE": '"1"',
  },
  loader: { ".css": "css" },
  logLevel: "info",
});

const js = fs.readFileSync(path.join(outDir, "app.js"), "utf8").replace(/<\/script/gi, "<\\/script");
const css = fs.readFileSync(path.join(outDir, "app.css"), "utf8").replace(/<\/style/gi, "<\\/style");
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light">
<meta name="description" content="甲址离线示例包：美甲店找商圈、测点位、保本测算、对比踩点和周边可视化。当前是示例数据。">
<title>甲址 · 美甲店商圈选址（示例数据）</title>
<style>
${css}
</style>
</head>
<body>
<div id="root"></div>
<noscript>请用浏览器打开这个文件，并允许 JavaScript。这是甲址的离线示例包。</noscript>
<script>
${js}
</script>
</body>
</html>
`;

const artifactDir = "/opt/cursor/artifacts";
fs.mkdirSync(artifactDir, { recursive: true });
const fileName = "甲址-离线示例.html";
const artifact = path.join(artifactDir, fileName);
fs.writeFileSync(artifact, html);
fs.writeFileSync(path.join(outDir, "index.html"), html);
const bytes = fs.statSync(artifact).size;
if (html.includes("restapi.amap.com") || /AMAP_WEB_KEY\s*=\s*['"][^'"]+['"]/.test(html)) {
  throw new Error("离线包里出现了不该有的地图密钥或请求地址");
}
console.log(`wrote ${artifact} ${(bytes / 1024).toFixed(0)} KiB`);
