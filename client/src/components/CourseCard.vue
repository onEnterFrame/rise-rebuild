<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { Course } from '@/stores/courses'

const props = defineProps<{
  course: Course
  deleting?: boolean
}>()

const emit = defineEmits<{
  delete: []
}>()

const router = useRouter()

const statusBadge = computed(() => {
  const map: Record<string, { class: string; label: string }> = {
    processing: { class: 'badge-yellow', label: 'Extracting...' },
    ready: { class: 'badge-blue', label: 'Ready' },
    paid: { class: 'badge-green', label: 'Paid' },
    building: { class: 'badge-yellow', label: 'Building...' },
    completed: { class: 'badge-green', label: 'Completed' },
    failed: { class: 'badge-red', label: 'Failed' }
  }
  return map[props.course.status] || { class: 'badge-gray', label: props.course.status }
})

function handleClick() {
  if (props.course.status === 'processing') return
  if (props.course.status === 'failed') return

  if (props.course.paid) {
    router.push(`/build/${props.course.id}`)
  } else {
    router.push(`/preview/${props.course.id}`)
  }
}
</script>

<template>
  <div class="card p-4 hover:shadow-md transition-shadow cursor-pointer" @click="handleClick">
    <!-- Color bar -->
    <div
      class="h-1.5 rounded-full mb-3"
      :style="{ backgroundColor: course.course_color || '#6b7280' }"
    ></div>

    <div class="flex items-start justify-between mb-2">
      <h3 class="font-semibold text-gray-900 text-sm truncate flex-1 mr-2">
        {{ course.title || course.filename }}
      </h3>
      <span :class="['badge', statusBadge.class]">{{ statusBadge.label }}</span>
    </div>

    <p class="text-xs text-gray-500 mb-3 truncate">{{ course.filename }}</p>

    <div class="flex items-center gap-4 text-xs text-gray-500">
      <span>{{ course.lesson_count }} lessons</span>
      <span>{{ course.block_count }} blocks</span>
      <span>{{ course.asset_count }} assets</span>
    </div>

    <div v-if="course.error_message" class="mt-2 text-xs text-red-600 truncate">
      {{ course.error_message }}
    </div>

    <!-- Actions -->
    <div class="mt-3 pt-3 border-t border-gray-100 flex justify-end" @click.stop>
      <button
        class="text-xs text-red-500 hover:text-red-700"
        :disabled="deleting"
        @click="emit('delete')"
      >
        {{ deleting ? 'Deleting...' : 'Delete' }}
      </button>
    </div>
  </div>
</template>
