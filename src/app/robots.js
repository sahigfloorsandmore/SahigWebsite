export default function robots() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sahig.ca";

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/admin/", "/api/"],
      },
      {
        userAgent: ["GPTBot", "PerplexityBot", "ClaudeBot", "Google-Extended", "CCBot", "Bingbot"],
        allow: ["/", "/blog/", "/about/", "/portfolio/"],
        disallow: ["/admin/", "/api/"],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
