/**
 * 链式接入的唯一入口
 *
 * 形状对齐 Vue 3 的 `App`（它本身就是链式的）：
 * `use` / `component` / `directive` / `mount` 同名同义，
 * 配置类方法（`http` / `router` / `i18n` / `ui` / `features`）是框架自己的扩展。
 *
 * 核心语义：**收集式**。所有方法只写 `this.state`，直到 `mount()` 才一次性
 * 组装成启动状态并执行初始化。这样宿主怎么排列链式顺序都不影响正确性 ——
 * `platform` 必须先于 `router` 创建这类依赖，由框架自己保证。
 *
 * @example
 * ```js
 * await createAdminApp()
 *   .http({ baseURL: "/api" })
 *   .router({ history: "h5" })
 *   .mount("#app");
 * ```
 */
import type { Component, Directive, Plugin } from "vue";
import type {
  NavigationGuard,
  NavigationHookAfter,
  RouteRecordRaw
} from "vue-router";
import type {
  AdminInstance,
  AdminState,
  PlatformSource,
  RuntimeOptions
} from "@/types/admin";
import { http as httpInstance } from "@/utils/http";
import { runStartup } from "./mount";

/** 内置默认值之外的空状态，`mount()` 时由 `setRuntimeConfig` 回落默认值 */
function createState(): AdminState {
  return {
    publicPath: "/",
    platformSource: false,
    platform: {},
    router: {},
    http: {},
    i18n: { messages: {} },
    ui: {},
    features: {},
    routes: [],
    components: {},
    directives: {},
    plugins: [],
    globalProperties: {},
    elementPlus: { components: [], plugins: [] },
    guards: { beforeEach: [], afterEach: [] },
    hooks: {}
  };
}

export class AdminApp {
  /** 累积的启动状态 */
  private state: AdminState = createState();

  /** 挂载完成后的实例，`null` 表示尚未启动 */
  private instance: AdminInstance | null = null;

  /** 启动中标记，防止并发重复 `mount()` */
  private starting = false;

  /** 已卸载标记：单例无法重建，卸载后不允许再挂载 */
  private disposed = false;

  /**
   * `mount()` 之后仍被调用时给一次告警并忽略
   *
   * 只有 `http` 与 `beforeEach` / `afterEach` 支持后置，它们不走这个判断。
   */
  private frozen(name: string): boolean {
    if (!this.instance) return false;
    console.warn(
      `[wending-pure-admin] ${name}() 在 mount() 之后调用不会生效，已忽略`
    );
    return true;
  }

  /** 静态资源前缀（请求平台配置时使用），默认 `"/"` */
  public publicPath(value: string): this {
    if (this.frozen("publicPath")) return this;
    this.state.publicPath = value;
    return this;
  }

  /**
   * 平台配置来源。默认不加载远程配置
   *
   * 传字符串或对象时才发起请求，此时 **JSON 的优先级高于 `platform()`**
   */
  public platformSource(value: PlatformSource): this {
    if (this.frozen("platformSource")) return this;
    this.state.platformSource = value;
    return this;
  }

  /** 平台配置覆盖值，字段名沿用 `PlatformConfigs` 的 PascalCase */
  public platform(patch: Partial<PlatformConfigs>): this {
    if (this.frozen("platform")) return this;
    Object.assign(this.state.platform, patch);
    return this;
  }

  /** 路由：`history` / `whiteList` / `authGuard` */
  public router(patch: Partial<RuntimeOptions["router"]>): this {
    if (this.frozen("router")) return this;
    Object.assign(this.state.router, patch);
    return this;
  }

  /**
   * 请求实例：`baseURL` / `timeout` / `headers` / `tokenWhiteList`
   *
   * **唯一允许在 `mount()` 之后调用的配置方法**：`http.setup()` 本身是逐字段
   * 增量写入，挂载后修改会立即作用于后续请求。
   */
  public http(patch: Partial<RuntimeOptions["http"]>): this {
    Object.assign(this.state.http, patch);
    if (this.instance) httpInstance.setup(patch);
    return this;
  }

  /**
   * i18n：`locale` / `fallbackLocale` / `messages`
   *
   * `messages` 按语言做一层深合并，可以多次追加而不整体替换。
   */
  public i18n(patch: Partial<RuntimeOptions["i18n"]>): this {
    if (this.frozen("i18n")) return this;
    const { messages, ...rest } = patch;
    Object.assign(this.state.i18n, rest);
    if (messages) {
      for (const locale of Object.keys(messages)) {
        this.state.i18n.messages[locale] = Object.assign(
          {},
          this.state.i18n.messages[locale],
          messages[locale]
        );
      }
    }
    return this;
  }

  /** 布局开关：`hideHome` 首页入口、`hideI18n` 国际化按钮、`hideSetting` 设置按钮 */
  public ui(patch: Partial<RuntimeOptions["ui"]>): this {
    if (this.frozen("ui")) return this;
    Object.assign(this.state.ui, patch);
    return this;
  }

  /** 内置特性开关：`motion` / `tippy` / `directives` */
  public features(patch: Partial<RuntimeOptions["features"]>): this {
    if (this.frozen("features")) return this;
    Object.assign(this.state.features, patch);
    return this;
  }

  /** 宿主静态路由，与框架内置路由模块合并 */
  public routes(value: RouteRecordRaw[]): this {
    if (this.frozen("routes")) return this;
    this.state.routes.push(...value);
    return this;
  }

  /** 注册 Vue 插件，在内置插件之后执行（便于覆盖框架行为） */
  public use(plugin: Plugin, ...options: any[]): this {
    if (this.frozen("use")) return this;
    this.state.plugins.push({ plugin, options });
    return this;
  }

  /** 注册全局组件，同名覆盖框架内置组件 */
  public component(name: string, value: Component): this {
    if (this.frozen("component")) return this;
    this.state.components[name] = value;
    return this;
  }

  /** 注册全局指令，同名覆盖框架内置指令 */
  public directive(name: string, value: Directive): this {
    if (this.frozen("directive")) return this;
    this.state.directives[name] = value;
    return this;
  }

  /** 追加全局属性，挂到 `app.config.globalProperties` */
  public globalProperties(value: Record<string, any>): this {
    if (this.frozen("globalProperties")) return this;
    Object.assign(this.state.globalProperties, value);
    return this;
  }

  /** 框架清单之外额外注册的 element-plus 组件与插件 */
  public elementPlus(extra: {
    components?: Component[];
    plugins?: any[];
  }): this {
    if (this.frozen("elementPlus")) return this;
    if (extra.components)
      this.state.elementPlus.components.push(...extra.components);
    if (extra.plugins) this.state.elementPlus.plugins.push(...extra.plugins);
    return this;
  }

  /**
   * 追加前置守卫，在内置鉴权守卫之后执行
   *
   * 允许在 `mount()` 之后调用，直接转发到已创建的 router。
   */
  public beforeEach(guard: NavigationGuard): this {
    if (this.instance) {
      this.instance.router.beforeEach(guard);
      return this;
    }
    this.state.guards.beforeEach.push(guard);
    return this;
  }

  /** 追加后置守卫，在内置 afterEach 之后执行；同样支持后置调用 */
  public afterEach(hook: NavigationHookAfter): this {
    if (this.instance) {
      this.instance.router.afterEach(hook);
      return this;
    }
    this.state.guards.afterEach.push(hook);
    return this;
  }

  /** 平台配置合并完成、挂载之前；可用于改 app、注册组件 */
  public beforeMount(fn: (ctx: AdminInstance) => void | Promise<void>): this {
    if (this.frozen("beforeMount")) return this;
    this.state.hooks.beforeMount = fn;
    return this;
  }

  /** 挂载完成 */
  public mounted(fn: (ctx: AdminInstance) => void): this {
    if (this.frozen("mounted")) return this;
    this.state.hooks.mounted = fn;
    return this;
  }

  /** 远程配置加载失败（`platformSource()` 未设置时不触发） */
  public onPlatformError(fn: (error: unknown) => void): this {
    if (this.frozen("onPlatformError")) return this;
    this.state.hooks.onPlatformError = fn;
    return this;
  }

  /**
   * 启动并挂载
   *
   * 链上唯一的异步点：需要 `await router.isReady()` 与远程平台配置。
   *
   * @param target 挂载点，默认 `"#app"`
   */
  public async mount(
    target: string | Element = "#app"
  ): Promise<AdminInstance> {
    if (this.disposed) {
      throw new Error(
        "[wending-pure-admin] 该 AdminApp 已卸载，不能再次 mount()：http / pinia / i18n 是模块级单例，无法重建"
      );
    }
    if (this.instance) {
      throw new Error(
        "[wending-pure-admin] 该 AdminApp 已启动，不允许重复 mount()"
      );
    }
    if (this.starting) {
      throw new Error("[wending-pure-admin] 正在启动中，请勿重复调用 mount()");
    }

    this.starting = true;
    try {
      const instance = await runStartup(this.state, target);
      this.instance = instance;
      // 包一层：卸载后同步复位内部标记，让二次 mount 报出准确原因
      const unmount = instance.unmount.bind(instance);
      instance.unmount = () => {
        unmount();
        this.instance = null;
        this.disposed = true;
      };
      return instance;
    } finally {
      this.starting = false;
    }
  }
}

/** 创建应用实例。默认零配置可用 */
export function createAdminApp(): AdminApp {
  return new AdminApp();
}
