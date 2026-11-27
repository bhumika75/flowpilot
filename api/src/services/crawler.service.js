// Website crawler — fetches homepage + up to 5 internal pages,
// extracts audit data, scores 0-100, returns structured report
import { parse as parseUrl } from "node:url";
import { JSDOM } from "jsdom";
import dns from "node:dns";
import { getAISuggestions } from "./ai.service.js";

const HEADERS = {
  "User-Agent": "FlowPilot/1.0 (website audit bot; contact: flowpilot@example.com)",
  "Accept": "text/html,application/xhtml+xml",
};
const REQUEST_TIMEOUT = 15000; // 15 seconds
const MAX_INTERNAL_PAGES = 5;

/**
 * Crawl a website: homepage + up to 5 internal pages
 * Returns structured audit report with scores and issues
 */
export async function crawlWebsite(url) {
  const startTime = Date.now();
  const issues = [];
  const pages = [];
  const visited = new Set();

  try {
    // Step 1: Fetch homepage
    const homepage = await fetchPage(url);
    if (!homepage.success) {
      return {
        success: false,
        error: homepage.error || "Failed to fetch homepage",
      };
    }
    visited.add(homepage.url);
    pages.push(homepage);

    // Step 2: Fetch robots.txt and sitemap.xml
    const [robotsTxt, sitemapXml] = await Promise.all([
      fetchRobotsTxt(homepage.url),
      fetchSitemapXml(homepage.url),
    ]);

    // Step 3: Find internal links from homepage
    const internalLinks = extractInternalLinks(homepage.html, url);
    const uniqueLinks = [...new Set(internalLinks)].filter(
      (l) => !visited.has(l)
    );

    // Step 4: Crawl up to 5 internal pages
    for (const link of uniqueLinks.slice(0, MAX_INTERNAL_PAGES)) {
      if (pages.length >= MAX_INTERNAL_PAGES + 1) break;
      const page = await fetchPage(link);
      if (page.success) {
        visited.add(page.url);
        pages.push(page);
      }
    }

    // Step 5: Aggregate checks from all pages
    const checks = aggregateChecks(pages, robotsTxt, sitemapXml);

    // Step 6: Calculate scores
    const categoryScores = calculateCategoryScores(checks, pages);
    const overallScore = Math.round(
      Object.values(categoryScores).reduce((a, b) => a + b, 0) /
        Object.keys(categoryScores).length
    );

    // Step 7: Generate issues
    checks.issues.forEach((i) => issues.push(i));

    // Step 8: Get AI suggestions
    const aiResult = await getAISuggestions({
      overallScore,
      categoryScores,
      checks,
      issues,
    });

    return {
      success: true,
      url: homepage.url,
      overallScore,
      categoryScores,
      checks,
      issues,
      aiSuggestions: aiResult.suggestions,
      aiSource: aiResult.source,
      aiModel: aiResult.model,
      pagesCrawled: pages.length,
      crawlTimeMs: Date.now() - startTime,
    };
  } catch (err) {
    return {
      success: false,
      error: `Crawler error: ${err.message}`,
    };
  }
}

/**
 * Fetch a single page and return HTML + metadata
 */
async function fetchPage(url) {
  const startTime = Date.now();
  try {
    const response = await fetch(url, {
      method: "GET",
      headers: HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
      redirect: "follow",
    });

    const html = await response.text();
    const responseTimeMs = Date.now() - startTime;
    const pageSizeBytes = new TextEncoder().encode(html).length;

    return {
      success: true,
      url,
      statusCode: response.status,
      responseTimeMs,
      pageSizeBytes,
      html,
    };
  } catch (err) {
    return {
      success: false,
      url,
      error: err.message,
    };
  }
}

/**
 * Extract internal links from HTML (same domain only)
 */
function extractInternalLinks(html, baseUrl) {
  const base = new URL(baseUrl);
  const dom = new JSDOM(html);
  const links = [];

  for (const anchor of dom.window.document.querySelectorAll('a[href]')) {
    const href = anchor.getAttribute("href");
    if (!href) continue;

    try {
      const absolute = new URL(href, baseUrl);
      if (absolute.hostname === base.hostname) {
        links.push(absolute.toString());
      }
    } catch {
      // Ignore invalid URLs
    }
  }

  return links;
}

/**
 * Aggregate checks from all crawled pages
 */
function aggregateChecks(pages, robotsTxt = false, sitemapXml = false) {
  const checks = {
    https: true,
    statusCode: 200,
    responseTimeMs: 0,
    pageSizeBytes: 0,
    title: "",
    metaDescription: "",
    h1Count: 0,
    imageAltTotal: 0,
    imageAltMissing: 0,
    internalLinksCount: 0,
    robotsTxt: false,
    sitemapXml: false,
    structuredData: false,
    issues: [],
  };

  let totalPages = pages.length;
  let successPages = 0;

  for (const page of pages) {
    if (!page.success) continue;
    successPages++;

    checks.statusCode = page.statusCode;
    checks.responseTimeMs += page.responseTimeMs;
    checks.pageSizeBytes += page.pageSizeBytes;

    if (page.url.startsWith("https:")) {
      // Already true by default
    } else {
      checks.https = false;
    }

    // Parse HTML for content checks
    const dom = new JSDOM(page.html);
    const doc = dom.window.document;

    // Title
    const titleEl = doc.querySelector("title");
    if (titleEl && titleEl.textContent.trim()) {
      if (!checks.title) checks.title = titleEl.textContent.trim();
    }

    // Meta description
    const metaDesc = doc.querySelector('meta[name="description"]');
    if (metaDesc && metaDesc.content) {
      if (!checks.metaDescription) checks.metaDescription = metaDesc.content;
    }

    // H1 count
    const h1s = doc.querySelectorAll("h1");
    checks.h1Count += h1s.length;

    // Image alt text
    const images = doc.querySelectorAll("img");
    for (const img of images) {
      checks.imageAltTotal++;
      if (!img.getAttribute("alt")) {
        checks.imageAltMissing++;
      }
    }

    // Internal links (count from homepage only to avoid double counting)
    if (page.url === pages[0].url) {
      const anchors = doc.querySelectorAll('a[href]');
      checks.internalLinksCount += anchors.length;
    }

    // Check for structured data
    const schema = doc.querySelector('script[type="application/ld+json"]');
    if (schema) checks.structuredData = true;
  }

  // Average response time across successful pages
  if (successPages > 0) {
    checks.responseTimeMs = Math.round(checks.responseTimeMs / successPages);
  }

  // Determine HTTPS based on first page (homepage)
  checks.https = pages[0]?.url?.startsWith("https:") ?? false;

  // Status code from homepage
  checks.statusCode = pages[0]?.statusCode ?? 0;

  // Robots.txt and sitemap from homepage fetch
  checks.robotsTxt = robotsTxt;
  checks.sitemapXml = sitemapXml;

  return checks;
}

/**
 * Calculate category scores (0-100 each)
 */
function calculateCategoryScores(checks, pages) {
  const scores = {};

  // HTTPS (10 points)
  scores.https = checks.https ? 100 : 0;
  if (!checks.https) {
    checks.issues.push("Site is not served over HTTPS");
  }

  // Performance / Speed (20 points)
  let speedScore = 100;
  if (checks.responseTimeMs > 3000) speedScore = 40;
  else if (checks.responseTimeMs > 2000) speedScore = 70;
  else if (checks.responseTimeMs > 1000) speedScore = 90;
  scores.speed = speedScore;
  if (speedScore < 70) {
    checks.issues.push(`Slow response time: ${checks.responseTimeMs}ms`);
  }

  // SEO / Content (30 points)
  let seoScore = 100;
  if (!checks.title) seoScore -= 30;
  if (!checks.metaDescription) seoScore -= 30;
  if (checks.h1Count === 0) seoScore -= 20;
  else if (checks.h1Count > 1) seoScore -= 10;
  scores.seo = Math.max(0, seoScore);
  if (!checks.title) checks.issues.push("Missing page title");
  if (!checks.metaDescription) checks.issues.push("Missing meta description");
  if (checks.h1Count === 0) checks.issues.push("Missing H1 heading");

  // Accessibility (20 points)
  let a11yScore = 100;
  if (checks.imageAltTotal > 0) {
    const altRatio = (checks.imageAltTotal - checks.imageAltMissing) / checks.imageAltTotal;
    a11yScore = Math.round(altRatio * 100);
  }
  scores.accessibility = a11yScore;
  if (checks.imageAltMissing > 0) {
    checks.issues.push(`${checks.imageAltMissing} image(s) missing alt text`);
  }

  // Technical / Structure (20 points)
  let techScore = 100;
  if (!checks.robotsTxt) techScore -= 30;
  if (!checks.sitemapXml) techScore -= 30;
  if (!checks.structuredData) techScore -= 20;
  scores.technical = Math.max(0, techScore);
  if (!checks.robotsTxt) checks.issues.push("Missing robots.txt");
  if (!checks.sitemapXml) checks.issues.push("Missing sitemap.xml");
  if (!checks.structuredData) checks.issues.push("Missing structured data (schema.org)");

  return scores;
}

/**
 * Fetch robots.txt
 */
export async function fetchRobotsTxt(baseUrl) {
  try {
    const base = new URL(baseUrl);
    const robotsUrl = `${base.protocol}//${base.hostname}/robots.txt`;
    const response = await fetch(robotsUrl, {
      method: "GET",
      headers: HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Fetch sitemap.xml
 */
export async function fetchSitemapXml(baseUrl) {
  try {
    const base = new URL(baseUrl);
    const sitemapUrl = `${base.protocol}//${base.hostname}/sitemap.xml`;
    const response = await fetch(sitemapUrl, {
      method: "GET",
      headers: HEADERS,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT),
    });
    return response.ok;
  } catch {
    return false;
  }
}
