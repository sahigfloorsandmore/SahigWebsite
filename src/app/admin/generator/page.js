"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  Sparkles, 
  Send, 
  CheckCircle, 
  ExternalLink, 
  RefreshCw, 
  FileText, 
  Search, 
  ShieldCheck, 
  HelpCircle, 
  Lightbulb, 
  ChevronRight, 
  ArrowLeft,
  Eye,
  Sliders,
  Layers,
  MapPin,
  Lock
} from "lucide-react";
import { 
  BLOG_CATEGORIES, 
  SERVICE_LOCATIONS, 
  CURATED_TOPIC_IDEAS, 
  CATEGORY_IMAGE_MAP,
  TOPIC_PHOTO_GALLERY,
  getTopicMatchedPhotos
} from "@/lib/ai-blog-generator";
import "./generator.css";

export default function AdminBlogGenerator() {
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");

  // Generator Options
  const [selectedCategory, setSelectedCategory] = useState("Flooring");
  const [customTopic, setCustomTopic] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("Metro Vancouver & Fraser Valley");
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Result Draft
  const [draft, setDraft] = useState(null);
  const [publishedUrl, setPublishedUrl] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [activeTab, setActiveTab] = useState("preview"); // 'preview' | 'edit'

  useEffect(() => {
    const saved = sessionStorage.getItem("adminPassword");
    if (saved) {
      setIsAuthenticated(true);
    }
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");

    if (!password) {
      setAuthError("Password is required.");
      return;
    }

    try {
      const res = await fetch("/api/blog", { headers: { "x-admin-password": password } });
      if (!res.ok) throw new Error();
      sessionStorage.setItem("adminPassword", password);
      setIsAuthenticated(true);
      setPassword("");
    } catch {
      setAuthError("Incorrect password.");
    }
  };

  const handleGenerate = async (suggestedTopic = null) => {
    const topicToUse = suggestedTopic || customTopic;
    setError("");
    setSuccess("");
    setPublishedUrl("");
    setGenerating(true);

    const pw = sessionStorage.getItem("adminPassword");

    try {
      const res = await fetch("/api/blog/auto-generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": pw
        },
        body: JSON.stringify({
          category: selectedCategory,
          topic: topicToUse,
          location: selectedLocation,
          publish: false
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to generate article");
      }

      setDraft(data.article);
      setSuccess("Article generated successfully! Review below and publish when ready.");
    } catch (err) {
      setError(err.message || "Something went wrong during generation.");
    } finally {
      setGenerating(false);
    }
  };

  const handlePublish = async () => {
    if (!draft) return;
    setError("");
    setSuccess("");
    setPublishing(true);

    const pw = sessionStorage.getItem("adminPassword");

    try {
      const res = await fetch("/api/blog", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": pw
        },
        body: JSON.stringify({
          ...draft,
          author: "Sahig",
          source: "AI Craftsman"
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || "Failed to publish article");
      }

      const liveUrl = `/blog/${draft.slug}`;
      setPublishedUrl(liveUrl);
      setSuccess("Article published live to Sahig Website!");
    } catch (err) {
      setError(err.message || "Failed to publish article.");
    } finally {
      setPublishing(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="generator-login-wrapper">
        <div className="generator-login-box glass-panel">
          <div className="generator-login-header">
            <div className="logo-icon-wrap">
              <Sparkles size={24} />
            </div>
            <h1>AI Blog Studio</h1>
            <p>Sahig Content & SEO Automation</p>
          </div>

          <form onSubmit={handleLogin} className="generator-login-form">
            <div className="form-group">
              <label>Admin Password</label>
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
            </div>

            {authError && <p className="error-msg">{authError}</p>}

            <button type="submit" className="btn btn-primary btn-block">
              <Lock size={16} />
              <span>Unlock AI Studio</span>
            </button>

            <Link href="/" className="back-link">
              <ArrowLeft size={14} /> Back to Sahig Website
            </Link>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="generator-page-wrapper">
      {/* Top Admin Navbar */}
      <header className="generator-topbar glass-panel">
        <div className="topbar-left">
          <Link href="/blog" className="topbar-brand">
            <Sparkles size={20} className="gold-icon" />
            <span>Sahig AI Blog Studio</span>
          </Link>
          <span className="badge-author">Author: Sahig</span>
        </div>
        <div className="topbar-right">
          <Link href="/admin/post" className="nav-btn">Photo Drafts</Link>
          <Link href="/admin/leads" className="nav-btn">Leads</Link>
          <Link href="/blog" className="nav-btn" target="_blank">View Blog</Link>
          <button onClick={() => { sessionStorage.removeItem("adminPassword"); setIsAuthenticated(false); }} className="logout-btn">
            Logout
          </button>
        </div>
      </header>

      <main className="generator-main container">
        {/* Alerts */}
        {error && <div className="alert-banner error-banner">{error}</div>}
        {success && (
          <div className="alert-banner success-banner">
            <div>{success}</div>
            {publishedUrl && (
              <Link href={publishedUrl} target="_blank" className="live-link-btn">
                <span>View Live Article</span>
                <ExternalLink size={14} />
              </Link>
            )}
          </div>
        )}

        <div className="generator-grid">
          {/* LEFT: Controls & Topic Research */}
          <aside className="generator-sidebar glass-panel">
            <h2>
              <Sliders size={18} />
              <span>Article Generator</span>
            </h2>

            {/* Category Selector */}
            <div className="form-group">
              <label>1. Content Pillar (6 Categories)</label>
              <div className="category-pill-grid">
                {BLOG_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`cat-pill ${selectedCategory === cat ? "active" : ""}`}
                    onClick={() => {
                      setSelectedCategory(cat);
                      setCustomTopic("");
                    }}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Service Location Selector */}
            <div className="form-group">
              <label>2. Target Service Area (SEO Geo-Target)</label>
              <div className="select-wrap">
                <MapPin size={15} className="input-icon" />
                <select 
                  value={selectedLocation} 
                  onChange={(e) => setSelectedLocation(e.target.value)}
                  className="custom-select"
                >
                  <option value="Metro Vancouver & Fraser Valley">Metro Vancouver & Fraser Valley (All 20 Cities)</option>
                  <option value="Abbotsford & Fraser Valley">Abbotsford & Fraser Valley</option>
                  <option value="Surrey, Langley & Delta">Surrey, Langley & Delta</option>
                  <option value="Vancouver, Burnaby & Richmond">Vancouver, Burnaby & Richmond</option>
                  <option value="North Vancouver & West Vancouver">North Vancouver & West Vancouver</option>
                  <option value="Coquitlam, Port Coquitlam & Port Moody">Tri-Cities (Coquitlam, PoCo, Port Moody)</option>
                </select>
              </div>
            </div>

            {/* Custom Topic Input */}
            <div className="form-group">
              <label>3. Custom Focus / Keyword (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Best flooring for hydronic radiant heat in Abbotsford"
                value={customTopic}
                onChange={(e) => setCustomTopic(e.target.value)}
                className="custom-input"
              />
            </div>

            {/* 1-Click Action */}
            <button
              onClick={() => handleGenerate()}
              disabled={generating}
              className="btn btn-primary btn-generate"
            >
              {generating ? (
                <>
                  <RefreshCw size={18} className="spinner" />
                  <span>Researching & Writing...</span>
                </>
              ) : (
                <>
                  <Sparkles size={18} />
                  <span>Research & Write Article</span>
                </>
              )}
            </button>

            {/* Trending Seed Topics for Selected Category */}
            <div className="trending-ideas-box">
              <label className="trending-label">
                <Search size={14} />
                <span>Trending Ideas for {selectedCategory}</span>
              </label>
              <div className="ideas-list">
                {(CURATED_TOPIC_IDEAS[selectedCategory] || []).map((idea, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="idea-chip"
                    onClick={() => {
                      setCustomTopic(idea);
                      handleGenerate(idea);
                    }}
                  >
                    <span>{idea}</span>
                    <ChevronRight size={14} className="chip-arrow" />
                  </button>
                ))}
              </div>
            </div>

            {/* SEO & GEO Feature Badges */}
            <div className="seo-features-box">
              <div className="feature-item">
                <ShieldCheck size={16} className="feature-icon" />
                <span>Craftsman Voice (Anti-AI Clichés)</span>
              </div>
              <div className="feature-item">
                <HelpCircle size={16} className="feature-icon" />
                <span>GEO Direct Answer & FAQ Schema</span>
              </div>
              <div className="feature-item">
                <CheckCircle size={16} className="feature-icon" />
                <span>Promotes <strong>sahig.ca</strong> & Free Quotes</span>
              </div>
            </div>
          </aside>

          {/* RIGHT: Generated Article Preview & Live Editor */}
          <section className="generator-content-area">
            {!draft && !generating && (
              <div className="empty-state glass-panel">
                <div className="empty-icon-wrap">
                  <FileText size={36} />
                </div>
                <h3>No Draft Loaded Yet</h3>
                <p>
                  Choose a content pillar on the left or pick a trending topic to automatically generate an authoritative, human-grade contractor guide.
                </p>
                <button
                  onClick={() => handleGenerate()}
                  className="btn btn-primary"
                >
                  <Sparkles size={16} />
                  <span>Generate 1st Trending Article</span>
                </button>
              </div>
            )}

            {generating && (
              <div className="generating-state glass-panel">
                <div className="generator-loader">
                  <div className="pulse-circle"></div>
                </div>
                <h3>Crafting Article with Master Tradesman Voice...</h3>
                <p>
                  Analyzing local BC building nuances, embedding GEO direct answer snippets, formatting comparison tables, and structuring FAQ schemas.
                </p>
              </div>
            )}

            {draft && !generating && (
              <div className="draft-editor-card glass-panel">
                {/* Draft Top Action Bar */}
                <div className="draft-header-bar">
                  <div className="tab-buttons">
                    <button
                      className={`tab-btn ${activeTab === "preview" ? "active" : ""}`}
                      onClick={() => setActiveTab("preview")}
                    >
                      <Eye size={15} />
                      <span>Article Preview</span>
                    </button>
                    <button
                      className={`tab-btn ${activeTab === "edit" ? "active" : ""}`}
                      onClick={() => setActiveTab("edit")}
                    >
                      <FileText size={15} />
                      <span>Edit Fields</span>
                    </button>
                  </div>

                  <div className="draft-actions">
                    <button
                      onClick={() => handleGenerate()}
                      className="btn btn-outline btn-sm"
                      title="Generate another variation"
                    >
                      <RefreshCw size={14} />
                      <span>Regenerate</span>
                    </button>
                    <button
                      onClick={handlePublish}
                      disabled={publishing}
                      className="btn btn-primary btn-sm"
                    >
                      {publishing ? (
                        <>
                          <RefreshCw size={14} className="spinner" />
                          <span>Publishing...</span>
                        </>
                      ) : (
                        <>
                          <Send size={14} />
                          <span>Publish Live</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Scorecard Strip */}
                <div className="scorecard-strip">
                  <div className="score-item">
                    <span className="score-label">Category</span>
                    <span className="score-val gold">{draft.category}</span>
                  </div>
                  <div className="score-item">
                    <span className="score-label">Author</span>
                    <span className="score-val">Sahig</span>
                  </div>
                  <div className="score-item">
                    <span className="score-label">Word Count</span>
                    <span className="score-val">{(draft.content || "").split(/\s+/).length} words</span>
                  </div>
                  <div className="score-item">
                    <span className="score-label">GEO Answer</span>
                    <span className="score-val status-green">✓ Ready</span>
                  </div>
                  <div className="score-item">
                    <span className="score-label">FAQs</span>
                    <span className="score-val status-green">{draft.faqs?.length || 0} Questions</span>
                  </div>
                </div>

                {/* PREVIEW TAB */}
                {activeTab === "preview" && (
                  <div className="preview-container">
                    <div className="preview-header">
                      <span className="preview-cat-badge">{draft.category}</span>
                      <h1 className="preview-title">{draft.title}</h1>
                      <p className="preview-lead">{draft.excerpt}</p>
                      <div className="preview-slug">
                        <strong>Target URL:</strong> /blog/{draft.slug}
                      </div>
                    </div>

                    {/* Featured Image Preview */}
                    <div className="preview-featured-image-box" style={{
                      position: "relative",
                      width: "100%",
                      height: "280px",
                      borderRadius: "12px",
                      overflow: "hidden",
                      marginBottom: "1.5rem",
                      border: "1px solid rgba(255, 255, 255, 0.12)"
                    }}>
                      <img
                        src={draft.image || CATEGORY_IMAGE_MAP[draft.category] || "/images/services/tile.png"}
                        alt={draft.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                      <div style={{
                        position: "absolute",
                        bottom: "10px",
                        left: "10px",
                        background: "rgba(11, 15, 23, 0.85)",
                        padding: "4px 10px",
                        borderRadius: "6px",
                        fontSize: "0.75rem",
                        color: "#facc15",
                        border: "1px solid rgba(234, 179, 8, 0.3)"
                      }}>
                        Cover Photo: {draft.category} HD
                      </div>
                    </div>

                    {draft.geoDirectAnswer && (
                      <div className="preview-geo-box">
                        <div className="preview-geo-title">
                          <CheckCircle size={16} />
                          <span>Direct Contractor Answer (GEO Snippet for AI Overviews & Perplexity)</span>
                        </div>
                        <p>{draft.geoDirectAnswer}</p>
                      </div>
                    )}

                    {draft.keyTakeaways && draft.keyTakeaways.length > 0 && (
                      <div className="preview-takeaways-box">
                        <h4>
                          <Lightbulb size={16} />
                          <span>Key Contractor Takeaways</span>
                        </h4>
                        <ul>
                          {draft.keyTakeaways.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="preview-body">
                      <pre className="markdown-display">{draft.content}</pre>
                    </div>

                    {draft.faqs && draft.faqs.length > 0 && (
                      <div className="preview-faqs">
                        <h4>
                          <HelpCircle size={16} />
                          <span>Structured FAQ Schema ({draft.faqs.length} Q&As)</span>
                        </h4>
                        <div className="faqs-list">
                          {draft.faqs.map((faq, i) => (
                            <div key={i} className="faq-box">
                              <strong>Q: {faq.question}</strong>
                              <p>A: {faq.answer}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* EDIT TAB */}
                {activeTab === "edit" && (
                  <div className="edit-container">
                    <div className="form-group">
                      <label>Headline Title</label>
                      <input
                        type="text"
                        value={draft.title}
                        onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                        className="custom-input"
                      />
                    </div>

                    <div className="form-group">
                      <label>URL Slug</label>
                      <input
                        type="text"
                        value={draft.slug}
                        onChange={(e) => setDraft({ ...draft, slug: e.target.value })}
                        className="custom-input"
                      />
                    </div>

                    {/* Cover Photo Picker */}
                    <div className="form-group">
                      <label>Cover Photo URL</label>
                      <input
                        type="text"
                        value={draft.image || ""}
                        onChange={(e) => setDraft({ ...draft, image: e.target.value })}
                        placeholder="https://..."
                        className="custom-input"
                      />
                      <small style={{ color: "#9ca3af", display: "block", marginTop: "4px" }}>
                        Click a thumbnail below to change cover photo for this topic:
                      </small>
                      <div style={{ display: "flex", gap: "8px", marginTop: "8px", flexWrap: "wrap" }}>
                        {((getTopicMatchedPhotos({ category: draft.category, topic: draft.title })) || TOPIC_PHOTO_GALLERY[draft.category] || []).map((imgUrl, i) => (
                          <div
                            key={i}
                            onClick={() => setDraft({ ...draft, image: imgUrl })}
                            style={{
                              width: "72px",
                              height: "50px",
                              borderRadius: "6px",
                              overflow: "hidden",
                              cursor: "pointer",
                              border: draft.image === imgUrl ? "2px solid #eab308" : "1px solid rgba(255,255,255,0.2)"
                            }}
                          >
                            <img src={imgUrl} alt="Thumbnail" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="form-group">
                      <label>Excerpt / Summary</label>
                      <textarea
                        rows={2}
                        value={draft.excerpt}
                        onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })}
                        className="custom-textarea"
                      />
                    </div>

                    <div className="form-group">
                      <label>GEO Direct Answer (for AI Search Engines)</label>
                      <textarea
                        rows={3}
                        value={draft.geoDirectAnswer}
                        onChange={(e) => setDraft({ ...draft, geoDirectAnswer: e.target.value })}
                        className="custom-textarea"
                      />
                    </div>

                    <div className="form-group">
                      <label>Article Content (Markdown)</label>
                      <textarea
                        rows={16}
                        value={draft.content}
                        onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                        className="custom-textarea code-font"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
