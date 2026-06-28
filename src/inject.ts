/**
 * inject.ts — Runs in the MAIN world (page context).
 * Patches fetch/XHR to capture Facebook credentials,
 * and proxies API calls from the extension.
 *
 * Because this runs in MAIN world via manifest, it bypasses Facebook's CSP
 * (no inline script injection needed).
 */

(() => {
  if ((window as any).__FB_AUTOMATOR_INJECTED__) return;
  (window as any).__FB_AUTOMATOR_INJECTED__ = true;

  // ── Credential capture ──────────────────────────────────────────────
  const CRED_KEYS = [
    "fb_dtsg",
    "lsd",
    "__user",
    "av",
    "__a",
    "__hs",
    "__rev",
    "__hsi",
    "__comet_req",
    "jazoest",
    "__spin_r",
    "__spin_b",
    "__spin_t",
    "__ccg",
    "dpr",
    "__dyn",
    "__csr",
    "__s",
  ];

  function extractCredentials(body: string) {
    try {
      const params = new URLSearchParams(body);
      const creds: Record<string, string> = {};
      let hasKey = false;
      for (const key of CRED_KEYS) {
        const val = params.get(key);
        if (val) {
          creds[key] = val;
          hasKey = true;
        }
      }
      if (hasKey && creds["fb_dtsg"] && creds["__user"]) {
        console.log(
          "[Fatomate] Credentials captured for user:",
          creds["__user"],
        );
        window.postMessage({ type: "FB_CREDS_CAPTURED", payload: creds }, "*");
      }
    } catch (e) {
      // Ignore parse errors
    }
  }

  // ── Patch fetch ─────────────────────────────────────────────────────
  const origFetch = window.fetch;
  window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
    try {
      const url =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input?.url || "";
      if (url.includes("/api/graphql/") && init?.body) {
        const bodyStr = typeof init.body === "string" ? init.body : "";
        if (bodyStr) extractCredentials(bodyStr);
      }
    } catch (e) {
      // Ignore
    }
    return origFetch.apply(this, arguments as any);
  };

  // ── Patch XMLHttpRequest ────────────────────────────────────────────
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function (method: string, url: string | URL) {
    (this as any).__fbUrl = typeof url === "string" ? url : url.href;
    return origOpen.apply(this, arguments as any);
  };

  XMLHttpRequest.prototype.send = function (
    body?: Document | XMLHttpRequestBodyInit | null,
  ) {
    try {
      const url = (this as any).__fbUrl;
      if (
        url &&
        url.includes("/api/graphql/") &&
        body &&
        typeof body === "string"
      ) {
        extractCredentials(body);
      }
    } catch (e) {
      // Ignore
    }
    return origSend.apply(this, arguments as any);
  };

  console.log(
    "[Fatomate] MAIN world inject script loaded — intercepting requests",
  );
})();
