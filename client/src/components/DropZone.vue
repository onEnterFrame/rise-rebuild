<script setup lang="ts">
import { ref } from 'vue'

const props = defineProps<{
  accept?: string
}>()

const emit = defineEmits<{
  file: [file: File]
}>()

const dragging = ref(false)
const fileInput = ref<HTMLInputElement>()

function handleDrop(e: DragEvent) {
  dragging.value = false
  const file = e.dataTransfer?.files[0]
  if (file) emit('file', file)
}

function handleInput(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (file) emit('file', file)
}

function openPicker() {
  fileInput.value?.click()
}
</script>

<template>
  <div
    class="border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-colors"
    :class="dragging ? 'border-brand-500 bg-brand-50' : 'border-gray-300 hover:border-gray-400 bg-white'"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop.prevent="handleDrop"
    @click="openPicker"
  >
    <svg class="w-12 h-12 mx-auto text-gray-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
    <p class="text-gray-700 font-medium mb-1">
      {{ dragging ? 'Drop your file here' : 'Drag & drop your ZIP file' }}
    </p>
    <p class="text-sm text-gray-500">or click to browse</p>

    <input
      ref="fileInput"
      type="file"
      :accept="accept"
      class="hidden"
      @change="handleInput"
    />
  </div>
</template>
