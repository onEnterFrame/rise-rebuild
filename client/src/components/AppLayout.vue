<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import { useRouter } from 'vue-router'

const auth = useAuthStore()
const router = useRouter()

async function handleSignOut() {
  await auth.signOut()
  router.push('/')
}
</script>

<template>
  <div class="min-h-screen flex flex-col">
    <!-- Nav -->
    <header class="bg-white border-b border-gray-200 h-16 flex items-center px-4 flex-shrink-0">
      <div class="flex items-center justify-between w-full max-w-7xl mx-auto">
        <router-link to="/dashboard" class="flex items-center gap-2">
          <span class="font-bold text-lg text-gray-900">Rise Rebuild</span>
        </router-link>

        <div class="flex items-center gap-4">
          <router-link to="/dashboard" class="text-sm text-gray-600 hover:text-gray-900">Dashboard</router-link>
          <router-link to="/upload" class="text-sm text-gray-600 hover:text-gray-900">Upload</router-link>

          <div v-if="auth.isAuthenticated" class="flex items-center gap-3 ml-4 pl-4 border-l border-gray-200">
            <span class="text-sm text-gray-500">{{ auth.user?.email }}</span>
            <button @click="handleSignOut" class="text-sm text-gray-500 hover:text-gray-700">Sign out</button>
          </div>
        </div>
      </div>
    </header>

    <!-- Content -->
    <main class="flex-1">
      <slot />
    </main>
  </div>
</template>
