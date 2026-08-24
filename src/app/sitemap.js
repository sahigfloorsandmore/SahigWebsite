import { supabase } from "@/lib/supabase";
import { slugify } from "@/lib/ai-blog-generator";

export const dynamic = "force-dynamic";

export default async function sitemap() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://sahig.ca";

  const staticRoutes = [
    {
      url: `${baseUrl}`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/about`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/portfolio`,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 0.8,
    },
    {
      url: `${baseUrl}/blog`,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 0.9,
    },
  ];

  try {
    const { data: posts } = await supabase
      .from("blog_posts")
      .select("id, title, slug, date");

    const blogRoutes = (posts || []).map((post) => {
      const slug = post.slug || slugify(post.title) || post.id;
      return {
        url: `${baseUrl}/blog/${slug}`,
        lastModified: post.date ? new Date(post.date) : new Date(),
        changeFrequency: "weekly",
        priority: 0.8,
      };
    });

    return [...staticRoutes, ...blogRoutes];
  } catch (error) {
    console.error("Sitemap generation error:", error);
    return staticRoutes;
  }
}
