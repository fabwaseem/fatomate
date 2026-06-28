// ── Helper: Build URL-encoded request body ────────────────────────────────────
export function buildRequestBody(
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

export async function executeGraphQLRequest(
  url: string,
  body: string,
): Promise<any> {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body,
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  const text = await response.text();

  // Facebook often prefixes JSON with for (;;); to prevent JSON hijacking
  let cleanText = text;
  if (cleanText.startsWith("for (;;);")) {
    cleanText = cleanText.slice(9);
  }

  // Facebook GraphQL responses are often multiple lines of JSON, or single JSON
  // We need to parse it. Usually the last line is the data or it's line-delimited JSON.

  // Simple attempt to parse the first valid JSON line or the whole thing
  try {
    return JSON.parse(cleanText);
  } catch (e) {
    // If multiple lines, try splitting
    const lines = cleanText.split("\n").filter((line) => line.trim() !== "");
    const results = [];
    for (const line of lines) {
      try {
        results.push(JSON.parse(line));
      } catch (err) {
        // ignore invalid lines
      }
    }
    // If we have multiple results, usually the one with "data" is what we want,
    // or we might want all of them.
    // For now, let's return the first one that has "data" or just the first one.
    if (results.length > 0) {
      const withData = results.find((r) => r.data);
      return withData || results[0];
    }
    return { raw: text }; // fallback
  }
}
