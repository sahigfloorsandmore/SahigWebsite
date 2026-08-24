import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

// Normalize/validate a media gallery array. Each item is
// { type: "image" | "video", url: string }. Returns a clean array.
function normalizeMedia(media) {
  if (!Array.isArray(media)) return [];
  return media
    .filter(
      (item) =>
        item &&
        (item.type === "image" || item.type === "video") &&
        typeof item.url === "string" &&
        item.url.trim() !== ""
    )
    .map((item) => ({ type: item.type, url: item.url.trim() }));
}

// The cover/thumbnail is the first image in the gallery (if any).
function firstImage(media) {
  const found = normalizeMedia(media).find((item) => item.type === "image");
  return found ? found.url : null;
}


// Helper to dispatch cross-posting webhooks
async function dispatchCrossPosting(post) {
  try {
    const { data: settings } = await supabase
      .from("settings")
      .select("*")
      .eq("key", "config")
      .single();

    if (!settings) return;

    const payload = {
      title: post.title,
      content: post.content,
      image: post.image,
      date: post.date,
      url: `${process.env.NEXT_PUBLIC_SITE_URL || "https://sahig.ca"}/blog`
    };

    if (settings.instagram_webhook) {
      fetch(settings.instagram_webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch((e) => console.error("Instagram dispatch failed:", e));
    }

    if (settings.linkedin_webhook) {
      fetch(settings.linkedin_webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch((e) => console.error("LinkedIn dispatch failed:", e));
    }
  } catch (error) {
    console.error("Cross-posting dispatch error:", error);
  }
}

function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resolveCategory(p) {
  if (p.category && p.category !== "Flooring" && p.category.trim() !== "") {
    return p.category;
  }
  if (p.source && p.source.includes("|")) {
    const parts = p.source.split("|");
    const extracted = parts[parts.length - 1].trim();
    if (extracted) return extracted;
  }
  // Intelligent content heuristic
  const text = `${p.title || ""} ${p.content || ""} ${p.excerpt || ""}`.toLowerCase();
  if (text.includes("renovat") || text.includes("load-bearing") || text.includes("basement suite") || text.includes("open-concept")) return "Renovation";
  if (text.includes("remodel") || text.includes("curbless") || text.includes("bathroom") || text.includes("kitchen island") || text.includes("shower")) return "Remodelling";
  if (text.includes("design and build") || text.includes("design-build") || text.includes("architectur") || text.includes("millwork")) return "Design and Build";
  if (text.includes("mechanical") || text.includes("radiant heat") || text.includes("hydronic") || text.includes("hvac") || text.includes("plumbing") || text.includes("heat pump")) return "Mechanical";
  if (text.includes("landscap") || text.includes("paver") || text.includes("patio") || text.includes("drainage") || text.includes("retaining wall") || text.includes("deck")) return "Landscaping";
  return p.category || "Flooring";
}

// Public Fetch Blog Posts (List or Single by slug/id)
export async function GET(req) {
  try {
    const url = new URL(req.url);
    const slugQuery = url.searchParams.get("slug");
    const idQuery = url.searchParams.get("id");

    const { data: posts, error } = await supabase
      .from("blog_posts")
      .select("*")
      .order("date", { ascending: false });

    if (error) throw error;

    const mappedPosts = (posts || []).map((p) => {
      const slug = p.slug || slugify(p.title) || p.id;
      const category = resolveCategory(p);
      return {
        id: p.id,
        slug,
        title: p.title,
        excerpt: p.excerpt,
        content: p.content,
        image: p.image,
        date: p.date,
        source: p.source && p.source.includes("Facebook") ? "Facebook" : "Article",
        rawSource: p.source,
        sourceUrl: p.source_url,
        isVideo: p.is_video,
        category,
        author: p.author || "Sahig",
        geoDirectAnswer: p.geo_direct_answer || null,
        keyTakeaways: Array.isArray(p.key_takeaways) ? p.key_takeaways : [],
        proTips: Array.isArray(p.pro_tips) ? p.pro_tips : [],
        faqs: Array.isArray(p.faqs) ? p.faqs : [],
        tags: Array.isArray(p.tags) ? p.tags : [],
        media: normalizeMedia(p.media)
      };
    });

    if (slugQuery) {
      const single = mappedPosts.find((p) => p.slug === slugQuery || p.id === slugQuery);
      if (!single) {
        return Response.json({ message: "Post not found" }, { status: 404 });
      }
      return Response.json(single);
    }

    if (idQuery) {
      const single = mappedPosts.find((p) => p.id === idQuery);
      if (!single) {
        return Response.json({ message: "Post not found" }, { status: 404 });
      }
      return Response.json(single);
    }

    return Response.json(mappedPosts);
  } catch (error) {
    console.error("Blog GET Error:", error);
    return Response.json({ message: "Failed to read blog database" }, { status: 500 });
  }
}

// Authenticated Create Blog Post
export async function POST(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const body = await req.json();
    const { title, excerpt, content, image } = body;
    const media = normalizeMedia(body.media);

    if (!title || !content) {
      return Response.json({ message: "Title and content are required" }, { status: 400 });
    }

    const assignedCategory = body.category || "Flooring";

    const newPost = {
      id: Date.now().toString(),
      slug: body.slug ? slugify(body.slug) : slugify(title),
      title,
      excerpt: excerpt || (content.length > 130 ? `${content.substring(0, 130)}...` : content),
      content,
      image: firstImage(media) || image || "/images/services/tile.png",
      date: body.date || new Date().toISOString(),
      source: body.source === "Facebook" ? "Facebook" : `AI Craftsman | ${assignedCategory}`,
      category: assignedCategory,
      author: body.author || "Sahig",
      geo_direct_answer: body.geoDirectAnswer || body.geo_direct_answer || null,
      key_takeaways: Array.isArray(body.keyTakeaways) ? body.keyTakeaways : Array.isArray(body.key_takeaways) ? body.key_takeaways : [],
      pro_tips: Array.isArray(body.proTips) ? body.proTips : Array.isArray(body.pro_tips) ? body.pro_tips : [],
      faqs: Array.isArray(body.faqs) ? body.faqs : [],
      tags: Array.isArray(body.tags) ? body.tags : [],
      media
    };

    // Multi-tier resilient insert
    let { error } = await supabase.from("blog_posts").insert(newPost);

    if (error) {
      // Tier 2: Standard payload with media (omits is_video and custom rich columns)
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

      // Tier 3: Minimal guaranteed base table columns only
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

    // Asynchronously trigger cross-posting social integrations
    dispatchCrossPosting(newPost);

    return Response.json({ success: true, post: { ...newPost, isVideo: false } });
  } catch (error) {
    console.error("Blog POST Error:", error);
    return Response.json({ message: error.message || "Failed to save blog post" }, { status: 500 });
  }
}

// Authenticated Edit/Update Blog Post
export async function PUT(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const body = await req.json();
    const { id, title, excerpt, content, image } = body;
    const media = normalizeMedia(body.media);

    if (!id || !title || !content) {
      return Response.json({ message: "Post ID, title and content are required" }, { status: 400 });
    }

    const updatedExcerpt = excerpt || (content.length > 130 ? `${content.substring(0, 130)}...` : content);

    const updatePayload = {
      title,
      excerpt: updatedExcerpt,
      content,
      image: firstImage(media) || image || "/images/services/tile.png",
      media,
      category: body.category || "Flooring",
      author: body.author || "Sahig",
      geo_direct_answer: body.geoDirectAnswer || body.geo_direct_answer || null,
      key_takeaways: Array.isArray(body.keyTakeaways) ? body.keyTakeaways : Array.isArray(body.key_takeaways) ? body.key_takeaways : [],
      pro_tips: Array.isArray(body.proTips) ? body.proTips : Array.isArray(body.pro_tips) ? body.pro_tips : [],
      faqs: Array.isArray(body.faqs) ? body.faqs : [],
      tags: Array.isArray(body.tags) ? body.tags : []
    };

    let { data: updatedPost, error } = await supabase
      .from("blog_posts")
      .update(updatePayload)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      const coreUpdate = {
        title,
        excerpt: updatedExcerpt,
        content,
        image: firstImage(media) || image || "/images/services/tile.png",
        media
      };
      let tier2 = await supabase
        .from("blog_posts")
        .update(coreUpdate)
        .eq("id", id)
        .select()
        .single();
      updatedPost = tier2.data;
      error = tier2.error;

      if (error) {
        const minimalUpdate = {
          title,
          excerpt: updatedExcerpt,
          content,
          image: firstImage(media) || image || "/images/services/tile.png"
        };
        let tier3 = await supabase
          .from("blog_posts")
          .update(minimalUpdate)
          .eq("id", id)
          .select()
          .single();
        updatedPost = tier3.data;
        error = tier3.error;
      }
    }

    if (error) throw error;

    const mappedPost = {
      id: updatedPost.id,
      slug: updatedPost.slug || slugify(updatedPost.title) || updatedPost.id,
      title: updatedPost.title,
      excerpt: updatedPost.excerpt,
      content: updatedPost.content,
      image: updatedPost.image,
      date: updatedPost.date,
      source: updatedPost.source,
      sourceUrl: updatedPost.source_url,
      isVideo: updatedPost.is_video,
      media: normalizeMedia(updatedPost.media)
    };

    return Response.json({ success: true, post: mappedPost });
  } catch (error) {
    console.error("Blog PUT Error:", error);
    return Response.json({ message: error.message || "Failed to update blog post" }, { status: 500 });
  }
}

// Authenticated Delete Blog Post
export async function DELETE(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return Response.json({ message: "Post ID is required" }, { status: 400 });
    }

    const { error } = await supabase
      .from("blog_posts")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return Response.json({ success: true });
  } catch (error) {
    console.error("Blog DELETE Error:", error);
    return Response.json({ message: "Failed to delete blog post" }, { status: 500 });
  }
}

