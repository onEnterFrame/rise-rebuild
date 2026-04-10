/**
 * Content Script - Runs on Rise authoring pages
 * Bridges communication between popup and page context
 */

console.log('[RR Content] Content script loaded on Rise page');

// Inject page script for access to Rise APIs
function injectPageScript() {
  const script = document.createElement('script');
  script.src = chrome.runtime.getURL('pageScript.js');
  script.onload = function () {
    this.remove();
    console.log('[RR Content] Page script injected');
  };
  (document.head || document.documentElement).appendChild(script);
}

injectPageScript();

// Listen for messages from popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[RR Content] Message from popup:', message.action);

  if (message.action === 'startBuild') {
    window.postMessage({
      type: 'RR_START_BUILD',
      courseData: message.courseData,
      signedUrls: message.signedUrls,
      courseId: message.courseId
    }, '*');
    sendResponse({ success: true });
  }

  if (message.action === 'checkRisePage') {
    const courseMatch = window.location.pathname.match(/\/authoring\/([^\/]+)/);
    sendResponse({
      isRisePage: true,
      courseId: courseMatch ? courseMatch[1] : null
    });
  }

  return true;
});

// Listen for messages from page script
window.addEventListener('message', (event) => {
  if (event.source !== window) return;

  if (event.data.type === 'RR_PROGRESS') {
    chrome.runtime.sendMessage({
      action: 'buildProgress',
      message: event.data.message,
      percent: event.data.percent
    });
  }

  if (event.data.type === 'RR_COMPLETE') {
    chrome.runtime.sendMessage({
      action: 'buildComplete',
      courseName: event.data.courseName
    });
  }

  if (event.data.type === 'RR_ERROR') {
    chrome.runtime.sendMessage({
      action: 'buildError',
      error: event.data.error
    });
  }
});
