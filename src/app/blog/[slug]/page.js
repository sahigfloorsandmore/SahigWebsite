import Link from "next/link";
import { notFound } from "next/navigation";
import { 
  ArrowLeft, 
  Calendar, 
  Clock, 
  User, 
  Tag, 
  Share2, 
  CheckCircle2, 
  HelpCircle, 
  Lightbulb, 
  Building2, 
  PhoneCall, 
  ArrowRight,
  ShieldCheck,
  Camera
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Script from "next/script";
import { supabase } from "@/lib/supabase";
import { slugify, CATEGORY_IMAGE_MAP, getTopicMatchedPhotos } from "@/lib/ai-blog-generator";
import "./article.css";

export const dynamic = "force-dynamic";

function resolveCategory(p) {
  if (p.category && p.category !== "Flooring" && p.category.trim() !== "") {
    return p.category;
  }
  if (p.source && p.source.includes("|")) {
    const parts = p.source.split("|");
    const extracted = parts[parts.length - 1].trim();
    if (extracted) return extracted;
  }
  const text = `${p.title || ""} ${p.content || ""} ${p.excerpt || ""}`.toLowerCase();
  if (text.includes("renovat") || text.includes("load-bearing") || text.includes("basement suite") || text.includes("open-concept")) return "Renovation";
  if (text.includes("remodel") || text.includes("curbless") || text.includes("bathroom") || text.includes("kitchen island") || text.includes("shower")) return "Remodelling";
  if (text.includes("design and build") || text.includes("design-build") || text.includes("architectur") || text.includes("millwork")) return "Design and Build";
  if (text.includes("mechanical") || text.includes("radiant heat") || text.includes("hydronic") || text.includes("hvac") || text.includes("plumbing") || text.includes("heat pump")) return "Mechanical";
  if (text.includes("landscap") || text.includes("paver") || text.includes("patio") || text.includes("drainage") || text.includes("retaining wall") || text.includes("deck")) return "Landscaping";
  return p.category || "Flooring";
}

// Helper to fetch a post by slug or ID
async function getPost(slug) {
  try {
    const { data: posts, error } = await supabase
      .from("blog_posts")
      .select("*");

    if (error || !posts) return null;

    const matched = posts.find((p) => {
      const computedSlug = p.slug || slugify(p.title) || p.id;
      return computedSlug === slug || p.id === slug;
    });

    if (!matched) return null;

    const category = resolveCategory(matched);

    return {
      id: matched.id,
      slug: matched.slug || slugify(matched.title) || matched.id,
      title: matched.title,
      excerpt: matched.excerpt,
      content: matched.content,
      image: matched.image || CATEGORY_IMAGE_MAP[category] || "/images/services/tile.png",
      date: matched.date,
      category,
      author: matched.author || "Sahig",
      source: matched.source || "Manual",
      geoDirectAnswer: matched.geo_direct_answer || null,
      keyTakeaways: Array.isArray(matched.key_takeaways) ? matched.key_takeaways : [],
      proTips: Array.isArray(matched.pro_tips) ? matched.pro_tips : [],
      faqs: Array.isArray(matched.faqs) ? matched.faqs : [],
      tags: Array.isArray(matched.tags) ? matched.tags : [],
      media: matched.media || []
    };
  } catch (err) {
    console.error("Error loading blog post:", err);
    return null;
  }
}

// Fetch 3 related posts
async function getRelatedPosts(currentId, currentCategory) {
  try {
    const { data: posts } = await supabase
      .from("blog_posts")
      .select("id, title, excerpt, image, date, category, slug")
      .neq("id", currentId)
      .limit(3);

    return (posts || []).map((p) => ({
      id: p.id,
      slug: p.slug || slugify(p.title) || p.id,
      title: p.title,
      excerpt: p.excerpt,
      image: p.image || CATEGORY_IMAGE_MAP[p.category] || "/images/services/tile.png",
      date: p.date,
      category: p.category || "Flooring"
    }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    return {
      title: "Article Not Found | Sahig Floors and More",
      description: "The requested blog article could not be found."
    };
  }

  const postUrl = `https://sahig.ca/blog/${post.slug}`;
  const ogImage = post.image.startsWith("http") ? post.image : `https://sahig.ca${post.image}`;

  return {
    title: `${post.title} | Sahig Floors and More`,
    description: post.excerpt || `${post.title} - Expert contractor guide by Sahig Floors and More.`,
    keywords: [...post.tags, post.category, "Sahig", "Abbotsford", "Metro Vancouver", "Fraser Valley", "flooring", "renovation"],
    authors: [{ name: post.author || "Sahig" }],
    creator: "Sahig",
    publisher: "Sahig Floors and More",
    alternates: {
      canonical: postUrl
    },
    openGraph: {
      title: post.title,
      description: post.excerpt,
      url: postUrl,
      type: "article",
      publishedTime: post.date,
      authors: [post.author || "Sahig"],
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: post.title
        }
      ]
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [ogImage]
    }
  };
}

// Simple Markdown parser for clean, semantic HTML rendering
function renderMarkdown(content) {
  if (!content) return "";

  const lines = content.split("\n");
  const html = [];
  let inList = false;
  let inTable = false;
  let tableRows = [];

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();

    // Table handling
    if (line.startsWith("|") && line.endsWith("|")) {
      if (line.includes("---")) continue; // separator row
      if (!inTable) {
        inTable = true;
        tableRows = [];
      }
      const cells = line.split("|").slice(1, -1).map(c => c.trim());
      tableRows.push(cells);
      continue;
    } else if (inTable) {
      inTable = false;
      if (tableRows.length > 0) {
        const header = tableRows[0];
        const rows = tableRows.slice(1);
        let tableHtml = `<div class="article-table-wrapper"><table class="article-table"><thead><tr>`;
        header.forEach(h => { tableHtml += `<th>${formatInline(h)}</th>`; });
        tableHtml += `</tr></thead><tbody>`;
        rows.forEach(r => {
          tableHtml += `<tr>`;
          r.forEach(c => { tableHtml += `<td>${formatInline(c)}</td>`; });
          tableHtml += `</tr>`;
        });
        tableHtml += `</tbody></table></div>`;
        html.push(tableHtml);
      }
    }

    if (line === "") {
      if (inList) {
        html.push("</ul>");
        inList = false;
      }
      continue;
    }

    // In-article image / figure
    const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)/);
    if (imgMatch) {
      if (inList) { html.push("</ul>"); inList = false; }
      const altText = imgMatch[1] || "Trade craftsmanship visual detail";
      const srcUrl = imgMatch[2];
      html.push(`
        <figure class="article-figure">
          <div class="article-figure-img-wrap">
            <img src="${srcUrl}" alt="${altText}" class="article-figure-img" loading="lazy" />
          </div>
          <figcaption class="article-figure-caption">
            <span class="caption-icon">📸</span> ${formatInline(altText)}
          </figcaption>
        </figure>
      `);
      continue;
    }

    // Figure subcaption
    if (line.startsWith("*Figure") || line.startsWith("*Note:")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<p class="article-figure-subcaption">${formatInline(line)}</p>`);
      continue;
    }

    // Headings
    if (line.startsWith("### ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h3 class="article-h3">${formatInline(line.slice(4))}</h3>`);
      continue;
    }
    if (line.startsWith("## ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h2 class="article-h2">${formatInline(line.slice(3))}</h2>`);
      continue;
    }
    if (line.startsWith("# ")) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<h2 class="article-h2">${formatInline(line.slice(2))}</h2>`);
      continue;
    }

    // Unordered list
    if (line.startsWith("- ") || line.startsWith("* ")) {
      if (!inList) {
        html.push("<ul class=\"article-list\">");
        inList = true;
      }
      html.push(`<li>${formatInline(line.slice(2))}</li>`);
      continue;
    }

    // Numbered list
    const numberedMatch = line.match(/^(\d+)\.\s+(.*)/);
    if (numberedMatch) {
      if (inList) { html.push("</ul>"); inList = false; }
      html.push(`<p class="article-numbered-item"><strong>${numberedMatch[1]}.</strong> ${formatInline(numberedMatch[2])}</p>`);
      continue;
    }

    // Standard paragraph
    if (inList) {
      html.push("</ul>");
      inList = false;
    }
    html.push(`<p class="article-p">${formatInline(line)}</p>`);
  }

  if (inList) html.push("</ul>");
  if (inTable && tableRows.length > 0) {
    const header = tableRows[0];
    const rows = tableRows.slice(1);
    let tableHtml = `<div class="article-table-wrapper"><table class="article-table"><thead><tr>`;
    header.forEach(h => { tableHtml += `<th>${formatInline(h)}</th>`; });
    tableHtml += `</tr></thead><tbody>`;
    rows.forEach(r => {
      tableHtml += `<tr>`;
      r.forEach(c => { tableHtml += `<td>${formatInline(c)}</td>`; });
      tableHtml += `</tr>`;
    });
    tableHtml += `</tbody></table></div>`;
    html.push(tableHtml);
  }

  return html.join("\n");
}

function formatInline(text) {
  if (!text) return "";
  return text
    .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.*?)\*/g, "<em>$1</em>")
    .replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" class="article-inline-link" target="_blank" rel="noopener noreferrer">$1</a>');
}

export default async function BlogPostPage({ params }) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    notFound();
  }

  const relatedPosts = await getRelatedPosts(post.id, post.category);
  const wordCount = (post.content || "").split(/\s+/).length;
  const readMinutes = Math.max(3, Math.ceil(wordCount / 200));

  // JSON-LD Structured Data for Article + FAQPage + Breadcrumbs
  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "mainEntityOfPage": {
      "@type": "WebPage",
      "@id": `https://sahig.ca/blog/${post.slug}`
    },
    "headline": post.title,
    "description": post.excerpt,
    "image": post.image.startsWith("http") ? post.image : `https://sahig.ca${post.image}`,
    "datePublished": post.date,
    "dateModified": post.date,
    "author": {
      "@type": "Person",
      "name": "Sahig",
      "jobTitle": "Master Contractor & Craftsman",
      "worksFor": {
        "@type": "Organization",
        "name": "Sahig Floors and More",
        "url": "https://sahig.ca"
      }
    },
    "publisher": {
      "@type": "Organization",
      "name": "Sahig Floors and More",
      "logo": {
        "@type": "ImageObject",
        "url": "https://sahig.ca/icon.png"
      }
    },
    "articleSection": post.category,
    "keywords": (post.tags || []).join(", ")
  };

  const faqSchema = post.faqs && post.faqs.length > 0 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": post.faqs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  } : null;

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://sahig.ca"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Blog",
        "item": "https://sahig.ca/blog"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": post.title,
        "item": `https://sahig.ca/blog/${post.slug}`
      }
    ]
  };

  return (
    <div className="article-page-wrapper">
      <Navbar />

      {/* JSON-LD Schemas */}
      <Script
        id="article-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleSchema) }}
      />
      {faqSchema && (
        <Script
          id="faq-schema"
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
        />
      )}
      <Script
        id="breadcrumb-schema"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <article className="article-main-container">
        {/* Breadcrumb Header */}
        <nav className="article-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/" className="crumb-link">Home</Link>
          <span className="crumb-sep">/</span>
          <Link href="/blog" className="crumb-link">Blog</Link>
          <span className="crumb-sep">/</span>
          <span className="crumb-current">{post.category}</span>
        </nav>

        {/* Article Header */}
        <header className="article-header">
          <div className="article-category-badge">{post.category}</div>
          <h1 className="article-title">{post.title}</h1>
          <p className="article-lead">{post.excerpt}</p>

          <div className="article-meta-bar">
            <div className="meta-item">
              <User size={15} />
              <span>By <strong>Sahig</strong></span>
            </div>
            <div className="meta-sep">•</div>
            <div className="meta-item">
              <Calendar size={15} />
              <span>{new Date(post.date).toLocaleDateString("en-CA", { month: "short", day: "numeric", year: "numeric" })}</span>
            </div>
            <div className="meta-sep">•</div>
            <div className="meta-item">
              <Clock size={15} />
              <span>{readMinutes} min read</span>
            </div>
          </div>
        </header>

        {/* Featured Hero Banner */}
        <div className="article-featured-image-box">
          <img src={post.image} alt={post.title} className="article-featured-image" />
          <div className="image-overlay-glow"></div>
        </div>

        {/* GEO Direct Answer Callout Box (Optimized for AI Overviews & Perplexity) */}
        {post.geoDirectAnswer && (
          <section className="geo-direct-answer-card glass-panel" aria-label="Quick Contractor Direct Answer">
            <div className="geo-header">
              <div className="geo-icon-badge">
                <CheckCircle2 size={18} />
              </div>
              <div>
                <span className="geo-label">Direct Contractor Answer (GEO Summary)</span>
                <p className="geo-subtext">Verified by Sahig Floors and More for Metro Vancouver & Fraser Valley properties</p>
              </div>
            </div>
            <p className="geo-answer-text">{post.geoDirectAnswer}</p>
          </section>
        )}

        {/* Key Takeaways Callout */}
        {post.keyTakeaways && post.keyTakeaways.length > 0 && (
          <section className="key-takeaways-card glass-panel" aria-label="Key Takeaways">
            <h2 className="takeaways-title">
              <Lightbulb size={18} />
              <span>Key Contractor Takeaways</span>
            </h2>
            <ul className="takeaways-list">
              {post.keyTakeaways.map((takeaway, idx) => (
                <li key={idx}>
                  <CheckCircle2 size={16} className="takeaway-bullet-icon" />
                  <span>{takeaway}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Article Body Content */}
        <div 
          className="article-body-content"
          dangerouslySetInnerHTML={{ __html: renderMarkdown(post.content) }}
        />

        {/* Contractor Pro Tips Box */}
        {post.proTips && post.proTips.length > 0 && (
          <section className="contractor-tips-card glass-panel">
            <div className="tips-header">
              <ShieldCheck size={20} className="tips-icon" />
              <h3>Sahig&apos;s Jobsite Pro Tips</h3>
            </div>
            <div className="tips-grid">
              {post.proTips.map((tip, idx) => (
                <div key={idx} className="tip-box">
                  <span className="tip-number">0{idx + 1}</span>
                  <p>{tip}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Visual Jobsite & Material Photo Gallery */}
        {(() => {
          const galleryPhotos = post.galleryImages || getTopicMatchedPhotos({ category: post.category, topic: post.title });
          if (!galleryPhotos || galleryPhotos.length <= 1) return null;
          return (
            <section className="article-visual-gallery-section" aria-label="Visual Field Details">
              <div className="section-title-wrap">
                <Camera size={22} className="gallery-main-icon" />
                <h2>Visual Field Details & Materials</h2>
              </div>
              <p className="gallery-section-sub">
                Explore real-world jobsite tolerances, material close-ups, and craftsmanship details for this topic.
              </p>
              <div className="article-gallery-grid">
                {galleryPhotos.map((photoUrl, idx) => (
                  <div key={idx} className="article-gallery-card">
                    <img src={photoUrl} alt={`${post.title} visual detail ${idx + 1}`} loading="lazy" />
                    <div className="article-gallery-overlay">
                      <span>Field Detail 0{idx + 1}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {/* FAQ Accordion Section */}
        {post.faqs && post.faqs.length > 0 && (
          <section className="article-faqs-section" aria-label="Frequently Asked Questions">
            <div className="section-title-wrap">
              <HelpCircle size={22} className="faq-main-icon" />
              <h2>Frequently Asked Questions</h2>
            </div>
            <div className="faqs-grid">
              {post.faqs.map((faq, idx) => (
                <div key={idx} className="faq-item glass-panel">
                  <h3 className="faq-question">{faq.question}</h3>
                  <p className="faq-answer">{faq.answer}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Tags / Service Locations */}
        {post.tags && post.tags.length > 0 && (
          <div className="article-tags-wrap">
            <Tag size={15} />
            <span className="tags-label">Topics:</span>
            <div className="tags-chips">
              {post.tags.map((tag, idx) => (
                <span key={idx} className="tag-chip">{tag}</span>
              ))}
            </div>
          </div>
        )}

        {/* Prominent Sahig Call-To-Action (CTA) */}
        <section className="article-cta-banner glass-panel">
          <div className="cta-content">
            <div className="cta-badge">
              <Building2 size={16} />
              <span>Serving Metro Vancouver & the Fraser Valley</span>
            </div>
            <h2>Ready to Elevate Your Home with Sahig?</h2>
            <p>
              Whether you need precision hardwood or LVP flooring, full-scale home renovations, custom bathroom remodelling, or exterior living construction — our master crew at <strong>Sahig Floors and More</strong> is here to help.
            </p>
            <div className="cta-actions">
              <Link href="/#contact" className="btn btn-primary">
                <span>Book Free On-Site Consultation</span>
                <ArrowRight size={16} />
              </Link>
              <a href="tel:7789567287" className="btn btn-outline">
                <PhoneCall size={16} />
                <span>Call Sahig Now (778-956-7287)</span>
              </a>
            </div>
          </div>
        </section>

        {/* Author Bio Box */}
        <section className="article-author-card glass-panel">
          <div className="author-avatar-badge">S</div>
          <div className="author-info">
            <h3>Written by Sahig</h3>
            <p className="author-role">Master Craftsman & Project Lead at Sahig Floors and More</p>
            <p className="author-bio">
              With over 15 years of trade experience in flooring installation, structural renovations, custom tile work, and design-build projects across Vancouver, Surrey, Burnaby, Richmond, Abbotsford, and the Fraser Valley.
            </p>
            <Link href="https://sahig.ca" className="author-link">
              Learn more at sahig.ca <ArrowRight size={14} />
            </Link>
          </div>
        </section>

        {/* Back Link */}
        <div className="article-footer-nav">
          <Link href="/blog" className="back-to-blog-btn">
            <ArrowLeft size={16} />
            <span>Back to All Articles</span>
          </Link>
        </div>

        {/* Related Posts */}
        {relatedPosts.length > 0 && (
          <section className="related-articles-section">
            <h2 className="related-title">Recommended Guides & Projects</h2>
            <div className="related-grid">
              {relatedPosts.map((rel) => (
                <Link key={rel.id} href={`/blog/${rel.slug}`} className="related-card glass-panel">
                  <div className="related-img-wrap">
                    <img src={rel.image} alt={rel.title} />
                    <span className="related-cat-badge">{rel.category}</span>
                  </div>
                  <div className="related-body">
                    <h3>{rel.title}</h3>
                    <p>{rel.excerpt}</p>
                    <span className="read-more-link">
                      Read Guide <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

      </article>

      <Footer />
    </div>
  );
}
