import vue from "@vitejs/plugin-vue";
import { pathResolve } from "./utils";
import { viteBuildInfo } from "./info";
import svgLoader from "vite-svg-loader";
import Icons from "unplugin-icons/vite";
import type { PluginOption } from "vite";
import vueJsx from "@vitejs/plugin-vue-jsx";
import tailwindcss from "@tailwindcss/vite";
import { configCompressPlugin } from "./compress";
import removeNoMatch from "vite-plugin-router-warn";
import { visualizer } from "rollup-plugin-visualizer";
import VueI18nPlugin from "@intlify/unplugin-vue-i18n/vite";
import { codeInspectorPlugin } from "code-inspector-plugin";
import { vitePluginFakeServer } from "vite-plugin-fake-server";

export async function getPluginsList(
  VITE_CDN: boolean,
  VITE_COMPRESSION: ViteCompression,
  /** 是否为 dev server（`vite` / `vite serve`）。库构建时关闭开发期专属插件 */
  isServe = true
): Promise<PluginOption[]> {
  const lifecycle = process.env.npm_lifecycle_event;
  return [
    tailwindcss(),
    vue({
      template: {
        compilerOptions: {
          isCustomElement: tag => tag === "deep-chat"
        }
      }
    }),
    // jsx、tsx语法支持
    vueJsx(),
    VueI18nPlugin({
      include: [pathResolve("../locales/**")]
    }),
    /**
     * 开发期专属：在页面上按住组合键时，鼠标在页面移动即会在 DOM 上出现遮罩层并显示相关信息，
     * 点击一下将自动打开 IDE 并将光标定位到元素对应的代码位置
     * Mac 默认组合键 Option + Shift / Windows 默认组合键 Alt + Shift
     * 更多用法看 https://inspector.fe-dev.cn/guide/start.html
     *
     * escapeTags：不给「根节点是 fragment / text / teleport」的组件注入 `data-insp-path`。
     * 插件默认往模板里所有非内置标签注入该属性，这类组件无法把非 props 属性继承到根节点，
     * Vue 会在控制台打 `Extraneous non-props attributes (data-insp-path) ...` —— 只在 dev 出现，
     * 构建产物没有该属性，但会刷屏。列进来的三个都是纯容器：
     * - el-config-provider：只渲染默认插槽，根是 fragment
     * - ReDialog：模板根是 `v-for` 的 el-dialog，运行时是 fragment
     * - LayFrame：模板两个根节点（template v-for + div）
     * 点选容器本身没有定位价值，内层元素照常可点选定位。
     * 后续新增的同类型组件（多根 / 纯 teleport 根）若又刷这条警告，往这里补标签名即可。
     */
    isServe
      ? codeInspectorPlugin({
          bundler: "vite",
          hideConsole: true,
          // 正则带走 `i`：`ReDialog` 与 `re-dialog` 两种写法都能命中
          escapeTags: [
            /^el-config-provider$/i,
            /^re-?dialog$/i,
            /^lay-?frame$/i
          ]
        })
      : null,
    viteBuildInfo(),
    /**
     * 开发期专属：移除非必要的vue-router动态路由警告 No match found for location with path
     * 非必要具体看 https://github.com/vuejs/router/issues/521 和 https://github.com/vuejs/router/issues/359
     * 该插件本身只在开发环境生效，这里再按 command 收一道，库构建完全不引入
     */
    isServe ? removeNoMatch() : null,
    // 开发期专属：mock 支持（库产物不该带 mock 中间件）
    isServe
      ? vitePluginFakeServer({
          logger: false,
          include: "mock",
          infixName: false,
          // 与 axios 的 baseURL 对齐，mock 路由才能命中 `/api/*`
          basename: "/api",
          enableProd: true
        })
      : null,
    // svg 支持：裸 `.svg` 按资源 URL 处理，需要组件时显式加 `?component`
    // 不配 defaultImport 时 vite-svg-loader 会把裸 `.svg` 一律编译成 Vue 组件，
    // 模板里 `<img src="./x.svg">` 拿到的是组件对象，最终渲染成 src="[object Object]"
    svgLoader({ defaultImport: "url" }),
    // 自动按需加载图标
    Icons({
      compiler: "vue3",
      scale: 1
    }),
    VITE_CDN ? (await import("./cdn")).cdn : null,
    configCompressPlugin(VITE_COMPRESSION),
    // 注：不再使用 removeConsole。源码里的 console 都是 error / warn 级别的排查日志，
    // 库产物删掉会让使用方定位问题更困难
    // 打包分析
    lifecycle === "report"
      ? visualizer({ open: true, brotliSize: true, filename: "report.html" })
      : (null as any)
  ];
}
