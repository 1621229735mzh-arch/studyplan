<script setup lang="ts">
import { isTargetWebUrl } from '../links'
import type { TargetLink } from '../types'

defineProps<{ links: TargetLink[]; showArrow?: boolean }>()
</script>

<template>
  <div class="target-links">
    <template v-for="link in links" :key="link.id">
      <a v-if="isTargetWebUrl(link.url)" :href="link.url" target="_blank" rel="noopener noreferrer">
        {{ link.label || link.url }}{{ showArrow ? ' ↗' : '' }}
      </a>
      <span v-else>{{ link.label ? link.label + ' · ' : '' }}{{ link.url }}</span>
    </template>
  </div>
</template>

<style scoped>
.target-links {
  display: flex;
  flex-direction: column;
  gap: 4px;
  overflow-wrap: anywhere;
}
</style>
