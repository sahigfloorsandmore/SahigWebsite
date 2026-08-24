import { supabase } from "@/lib/supabase";
import { generateFullBlogArticle, BLOG_CATEGORIES } from "@/lib/ai-blog-generator";

export const dynamic = "force-dynamic";

function verifyAuth(req) {
  const passwordHeader = req.headers.get("x-admin-password");
  const authHeader = req.headers.get("authorization");
  const url = new URL(req.url);
  const keyParam = url.searchParams.get("key");

  const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";
  const cronSecret = process.env.CRON_SECRET || configuredPassword;

  if (passwordHeader === configuredPassword) return true;
  if (keyParam === configuredPassword || keyParam === cronSecret) return true;
  if (authHeader && (authHeader === `Bearer ${cronSecret}` || authHeader === `Bearer ${configuredPassword}`)) return true;

  return false;
}

// POST: Generate & optionally publish an automated human-grade blog article
export async function POST(req) {
  try {
    if (!verifyAuth(req)) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const { category, topic, location, targetKeywords, publish = false } = body;

    const article = await generateFullBlogArticle({
      category,
      topic,
      location,
      targetKeywords
    });

    if (publish) {
      const newPost = {
        id: Date.now().toString(),
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        content: article.content,
        image: article.image || "/images/services/tile.png",
        date: article.date || new Date().toISOString(),
        source: "AI Craftsman",
        category: article.category,
        author: "Sahig",
        geo_direct_answer: article.geoDirectAnswer,
        key_takeaways: article.keyTakeaways,
        pro_tips: article.proTips,
        faqs: article.faqs,
        tags: article.tags,
        is_video: false,
        media: [{ type: "image", url: article.image || "/images/services/tile.png" }]
      };

      let { error } = await supabase.from("blog_posts").insert(newPost);

      if (error) {
        // Tier 2: Standard payload with media
        const standardRecord = {
          id: newPost.id,
          title: newPost.title,
          excerpt: newPost.excerpt,
          content: newPost.content,
          image: newPost.image,
          date: newPost.date,
          source: newPost.source,
          media: newPost.media
        };
        let tier2 = await supabase.from("blog_posts").insert(standardRecord);
        error = tier2.error;

        // Tier 3: Minimal base table columns
        if (error) {
          const minimalRecord = {
            id: newPost.id,
            title: newPost.title,
            excerpt: newPost.excerpt,
            content: newPost.content,
            image: newPost.image,
            date: newPost.date,
            source: newPost.source
          };
          let tier3 = await supabase.from("blog_posts").insert(minimalRecord);
          error = tier3.error;
        }
      }

      if (error) throw error;

      return Response.json({
        success: true,
        published: true,
        post: newPost,
        url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://sahig.ca"}/blog/${newPost.slug}`
      });
    }

    return Response.json({
      success: true,
      published: false,
      article
    });
  } catch (error) {
    console.error("Auto-Generate Error:", error);
    return Response.json(
      { message: error.message || "Failed to generate blog article" },
      { status: 500 }
    );
  }
}

// GET: Cron trigger endpoint for autonomous recurring publishing
export async function GET(req) {
  try {
    if (!verifyAuth(req)) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const url = new URL(req.url);
    const categoryParam = url.searchParams.get("category");
    const autoPublish = url.searchParams.get("publish") !== "false"; // default true on GET cron

    // Pick category or randomly cycle through all 6 pillars
    const category = categoryParam && BLOG_CATEGORIES.includes(categoryParam)
      ? categoryParam
      : BLOG_CATEGORIES[Math.floor(Math.random() * BLOG_CATEGORIES.length)];

    const article = await generateFullBlogArticle({ category });

    if (autoPublish) {
      const newPost = {
        id: Date.now().toString(),
        slug: article.slug,
        title: article.title,
        excerpt: article.excerpt,
        content: article.content,
        image: article.image || "/images/services/tile.png",
        date: new Date().toISOString(),
        source: "AI Craftsman",
        category: article.category,
        author: "Sahig",
        geo_direct_answer: article.geoDirectAnswer,
        key_takeaways: article.keyTakeaways,
        pro_tips: article.proTips,
        faqs: article.faqs,
        tags: article.tags,
        is_video: false,
        media: [{ type: "image", url: article.image || "/images/services/tile.png" }]
      };

      let { error } = await supabase.from("blog_posts").insert(newPost);

      if (error) {
        // Tier 2: Standard payload with media
        const standardRecord = {
          id: newPost.id,
          title: newPost.title,
          excerpt: newPost.excerpt,
          content: newPost.content,
          image: newPost.image,
          date: newPost.date,
          source: newPost.source,
          media: newPost.media
        };
        let tier2 = await supabase.from("blog_posts").insert(standardRecord);
        error = tier2.error;

        // Tier 3: Minimal base table columns
        if (error) {
          const minimalRecord = {
            id: newPost.id,
            title: newPost.title,
            excerpt: newPost.excerpt,
            content: newPost.content,
            image: newPost.image,
            date: newPost.date,
            source: newPost.source
          };
          let tier3 = await supabase.from("blog_posts").insert(minimalRecord);
          error = tier3.error;
        }
      }

      if (error) throw error;

      return Response.json({
        success: true,
        message: "Automated article successfully generated and published",
        post: newPost,
        url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://sahig.ca"}/blog/${newPost.slug}`
      });
    }

    return Response.json({ success: true, article });
  } catch (error) {
    console.error("Auto-Generate GET Cron Error:", error);
    return Response.json({ message: error.message || "Cron generation failed" }, { status: 500 });
  }
}
