<script setup lang="ts">
import { onMounted, ref } from "vue";
import { getRuntimeConfig } from "@/config/runtime";
import { useNav } from "@/layout/hooks/useNav";

defineOptions({
  name: "Welcome"
});

const { title } = useNav();

/**
 * 插画地址
 *
 * 宿主经 `.ui({ illustration })` 指定了地址就直接用，此时内置插画不会被加载；
 * 未指定才动态引入内置图（`?inline` 以内联 data URI 进产物，库产物不引用外部图片文件，
 * 同时保留 `<img>` 的固有宽高比行为）。
 */
const illustration = ref("");
onMounted(async () => {
  illustration.value =
    getRuntimeConfig().ui.illustration ||
    (await import("./home.svg?inline")).default;
});
</script>

<template>
  <div
    style="
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 80vh;
    "
  >
    <img
      v-if="illustration"
      :src="illustration"
      alt="Home Illustration"
      style="width: 50%; height: auto"
    />
    <h1 style="color: var(--pure-theme-sub-menu-active-text)">
      欢迎使用 {{ title }}
    </h1>
  </div>
</template>
