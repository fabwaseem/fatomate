/// <reference types="chrome" />

/**
 * Content script — runs in the ISOLATED world (default).
 * Bridges communication between the extension (sidebar/background)
 * and the MAIN world inject.ts script via window.postMessage.
 */

// ── Listen for credentials captured by the MAIN world script ──────────────────
window.addEventListener("message", (event) => {
  if (event.source !== window) return;

  if (event.data?.type === "FB_CREDS_CAPTURED") {
    console.log("[Fatomate] Content: received credentials, saving to storage");
    chrome.storage.local.set({ fbCredentials: event.data.payload });
    // Notify sidebar / background
    chrome.runtime
      .sendMessage({
        type: "CREDENTIALS_UPDATED",
        credentials: event.data.payload,
      })
      .catch(() => {});
  }
});

// ── Handle messages from extension (sidebar → background → here) ──────────────
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "GET_CREDENTIALS") {
    chrome.storage.local.get("fbCredentials", (data) => {
      sendResponse(data.fbCredentials || null);
    });
    return true;
  }
});

// ── Helper: Build URL-encoded request body ────────────────────────────────────
function buildRequestBody(
  creds: Record<string, string>,
  extra: Record<string, string>,
  crn?: string,
): string {
  const params = new URLSearchParams();

  params.set("av", creds.av || creds.__user);
  params.set("__aaid", "0");
  params.set("__user", creds.__user);
  params.set("__a", creds.__a || "1");
  params.set("dpr", creds.dpr || "1");
  params.set("__ccg", creds.__ccg || "MODERATE");
  params.set("__rev", creds.__rev || "");
  params.set("__hs", creds.__hs || "");
  params.set("__hsi", creds.__hsi || "");
  params.set("__comet_req", creds.__comet_req || "15");
  params.set("fb_dtsg", creds.fb_dtsg);
  params.set("jazoest", creds.jazoest);
  params.set("lsd", creds.lsd);
  params.set("__spin_r", creds.__spin_r || "");
  params.set("__spin_b", creds.__spin_b || "trunk");
  params.set("__spin_t", creds.__spin_t || "");

  if (creds.__dyn) params.set("__dyn", creds.__dyn);
  if (creds.__csr) params.set("__csr", creds.__csr);
  if (creds.__s) params.set("__s", creds.__s);
  params.set(
    "__crn",
    crn || "comet.fbweb.CometActivityLogMainContentRootRoute",
  );

  for (const [key, value] of Object.entries(extra)) {
    params.set(key, value);
  }

  return params.toString();
}

console.log("[Fatomate] Content script loaded (ISOLATED world)");
