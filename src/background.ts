/// <reference types="chrome" />

/**
 * Background service worker.
 * - Opens sidebar when extension icon is clicked
 * - Routes messages between sidebar and content scripts
 */

import { handleFacebookAction } from "./lib/fb-actions";

// Open the side panel when the extension icon is clicked
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch(console.error);

chrome.runtime.onInstalled.addListener((details) => {
  console.log("[Fatomate] Extension installed:", details.reason);
});

// Route messages from the sidebar to the content script on the active Facebook tab
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Messages from sidebar need to be forwarded to the content script
  if (
    message.type === "FETCH_ACTIVITY" ||
    message.type === "DELETE_ACTIVITY" ||
    message.type === "FETCH_LIKED_PAGES" ||
    message.type === "UNLIKE_PAGE" ||
    message.type === "FETCH_JOINED_GROUPS" ||
    message.type === "LEAVE_GROUP" ||
    message.type === "FETCH_FRIENDS" ||
    message.type === "UNFRIEND" ||
    message.type === "FETCH_FOLLOWING" ||
    message.type === "UNFOLLOW" ||
    message.type === "FETCH_FRIEND_REQUESTS" ||
    message.type === "ACCEPT_FRIEND_REQUEST" ||
    message.type === "DELETE_FRIEND_REQUEST" ||
    message.type === "GET_CREDENTIALS"
  ) {
    if (message.type === "GET_CREDENTIALS") {
      chrome.storage.local.get("fbCredentials", (data) => {
        sendResponse(data.fbCredentials || null);
      });
      return true;
    }

    // Check credentials
    chrome.storage.local.get("fbCredentials", (data) => {
      const creds = data.fbCredentials;
      if (
        !creds ||
        typeof creds !== "object" ||
        !("fb_dtsg" in creds) ||
        !creds.fb_dtsg
      ) {
        // If no creds, try to capture them if logged in
        ensureFbConnection((result) => {
          if (result.success && result.credentials) {
            // Retry action
            handleFacebookAction(message, result.credentials)
              .then((res) => sendResponse({ success: true, data: res }))
              .catch((err) =>
                sendResponse({ success: false, error: err.message }),
              );
          } else {
            sendResponse({
              success: false,
              error: "Not connected to Facebook. Please login first.",
            });
          }
        });
        return;
      }

      handleFacebookAction(message, creds as Record<string, string>)
        .then((res) => sendResponse({ success: true, data: res }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
    });

    return true; // async
  }

  if (message.type === "CHECK_FB_TAB") {
    chrome.tabs.query({ url: "*://*.facebook.com/*" }, (tabs) => {
      sendResponse({ hasFbTab: tabs.length > 0 });
    });
    return true;
  }

  if (message.type === "ENSURE_FB_CONNECTION") {
    ensureFbConnection(sendResponse);
    return true;
  }
});

// ── Helper: Ensure Facebook Connection ──────────────────────────────────────────

function ensureFbConnection(sendResponse: (response: any) => void) {
  // 1. Check if logged in via cookie
  chrome.cookies.get(
    { url: "https://www.facebook.com", name: "c_user" },
    (cookie) => {
      if (!cookie) {
        sendResponse({ success: false, reason: "not_logged_in" });
        return;
      }

      // 2. Check storage for existing creds
      chrome.storage.local.get("fbCredentials", (data) => {
        if (
          data.fbCredentials &&
          typeof data.fbCredentials === "object" &&
          "fb_dtsg" in data.fbCredentials &&
          (data.fbCredentials as any).fb_dtsg
        ) {
          sendResponse({ success: true, credentials: data.fbCredentials });
        } else {
          // 3. Logged in but no creds? Open background tab to capture them
          captureCredentials(sendResponse);
        }
      });
    },
  );
}

function captureCredentials(sendResponse: (response: any) => void) {
  chrome.tabs.create(
    { url: "https://www.facebook.com", active: false },
    (tab) => {
      if (!tab.id) {
        sendResponse({ success: false, error: "Failed to create tab" });
        return;
      }

      let responded = false;
      const tabId = tab.id;

      const listener = (msg: any) => {
        if (msg.type === "CREDENTIALS_UPDATED" && msg.credentials) {
          if (!responded) {
            responded = true;
            chrome.runtime.onMessage.removeListener(listener);
            chrome.tabs.remove(tabId, () => {});
            sendResponse({ success: true, credentials: msg.credentials });
          }
        }
      };

      chrome.runtime.onMessage.addListener(listener);

      // Timeout 20s
      setTimeout(() => {
        if (!responded) {
          responded = true;
          chrome.runtime.onMessage.removeListener(listener);
          chrome.tabs.remove(tabId, () => {});
          sendResponse({
            success: false,
            error: "Timeout capturing credentials",
          });
        }
      }, 20000);
    },
  );
}

// ── Real-time Facebook tab detection ────────────────────────────────────────────

function broadcastFbTabStatus() {
  chrome.tabs.query({ url: "*://*.facebook.com/*" }, (tabs) => {
    chrome.runtime
      .sendMessage({ type: "FB_TAB_STATUS", hasFbTab: tabs.length > 0 })
      .catch(() => {}); // sidebar may not be open
  });
}

// Fires when user switches tabs
chrome.tabs.onActivated.addListener(() => broadcastFbTabStatus());

// Fires when a tab's URL changes (navigation)
chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
  if (changeInfo.url || changeInfo.status === "complete") {
    broadcastFbTabStatus();
  }
});

// Fires when a tab is closed
chrome.tabs.onRemoved.addListener(() => broadcastFbTabStatus());

// Fires when a new tab is created
chrome.tabs.onCreated.addListener(() => broadcastFbTabStatus());
