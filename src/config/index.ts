import axios from "axios";
import type { App } from "vue";
import type { PlatformSource } from "@/types/admin";

/**
 * 内置平台配置：`.platformSource()` 与 `.platform()` 都未调用时使用
 * 与 `public/platform-config.json` 保持一致，后者仅供框架自跑与宿主参考，不再是启动必需项
 */
export const defaultPlatformConfig: PlatformConfigs = {
  Version: "7.0.0",
  Title: "PureAdmin",
  FixedHeader: true,
  HiddenSideBar: false,
  MultiTagsCache: false,
  KeepAlive: true,
  Locale: "zh",
  Layout: "vertical",
  Theme: "light",
  DarkMode: false,
  ThemeMode: "light",
  Grey: false,
  Weak: false,
  HideTabs: false,
  HideFooter: false,
  Stretch: false,
  SidebarStatus: true,
  EpThemeColor: "#409EFF",
  ShowLogo: true,
  Watermark: false,
  TagsStyle: "chrome",
  MenuArrowIconNoTransition: false,
  CachingAsyncRoutes: false,
  TooltipEffect: "light",
  ResponsiveStorageNameSpace: "responsive-",
  MenuSearchHistory: 6,
  MapConfigure: {
    amapKey: "adc139d56406f3844c8f1cf1c6b65c41",
    options: {
      resizeEnable: true,
      center: [113.6401, 34.72468],
      zoom: 12
    }
  }
};

let config: PlatformConfigs = { ...defaultPlatformConfig };

const setConfig = (cfg?: unknown) => {
  config = Object.assign(config, cfg);
};

const getConfig = (key?: string): PlatformConfigs => {
  if (typeof key === "string") {
    const arr = key.split(".");
    if (arr && arr.length) {
      let data = config;
      arr.forEach(v => {
        if (data && typeof data[v] !== "undefined") {
          data = data[v];
        } else {
          data = null;
        }
      });
      return data;
    }
  }
  return config;
};

/** 解析平台配置地址：绝对地址与 `/` 开头直接使用，其余拼 `publicPath` */
function resolveUrl(url: string, publicPath: string): string {
  if (/^(https?:)?\/\//.test(url) || url.startsWith("/")) return url;
  return `${publicPath}${url}`;
}

/**
 * 解析平台配置并挂到 `app.config.globalProperties.$config`
 *
 * 优先级（高 → 低）：远程 JSON > `options.platform` > 内置默认值
 * 远程配置加载失败默认不中断启动，用已有配置继续跑
 */
export async function getPlatformConfig(
  app: App,
  options: {
    platform?: Partial<PlatformConfigs>;
    platformSource?: PlatformSource;
    publicPath?: string;
    onError?: (error: unknown) => void;
  } = {}
): Promise<PlatformConfigs> {
  const {
    platform = {},
    platformSource = false,
    publicPath = "/",
    onError
  } = options;

  const merged: PlatformConfigs = Object.assign(
    {},
    defaultPlatformConfig,
    platform
  );

  if (platformSource !== false) {
    const url =
      typeof platformSource === "string" ? platformSource : platformSource.url;
    const timeout =
      typeof platformSource === "object"
        ? (platformSource.timeout ?? 10000)
        : 10000;
    const required =
      typeof platformSource === "object" ? !!platformSource.required : false;

    try {
      const { data } = await axios({
        method: "get",
        url: resolveUrl(url, publicPath),
        timeout
      });
      if (data && typeof data === "object") {
        // 远程配置优先级最高
        Object.assign(merged, data);
      }
    } catch (error) {
      if (required) throw error;
      console.warn(
        `[pure-admin] 平台配置加载失败，已回退到内置默认值：${resolveUrl(url, publicPath)}`,
        error
      );
      onError?.(error);
    }
  }

  setConfig(merged);
  app.config.globalProperties.$config = getConfig();
  return merged;
}

/** 本地响应式存储的命名空间 */
const responsiveStorageNameSpace = () => getConfig().ResponsiveStorageNameSpace;

export { getConfig, setConfig, responsiveStorageNameSpace };
