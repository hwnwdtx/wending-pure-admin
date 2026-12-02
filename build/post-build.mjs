/**
 * 构建后处理
 *
 * `vite build` 只产出主入口的 js 与 css，还有两件事必须在这里补：
 *
 * 1. 类型声明：`vite build` 不产出 d.ts，`rimraf dist` 又会清空目录，
 *    所以构建后从 `types/frame.d.ts` 复制一份过去，与入口 js 同名
 * 2. `/vite` 子入口：`src/vite.ts` 是给宿主 vite.config 用的配置预设，
 *    必须能被单独 `import "wending-pure-admin/vite"`，不能打进主入口。
 *    它只依赖 node 内置模块（`createRequire` 读 peerDependencies），
 *    用 tsc 单独编译即可（比再跑一次 vite build 快两个数量级）。
 *    编译时必须带 `--types node`，否则 `node:module` 报 TS2591
 * 3. 静态资源引用补 `?no-inline`：vite 处理完 url 会把这个 query 剥掉，
 *    但宿主构建需要它 —— 否则宿主自己的 `assetsInlineLimit`（默认 4 KB）
 *    又会把小图转成 base64，等于白拆
 */
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync
} from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = resolve(root, "dist");

mkdirSync(dist, { recursive: true });

// 1. 类型声明
const from = resolve(root, "types/frame.d.ts");
const to = resolve(dist, "wending-pure-admin.d.ts");
copyFileSync(from, to);
console.log("[post-build] types/frame.d.ts -> dist/wending-pure-admin.d.ts");

// 2. `/vite` 子入口
const tsc = resolve(root, "node_modules/typescript/bin/tsc");
execFileSync(
  process.execPath,
  [
    tsc,
    "src/vite.ts",
    "--ignoreConfig",
    "--outDir",
    "dist",
    "--target",
    "es2020",
    "--module",
    "esnext",
    "--moduleResolution",
    "bundler",
    "--skipLibCheck",
    // src/vite.ts 用 createRequire 读 package.json，需要 node 的类型
    "--types",
    "node",
    // 顺带产出 dist/vite.d.ts，`/vite` 子路径也有类型提示
    "--declaration"
  ],
  { cwd: root, stdio: "inherit" }
);
console.log("[post-build] src/vite.ts -> dist/vite.js");

// 3. 静态资源引用补 `?no-inline`
// 覆盖两种写法：css 的 `url(./static/x.png)` 与 js 的 `new URL("../static/x.jpg", import.meta.url)`。
// 路径前缀有三种形态：`../static/`（拆分模式的 chunk）、`./static/`、`static/`（单文件模式无前缀）
const ASSET_RE =
  /(["'`(])((?:\.{0,2}\/)?static\/[^"'`)\s]+?\.(?:woff2?|ttf|otf|eot|png|jpe?g|gif|webp|avif|svg))(?=["'`)]|$)/gi;

/** 给单个文件里的资源引用补 query，返回补齐的处数 */
function patchNoInline(file) {
  const src = readFileSync(file, "utf8");
  let patched = 0;
  const next = src.replace(ASSET_RE, (m, pre, href) => {
    if (href.includes("?")) return m;
    patched += 1;
    return `${pre}${href}?no-inline`;
  });
  if (patched > 0) writeFileSync(file, next);
  return patched;
}

const chunksDir = resolve(dist, "chunks");
const assets = [
  resolve(dist, "wending-pure-admin.css"),
  resolve(dist, "wending-pure-admin.js"),
  ...(existsSync(chunksDir)
    ? readdirSync(chunksDir)
        .filter(f => f.endsWith(".js"))
        .map(f => resolve(chunksDir, f))
    : [])
];
const totalPatched = assets.reduce((sum, f) => sum + patchNoInline(f), 0);
console.log(`[post-build] 资源 url 加 ?no-inline：${totalPatched} 处`);
