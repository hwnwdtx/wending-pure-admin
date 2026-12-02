/**
 * 启动流程
 *
 * 从原 `src/frame.ts` 平移而来，入参由「宿主传入的整包配置」改为
 * 「`AdminApp` 累积出的启动状态」。除入参来源外，步骤与顺序保持不变。
 *
 * 顺序上有两处硬依赖，改动时注意：
 * 1. `getPlatformConfig()` 必须先于 `instanceRouter()` —— 路由、布局都要读合并后的配置
 * 2. `http.setup()` 必须早于任何请求发出，因此放在最前面
 */
import { createApp, type Directive } from "vue";
import { MotionPlugin } from "@vueuse/motion";
import VueTippy from "vue-tippy";

import App from "@/App.vue";
import { instanceRouter } from "@/router";
import { setupStore, store } from "@/store";
import { useI18n, setupI18n, i18n } from "@/plugins/i18n";
import { getPlatformConfig } from "@/config";
import { setRuntimeConfig, getRuntimeConfig } from "@/config/runtime";
import { useElementPlus } from "@/plugins/elementPlus";
import { injectResponsiveStorage } from "@/utils/responsive";
import { http } from "@/utils/http";
import type { AdminInstance, AdminState } from "@/types/admin";

import * as directives from "@/directives";
import {
  IconifyIconOffline,
  IconifyIconOnline,
  FontIcon
} from "@/components/ReIcon";
import { Auth } from "@/components/ReAuth";
import { Perms } from "@/components/RePerms";

/**
 * 按累积状态完成初始化并挂载
 *
 * @param state `AdminApp` 收集到的启动状态
 * @param target 挂载点
 */
export async function runStartup(
  state: AdminState,
  target: string | Element
): Promise<AdminInstance> {
  // ① 先写运行时配置：后续所有模块读到的都是宿主值，
  //    这也是全工程不再依赖 import.meta.env 的原因
  setRuntimeConfig(state);
  const runtime = getRuntimeConfig();

  // ② 请求实例：baseURL 等不能在 Axios.create 时传，此处覆盖
  http.setup({
    baseURL: runtime.http.baseURL,
    timeout: runtime.http.timeout,
    headers: runtime.http.headers,
    tokenWhiteList: runtime.http.tokenWhiteList
  });

  const app = createApp(App);

  // ③ 自定义指令：内置在前，宿主在后（同名覆盖）
  if (runtime.features.directives) {
    Object.keys(directives).forEach(key => {
      app.directive(key, (directives as { [key: string]: Directive })[key]);
    });
  }
  Object.keys(state.directives).forEach(key => {
    app.directive(key, state.directives[key]);
  });

  // ④ 全局组件：内置在前，宿主在后（同名覆盖）
  app.component("IconifyIconOffline", IconifyIconOffline);
  app.component("IconifyIconOnline", IconifyIconOnline);
  app.component("FontIcon", FontIcon);
  app.component("Auth", Auth);
  app.component("Perms", Perms);
  Object.keys(state.components).forEach(key => {
    app.component(key, state.components[key]);
  });

  // ⑤ 宿主全局属性
  Object.assign(app.config.globalProperties, state.globalProperties);

  // ⑥ 平台配置（可能触发远程请求，失败默认不中断）
  const platformConfig = await getPlatformConfig(app, {
    platform: runtime.platform,
    platformSource: runtime.platformSource,
    publicPath: runtime.publicPath,
    onError: state.hooks.onPlatformError
  });

  setupStore(app);

  /**
   * ⑦ i18n 必须先于路由就绪
   *
   * `router.isReady()` 会跑完首次导航并执行守卫，守卫里用 `transformI18n()`
   * 写 `document.title`。放到 isReady 之后，首屏标题就固定成默认语言，
   * 之后再也不会被纠正。
   */
  setupI18n(runtime.i18n);
  useI18n(app);

  const router = instanceRouter(state.routes, state.guards);
  app.use(router);
  await router.isReady();

  injectResponsiveStorage(app, platformConfig);

  // ⑧ 内置插件
  if (runtime.features.tippy) app.use(VueTippy);
  if (runtime.features.motion) app.use(MotionPlugin);
  useElementPlus(app, state.elementPlus);

  // ⑨ 宿主插件最后注册，便于覆盖框架行为
  state.plugins.forEach(({ plugin, options }) => app.use(plugin, ...options));

  const instance: AdminInstance = {
    app,
    router,
    pinia: store,
    i18n,
    config: platformConfig,
    unmount: () => app.unmount()
  };

  await state.hooks.beforeMount?.(instance);

  app.mount(target as string | Element);

  state.hooks.mounted?.(instance);

  return instance;
}
