<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useCourseStore, type Course } from '@/stores/courses'
import AppLayout from '@/components/AppLayout.vue'
import CourseCard from '@/components/CourseCard.vue'

const router = useRouter()
const auth = useAuthStore()
const courseStore = useCourseStore()

const deleting = ref<string | null>(null)

onMounted(() => {
  courseStore.fetchCourses()
})

async function handleDelete(course: Course) {
  if (!confirm(`Delete "${course.title || course.filename}"?`)) return
  deleting.value = course.id
  try {
    await courseStore.deleteCourse(course.id)
  } finally {
    deleting.value = null
  }
}
</script>

<template>
  <AppLayout>
    <div class="max-w-5xl mx-auto px-4 py-8">
      <!-- Header -->
      <div class="flex items-center justify-between mb-8">
        <div>
          <h1 class="text-2xl font-bold text-gray-900">My Courses</h1>
          <p class="text-gray-500 mt-1">Upload Rise packages to extract and rebuild</p>
        </div>
        <router-link to="/upload" class="btn btn-primary">
          Upload ZIP
        </router-link>
      </div>

      <!-- Loading -->
      <div v-if="courseStore.loading" class="text-center py-16 text-gray-500">
        Loading courses...
      </div>

      <!-- Empty state -->
      <div v-else-if="courseStore.courses.length === 0" class="text-center py-16">
        <div class="text-gray-400 mb-4">
          <svg class="w-16 h-16 mx-auto" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
          </svg>
        </div>
        <h3 class="text-lg font-medium text-gray-900 mb-1">No courses yet</h3>
        <p class="text-gray-500 mb-6">Upload a Rise SCORM or xAPI package to get started</p>
        <router-link to="/upload" class="btn btn-primary">Upload your first course</router-link>
      </div>

      <!-- Course grid -->
      <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <CourseCard
          v-for="course in courseStore.courses"
          :key="course.id"
          :course="course"
          :deleting="deleting === course.id"
          @delete="handleDelete(course)"
        />
      </div>
    </div>
  </AppLayout>
</template>
