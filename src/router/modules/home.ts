import { $t } from "@/plugins/i18n";
import { home } from "@/router/enums";
const Layout = () => import("@/layout/index.vue");

/**
 * `showLink` 固定为 `true`，是否隐藏由 `instanceRouter` 按宿主配置
 * `.ui({ hideHome })` 统一后处理 —— 这里在模块顶层求值，
 * 拿不到宿主传参
 */
export default {
  path: "/",
  name: "Home",
  component: Layout,
  redirect: "/welcome",
  meta: {
    icon: "ep/home-filled",
    title: $t("menus.pureHome"),
    rank: home
  },
  children: [
    {
      path: "/welcome",
      name: "Welcome",
      component: () => import("@/views/welcome/index.vue"),
      meta: {
        title: $t("menus.pureHome"),
        showLink: true
      }
    }
  ]
} satisfies RouteConfigsTable;
