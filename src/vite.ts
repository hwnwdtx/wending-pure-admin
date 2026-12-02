/**
 * 宿主工程用的 Vite 配置预设
 *
 * @example
 * ```js
 * // 宿主 vite.config.js
 * import { defineConfig } from "vite";
 * import { adminVitePreset } from "wending-pure-admin/vite";
 *
 * export default defineConfig({
 *   ...adminVitePreset(),
 *   server: { port: 5173 }
 * });
 * ```
 */
import type { UserConfig } from "vite";
import { createRequire } from "node:module";

/**
 * 框架产物中保留的裸导入（= 宿主必须能解析到的包）
 *
 * 直接取自 `package.json` 的 `peerDependencies`，不再手抄一份。
 * 用 `createRequire` 而非 `import ... with { type: "json" }` 是有原因的：
 * `require` 是运行时调用，tsc 不做静态分析，因此不会把 `../package.json`
 * 计入 rootDir 推算 —— 否则 `tsc src/vite.ts --outDir dist` 会产出
 * `dist/src/vite.js` 而不是 `dist/vite.js`。
 *
 * 路径在源码与产物下都成立：`src/` 与 `dist/` 同属包根下一级。
 * 宿主 Vite 加载本文件时走 `bundleConfigFile`，node_modules 的裸导入会被
 * external 掉不参与打包，故 `import.meta.url` 保持原生语义。
 */
const nodeRequire = createRequire(import.meta.url);
const { peerDependencies } = nodeRequire("../package.json") as {
  peerDependencies: Record<string, string>;
};
const RUNTIME_DEPS = Object.keys(peerDependencies);

/**
 * 必须保证单实例的包
 * 出现第二份会表现为 provide/inject 失效、ElMessage 样式丢失、pinia 拿不到同一个 store
 */
const SINGLETON_DEPS = [
  "vue",
  "vue-router",
  "pinia",
  "vue-i18n",
  "element-plus"
];

export interface AdminVitePresetOptions {
  /** 覆盖默认的去重名单 */
  dedupe?: string[];
  /** 追加进 `optimizeDeps.include` 的包 */
  extraDeps?: string[];
}

/**
 * 生成宿主的 Vite 配置片段
 *
 * 只解决 Vite 侧的两件事：单实例去重、依赖预构建。
 * pnpm 的用户还需要在 `pnpm-workspace.yaml` 写 `publicHoistPattern: ['*']`，
 * 否则 peer 依赖不会提升到顶层 `node_modules`，Vite 预构建会报
 * `Failed to resolve import`。
 */
export function adminVitePreset(
  options: AdminVitePresetOptions = {}
): UserConfig {
  return {
    resolve: {
      dedupe: options.dedupe ?? SINGLETON_DEPS
    },
    optimizeDeps: {
      include: [...RUNTIME_DEPS, ...(options.extraDeps ?? [])]
    }
  };
}

export { RUNTIME_DEPS, SINGLETON_DEPS };
