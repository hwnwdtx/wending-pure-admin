// import "@/utils/sso";
import Cookies from "js-cookie";
import { getConfig } from "@/config";
import { getRuntimeConfig } from "@/config/runtime";
import type { RouterGuards } from "@/types/admin";
import NProgress from "@/utils/progress";
import { transformI18n } from "@/plugins/i18n";
import { buildHierarchyTree } from "@/utils/tree";
import remainingRouter from "./modules/remaining";
import { useMultiTagsStoreHook } from "@/store/modules/multiTags";
import { usePermissionStoreHook } from "@/store/modules/permission";
import {
  isUrl,
  openLink,
  cloneDeep,
  isAllEmpty,
  storageLocal
} from "@pureadmin/utils";
import {
  ascending,
  getTopMenu,
  initRouter,
  isOneOfArray,
  getHistoryMode,
  findRouteByPath,
  handleAliveRoute,
  formatTwoStageRoutes,
  formatFlatteningRoutes
} from "./utils";
import {
  type Router,
  type RouteRecordRaw,
  type RouteComponent,
  createRouter
} from "vue-router";
import {
  type DataInfo,
  userKey,
  removeToken,
  multipleTabsKey
} from "@/utils/auth";

/** 自动导入全部静态路由，无需再手动引入！匹配 src/router/modules 目录（任何嵌套级别）中具有 .ts 扩展名的所有文件，除了 remaining.ts 文件
 * 如何匹配所有文件请看：https://github.com/mrmlnc/fast-glob#basic-syntax
 * 如何排除文件请看：https://cn.vitejs.dev/guide/features.html#negative-patterns
 */
const modules: Record<string, any> = import.meta.glob(
  ["./modules/**/*.ts", "!./modules/**/remaining.ts"],
  {
    eager: true
  }
);

/** 原始静态路由（未做任何处理） */
const routes: Array<RouteComponent> = [];

/** 导出处理后的静态路由（三级及以上的路由全部拍成二级） */
let constantRoutes: Array<RouteRecordRaw> = [];

/** 初始的静态路由，用于退出登录时重置路由 */
let initConstantRoutes: Array<RouteRecordRaw> = [];

/** 用于渲染菜单，保持原始层级 */
export let constantMenus: Array<RouteComponent> = [];

/** 不参与菜单的路由 */
export let remainingPaths: Array<string> = [];

/** 路由实例，由 `instanceRouter` 初始化后才有值 */
export let router = null as unknown as Router;

/** 记录已经加载的页面路径 */
const loadedPaths = new Set<string>();

/** 重置已加载页面记录 */
export function resetLoadedPaths() {
  loadedPaths.clear();
}

/**
 * 收集静态路由（内置模块 + 外部注入）并初始化路由实例
 *
 * @param hostRoutes 宿主通过 `.routes()` 注入的静态路由
 * @param guards 宿主通过 `.beforeEach()` / `.afterEach()` 追加的守卫
 */
export function instanceRouter(
  hostRoutes: RouteRecordRaw[] = [],
  guards?: RouterGuards
): Router {
  routes.length = 0;
  Object.keys(modules).forEach(key => {
    routes.push(modules[key].default);
  });

  /** 将外部传入的静态路由加入 routes 里 */
  if (hostRoutes.length) {
    routes.push(...(hostRoutes as unknown as RouteComponent[]));
  }

  /**
   * 按宿主配置隐藏首页
   * `src/router/modules/home.ts` 在模块顶层、启动之前求值，拿不到宿主传参，
   * 因此那里的 `showLink` 固定为 `true`，由这里统一覆写
   */
  if (getRuntimeConfig().ui.hideHome) {
    routes.flat(Infinity).forEach((route: any) => {
      if (route?.path === "/welcome" && route.meta) {
        route.meta.showLink = false;
      }
    });
  }

  constantRoutes = formatTwoStageRoutes(
    formatFlatteningRoutes(buildHierarchyTree(ascending(routes.flat(Infinity))))
  );

  initConstantRoutes = cloneDeep(constantRoutes);

  constantMenus = ascending(routes.flat(Infinity)).concat(...remainingRouter);

  remainingPaths = Object.keys(remainingRouter).map(v => {
    return remainingRouter[v].path;
  });

  router = createRouterInstance(guards);
  return router;
}

/** 创建路由实例 */
export function createRouterInstance(guards?: RouterGuards): Router {
  const createdRouter: Router = createRouter({
    // 路由模式由宿主配置，不再读构建期环境变量
    history: getHistoryMode(getRuntimeConfig().router.history),
    routes: constantRoutes.concat(...(remainingRouter as any)),
    strict: true,
    scrollBehavior(to, from, savedPosition) {
      return new Promise(resolve => {
        if (savedPosition) {
          return savedPosition;
        } else {
          if (from.meta.saveSrollTop) {
            const top: number =
              document.documentElement.scrollTop || document.body.scrollTop;
            resolve({ left: 0, top });
          }
        }
      });
    }
  });
  setupRouterGuards(createdRouter, guards);
  return createdRouter;
}

/** 重置路由 */
export function resetRouter() {
  if (!router) return;
  router.clearRoutes();
  for (const route of initConstantRoutes.concat(...(remainingRouter as any))) {
    router.addRoute(route);
  }
  router.options.routes = formatTwoStageRoutes(
    formatFlatteningRoutes(buildHierarchyTree(ascending(routes.flat(Infinity))))
  );
  usePermissionStoreHook().clearAllCachePage();
  resetLoadedPaths();
}

/** 初始化路由守卫 */
function setupRouterGuards(target: Router, guards?: RouterGuards) {
  const { authGuard, whiteList } = getRuntimeConfig().router;

  // 内置鉴权守卫，宿主可通过 `.router({ authGuard: false })` 关闭
  if (authGuard) registerAuthGuard(target, whiteList);

  target.afterEach(to => {
    loadedPaths.add(to.path);
    NProgress.done();
  });

  // 宿主追加的守卫，在内置守卫之后执行
  guards?.beforeEach.forEach(guard => target.beforeEach(guard));
  guards?.afterEach.forEach(hook => target.afterEach(hook));
}

/** 注册内置鉴权守卫 */
function registerAuthGuard(target: Router, whiteList: string[]) {
  target.beforeEach((to: ToRouteType, _from) => {
    to.meta.loaded = loadedPaths.has(to.path);

    if (!to.meta.loaded) {
      NProgress.start();
    }

    if (to.meta?.keepAlive) {
      handleAliveRoute(to, "add");
      // 页面整体刷新和点击标签页刷新
      if (_from.name === undefined || _from.name === "Redirect") {
        handleAliveRoute(to);
      }
    }
    const userInfo = storageLocal().getItem<DataInfo<number>>(userKey);
    const externalLink = isUrl(to?.name as string);
    if (!externalLink) {
      to.matched.some(item => {
        if (!item.meta.title) return "";
        const Title = getConfig().Title;
        if (Title)
          document.title = `${transformI18n(item.meta.title)} | ${Title}`;
        else document.title = transformI18n(item.meta.title);
      });
    }
    /** 如果已经登录并存在登录信息后不能跳转到路由白名单，而是继续保持在当前页面 */
    function toCorrectRoute() {
      return whiteList.includes(to.fullPath) ? _from.fullPath : undefined;
    }
    if (Cookies.get(multipleTabsKey) && userInfo) {
      // 无权限跳转403（整页，不带布局）
      if (to.meta?.roles && !isOneOfArray(to.meta?.roles, userInfo?.roles)) {
        return { path: "/access-denied" };
      }
      // 开启隐藏首页后在浏览器地址栏手动输入首页welcome路由则跳转到404页面
      if (getRuntimeConfig().ui.hideHome && to.fullPath === "/welcome") {
        return { path: "/error/404" };
      }
      if (_from?.name) {
        // name为超链接
        if (externalLink) {
          openLink(to?.name as string);
          NProgress.done();
          return false;
        } else {
          return toCorrectRoute();
        }
      } else {
        // 刷新
        if (
          usePermissionStoreHook().wholeMenus.length === 0 &&
          to.path !== "/login"
        ) {
          initRouter().then((router: Router) => {
            if (!useMultiTagsStoreHook().getMultiTagsCache) {
              const { path } = to;
              const route = findRouteByPath(
                path,
                router.options.routes[0].children
              );
              getTopMenu(true);
              // query、params模式路由传参数的标签页不在此处处理
              if (route && route.meta?.title) {
                if (isAllEmpty(route.parentId) && route.meta?.backstage) {
                  // 此处为动态顶级路由（目录）
                  const { path, name, meta } = route.children[0];
                  useMultiTagsStoreHook().handleTags("push", {
                    path,
                    name,
                    meta
                  });
                } else {
                  const { path, name, meta } = route;
                  useMultiTagsStoreHook().handleTags("push", {
                    path,
                    name,
                    meta
                  });
                }
              }
            }
            // 确保动态路由完全加入路由列表并且不影响静态路由（注意：动态路由刷新时router.beforeEach可能会触发两次，第一次触发动态路由还未完全添加，第二次动态路由才完全添加到路由列表，如果需要在router.beforeEach做一些判断可以在to.name存在的条件下去判断，这样就只会触发一次）
            if (isAllEmpty(to.name)) router.push(to.fullPath);
          });
        }
        return toCorrectRoute();
      }
    } else {
      if (to.path !== "/login") {
        if (whiteList.indexOf(to.path) !== -1) {
          return true;
        } else {
          removeToken();
          return { path: "/login" };
        }
      } else {
        return true;
      }
    }
  });
}
