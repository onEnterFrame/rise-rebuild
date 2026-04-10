<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import { apiGet } from '@/lib/api'
import AppLayout from '@/components/AppLayout.vue'

const route = useRoute()
const courseId = route.params.id as string

const course = ref<any>(null)
const loading = ref(true)
const error = ref('')

const isPaid = computed(() => course.value?.paid === true)
const buildStatus = computed(() => course.value?.build_status)

onMounted(async () => {
  try {
    // Poll until paid (Stripe webhook may take a moment)
    for (let i = 0; i < 20; i++) {
      const data = await apiGet(`/api/courses/${courseId}`)
      course.value = data.course

      if (data.course.paid) break
      await new Promise(r => setTimeout(r, 1500))
    }
  } catch (e: any) {
    error.value = e.message
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <AppLayout>
    <div class="max-w-3xl mx-auto px-4 py-8">
      <router-link to="/dashboard" class="text-sm text-gray-500 hover:text-gray-700 mb-6 inline-block">&larr; Back to dashboard</router-link>

      <div v-if="loading" class="card p-8 text-center">
        <div class="animate-spin w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full mx-auto mb-4"></div>
        <p class="text-gray-700">Confirming payment...</p>
      </div>

      <template v-else-if="isPaid">
        <div class="card p-8 mb-6">
          <div class="flex items-center gap-3 mb-4">
            <div class="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
              <svg class="w-5 h-5 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <div>
              <h1 class="text-xl font-bold text-gray-900">Payment confirmed</h1>
              <p class="text-sm text-gray-500">{{ course?.title }}</p>
            </div>
          </div>

          <p class="text-gray-600 mb-6">
            Your course is ready to rebuild. Follow the steps below to import it into Rise.
          </p>

          <!-- Build status -->
          <div v-if="buildStatus === 'completed'" class="p-4 bg-green-50 border border-green-200 rounded-lg mb-6">
            <p class="text-green-700 font-medium">Build complete! Check your Rise course.</p>
          </div>

          <div v-else-if="buildStatus === 'in_progress'" class="p-4 bg-blue-50 border border-blue-200 rounded-lg mb-6">
            <p class="text-blue-700 font-medium">Building in progress... ({{ course?.build_progress || 0 }}%)</p>
            <div class="mt-2 h-2 bg-blue-100 rounded-full overflow-hidden">
              <div class="h-full bg-blue-500 rounded-full transition-all" :style="{ width: (course?.build_progress || 0) + '%' }"></div>
            </div>
          </div>
        </div>

        <!-- Extension instructions -->
        <div class="card p-6">
          <h2 class="text-lg font-semibold text-gray-900 mb-4">How to Rebuild</h2>

          <ol class="space-y-4">
            <li class="flex gap-3">
              <span class="flex-shrink-0 w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-semibold">1</span>
              <div>
                <p class="font-medium text-gray-900">Install the Rise Rebuild Chrome extension</p>
                <p class="text-sm text-gray-500 mt-1">Load the extension as an unpacked extension from Chrome's developer mode.</p>
              </div>
            </li>
            <li class="flex gap-3">
              <span class="flex-shrink-0 w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-semibold">2</span>
              <div>
                <p class="font-medium text-gray-900">Create a new blank Rise course</p>
                <p class="text-sm text-gray-500 mt-1">Go to <a href="https://rise.articulate.com" target="_blank" class="text-brand-600 hover:underline">rise.articulate.com</a> and create a new course. Open it in the editor.</p>
              </div>
            </li>
            <li class="flex gap-3">
              <span class="flex-shrink-0 w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-semibold">3</span>
              <div>
                <p class="font-medium text-gray-900">Click the extension icon and select this course</p>
                <p class="text-sm text-gray-500 mt-1">The extension will find your paid course and start rebuilding it in the open Rise editor.</p>
              </div>
            </li>
            <li class="flex gap-3">
              <span class="flex-shrink-0 w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center text-sm font-semibold">4</span>
              <div>
                <p class="font-medium text-gray-900">Wait for the build to complete</p>
                <p class="text-sm text-gray-500 mt-1">The extension creates lessons, uploads images, and adds all blocks automatically. This takes 1-5 minutes.</p>
              </div>
            </li>
          </ol>
        </div>
      </template>

      <div v-else class="card p-8 text-center">
        <p class="text-gray-500">Payment not confirmed yet. If you completed payment, please wait a moment and refresh.</p>
        <button class="btn btn-secondary mt-4" @click="$router.go(0)">Refresh</button>
      </div>
    </div>
  </AppLayout>
</template>
