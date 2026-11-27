// AI service — uses OpenRouter free model to analyze audit reports
// No paid API key required — OpenRouter has free tier models
// Node.js 24+ has global fetch built-in

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

// Free model available on OpenRouter
const FREE_MODEL = "meta-llama/llama-3.2-3b-instruct:free";

/**
 * Get AI suggestions based on audit report
 * Analyzes the structured report (not raw HTML)
 */
export async function getAISuggestions(auditReport) {
  const apiKey = process.env.OPENROUTER_API_KEY;

  // If no API key, return mock suggestions (assignment allows mocking)
  if (!apiKey) {
    return getMockSuggestions(auditReport);
  }

  try {
    const prompt = buildPrompt(auditReport);

    const response = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
        "HTTP-Referer": "http://localhost:3000",
        "X-Title": "FlowPilot",
      },
      body: JSON.stringify({
        model: FREE_MODEL,
        messages: [
          {
            role: "system",
            content: "You are a website performance expert. Analyze audit reports and give clear, actionable suggestions for improving SEO, speed, accessibility, and content. Keep suggestions concise and practical.",
          },
          {
            role: "user",
            content: prompt,
          },
        ],
        max_tokens: 500,
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[AI] OpenRouter error:", errorText);
      return getMockSuggestions(auditReport);
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    if (!aiResponse) {
      return getMockSuggestions(auditReport);
    }

    return {
      suggestions: aiResponse,
      source: "openrouter",
      model: FREE_MODEL,
    };
  } catch (err) {
    console.error("[AI] Error:", err.message);
    return getMockSuggestions(auditReport);
  }
}

/**
 * Build the prompt from audit report data
 */
function buildPrompt(report) {
  const { overallScore, categoryScores, checks, issues } = report;

  return `Analyze this website audit report and give suggestions for improvement:

OVERALL SCORE: ${overallScore}/100

CATEGORY SCORES:
${Object.entries(categoryScores || {}).map(([cat, score]) => `- ${cat}: ${score}/100`).join("\n")}

CHECKS:
- HTTPS: ${checks.https ? "Pass" : "Fail"}
- Status Code: ${checks.statusCode}
- Response Time: ${checks.responseTimeMs}ms
- Page Size: ${checks.pageSizeBytes} bytes
- Title: ${checks.title || "Missing"}
- Meta Description: ${checks.metaDescription || "Missing"}
- H1 Count: ${checks.h1Count}
- Image Alt Ratio: ${checks.imageAltTotal > 0 ? Math.round(((checks.imageAltTotal - checks.imageAltMissing) / checks.imageAltTotal) * 100) : 0}%
- Robots.txt: ${checks.robotsTxt ? "Found" : "Missing"}
- Sitemap.xml: ${checks.sitemapXml ? "Found" : "Missing"}
- Structured Data: ${checks.structuredData ? "Found" : "Missing"}

ISSUES IDENTIFIED:
${issues.map((i) => `- ${i}`).join("\n") || "None"}

Please provide:
1. Top 3 priorities to fix
2. Specific actionable suggestions for SEO, speed, accessibility, and content
3. Keep each suggestion under 2 sentences

Respond in a helpful, encouraging tone.`;
}

/**
 * Mock AI suggestions (used when no OpenRouter API key)
 * The assignment explicitly allows mocking services
 */
function getMockSuggestions(report) {
  const { overallScore, issues, checks } = report;

  const suggestions = [
    "## Top Priorities",
    issues.slice(0, 3).map((i) => `- Fix: ${i}`).join("\n") || "- No critical issues found",
    "",
    "## SEO Suggestions",
    checks.title === "" || !checks.title
      ? "- Add a descriptive page title (under 60 characters)"
      : "- Your title looks good. Consider adding keywords relevant to your business.",
    checks.metaDescription === "" || !checks.metaDescription
      ? "- Add a meta description (150-160 characters) to improve click-through rates"
      : "- Your meta description is present. Make sure it includes target keywords.",
    "",
    "## Speed Suggestions",
    checks.responseTimeMs > 2000
      ? "- Your site loads slowly. Optimize images, enable compression, and use a CDN."
      : "- Your response time is good. Keep monitoring as you add content.",
    checks.pageSizeBytes > 1000000
      ? "- Your page is large (>1MB). Compress images and minify CSS/JS."
      : "- Your page size is reasonable.",
    "",
    "## Accessibility Suggestions",
    checks.imageAltMissing > 0
      ? `- Add alt text to ${checks.imageAltMissing} image(s) for screen readers.`
      : "- Your images have alt text. Good for accessibility.",
    "",
    "## Content Suggestions",
    checks.h1Count === 0
      ? "- Add an H1 heading to help search engines understand your page topic."
      : "- Your heading structure looks good.",
    "",
    "## Technical Suggestions",
    !checks.robotsTxt
      ? "- Create a robots.txt file to guide search engine crawlers."
      : "- Your robots.txt is present.",
    !checks.sitemapXml
      ? "- Create a sitemap.xml to help search engines index your pages."
      : "- Your sitemap.xml is present.",
    !checks.structuredData
      ? "- Add schema.org structured data for better search result appearance."
      : "- Your structured data is present.",
  ];

  return {
    suggestions: suggestions.join("\n"),
    source: "mock",
    model: "mock-ai",
    note: "AI suggestions are mocked. Set OPENROUTER_API_KEY for real AI.",
  };
}
