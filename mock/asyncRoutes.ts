// 模拟后端动态生成路由
import { defineFakeRoute } from "vite-plugin-fake-server/client";

/**
 * 精简版不内置演示菜单，动态路由由后端下发。
 * 本地需要演示动态菜单时，在 data 中返回路由数组即可。
 */
export default defineFakeRoute([
  {
    url: "/get-async-routes",
    method: "get",
    response: () => {
      return {
        code: 0,
        message: "操作成功",
        data: []
      };
    }
  }
]);
