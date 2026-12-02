/**
 * 包入口
 *
 * 只做三件事：引入副作用、导出工厂、导出单例。
 * 启动流程在 `src/app/mount.ts`，链式接口在 `src/app/AdminApp.ts`。
 *
 * 关于样式，两类要分开看：
 * - 框架自己的 scss / tailwind / tippy：构建时抽进 `wending-pure-admin.css`，
 *   不会注入 js，宿主必须自己 `import "wending-pure-admin/style.css"`；
 * - element-plus 的样式：`element-plus` 是 peer 依赖，这些 import 会被 external，
 *   以裸导入留在产物 js 里交给宿主打包器解析，不进 `wending-pure-admin.css`。
 *   清单在 `plugins/elementPlus.ts`，与组件注册写在同一个文件里维护。
 */
// 引入重置样式
import "./style/reset.scss";
// 导入公共样式
import "./style/index.scss";
// 一定要在入口中导入tailwind.css，防止vite每次hmr都会请求src/style/index.scss整体css文件导致热更新慢的问题
import "./style/tailwind.css";

// vue-tippy 样式
import "tippy.js/dist/tippy.css";
import "tippy.js/themes/light.css";

export { AdminApp, createAdminApp } from "./app/AdminApp";
export { http } from "@/utils/http";
export { defaultPlatformConfig } from "./config";
export type {
  AdminInstance,
  PlatformSource,
  RuntimeOptions
} from "@/types/admin";
