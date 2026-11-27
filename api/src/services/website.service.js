// Website service — validates URLs and prepares them for auditing
import dns from "node:dns";

const resolve = (hostname) => new Promise((resolve, reject) => {
  dns.lookup(hostname, (err, address) => {
    if (err) reject(err);
    else resolve(address);
  });
});

const HEADERS = {
  "User-Agent": "FlowPilot/1.0 (website audit bot; contact: flowpilot@example.com)",
};

const REQUEST_TIMEOUT = 15000; // 15 seconds

/**
 * Validate a website URL: format check, DNS resolution, live test request
 */
export async function validateWebsiteUrl(rawUrl) {
  // Step 1: Format validation
  let url;
  try {
    url = new URL(rawUrl);
  } catch {
    return {
      valid: false,
      error: "Invalid URL format",
    };
  }

  // Only http/https allowed
  if (!["http:", "https:"].includes(url.protocol)) {
    return {
      valid: false,
      error: "URL must use http:// or https://",
    };
  }

  const hostname = url.hostname;

  // Step 2: DNS resolution
  try {
    await resolve(hostname);
  } catch {
    return {
      valid: false,
      error: `Domain "${hostname}" does not exist`,
    };
  }

  // Step 3: Test request (HEAD first, fallback to GET)
  try {
    const response = await fetch(url.toString(), {
      method: "HEAD",
      headers: HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      redirect: "follow",
    });

    if (!response.ok && response.status >= 400) {
      // HEAD might not be allowed, try GET
      const getResponse = await fetch(url.toString(), {
        method: "GET",
        headers: HEADERS,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT),
        redirect: "follow",
      });

      if (!getResponse.ok && getResponse.status >= 400) {
        return {
          valid: false,
          error: `Website returned status ${getResponse.status}`,
        };
      }
    }

    return {
      valid: true,
      url: url.toString(),
      normalizedUrl: `${url.protocol}//${url.hostname}`,
      statusCode: response.status,
    };
  } catch (err) {
    return {
      valid: false,
      error: `Unable to reach website: ${err.message}`,
    };
  }
}

/**
 * Normalize a URL for consistent storage/comparison
 */
export function normalizeUrl(rawUrl) {
  try {
    const url = new URL(rawUrl);
    return `${url.protocol}//${url.hostname}${url.pathname || "/"}`;
  } catch {
    return rawUrl;
  }
}
