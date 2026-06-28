/// <reference types="chrome" />

// ── Shared Helpers ─────────────────────────────────────────────────────────────

/** Send a message via chrome.runtime and return the response */
export function sendMessage(msg: any): Promise<any> {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage(msg, (response) => {
      resolve(response);
    });
  });
}

/** Recursively search an object for a key and return its value */
export function deepFind(obj: any, key: string): any {
  if (!obj || typeof obj !== "object") return undefined;
  if (key in obj) return obj[key];
  for (const k of Object.keys(obj)) {
    const result = deepFind(obj[k], key);
    if (result !== undefined) return result;
  }
  return undefined;
}
