/**
 * 包入口的手写声明文件
 *
 * 只覆盖 `wending-pure-admin` 主入口的公开面（`/vite` 子路径不在范围内）。
 * 之所以手写而不生成全量 d.ts：产物有上百个模块，全量声明体积大且多数是内部模块；
 * 宿主真正会用到的只有这里列出的这些。
 *
 * 维护约定：改动 `src/app/AdminApp.ts` 的公开方法时必须同步本文件，
 * 构建脚本 `build/post-build.mjs` 会把它复制到 `dist/wending-pure-admin.d.ts`。
 */
import type { App, Component, Directive, Plugin } from "vue";
import type {
  NavigationGuard,
  NavigationHookAfter,
  RouteRecordRaw,
  Router
} from "vue-router";
import type { AxiosRequestConfig } from "axios";
import type { I18n } from "vue-i18n";
import type { Pinia } from "pinia";

/** 平台配置的远程加载方式 */
export type PlatformSource =
  | false
  | string
  | {
      url: string;
      required?: boolean;
      timeout?: number;
    };

/**
 * 平台配置，字段名沿用 PascalCase
 *
 * 带索引签名：宿主可以写内置清单之外的字段，运行时会被原样合并。
 */
export interface PlatformConfigs {
  Version?: string;
  Title?: string;
  FixedHeader?: boolean;
  HiddenSideBar?: boolean;
  MultiTagsCache?: boolean;
  KeepAlive?: boolean;
  Locale?: string;
  Layout?: string;
  Theme?: string;
  DarkMode?: boolean;
  ThemeMode?: string;
  Grey?: boolean;
  Weak?: boolean;
  HideTabs?: boolean;
  HideFooter?: boolean;
  Stretch?: boolean;
  SidebarStatus?: boolean;
  EpThemeColor?: string;
  ShowLogo?: boolean;
  Watermark?: boolean;
  TagsStyle?: string;
  MenuArrowIconNoTransition?: boolean;
  CachingAsyncRoutes?: boolean;
  TooltipEffect?: string;
  ResponsiveStorageNameSpace?: string;
  MenuSearchHistory?: number;
  MapConfigure?: Record<string, any>;
  [key: string]: any;
}

/** 运行时配置的完整结构 */
export interface RuntimeOptions {
  publicPath: string;
  platformSource: PlatformSource;
  platform: Partial<PlatformConfigs>;
  router: {
    /** `"hash"` / `"h5"` / `"h5,/admin"`，默认 `"hash"` */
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
    headers: Record<string, string>;
    /** 免 token 的 url 后缀白名单 */
    tokenWhiteList: string[];
  };
  i18n: {
    locale: string;
    fallbackLocale: string;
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
    motion: boolean;
    tippy: boolean;
    directives: boolean;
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
  /** 卸载应用。卸载后该 `AdminApp` 不能再 `mount()`（单例无法重建） */
  unmount(): void;
}

/**
 * 链式应用实例
 *
 * 所有配置方法只累积状态，`mount()` 时一次性生效 —— 调用顺序不影响正确性。
 */
export declare class AdminApp {
  /** 静态资源前缀（请求平台配置时使用），默认 `"/"` */
  publicPath(value: string): this;

  /** 平台配置来源，默认不加载远程配置；传值时其优先级高于 `platform()` */
  platformSource(value: PlatformSource): this;

  /** 平台配置覆盖值 */
  platform(patch: Partial<PlatformConfigs>): this;

  /** 路由：`history` / `whiteList` / `authGuard` */
  router(patch: Partial<RuntimeOptions["router"]>): this;

  /** 请求实例；**唯一允许在 `mount()` 之后调用**的配置方法，改动立即生效 */
  http(patch: Partial<RuntimeOptions["http"]>): this;

  /** i18n；`messages` 按语言一层深合并，可多次追加 */
  i18n(patch: Partial<RuntimeOptions["i18n"]>): this;

  /** 布局开关 */
  ui(patch: Partial<RuntimeOptions["ui"]>): this;

  /** 内置特性开关 */
  features(patch: Partial<RuntimeOptions["features"]>): this;

  /** 宿主静态路由，与框架内置路由模块合并 */
  routes(value: RouteRecordRaw[]): this;

  /** 注册 Vue 插件，在内置插件之后执行 */
  use(plugin: Plugin, ...options: any[]): this;

  /** 注册全局组件，同名覆盖框架内置组件 */
  component(name: string, value: Component): this;

  /** 注册全局指令，同名覆盖框架内置指令 */
  directive(name: string, value: Directive): this;

  /** 追加全局属性，挂到 `app.config.globalProperties` */
  globalProperties(value: Record<string, any>): this;

  /** 框架清单之外额外注册的 element-plus 组件与插件 */
  elementPlus(extra: { components?: Component[]; plugins?: any[] }): this;

  /** 追加前置守卫，在内置鉴权守卫之后执行；支持 `mount()` 之后调用 */
  beforeEach(guard: NavigationGuard): this;

  /** 追加后置守卫；支持 `mount()` 之后调用 */
  afterEach(hook: NavigationHookAfter): this;

  /** 平台配置合并完成、挂载之前 */
  beforeMount(fn: (ctx: AdminInstance) => void | Promise<void>): this;

  /** 挂载完成 */
  mounted(fn: (ctx: AdminInstance) => void): this;

  /** 远程配置加载失败 */
  onPlatformError(fn: (error: unknown) => void): this;

  /**
   * 启动并挂载
   *
   * 链上唯一的异步点，必须 `await`。重复调用、卸载后再调用都会抛错。
   */
  mount(target?: string | Element): Promise<AdminInstance>;
}

/** 创建应用实例。默认零配置可用 */
export declare function createAdminApp(): AdminApp;

interface PureHttpLike {
  setup(config: {
    baseURL?: string;
    timeout?: number;
    headers?: Record<string, string>;
    tokenWhiteList?: string[];
  }): void;
  request<T>(
    method: string,
    url: string,
    param?: AxiosRequestConfig,
    axiosConfig?: Record<string, any>
  ): Promise<T>;
  post<T, P = any>(
    url: string,
    params?: AxiosRequestConfig<P>,
    config?: Record<string, any>
  ): Promise<T>;
  get<T, P = any>(
    url: string,
    params?: AxiosRequestConfig<P>,
    config?: Record<string, any>
  ): Promise<T>;
}

/** 请求实例单例，`token` 刷新与鉴权逻辑内置 */
export declare const http: PureHttpLike;

/** 内置平台配置，宿主可读可改 */
export declare const defaultPlatformConfig: PlatformConfigs;
