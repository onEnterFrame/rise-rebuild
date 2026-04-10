/**
 * Background Service Worker for Rise Rebuild
 * Handles extension lifecycle and cross-origin messaging
 */

// Listen for messages from web app (external)
chrome.runtime.onMessageExternal.addListener((message, sender, sendResponse) => {
  console.log('[RR Background] External message received:', message.type);

  if (message.type === 'AUTH_TOKEN') {
    chrome.storage.local.set({
      authToken: message.token,
      user: message.user
    }, () => {
      console.log('[RR Background] Auth token stored');
      sendResponse({ success: true });
    });
    return true;
  }

  sendResponse({ error: 'Unknown message type' });
});

// Listen for messages from content script or popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('[RR Background] Internal message:', message.action);

  if (message.action === 'getAuthToken') {
    chrome.storage.local.get(['authToken', 'user'], (result) => {
      sendResponse(result);
    });
    return true;
  }

  if (message.action === 'logout') {
    chrome.storage.local.remove(['authToken', 'user'], () => {
      sendResponse({ success: true });
    });
    return true;
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  console.log('[RR Background] Extension installed:', details.reason);
});
