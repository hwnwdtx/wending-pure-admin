<script setup lang="ts">
import { useNav } from "@/layout/hooks/useNav";

defineOptions({
  name: "Welcome"
});

const { title } = useNav();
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
      src="./home.svg"
      alt="Home Illustration"
      style="width: 50%; height: auto"
    />
    <h1 style="color: var(--pure-theme-sub-menu-active-text)">
      欢迎使用 {{ title }}
    </h1>
  </div>
</template>
