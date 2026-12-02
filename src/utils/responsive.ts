// 响应式storage
import type { App } from "vue";
import Storage from "responsive-storage";
import { getRouterArrays } from "@/layout/types";
import { responsiveStorageNameSpace } from "@/config";
import { getRuntimeConfig } from "@/config/runtime";

export const injectResponsiveStorage = (app: App, config: PlatformConfigs) => {
  const nameSpace = responsiveStorageNameSpace();
  const configObj = Object.assign(
    {
      /**
       * 国际化
       *
       * 默认值必须取宿主 `.i18n({ locale })`，不能取平台配置的 `Locale`：
       * 本函数早于 `setupI18n()` 执行，写进 storage 的值会被后者当成
       * 「用户已选语言」读走，平台配置的默认值会把宿主配置顶掉
       */
      locale: Storage.getData("locale", nameSpace) ?? {
        locale: getRuntimeConfig().i18n.locale
      },
      // layout模式以及主题
      layout: Storage.getData("layout", nameSpace) ?? {
        layout: config.Layout ?? "vertical",
        theme: config.Theme ?? "light",
        darkMode: config.DarkMode ?? false,
        sidebarStatus: config.SidebarStatus ?? true,
        epThemeColor: config.EpThemeColor ?? "#409EFF",
        themeColor: config.Theme ?? "light", // 主题色（对应系统配置中的主题色，与theme不同的是它不会受到浅色、深色主题模式切换的影响，只会在手动点击主题色时改变）
        themeMode: config.ThemeMode ?? "light" // 主题模式（浅色：light、深色：dark、自动：system）
      },
      // 系统配置-界面显示
      configure: Storage.getData("configure", nameSpace) ?? {
        grey: config.Grey ?? false,
        weak: config.Weak ?? false,
        hideTabs: config.HideTabs ?? false,
        hideFooter: config.HideFooter ?? true,
        showLogo: config.ShowLogo ?? true,
        watermark: config.Watermark ?? false,
        watermarkText: config.WatermarkText ?? "",
        tagsStyle: config.TagsStyle ?? "chrome",
        multiTagsCache: config.MultiTagsCache ?? false,
        stretch: config.Stretch ?? false
      }
    },
    config.MultiTagsCache
      ? {
          // 默认显示顶级菜单tag
          tags: Storage.getData("tags", nameSpace) ?? getRouterArrays()
        }
      : {}
  );

  app.use(Storage, { nameSpace, memory: configObj });
};
