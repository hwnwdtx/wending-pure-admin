/**
 * 框架自跑入口（`pnpm dev`）
 *
 * 环境变量在这里显式传给链式接口：库产物不再依赖构建期环境变量，
 * 宿主改了 `.env` 想生效时应该用自己的 `main.js` 调 `createAdminApp`
 */
import { createAdminApp } from "./frame";

createAdminApp()
  .router({ history: import.meta.env.VITE_ROUTER_HISTORY || "hash" })
  .ui({
    hideHome: import.meta.env.VITE_HIDE_HOME === "true",
    hideI18n: import.meta.env.VITE_HIDE_I18N === "true",
    hideSetting: import.meta.env.VITE_HIDE_SETTING === "true"
  })
  // 框架自跑时读取 public/platform-config.json，与宿主默认行为不同
  .platformSource("/platform-config.json")
  .mount("#app")
  .catch(error => {
    console.error("[wending-pure-admin] 启动失败", error);
  });
