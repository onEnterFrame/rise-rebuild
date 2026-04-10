import { defineStore } from 'pinia'
import { ref } from 'vue'
import { apiGet, apiDelete, apiUpload } from '@/lib/api'

export interface Course {
  id: string
  filename: string
  title: string | null
  description: string | null
  course_color: string | null
  lesson_count: number
  block_count: number
  asset_count: number
  status: string
  format_detected: string | null
  error_message: string | null
  paid: boolean
  build_status: string | null
  build_progress: number
  created_at: string
  updated_at: string
}

export const useCourseStore = defineStore('courses', () => {
  const courses = ref<Course[]>([])
  const loading = ref(false)
  const error = ref<string | null>(null)

  async function fetchCourses() {
    loading.value = true
    error.value = null
    try {
      const data = await apiGet<{ courses: Course[] }>('/api/courses')
      courses.value = data.courses
    } catch (e: any) {
      error.value = e.message
    } finally {
      loading.value = false
    }
  }

  async function uploadCourse(file: File) {
    const data = await apiUpload('/api/upload', file)
    return data
  }

  async function deleteCourse(id: string) {
    await apiDelete(`/api/courses/${id}`)
    courses.value = courses.value.filter(c => c.id !== id)
  }

  async function getCourse(id: string): Promise<Course> {
    const data = await apiGet<{ course: Course }>(`/api/courses/${id}`)
    return data.course
  }

  return {
    courses,
    loading,
    error,
    fetchCourses,
    uploadCourse,
    deleteCourse,
    getCourse
  }
})
