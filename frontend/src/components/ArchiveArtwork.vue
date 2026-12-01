<script setup lang="ts">
withDefaults(defineProps<{ variant?: 'rail' | 'hero' }>(), { variant: 'rail' })
</script>
<template>
  <div class="archive-artwork" :class="`archive-artwork--${variant}`" aria-hidden="true" />
</template>
<style scoped>
.archive-artwork {
  pointer-events: none;
  background-repeat: no-repeat;
}

/* 帷幕微启：人物与哥特窗景从重重深暗天鹅绒阴影之后幽微浮现 */
.archive-artwork--rail {
  height: 100%;
  background-image:
    linear-gradient(90deg, var(--kaoyan-bg) 0%, rgba(9, 7, 11, 0.74) 24%, rgba(9, 7, 11, 0.24) 52%, rgba(9, 7, 11, 0.56) 100%),
    linear-gradient(180deg, rgba(9, 7, 11, 0.62) 0%, rgba(9, 7, 11, 0.12) 26%, rgba(9, 7, 11, 0.18) 76%, rgba(9, 7, 11, 0.84) 100%),
    url('../assets/theme/archive-study.webp');
  background-size: cover;
  background-position: center 22%;
  filter: brightness(0.76) contrast(1.08) saturate(0.84) sepia(0.08);
}

.archive-artwork--hero {
  background-image:
    linear-gradient(90deg, #100c13 0%, rgba(16, 12, 19, 0.86) 24%, rgba(16, 12, 19, 0.24) 60%, rgba(16, 12, 19, 0.54) 100%),
    linear-gradient(180deg, rgba(9, 7, 11, 0.56) 0%, rgba(9, 7, 11, 0.10) 34%, rgba(9, 7, 11, 0.68) 100%),
    url('../assets/theme/archive-hero.webp');
  background-size: cover;
  background-position: right 26%;
  filter: brightness(0.76) contrast(1.08) saturate(0.84) sepia(0.08);
}
</style>
