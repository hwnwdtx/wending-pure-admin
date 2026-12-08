/**
 * 依赖模式的类型定义
 *
 * 分三层：
 * 1. 对外契约（随 `wending-pure-admin.d.ts` 分发）：`AdminInstance`、`RuntimeOptions`、`PlatformSource`
 * 2. 启动时写入运行时容器的配置子集：`RuntimeConfigInput`
 * 3. 只在框架内部流转的聚合状态：`AdminState`、`RegisteredPlugin`、`RouterGuards`
 *
 * 本文件只放类型，不放实现，避免被业务代码意外引用。
 */
import type { App, Component, Directive, Plugin } from "vue";
import type {
  NavigationGuard,
  NavigationHookAfter,
  RouteRecordRaw,
  Router
} from "vue-router";
import type { I18n } from "vue-i18n";
import type { Pinia } from "pinia";

/** 平台配置的远程加载方式 */
export type PlatformSource =
  /** 不加载远程配置文件，只使用内置默认值与 `platform` 覆盖值 */
  | false
  /** 请求地址，如 `"/platform-config.json"` */
  | string
  | {
      /** 请求地址 */
      url: string;
      /** 请求失败是否中断启动。默认 `false`：只告警，用已有配置继续跑 */
      required?: boolean;
      /** 超时毫秒数，默认 10000 */
      timeout?: number;
    };

/** 运行时配置的完整结构（由 `src/config/runtime.ts` 维护），此处仅作类型来源 */
export interface RuntimeOptions {
  /** 静态资源前缀（请求平台配置时使用），默认 `"/"` */
  publicPath: string;
  /** 平台配置来源，默认 `false`（不加载） */
  platformSource: PlatformSource;
  /** 平台配置覆盖值 */
  platform: Partial<PlatformConfigs>;
  router: {
    /** 路由模式，支持 `"hash"` / `"h5"` / `"h5,/admin"`，默认 `"hash"` */
    history: string;
    /** 免登录白名单，默认 `["/login"]` */
    whiteList: string[];
    /** 是否启用内置鉴权守卫，默认 `true` */
    authGuard: boolean;
  };
  http: {
    /** 接口前缀，默认 `"/api"` */
    baseURL: string;
    /** 超时毫秒数，默认 10000 */
    timeout: number;
    /** 追加的默认请求头 */
    headers: Record<string, string>;
    /** 免 token 的 url 后缀白名单，默认 `["/refresh-token", "/login"]` */
    tokenWhiteList: string[];
  };
  i18n: {
    /** 默认语言，默认 `"zh"` */
    locale: string;
    /** 兜底语言，默认 `"en"` */
    fallbackLocale: string;
    /** 宿主追加的语言包，深合并到内置语言包 */
    messages: Record<string, Record<string, any>>;
  };
  ui: {
    /** 首页是否出现在菜单与标签栏，默认 `false` */
    hideHome: boolean;
    /** 是否隐藏顶栏的国际化按钮，默认 `false`（显示） */
    hideI18n: boolean;
    /** 是否隐藏顶栏的设置按钮，默认 `false`（显示） */
    hideSetting: boolean;
    /**
     * 站点 logo 地址，支持任意 URL 或 data URI
     *
     * 默认空串，回落到 `"/logo.svg"` —— 该文件不随库产物分发，由宿主 `public/` 提供
     */
    logo: string;
    /**
     * 首页插画地址，支持任意 URL 或 data URI
     *
     * 默认空串表示使用框架内置插画；内置插画是独立 chunk，
     * 一旦设置此项就不会被下载
     */
    illustration: string;
  };
  features: {
    /** @vueuse/motion 动画指令，默认 `true` */
    motion: boolean;
    /** vue-tippy 提示插件，默认 `true` */
    tippy: boolean;
    /** 框架内置自定义指令，默认 `true` */
    directives: boolean;
  };
}

/**
 * `mount()` 时整体写入运行时配置容器的字段
 *
 * 全部必填：`AdminApp` 初始化时就填好了默认值，未传的方法不改变这里的值。
 */
export interface RuntimeConfigInput {
  publicPath: string;
  platformSource: PlatformSource;
  platform: Partial<PlatformConfigs>;
  router: Partial<RuntimeOptions["router"]>;
  http: Partial<RuntimeOptions["http"]>;
  i18n: Partial<RuntimeOptions["i18n"]>;
  ui: Partial<RuntimeOptions["ui"]>;
  features: Partial<RuntimeOptions["features"]>;
}

/** 宿主插件及其注册参数，`mount()` 时按顺序 `app.use(plugin, ...options)` */
export interface RegisteredPlugin {
  plugin: Plugin;
  options: any[];
}

/** 宿主追加的导航守卫，在内置守卫之后执行 */
export interface RouterGuards {
  beforeEach: NavigationGuard[];
  afterEach: NavigationHookAfter[];
}

/** `AdminApp` 内部累积的完整启动状态，`mount()` 时消费 */
export interface AdminState extends RuntimeConfigInput {
  /** 宿主静态路由，与框架内置路由模块合并 */
  routes: RouteRecordRaw[];
  /** 全局组件，同名覆盖框架内置组件 */
  components: Record<string, Component>;
  /** 全局指令，同名覆盖框架内置指令 */
  directives: Record<string, Directive>;
  /** 追加的 Vue 插件，在内置插件之后注册 */
  plugins: RegisteredPlugin[];
  /** 追加的全局属性，挂到 `app.config.globalProperties` */
  globalProperties: Record<string, any>;
  /** 框架清单之外额外注册的 element-plus 组件与插件 */
  elementPlus: { components: Component[]; plugins: any[] };
  guards: RouterGuards;
  hooks: {
    /** 平台配置合并完成、挂载之前 */
    beforeMount?: (ctx: AdminInstance) => void | Promise<void>;
    /** 挂载完成 */
    mounted?: (ctx: AdminInstance) => void;
    /** 远程配置加载失败（`platformSource` 为 `false` 时不触发） */
    onPlatformError?: (error: unknown) => void;
  };
}

/** `mount()` 的返回值 */
export interface AdminInstance {
  app: App;
  router: Router;
  pinia: Pinia;
  i18n: I18n;
  /** 三层合并后的最终配置 */
  config: PlatformConfigs;
  /** 卸载应用 */
  unmount(): void;
}
