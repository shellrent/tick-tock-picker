<script setup>
// The default layout with the cover on the home page, and the theme of Tick Tock Picker
// in step with the light and dark mode of the site (data-tick-tock-theme on <html>).
import DefaultTheme from 'vitepress/theme'
import { useData } from 'vitepress'
import { onMounted, watch } from 'vue'

const { isDark, page } = useData()
onMounted(() => {
  watch(isDark, dark => {
    document.documentElement.dataset.tickTockTheme = dark ? 'dark' : 'light'
  }, { immediate: true })
})
</script>

<template>
  <DefaultTheme.Layout>
    <template #doc-before>
      <template v-if="page.filePath === 'README.md'">
        <!-- The README has no title of its own: the logo is its heading on GitHub. -->
        <h1 class="visually-hidden">Tick Tock Picker</h1>
        <img class="site-cover" src="/tick-tock-picker-cover.svg"
          alt="Tick Tock Picker, a complete and powerful date-picker JavaScript plugin: npm i @shellrent/tick-tock-picker"
          width="1520" height="540">
      </template>
    </template>
  </DefaultTheme.Layout>
</template>
