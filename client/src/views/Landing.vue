<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <div class="min-h-screen bg-white">
    <!-- Nav -->
    <header class="border-b border-gray-100">
      <div class="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        <span class="font-bold text-lg text-gray-900">Rise Rebuild</span>
        <div class="flex items-center gap-4">
          <router-link v-if="auth.isAuthenticated" to="/dashboard" class="btn btn-primary text-sm">Dashboard</router-link>
          <template v-else>
            <router-link to="/login" class="text-sm text-gray-600 hover:text-gray-900">Log in</router-link>
            <router-link to="/login" class="btn btn-primary text-sm">Get started</router-link>
          </template>
        </div>
      </div>
    </header>

    <!-- Hero -->
    <section class="max-w-4xl mx-auto px-4 py-20 text-center">
      <h1 class="text-4xl sm:text-5xl font-bold text-gray-900 tracking-tight mb-6">
        Lost your Rise source?<br />
        <span class="text-brand-600">Rebuild it.</span>
      </h1>
      <p class="text-xl text-gray-500 max-w-2xl mx-auto mb-10">
        Upload your published Rise SCORM package. We extract every lesson, block, image, and quiz &mdash; then rebuild it as an editable Rise course.
      </p>
      <div class="flex items-center justify-center gap-4">
        <router-link to="/login" class="btn btn-primary text-base px-8 py-3">Upload your course</router-link>
        <a href="#how" class="btn btn-secondary text-base px-6 py-3">How it works</a>
      </div>
      <p class="text-sm text-gray-400 mt-4">$9.99 per rebuild. No subscription.</p>
    </section>

    <!-- How it works -->
    <section id="how" class="bg-gray-50 py-20">
      <div class="max-w-4xl mx-auto px-4">
        <h2 class="text-2xl font-bold text-gray-900 text-center mb-12">How it works</h2>

        <div class="grid md:grid-cols-3 gap-8">
          <div class="text-center">
            <div class="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center mx-auto mb-4">
              <span class="text-2xl font-bold text-brand-700">1</span>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">Upload your ZIP</h3>
            <p class="text-gray-500 text-sm">Upload the SCORM or xAPI package that was exported from Rise. We support all Rise published formats.</p>
          </div>
          <div class="text-center">
            <div class="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center mx-auto mb-4">
              <span class="text-2xl font-bold text-brand-700">2</span>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">Preview & pay</h3>
            <p class="text-gray-500 text-sm">Review every lesson and block before paying. See exactly what will be rebuilt. $9.99 one-time.</p>
          </div>
          <div class="text-center">
            <div class="w-14 h-14 rounded-2xl bg-brand-100 flex items-center justify-center mx-auto mb-4">
              <span class="text-2xl font-bold text-brand-700">3</span>
            </div>
            <h3 class="font-semibold text-gray-900 mb-2">Rebuild in Rise</h3>
            <p class="text-gray-500 text-sm">Our Chrome extension rebuilds your course directly in Rise's editor. All lessons, blocks, images, and quizzes.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- What gets extracted -->
    <section class="py-20">
      <div class="max-w-4xl mx-auto px-4">
        <h2 class="text-2xl font-bold text-gray-900 text-center mb-12">Everything gets rebuilt</h2>

        <div class="grid sm:grid-cols-2 gap-6">
          <div class="p-5 border border-gray-200 rounded-xl">
            <h3 class="font-semibold text-gray-900 mb-2">Content blocks</h3>
            <p class="text-sm text-gray-500">Paragraphs, headings, lists, tables, quotes, two-column layouts, dividers, and more.</p>
          </div>
          <div class="p-5 border border-gray-200 rounded-xl">
            <h3 class="font-semibold text-gray-900 mb-2">Interactive blocks</h3>
            <p class="text-sm text-gray-500">Accordions, tabs, process, timeline, flashcards, sorting activities, labeled graphics, buttons.</p>
          </div>
          <div class="p-5 border border-gray-200 rounded-xl">
            <h3 class="font-semibold text-gray-900 mb-2">Knowledge checks</h3>
            <p class="text-sm text-gray-500">Multiple choice, multiple response, fill-in-the-blank, and matching questions with feedback.</p>
          </div>
          <div class="p-5 border border-gray-200 rounded-xl">
            <h3 class="font-semibold text-gray-900 mb-2">Media assets</h3>
            <p class="text-sm text-gray-500">All images are extracted and re-uploaded to your Rise account. Video placeholders with thumbnails.</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Pricing -->
    <section class="bg-gray-50 py-20">
      <div class="max-w-md mx-auto px-4 text-center">
        <h2 class="text-2xl font-bold text-gray-900 mb-4">Simple pricing</h2>
        <div class="card p-8">
          <div class="text-4xl font-bold text-gray-900 mb-2">$9.99</div>
          <p class="text-gray-500 mb-6">per course rebuild</p>
          <ul class="text-sm text-gray-600 space-y-2 mb-8 text-left">
            <li class="flex items-center gap-2">
              <svg class="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              Full course extraction
            </li>
            <li class="flex items-center gap-2">
              <svg class="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              All block types supported
            </li>
            <li class="flex items-center gap-2">
              <svg class="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              Image re-upload to Rise
            </li>
            <li class="flex items-center gap-2">
              <svg class="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              Preview before you pay
            </li>
            <li class="flex items-center gap-2">
              <svg class="w-4 h-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/></svg>
              No subscription required
            </li>
          </ul>
          <router-link to="/login" class="btn btn-primary w-full py-3">Get started</router-link>
        </div>
      </div>
    </section>

    <!-- Footer -->
    <footer class="border-t border-gray-100 py-8">
      <div class="max-w-6xl mx-auto px-4 text-center text-sm text-gray-500">
        Rise Rebuild &middot; Not affiliated with Articulate
      </div>
    </footer>
  </div>
</template>
