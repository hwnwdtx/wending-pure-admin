// 按需引入 element-plus（该方法稳定且明确。当然也支持：https://element-plus.org/zh-CN/guide/quickstart.html#%E6%8C%89%E9%9C%80%E5%AF%BC%E5%85%A5）
import type { App, Component } from "vue";
import {
  /**
   * 仅引入框架本身用到的组件，未列出的组件按需再补，避免全量注册拖大产物
   * 导出来源：https://github.com/element-plus/element-plus/blob/dev/packages/element-plus/component.ts
   * */
  ElAvatar,
  ElBacktop,
  ElBadge,
  ElBreadcrumb,
  ElBreadcrumbItem,
  ElButton,
  ElCol,
  ElConfigProvider,
  ElDialog,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElMenu,
  ElMenuItem,
  ElPagination,
  ElPopconfirm,
  ElPopover,
  ElScrollbar,
  ElSubMenu,
  ElSwitch,
  ElTabPane,
  ElTabs,
  ElTag,
  ElText,
  ElTooltip,
  // 指令与插件
  ElLoading, // v-loading 指令
  ElInfiniteScroll, // v-infinite-scroll 指令
  ElPopoverDirective, // v-popover 指令
  ElMessage, // $message 全局属性对象 globalProperties
  ElMessageBox, // $msgbox、$alert、$confirm、$prompt 全局属性对象 globalProperties
  ElNotification // $notify 全局属性对象 globalProperties
} from "element-plus";

/**
 * 样式：与上面 `import { ... } from "element-plus"` 的清单一一对应
 *
 * 用逐组件 `style/css` 而不是全量 `element-plus/dist/index.css`：全量 344 KB，
 * 这里 36 条合计约 154 KB，差的是框架根本没注册的组件样式。每个 `style/css` 会
 * 自动带上 `base` 与自身依赖（如 dialog 带 overlay），不用担心漏基础变量。
 *
 * 这些 id 命中 `vite.config.ts` 的 external 规则（`element-plus/` 前缀），库构建后
 * 以裸导入留在产物 js 里，由宿主打包器解析 —— 所以：
 * - 宿主不做任何配置也能拿到样式，不依赖宿主的按需插件；
 * - 宿主配了 `ElementPlusResolver` 时引的是同一个模块，Vite 按文件去重，不会重复打包。
 *
 * 为什么放在这里而不是入口：样式跟着注册清单走，加组件时不用跨文件找第二处。
 * 上面加了组件，这里同一段补一行；漏掉的表现是「组件能用但没样式」。
 *
 * `ElPopoverDirective` 没有对应条目：它复用 `popover` 的样式（上面已有），
 * element-plus 也没有 `components/popover-directive` 这个目录。
 */
import "element-plus/es/components/avatar/style/css";
import "element-plus/es/components/backtop/style/css";
import "element-plus/es/components/badge/style/css";
import "element-plus/es/components/breadcrumb/style/css";
import "element-plus/es/components/breadcrumb-item/style/css";
import "element-plus/es/components/button/style/css";
import "element-plus/es/components/col/style/css";
import "element-plus/es/components/config-provider/style/css";
import "element-plus/es/components/dialog/style/css";
import "element-plus/es/components/dropdown/style/css";
import "element-plus/es/components/dropdown-item/style/css";
import "element-plus/es/components/dropdown-menu/style/css";
import "element-plus/es/components/empty/style/css";
import "element-plus/es/components/form/style/css";
import "element-plus/es/components/form-item/style/css";
import "element-plus/es/components/icon/style/css";
import "element-plus/es/components/input/style/css";
import "element-plus/es/components/input-number/style/css";
import "element-plus/es/components/menu/style/css";
import "element-plus/es/components/menu-item/style/css";
import "element-plus/es/components/pagination/style/css";
import "element-plus/es/components/popconfirm/style/css";
import "element-plus/es/components/popover/style/css";
import "element-plus/es/components/scrollbar/style/css";
import "element-plus/es/components/sub-menu/style/css";
import "element-plus/es/components/switch/style/css";
import "element-plus/es/components/tab-pane/style/css";
import "element-plus/es/components/tabs/style/css";
import "element-plus/es/components/tag/style/css";
import "element-plus/es/components/text/style/css";
import "element-plus/es/components/tooltip/style/css";
// 指令与函数式组件（ElLoading / ElMessage 等）的样式
import "element-plus/es/components/loading/style/css";
import "element-plus/es/components/infinite-scroll/style/css";
import "element-plus/es/components/message/style/css";
import "element-plus/es/components/message-box/style/css";
import "element-plus/es/components/notification/style/css";

const components = [
  ElAvatar,
  ElBacktop,
  ElBadge,
  ElBreadcrumb,
  ElBreadcrumbItem,
  ElButton,
  ElCol,
  ElConfigProvider,
  ElDialog,
  ElDropdown,
  ElDropdownItem,
  ElDropdownMenu,
  ElEmpty,
  ElForm,
  ElFormItem,
  ElIcon,
  ElInput,
  ElInputNumber,
  ElMenu,
  ElMenuItem,
  ElPagination,
  ElPopconfirm,
  ElPopover,
  ElScrollbar,
  ElSubMenu,
  ElSwitch,
  ElTabPane,
  ElTabs,
  ElTag,
  ElText,
  ElTooltip
];

const plugins = [
  ElLoading,
  ElInfiniteScroll,
  ElPopoverDirective,
  ElMessage,
  ElMessageBox,
  ElNotification
];

/** 按需引入`element-plus` */
export function useElementPlus(
  app: App,
  extra: { components?: Component[]; plugins?: any[] } = {}
) {
  // 全局注册组件
  [...components, ...(extra.components || [])].forEach(
    (component: Component) => {
      if (component?.name) app.component(component.name, component);
    }
  );
  // 全局注册插件
  [...plugins, ...(extra.plugins || [])].forEach(plugin => {
    app.use(plugin);
  });
}
