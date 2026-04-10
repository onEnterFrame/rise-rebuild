<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  block: any
  signedUrls?: Record<string, string>
}>()

const blockType = computed(() => props.block.type || 'unknown')
const variant = computed(() => props.block.variant || '')
const family = computed(() => props.block.family || '')
const items = computed(() => props.block.items || [])

// Get image URL from block's media reference
function getImageUrl(mediaImage: any): string {
  if (!mediaImage) return ''
  // Try signed URL first (from our storage)
  const key = mediaImage.crushedKey || mediaImage.key || mediaImage.src || ''
  if (props.signedUrls && key) {
    // Try different path patterns
    for (const [origPath, url] of Object.entries(props.signedUrls)) {
      if (key.includes(origPath) || origPath.includes(key)) return url
    }
  }
  return mediaImage.src || ''
}
</script>

<template>
  <div class="border border-gray-100 rounded-lg p-4 text-sm">
    <!-- Type label -->
    <div class="flex items-center gap-2 mb-2">
      <span class="badge badge-gray text-xs">{{ family }} / {{ variant || blockType }}</span>
    </div>

    <!-- TEXT BLOCKS -->
    <template v-if="family === 'text'">
      <template v-if="variant === 'paragraph' || variant === 'table'">
        <div v-for="item in items" :key="item.id" v-html="item.paragraph" class="prose prose-sm max-w-none text-gray-700"></div>
      </template>
      <template v-else-if="variant === 'heading' || variant === 'subheading'">
        <div v-for="item in items" :key="item.id" class="font-bold text-gray-900" :class="variant === 'heading' ? 'text-lg' : 'text-base'" v-html="item.heading"></div>
      </template>
      <template v-else-if="variant === 'heading paragraph' || variant === 'subheading paragraph'">
        <div v-for="item in items" :key="item.id">
          <div class="font-bold text-gray-900 mb-1" v-html="item.heading"></div>
          <div class="text-gray-700" v-html="item.paragraph"></div>
        </div>
      </template>
      <template v-else-if="variant === 'two column'">
        <div class="grid grid-cols-2 gap-4">
          <div v-for="item in items" :key="item.id" v-html="item.paragraph" class="text-gray-700"></div>
        </div>
      </template>
      <template v-else>
        <div v-for="item in items" :key="item.id" v-html="item.paragraph || item.heading" class="text-gray-700"></div>
      </template>
    </template>

    <!-- LIST BLOCKS -->
    <template v-else-if="family === 'list'">
      <component :is="variant === 'numbered' ? 'ol' : 'ul'" class="pl-5 space-y-1" :class="variant === 'numbered' ? 'list-decimal' : 'list-disc'">
        <li v-for="item in items" :key="item.id" v-html="item.paragraph" class="text-gray-700"></li>
      </component>
    </template>

    <!-- QUOTE -->
    <template v-else-if="family === 'quote'">
      <blockquote v-for="item in items" :key="item.id" class="border-l-4 border-gray-300 pl-4 italic text-gray-600" v-html="item.paragraph"></blockquote>
    </template>

    <!-- IMAGE -->
    <template v-else-if="family === 'image'">
      <div v-for="item in items" :key="item.id">
        <img
          v-if="getImageUrl(item.media?.image)"
          :src="getImageUrl(item.media?.image)"
          class="rounded-lg max-h-64 object-cover"
          loading="lazy"
        />
        <div v-else class="h-32 bg-gray-100 rounded-lg flex items-center justify-center text-gray-400">
          Image
        </div>
        <p v-if="item.caption" v-html="item.caption" class="text-xs text-gray-500 mt-1"></p>
      </div>
    </template>

    <!-- MULTIMEDIA (video) -->
    <template v-else-if="family === 'multimedia'">
      <div class="h-32 bg-gray-900 rounded-lg flex items-center justify-center text-gray-400">
        <svg class="w-10 h-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M5.25 5.653c0-.856.917-1.398 1.667-.986l11.54 6.347a1.125 1.125 0 010 1.972l-11.54 6.347a1.125 1.125 0 01-1.667-.986V5.653z" />
        </svg>
      </div>
    </template>

    <!-- KNOWLEDGE CHECK -->
    <template v-else-if="family === 'knowledgeCheck'">
      <div v-for="item in items" :key="item.id" class="space-y-2">
        <p class="font-medium text-gray-900">{{ item.title }}</p>
        <div v-for="answer in (item.answers || [])" :key="answer.id" class="flex items-center gap-2 p-2 rounded" :class="answer.correct ? 'bg-green-50 border border-green-200' : 'bg-gray-50'">
          <span class="text-xs" :class="answer.correct ? 'text-green-600' : 'text-gray-400'">{{ answer.correct ? '&#10003;' : '&#9675;' }}</span>
          <span class="text-gray-700">{{ answer.title }}</span>
        </div>
      </div>
    </template>

    <!-- INTERACTIVE (accordion, tabs, process, timeline) -->
    <template v-else-if="family === 'interactive' || family === 'interactive-fullscreen'">
      <div class="space-y-2">
        <div v-for="item in items" :key="item.id" class="p-3 bg-gray-50 rounded border border-gray-100">
          <p class="font-medium text-gray-900 text-xs">{{ item.title || item.date || '' }}</p>
          <div v-if="item.description" v-html="item.description" class="text-gray-600 text-xs mt-1"></div>
        </div>
      </div>
    </template>

    <!-- FLASHCARD -->
    <template v-else-if="family === 'flashcard'">
      <div class="grid grid-cols-2 gap-2">
        <div v-for="item in items" :key="item.id" class="p-3 border border-gray-200 rounded-lg">
          <p class="text-xs text-gray-500 mb-1">Front</p>
          <p class="text-gray-900 text-xs">{{ item.front?.description || '' }}</p>
          <hr class="my-2" />
          <p class="text-xs text-gray-500 mb-1">Back</p>
          <p class="text-gray-700 text-xs">{{ item.back?.description || '' }}</p>
        </div>
      </div>
    </template>

    <!-- DIVIDER -->
    <template v-else-if="family === 'divider'">
      <hr v-if="variant === 'divider' || variant === 'spacing divider'" class="border-gray-200" />
      <div v-else-if="variant === 'continue'" class="text-center">
        <span class="badge badge-blue">{{ items[0]?.title || 'CONTINUE' }}</span>
      </div>
    </template>

    <!-- BUTTONS -->
    <template v-else-if="family === 'buttons'">
      <div class="flex flex-wrap gap-2">
        <span v-for="item in items" :key="item.id" class="btn btn-secondary text-xs">{{ item.label }}</span>
      </div>
    </template>

    <!-- FALLBACK -->
    <template v-else>
      <p class="text-gray-400 text-xs">{{ family }} / {{ variant || blockType }}</p>
    </template>
  </div>
</template>
