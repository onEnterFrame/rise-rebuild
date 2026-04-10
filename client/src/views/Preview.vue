<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiGet, apiPost } from '@/lib/api'
import AppLayout from '@/components/AppLayout.vue'
import BlockPreview from '@/components/BlockPreview.vue'

const route = useRoute()
const router = useRouter()

const courseId = route.params.id as string
const course = ref<any>(null)
const courseData = ref<any>(null)
const signedUrls = ref<Record<string, string>>({})
const loading = ref(true)
const error = ref('')
const checkingOut = ref(false)
const selectedLesson = ref(0)

const lessons = computed(() => {
  if (!courseData.value) return []
  const c = courseData.value.course || courseData.value
  return c.lessons || []
})

const currentLesson = computed(() => lessons.value[selectedLesson.value] || null)

onMounted(async () => {
  try {
    // Load course details + preview data in parallel
    const [detailRes, previewRes] = await Promise.all([
      apiGet(`/api/courses/${courseId}`),
      apiGet(`/api/courses/${courseId}/preview`)
    ])
    course.value = detailRes.course
    courseData.value = previewRes.course.courseData
    signedUrls.value = previewRes.course.signedUrls || {}
  } catch (e: any) {
    error.value = e.message
  } finally {
    loading.value = false
  }
})

async function handleCheckout() {
  checkingOut.value = true
  try {
    const data = await apiPost('/api/checkout', { courseId })
    if (data.url) {
      window.location.href = data.url
    }
  } catch (e: any) {
    error.value = e.message
    checkingOut.value = false
  }
}
</script>

<template>
  <AppLayout>
    <div class="flex flex-col h-[calc(100vh-64px)]">
      <!-- Loading -->
      <div v-if="loading" class="flex-1 flex items-center justify-center">
        <p class="text-gray-500">Loading preview...</p>
      </div>

      <!-- Error -->
      <div v-else-if="error" class="flex-1 flex items-center justify-center">
        <div class="text-center">
          <p class="text-red-600 mb-4">{{ error }}</p>
          <router-link to="/dashboard" class="btn btn-secondary">Back to dashboard</router-link>
        </div>
      </div>

      <!-- Preview layout -->
      <template v-else>
        <!-- Top bar -->
        <div class="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <router-link to="/dashboard" class="text-sm text-gray-500 hover:text-gray-700">&larr;</router-link>
            <div>
              <h1 class="font-semibold text-gray-900">{{ course?.title || 'Untitled' }}</h1>
              <p class="text-xs text-gray-500">
                {{ course?.lesson_count }} lessons &middot; {{ course?.block_count }} blocks &middot; {{ course?.asset_count }} assets
              </p>
            </div>
          </div>
          <div class="flex items-center gap-3">
            <span v-if="course?.paid" class="badge badge-green">Paid</span>
            <button
              v-if="!course?.paid"
              class="btn btn-primary"
              :disabled="checkingOut"
              @click="handleCheckout"
            >
              {{ checkingOut ? 'Redirecting...' : 'Rebuild Course - $9.99' }}
            </button>
            <router-link
              v-else
              :to="`/build/${courseId}`"
              class="btn btn-primary"
            >
              Go to Build
            </router-link>
          </div>
        </div>

        <!-- Content -->
        <div class="flex-1 flex overflow-hidden">
          <!-- Lesson sidebar -->
          <div class="w-72 border-r border-gray-200 bg-gray-50 overflow-y-auto flex-shrink-0">
            <div class="p-3">
              <h2 class="text-xs font-semibold text-gray-500 uppercase tracking-wider px-2 mb-2">Lessons</h2>
              <button
                v-for="(lesson, idx) in lessons"
                :key="lesson.id || idx"
                class="w-full text-left px-3 py-2 rounded-lg text-sm transition-colors mb-0.5"
                :class="selectedLesson === idx
                  ? 'bg-brand-100 text-brand-700 font-medium'
                  : 'text-gray-700 hover:bg-gray-100'"
                @click="selectedLesson = idx"
              >
                <div class="flex items-center gap-2">
                  <span class="text-xs text-gray-400 font-mono w-5">{{ idx + 1 }}</span>
                  <span class="truncate">{{ lesson.title || 'Untitled Lesson' }}</span>
                </div>
                <span class="text-xs text-gray-500 ml-7">{{ (lesson.items || []).length }} blocks</span>
              </button>
            </div>
          </div>

          <!-- Block content -->
          <div class="flex-1 overflow-y-auto bg-white">
            <div v-if="currentLesson" class="max-w-3xl mx-auto py-6 px-6">
              <h2 class="text-xl font-bold text-gray-900 mb-6">{{ currentLesson.title }}</h2>

              <div v-if="!currentLesson.items?.length" class="text-gray-400 text-sm py-8 text-center">
                No blocks in this lesson
              </div>

              <div v-for="(block, idx) in (currentLesson.items || [])" :key="block.id || idx" class="mb-4">
                <BlockPreview :block="block" :signed-urls="signedUrls" />
              </div>
            </div>
            <div v-else class="flex items-center justify-center h-full text-gray-400">
              Select a lesson to preview
            </div>
          </div>
        </div>
      </template>
    </div>
  </AppLayout>
</template>
