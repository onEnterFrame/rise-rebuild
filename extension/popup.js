/**
 * Rise Rebuild Popup Script
 * Fetches paid courses from API and triggers rebuilds via content script
 */

// Views
var views = {
  notRise: document.getElementById('not-rise-view'),
  noAuth: document.getElementById('no-auth-view'),
  ready: document.getElementById('ready-view'),
  building: document.getElementById('building-view'),
  complete: document.getElementById('complete-view'),
  error: document.getElementById('error-view')
};

// Elements
var courseListEl = document.getElementById('course-list');
var noCoursesEl = document.getElementById('no-courses');
var webAppLinkEl = document.getElementById('web-app-link');
var loginLinkEl = document.getElementById('login-link');
var buildingTitleEl = document.getElementById('building-title');
var progressFill = document.getElementById('progress-fill');
var progressText = document.getElementById('progress-text');
var completeTitleEl = document.getElementById('complete-title');
var errorMessageEl = document.getElementById('error-message');
var doneBtn = document.getElementById('done-btn');
var retryBtn = document.getElementById('retry-btn');

// State
var authToken = null;
var currentUser = null;

// Get auth token from storage
async function getAuthToken() {
  return new Promise(function (resolve) {
    chrome.runtime.sendMessage({ action: 'getAuthToken' }, function (result) {
      authToken = result?.authToken || null;
      currentUser = result?.user || null;
      resolve({ token: authToken, user: currentUser });
    });
  });
}

function getAuthHeaders() {
  var headers = {};
  if (authToken) {
    headers['Authorization'] = 'Bearer ' + authToken;
  }
  return headers;
}

function showView(viewName) {
  Object.entries(views).forEach(function (entry) {
    entry[1].classList.toggle('hidden', entry[0] !== viewName);
  });
}

// Initialize
async function init() {
  console.log('[RR Popup] Initializing...');

  webAppLinkEl.href = CONFIG.WEB_APP_URL;
  loginLinkEl.href = CONFIG.WEB_APP_URL + '/login';

  await getAuthToken();

  if (!authToken) {
    showView('noAuth');
    return;
  }

  // Check if we're on a Rise page
  var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  var tab = tabs[0];

  if (!tab.url || !tab.url.includes('rise.articulate.com/authoring/')) {
    showView('notRise');
    return;
  }

  showView('ready');
  await loadCourseList();
}

// Load paid courses from API
async function loadCourseList() {
  try {
    console.log('[RR Popup] Loading courses...');
    var response = await fetch(CONFIG.API_URL + '/api/courses', {
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      if (response.status === 401) {
        showView('noAuth');
        return;
      }
      throw new Error('Failed to fetch courses');
    }

    var data = await response.json();
    var courses = data.courses || [];

    // Filter to paid courses only
    var paidCourses = courses.filter(function (c) {
      return c.paid && (c.status === 'paid' || c.status === 'completed');
    });

    if (paidCourses.length === 0) {
      courseListEl.classList.add('hidden');
      noCoursesEl.classList.remove('hidden');
      return;
    }

    courseListEl.classList.remove('hidden');
    noCoursesEl.classList.add('hidden');

    courseListEl.innerHTML = paidCourses.map(function (c) {
      return '<div class="course-item" data-id="' + c.id + '">' +
        '<div class="course-info">' +
          '<div class="course-title">' + (c.title || c.filename) + '</div>' +
          '<div class="course-meta">' + c.lesson_count + ' lessons, ' + c.block_count + ' blocks</div>' +
        '</div>' +
        '<button class="btn btn-primary btn-small build-btn" data-id="' + c.id + '">Rebuild</button>' +
      '</div>';
    }).join('');

    // Click handlers
    courseListEl.querySelectorAll('.build-btn').forEach(function (btn) {
      btn.addEventListener('click', async function (e) {
        var id = e.target.dataset.id;
        var course = paidCourses.find(function (c) { return c.id === id; });
        if (course) await startBuild(course);
      });
    });
  } catch (error) {
    console.error('[RR Popup] Error loading courses:', error);
    courseListEl.innerHTML = '<p class="error-text">Failed to load courses</p>';
  }
}

// Start rebuild for a course
async function startBuild(course) {
  console.log('[RR Popup] Starting rebuild for:', course.title);
  showView('building');
  buildingTitleEl.textContent = course.title || 'Rebuilding...';
  updateProgress(0, 'Fetching course data...');

  try {
    // Fetch full course content (requires paid=true)
    var response = await fetch(CONFIG.API_URL + '/api/courses/' + course.id + '/content', {
      headers: getAuthHeaders()
    });

    if (!response.ok) {
      var errData = await response.json().catch(function () { return {}; });
      throw new Error(errData.error || 'Failed to fetch course content');
    }

    var data = await response.json();
    var courseData = data.course.courseData;
    var signedUrls = data.course.signedUrls || {};

    updateProgress(5, 'Starting rebuild...');

    // Send to content script
    var tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    chrome.tabs.sendMessage(tabs[0].id, {
      action: 'startBuild',
      courseData: courseData,
      signedUrls: signedUrls,
      courseId: course.id
    });
  } catch (error) {
    console.error('[RR Popup] Build start failed:', error);
    showError(error.message);
  }
}

function updateProgress(percent, message) {
  progressFill.style.width = percent + '%';
  progressText.textContent = message || 'Rebuilding...';
}

function showComplete(courseName) {
  completeTitleEl.textContent = courseName || 'Course rebuilt successfully!';
  showView('complete');
}

function showError(message) {
  errorMessageEl.textContent = message;
  showView('error');
}

// Listen for messages from content script
chrome.runtime.onMessage.addListener(function (message) {
  if (message.action === 'buildProgress') {
    updateProgress(message.percent, message.message);
  }
  if (message.action === 'buildComplete') {
    showComplete(message.courseName);
  }
  if (message.action === 'buildError') {
    showError(message.error);
  }
});

doneBtn.addEventListener('click', function () { window.close(); });
retryBtn.addEventListener('click', function () {
  showView('ready');
  loadCourseList();
});

init();
