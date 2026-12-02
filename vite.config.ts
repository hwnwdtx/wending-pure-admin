import { getPluginsList } from "./build/plugins";
import { include, exclude } from "./build/optimize";
import { type UserConfigExport, type ConfigEnv, loadEnv } from "vite";
import { peerDependencies } from "./package.json";
import { root, alias, wrapperEnv, pathResolve } from "./build/utils";

/**
 * 运行时依赖清单，external 的唯一数据源
 * 取 peerDependencies 而非 dependencies：peer 由使用方提供且只保留一份实例，
 * 正是 external 想要的语义；新增外部依赖只写 peerDependencies 一处
 */
const runtimeDeps = Object.keys(peerDependencies);

export default async ({
  mode,
  command
}: ConfigEnv): Promise<UserConfigExport> => {
  const { VITE_CDN, VITE_PORT, VITE_COMPRESSION, VITE_PUBLIC_PATH } =
    wrapperEnv(loadEnv(mode, root));
  return {
    /**
     * 构建期用相对 base，dev 用 env 里的 `VITE_PUBLIC_PATH`。
     *
     * 库产物里的图片等静态资源会以相对路径写进 js / css。base 取 `/` 时 vite 写成 `/static/xxx.png`，
     * 宿主打包器把它当 public 文件直接放过，线上 404。改成相对后是 `./static/xxx.png`，
     * 相对引用方自身位置解析，宿主会正常处理并改写成自己的资源路径。
     */
    base: command === "build" ? "./" : VITE_PUBLIC_PATH,
    root,
    // dev 下保留 public：框架自跑（pnpm dev）要靠它取 platform-config.json / logo.svg
    // 库构建不复制 public：宿主工程自带 public，库产物只放编译结果
    publicDir: command === "serve" ? "public" : false,
    resolve: {
      alias
    },
    // 仅影响 `pnpm dev`（框架自身开发调试），不参与产物构建
    server: {
      // 端口号
      port: VITE_PORT,
      host: "0.0.0.0",
      // 预热文件以提前转换和缓存结果，降低启动期间的初始页面加载时长并防止转换瀑布
      warmup: {
        clientFiles: ["./index.html", "./src/**/*.{vue,ts}"]
      }
    },
    // 库构建只保留编译必需的插件，开发期专属插件（代码定位 / mock / router 警告）按 command 关闭
    plugins: await getPluginsList(
      VITE_CDN,
      VITE_COMPRESSION,
      command === "serve"
    ),
    // https://cn.vitejs.dev/config/dep-optimization-options.html#dep-optimization-options
    optimizeDeps: {
      include,
      exclude
    },
    build: {
      // https://cn.vitejs.dev/guide/build.html#browser-compatibility
      // 库产物会被使用方再编译一次，这里不必降级：实测 target 降到 es2015 会多出 6 个 helper、js 大 73KB
      target: "es2020",
      // 发布产物不带 sourcemap：map 体积约为 js 的 1.8 倍，占整包近一半
      // 排查产物问题时临时改为 true 即可
      sourcemap: false,
      // 以依赖模式打包：只编译源码，第三方依赖交由使用方编译
      // 主入口产出名由 output.entryFileNames 决定；`vite` 预设入口由 tsc 单独编译（见 build/post-build.mjs）
      lib: {
        entry: [pathResolve("src/frame.ts", import.meta.url)],
        // 仅 umd/iife 格式使用，当前只出 es，保留合法标识符即可
        name: "WendingPureAdmin",
        // js 与 css 产物名都由此派生为 wending-pure-admin.*，
        // 实际 js 名由下方 output.entryFileNames 决定，两处保持一致
        fileName: "wending-pure-admin",
        formats: ["es"]
      },
      rolldownOptions: {
        /**
         * 👇 external 的边界 = 「源码 / 依赖」的分界线
         * 清单直接读 package.json 的 peerDependencies：
         * - 依赖全部 external，产物保留裸导入，由使用方预构建，版本可被 overrides 覆盖
         * - 以 `.css` 结尾的样式文件一律内联：使用方漏引会导致整站无样式，代价太高
         * - 例外：`element-plus/es/components/x/style/css` 是 js 模块 id（不以 .css 结尾），
         *   会被前缀匹配 external，从而由宿主打包器解析成一堆 css —— 框架因此不必内联全量
         *   element-plus 样式，宿主配 ElementPlusResolver 也不会重复（同一模块 id 去重）
         * - 子路径（如 element-plus/es/locale/lang/zh-cn、@iconify/vue/dist/offline）按前缀匹配
         */
        external: (id: string) => {
          // 样式（含 .css 结尾的包名，如 animate.css）一律内联
          if (id.endsWith(".css")) return false;
          // 相对路径、绝对路径、虚拟模块不是依赖
          if (id.startsWith(".") || id.startsWith("/") || id.startsWith("\0")) {
            return false;
          }
          return runtimeDeps.some(
            name => id === name || id.startsWith(`${name}/`)
          );
        },
        output: {
          // 👇 主入口单文件 + 页面独立 chunk
          // 关掉 inlineDynamicImports，路由里的 `() => import()` 才会保留为真实动态导入，
          // views 下的页面被拆成独立 chunk，宿主首屏不必带上它们
          // 入口产物与包名同名，方便在宿主 devtools 里辨认
          entryFileNames: "wending-pure-admin.js",
          chunkFileNames: "chunks/[name]-[hash].js",
          // 其余静态资源分类打包；CSS 单独固定在产物根目录且不带 hash，
          // 否则 package.json 的 exports 无法稳定指向
          assetFileNames: (assetInfo: Record<string, any>) => {
            const names: string[] = [
              ...(assetInfo.names || []),
              ...(assetInfo.name ? [assetInfo.name] : [])
            ];
            if (names.some(n => String(n).endsWith(".css"))) {
              return "[name].css";
            }
            // 字体不带 hash：宿主打包时会再算一次自己的 hash，两边都带会变成 `x-abc123-def456.woff2`
            // 这种双重哈希。字体文件名本来就互不冲突，版本由包版本保证
            if (names.some(n => /\.(woff2?|ttf|otf|eot)$/i.test(String(n)))) {
              return "static/[ext]/[name].[ext]";
            }
            return "static/[ext]/[name]-[hash].[ext]";
          }
        },
        checks: {
          pluginTimings: false,
          toleratedTransform: false
        }
      }
    },
    define: {
      // vue-i18n 生产模式去掉 devtools 探针
      __INTLIFY_PROD_DEVTOOLS__: false
    }
  };
};
