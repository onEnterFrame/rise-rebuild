<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useCourseStore } from '@/stores/courses'
import { apiGet } from '@/lib/api'
import AppLayout from '@/components/AppLayout.vue'
import DropZone from '@/components/DropZone.vue'

const router = useRouter()
const courseStore = useCourseStore()

const uploading = ref(false)
const processing = ref(false)
const error = ref('')
const statusMessage = ref('')
const courseId = ref<string | null>(null)

async function handleFile(file: File) {
  error.value = ''
  uploading.value = true
  statusMessage.value = 'Uploading...'

  try {
    const data = await courseStore.uploadCourse(file)
    courseId.value = data.courseId
    uploading.value = false
    processing.value = true
    statusMessage.value = 'Extracting course data...'

    // Poll for completion
    await pollStatus(data.courseId)
  } catch (e: any) {
    error.value = e.message
    uploading.value = false
    processing.value = false
  }
}

async function pollStatus(id: string) {
  const maxAttempts = 120
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(r => setTimeout(r, 1500))

    try {
      const data = await apiGet(`/api/courses/${id}`)
      const course = data.course

      if (course.status === 'ready') {
        processing.value = false
        router.push(`/preview/${id}`)
        return
      }

      if (course.status === 'failed') {
        error.value = course.error_message || 'Extraction failed'
        processing.value = false
        return
      }

      statusMessage.value = `Extracting... (${course.lesson_count || 0} lessons found)`
    } catch {
      // Retry on network errors
    }
  }

  error.value = 'Extraction timed out. Please try again.'
  processing.value = false
}
</script>

<template>
  <AppLayout>
    <div class="max-w-2xl mx-auto px-4 py-8">
      <div class="mb-6">
        <router-link to="/dashboard" class="text-sm text-gray-500 hover:text-gray-700">&larr; Back to dashboard</router-link>
      </div>

      <h1 class="text-2xl font-bold text-gray-900 mb-2">Upload Course Package</h1>
      <p class="text-gray-500 mb-8">Upload a Rise SCORM or xAPI ZIP package. We'll extract all course data, lessons, blocks, and assets.</p>

      <!-- Drop zone -->
      <DropZone
        v-if="!uploading && !processing"
        @file="handleFile"
        accept=".zip"
      />

      <!-- Progress -->
      <div v-if="uploading || processing" class="card p-8 text-center">
        <div class="animate-spin w-8 h-8 border-3 border-brand-600 border-t-transparent rounded-full mx-auto mb-4"></div>
        <p class="text-gray-700 font-medium">{{ statusMessage }}</p>
        <p v-if="processing" class="text-sm text-gray-500 mt-2">This may take a minute for large courses...</p>
      </div>

      <!-- Error -->
      <div v-if="error" class="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
        <p class="text-sm text-red-700">{{ error }}</p>
        <button class="btn btn-secondary mt-3 text-sm" @click="error = ''; courseId = null">Try again</button>
      </div>

      <!-- Supported formats -->
      <div class="mt-8 text-sm text-gray-500">
        <h3 class="font-medium text-gray-700 mb-2">Supported formats:</h3>
        <ul class="list-disc list-inside space-y-1">
          <li>Rise SCORM 1.2 / SCORM 2004 packages</li>
          <li>Rise xAPI (Tin Can) packages</li>
          <li>All Rise published formats (2020+)</li>
        </ul>
      </div>
    </div>
  </AppLayout>
</template>
