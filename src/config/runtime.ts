/**
 * 运行时配置容器
 *
 * 为什么需要它：ES 模块的顶层代码在 `createAdminApp().mount()` 之前就已执行完毕，
 * 所以任何写在模块顶层的 `const { VITE_XXX } = import.meta.env` 都拿不到宿主传参。
 * 宿主配置统一存进这里，各处改为「用到时再读」，配置才真正生效。
 *
 * 使用约定：**不允许在模块顶层调用 `getRuntimeConfig()` 取值**，
 * 一律在函数体、`setup()` 或钩子内取值，否则会拿到初始化前的默认值。
 */
import type { RuntimeConfigInput, RuntimeOptions } from "@/types/admin";

/** 内置默认值：零配置接入时的行为 */
const DEFAULT_RUNTIME_CONFIG: RuntimeOptions = {
  publicPath: "/",
  platformSource: false,
  platform: {},
  router: {
    history: "hash",
    whiteList: ["/login"],
    authGuard: true
  },
  http: {
    baseURL: "/api",
    timeout: 10000,
    headers: {},
    tokenWhiteList: ["/refresh-token", "/login"]
  },
  i18n: {
    locale: "zh",
    fallbackLocale: "en",
    messages: {}
  },
  ui: {
    hideHome: false,
    hideI18n: false,
    hideSetting: false,
    logo: "",
    illustration: ""
  },
  features: {
    motion: true,
    tippy: true,
    directives: true
  }
};

/** 浅拷贝默认值，避免宿主改动污染常量 */
function cloneDefault(): RuntimeOptions {
  return {
    ...DEFAULT_RUNTIME_CONFIG,
    platform: { ...DEFAULT_RUNTIME_CONFIG.platform },
    router: {
      ...DEFAULT_RUNTIME_CONFIG.router,
      whiteList: [...DEFAULT_RUNTIME_CONFIG.router.whiteList]
    },
    http: {
      ...DEFAULT_RUNTIME_CONFIG.http,
      headers: { ...DEFAULT_RUNTIME_CONFIG.http.headers },
      tokenWhiteList: [...DEFAULT_RUNTIME_CONFIG.http.tokenWhiteList]
    },
    i18n: {
      ...DEFAULT_RUNTIME_CONFIG.i18n,
      messages: { ...DEFAULT_RUNTIME_CONFIG.i18n.messages }
    },
    ui: { ...DEFAULT_RUNTIME_CONFIG.ui },
    features: { ...DEFAULT_RUNTIME_CONFIG.features }
  };
}

let current: RuntimeOptions = cloneDefault();

/**
 * 写入运行时配置，未传的字段回落默认值
 * @param options `AdminApp` 在 `mount()` 时组装的配置子集
 */
export function setRuntimeConfig(options: RuntimeConfigInput): RuntimeOptions {
  current = {
    publicPath: options.publicPath ?? DEFAULT_RUNTIME_CONFIG.publicPath,
    platformSource:
      options.platformSource ?? DEFAULT_RUNTIME_CONFIG.platformSource,
    platform: { ...options.platform },
    router: { ...DEFAULT_RUNTIME_CONFIG.router, ...options.router },
    http: {
      ...DEFAULT_RUNTIME_CONFIG.http,
      ...options.http,
      headers: {
        ...DEFAULT_RUNTIME_CONFIG.http.headers,
        ...options.http?.headers
      },
      tokenWhiteList:
        options.http?.tokenWhiteList ??
        DEFAULT_RUNTIME_CONFIG.http.tokenWhiteList
    },
    i18n: { ...DEFAULT_RUNTIME_CONFIG.i18n, ...options.i18n },
    ui: { ...DEFAULT_RUNTIME_CONFIG.ui, ...options.ui },
    features: { ...DEFAULT_RUNTIME_CONFIG.features, ...options.features }
  };
  return current;
}

/** 读取运行时配置。只能在函数体内调用 */
export function getRuntimeConfig(): RuntimeOptions {
  return current;
}

/** 重置为内置默认值（测试或重新启动时用） */
export function resetRuntimeConfig(): RuntimeOptions {
  current = cloneDefault();
  return current;
}
