"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser, BLOG_MEDIA_BUCKET } from "@/lib/supabase-browser";
import "./post.css";

// Post a project from your phone: pick photos -> AI writes a draft ->
// you review and edit -> publish to the blog and/or the completed-projects
// gallery. Nothing goes live until you tap Publish.

const EMPTY_DRAFT = {
  title: "",
  excerpt: "",
  content: "",
  category: "",
  status: "Completed",
  galleryDescription: ""
};

// Module scope: no component state involved, so it can be called freely from
// both the mount effect and the login handler.
async function fetchCategories() {
  try {
    const res = await fetch("/api/categories");
    if (res.ok) return await res.json();
  } catch {
    // Non-fatal: the category dropdown falls back to a free-text input.
  }
  return [];
}

export default function AdminPost() {
  const [activeTab, setActiveTab] = useState("create"); // "create" or "manage"
  const [password, setPassword] = useState("");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authError, setAuthError] = useState("");

  // Create Project State
  const [photos, setPhotos] = useState([]); // { url, name }
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [categories, setCategories] = useState([]);
  const [hasDraft, setHasDraft] = useState(false);

  const [publishBlog, setPublishBlog] = useState(true);
  const [publishGallery, setPublishGallery] = useState(true);
  const [publishing, setPublishing] = useState(false);

  // Manage Existing Projects State
  const [existingProjects, setExistingProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [selectedExistingProject, setSelectedExistingProject] = useState(null);
  const [projectNewPhotos, setProjectNewPhotos] = useState([]);
  const [savingProject, setSavingProject] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadExistingProjects = async () => {
    setLoadingProjects(true);
    try {
      const res = await fetch("/api/portfolio");
      if (res.ok) {
        const list = await res.json();
        setExistingProjects(list);
      }
    } catch (err) {
      console.error("Failed to load projects:", err);
    } finally {
      setLoadingProjects(false);
    }
  };

  useEffect(() => {
    const saved = sessionStorage.getItem("adminPassword");
    if (!saved) return;

    // Both setState calls land in the promise callback rather than the effect
    // body, so restoring the session doesn't trigger a cascading render.
    let cancelled = false;
    fetchCategories().then((list) => {
      if (cancelled) return;
      setCategories(list);
      setIsAuthenticated(true);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");

    if (!password) {
      setAuthError("Password is required.");
      return;
    }

    // The blog endpoint validates the same password the rest of the admin
    // uses, so a cheap authenticated GET doubles as the login check.
    try {
      const res = await fetch("/api/blog", { headers: { "x-admin-password": password } });
      if (!res.ok) throw new Error();
      sessionStorage.setItem("adminPassword", password);
      setIsAuthenticated(true);
      setPassword("");
      setCategories(await fetchCategories());
    } catch {
      setAuthError("Incorrect password.");
    }
  };

  const handleLogout = () => {
    sessionStorage.removeItem("adminPassword");
    setIsAuthenticated(false);
    resetAll();
  };

  const resetAll = () => {
    setPhotos([]);
    setNotes("");
    setDraft(EMPTY_DRAFT);
    setHasDraft(false);
    setError("");
    setSuccess("");
  };

  // Photos go straight from the phone to Supabase Storage using short-lived
  // signed URLs, so large images never pass through the serverless function.
  const handlePhotosSelected = async (fileList, inputEl) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    setError("");
    setUploading(true);
    const pw = sessionStorage.getItem("adminPassword");

    try {
      const res = await fetch("/api/blog/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": pw },
        body: JSON.stringify({ files: files.map((f) => ({ name: f.name, type: f.type })) })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Could not prepare the upload.");
      }

      const { uploads } = await res.json();
      const added = [];

      for (let i = 0; i < files.length; i++) {
        const target = uploads[i];
        const { error: upErr } = await supabaseBrowser.storage
          .from(BLOG_MEDIA_BUCKET)
          .uploadToSignedUrl(target.path, target.token, files[i], {
            contentType: files[i].type
          });
        if (upErr) throw upErr;
        added.push({ url: target.publicUrl, name: files[i].name });
      }

      setPhotos((prev) => [...prev, ...added]);
    } catch (err) {
      console.error("Photo upload error:", err);
      setError(err.message || "Photo upload failed.");
    } finally {
      setUploading(false);
      if (inputEl) inputEl.value = "";
    }
  };

  const removePhoto = (index) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  // Move a photo to the front — the first image becomes the cover on both
  // the blog card and the gallery tile.
  const makeCover = (index) => {
    setPhotos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.unshift(item);
      return copy;
    });
  };

  const handleGenerate = async () => {
    if (photos.length === 0) {
      setError("Add at least one photo first.");
      return;
    }

    setError("");
    setSuccess("");
    setGenerating(true);
    const pw = sessionStorage.getItem("adminPassword");

    try {
      const res = await fetch("/api/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-password": pw },
        body: JSON.stringify({ imageUrls: photos.map((p) => p.url), notes })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not generate a draft.");

      setDraft({ ...EMPTY_DRAFT, ...data.draft });
      setHasDraft(true);
    } catch (err) {
      console.error("Draft error:", err);
      setError(err.message || "Could not generate a draft.");
    } finally {
      setGenerating(false);
    }
  };

  const updateDraft = (field, value) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
  };

  const handlePublish = async () => {
    if (!publishBlog && !publishGallery) {
      setError("Choose the blog post, the gallery, or both.");
      return;
    }
    if (!draft.title.trim() || !draft.content.trim()) {
      setError("A title and body are required.");
      return;
    }

    setError("");
    setPublishing(true);
    const pw = sessionStorage.getItem("adminPassword");
    const published = [];

    try {
      if (publishBlog) {
        const res = await fetch("/api/blog", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-admin-password": pw },
          body: JSON.stringify({
            title: draft.title,
            excerpt: draft.excerpt,
            content: draft.content,
            media: photos.map((p) => ({ type: "image", url: p.url }))
          })
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || "Publishing the blog post failed.");
        }
        published.push("blog post");
      }

      if (publishGallery) {
        // The portfolio endpoint accepts multiple imageUrls or file uploads
        const form = new FormData();
        form.append("title", draft.title);
        form.append("category", draft.category || categories[0] || "Flooring");
        form.append("description", draft.galleryDescription || draft.excerpt);
        form.append("status", draft.status || "Completed");
        form.append("imageUrl", photos[0].url);
        photos.forEach((p) => {
          form.append("imageUrl", p.url);
        });

        const res = await fetch("/api/portfolio", {
          method: "POST",
          headers: { "x-admin-password": pw },
          body: form
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.message || "Adding to the gallery failed.");
        }
        published.push("gallery");
      }

      setSuccess(`Published to ${published.join(" and ")}.`);
      setPhotos([]);
      setNotes("");
      setDraft(EMPTY_DRAFT);
      setHasDraft(false);
      loadExistingProjects();
    } catch (err) {
      console.error("Publish error:", err);
      setError(err.message || "Publishing failed.");
    } finally {
      setPublishing(false);
    }
  };

  // Upload photos directly to an existing project
  const handleAddPhotosToExisting = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0 || !selectedExistingProject) return;

    setError("");
    setSavingProject(true);
    const pw = sessionStorage.getItem("adminPassword");

    try {
      const formData = new FormData();
      formData.append("id", selectedExistingProject.id);
      files.forEach((file) => {
        formData.append("imageFiles", file);
      });

      const res = await fetch("/api/portfolio", {
        method: "PUT",
        headers: { "x-admin-password": pw },
        body: formData
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to add photos to project.");

      setSelectedExistingProject(data.project);
      setSuccess(`Successfully added ${files.length} photo(s) to "${selectedExistingProject.title}"!`);
      loadExistingProjects();
    } catch (err) {
      setError(err.message || "Failed to update project photos.");
    } finally {
      setSavingProject(false);
    }
  };

  // Remove photo from existing project
  const handleRemovePhotoFromExisting = async (photoUrl) => {
    if (!selectedExistingProject) return;
    const pw = sessionStorage.getItem("adminPassword");
    const updatedImages = (selectedExistingProject.images || []).filter((img) => img !== photoUrl);

    if (updatedImages.length === 0) {
      setError("A project must have at least one photo.");
      return;
    }

    setSavingProject(true);
    try {
      const res = await fetch("/api/portfolio", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": pw
        },
        body: JSON.stringify({
          id: selectedExistingProject.id,
          images: updatedImages,
          image: updatedImages[0]
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to update photos.");

      setSelectedExistingProject(data.project);
      setSuccess("Photo removed from project.");
      loadExistingProjects();
    } catch (err) {
      setError(err.message || "Failed to update photos.");
    } finally {
      setSavingProject(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="post-shell">
        <form className="post-card post-login" onSubmit={handleLogin}>
          <h1>Post a Project</h1>
          <p className="post-muted">Sign in with your admin password.</p>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Admin password"
            autoComplete="current-password"
          />
          {authError && <p className="post-error">{authError}</p>}
          <button type="submit" className="post-btn post-btn-primary">
            Sign in
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="post-shell">
      <header className="post-header">
        <div>
          <h1>Admin Projects & Posts Studio</h1>
          <div style={{ display: "flex", gap: "12px", marginTop: "6px" }}>
            <a href="/admin/generator" style={{ color: "#eab308", fontSize: "0.85rem", textDecoration: "none", fontWeight: 600 }}>
              ✨ AI Blog Studio
            </a>
            <a href="/admin/leads" style={{ color: "#9ca3af", fontSize: "0.85rem", textDecoration: "none" }}>
              Leads
            </a>
            <a href="/portfolio" style={{ color: "#9ca3af", fontSize: "0.85rem", textDecoration: "none" }}>
              View Portfolio
            </a>
            <a href="/blog" style={{ color: "#9ca3af", fontSize: "0.85rem", textDecoration: "none" }}>
              View Blog
            </a>
          </div>
        </div>
        <button type="button" className="post-link" onClick={handleLogout}>
          Sign out
        </button>
      </header>

      {/* Mode Switcher Tabs */}
      <div style={{ display: "flex", gap: "10px", marginBottom: "20px" }}>
        <button
          type="button"
          onClick={() => { setActiveTab("create"); setError(""); setSuccess(""); }}
          style={{
            padding: "10px 18px",
            borderRadius: "8px",
            border: activeTab === "create" ? "1px solid #eab308" : "1px solid rgba(255,255,255,0.1)",
            background: activeTab === "create" ? "rgba(234, 179, 8, 0.15)" : "#181818",
            color: activeTab === "create" ? "#facc15" : "#aaa",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          ➕ New Post & Project
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("manage");
            setError("");
            setSuccess("");
            loadExistingProjects();
          }}
          style={{
            padding: "10px 18px",
            borderRadius: "8px",
            border: activeTab === "manage" ? "1px solid #eab308" : "1px solid rgba(255,255,255,0.1)",
            background: activeTab === "manage" ? "rgba(234, 179, 8, 0.15)" : "#181818",
            color: activeTab === "manage" ? "#facc15" : "#aaa",
            fontWeight: 600,
            cursor: "pointer"
          }}
        >
          📁 Manage Existing Projects & Upload Photos
        </button>
      </div>

      {error && <p className="post-error post-banner">{error}</p>}
      {success && <p className="post-success post-banner">{success}</p>}

      {/* TAB 2: MANAGE EXISTING PROJECTS */}
      {activeTab === "manage" && (
        <section className="post-card">
          <h2>Manage Project Photos ({existingProjects.length} Projects)</h2>
          <p className="post-muted" style={{ marginBottom: "16px" }}>
            Select any project to view all its photos and upload new photos directly.
          </p>

          {loadingProjects ? (
            <p className="post-muted">Loading projects...</p>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: "12px", marginBottom: "24px" }}>
              {existingProjects.map((p) => {
                const isSelected = selectedExistingProject?.id === p.id;
                const pPhotos = p.images || (p.image ? [p.image] : []);
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedExistingProject(p);
                      setError("");
                      setSuccess("");
                    }}
                    style={{
                      padding: "12px",
                      borderRadius: "8px",
                      background: isSelected ? "rgba(234, 179, 8, 0.1)" : "#1c1c1c",
                      border: isSelected ? "2px solid #eab308" : "1px solid rgba(255,255,255,0.08)",
                      cursor: "pointer"
                    }}
                  >
                    <img
                      src={p.image}
                      alt={p.title}
                      style={{ width: "100%", height: "130px", objectFit: "cover", borderRadius: "6px", marginBottom: "8px" }}
                    />
                    <strong style={{ display: "block", color: "#fff", fontSize: "0.9rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {p.title}
                    </strong>
                    <div style={{ display: "flex", justifyContent: "space-between", marginTop: "4px", fontSize: "0.75rem", color: "#888" }}>
                      <span>{p.category}</span>
                      <span style={{ color: "#facc15" }}>📸 {pPhotos.length} Photo{pPhotos.length !== 1 ? "s" : ""}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* PROJECT DETAIL & PHOTO UPLOADER */}
          {selectedExistingProject && (
            <div style={{ borderTop: "1px solid rgba(255,255,255,0.1)", paddingTop: "20px", marginTop: "10px" }}>
              <h3 style={{ color: "#fff", marginBottom: "8px" }}>
                Managing Photos for: <span style={{ color: "#facc15" }}>{selectedExistingProject.title}</span>
              </h3>
              <p className="post-muted" style={{ marginBottom: "14px" }}>
                Category: {selectedExistingProject.category} | Status: {selectedExistingProject.status || "Completed"}
              </p>

              {/* Upload New Photos to Project */}
              <label className="post-dropzone" style={{ marginBottom: "20px" }}>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={savingProject}
                  onChange={(e) => handleAddPhotosToExisting(e.target.files)}
                />
                <span>{savingProject ? "Uploading Photos to Project…" : "➕ Click to Upload Photos to this Project"}</span>
                <small>Select one or multiple photos to add to this project gallery</small>
              </label>

              {/* Current Project Photos List */}
              <h4 style={{ color: "#fff", fontSize: "0.85rem", marginBottom: "10px" }}>
                Current Photos in Project ({(selectedExistingProject.images || []).length})
              </h4>
              <ul className="post-thumbs">
                {(selectedExistingProject.images || (selectedExistingProject.image ? [selectedExistingProject.image] : [])).map((imgUrl, index) => (
                  <li key={index}>
                    <img src={imgUrl} alt={`Project photo ${index + 1}`} />
                    {index === 0 && <span className="post-cover-tag">Cover</span>}
                    <div className="post-thumb-actions">
                      <button
                        type="button"
                        disabled={savingProject}
                        onClick={() => handleRemovePhotoFromExisting(imgUrl)}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* TAB 1: CREATE NEW POST & PROJECT */}
      {activeTab === "create" && (
        <>
          <section className="post-card">
        <h2>
          <span className="post-step">1</span> Photos
        </h2>

        <label className="post-dropzone">
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={uploading}
            onChange={(e) => handlePhotosSelected(e.target.files, e.target)}
          />
          <span>{uploading ? "Uploading…" : "Take or choose photos"}</span>
          <small>Up to 8. The first one becomes the cover.</small>
        </label>

        {photos.length > 0 && (
          <ul className="post-thumbs">
            {photos.map((photo, index) => (
              <li key={photo.url}>
                {/* Supabase Storage host isn't in next.config images — plain img avoids the loader. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={photo.name} />
                {index === 0 && <span className="post-cover-tag">Cover</span>}
                <div className="post-thumb-actions">
                  {index !== 0 && (
                    <button type="button" onClick={() => makeCover(index)}>
                      Cover
                    </button>
                  )}
                  <button type="button" onClick={() => removePhoto(index)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}

        <label className="post-field">
          <span>Notes (optional)</span>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. 1200 sq ft engineered oak, basement subfloor levelled first"
          />
          <small>Anything the photos can&apos;t show. The AI will work it in.</small>
        </label>

        <button
          type="button"
          className="post-btn post-btn-primary"
          onClick={handleGenerate}
          disabled={generating || uploading || photos.length === 0}
        >
          {generating ? "Writing the draft…" : "Write the post"}
        </button>
      </section>

      {hasDraft && (
        <>
          <section className="post-card">
            <h2>
              <span className="post-step">2</span> Review &amp; edit
            </h2>

            <label className="post-field">
              <span>Title</span>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => updateDraft("title", e.target.value)}
              />
            </label>

            <label className="post-field">
              <span>Summary</span>
              <textarea
                rows={2}
                value={draft.excerpt}
                onChange={(e) => updateDraft("excerpt", e.target.value)}
              />
            </label>

            <label className="post-field">
              <span>Post body</span>
              <textarea
                rows={12}
                value={draft.content}
                onChange={(e) => updateDraft("content", e.target.value)}
              />
            </label>

            <label className="post-field">
              <span>Category</span>
              {categories.length > 0 ? (
                <select
                  value={draft.category}
                  onChange={(e) => updateDraft("category", e.target.value)}
                >
                  {categories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={draft.category}
                  onChange={(e) => updateDraft("category", e.target.value)}
                />
              )}
            </label>

            <label className="post-field">
              <span>Project Status (Gallery)</span>
              <select
                value={draft.status || "Completed"}
                onChange={(e) => updateDraft("status", e.target.value)}
              >
                <option value="Completed">Completed</option>
                <option value="Ongoing">Ongoing</option>
              </select>
            </label>

            <label className="post-field">
              <span>Gallery caption</span>
              <textarea
                rows={2}
                value={draft.galleryDescription}
                onChange={(e) => updateDraft("galleryDescription", e.target.value)}
              />
            </label>
          </section>

          <section className="post-card">
            <h2>
              <span className="post-step">3</span> Publish
            </h2>

            <label className="post-toggle">
              <input
                type="checkbox"
                checked={publishBlog}
                onChange={(e) => setPublishBlog(e.target.checked)}
              />
              <span>
                Blog post
                <small>Appears on sahig.ca/blog with all {photos.length} photos.</small>
              </span>
            </label>

            <label className="post-toggle">
              <input
                type="checkbox"
                checked={publishGallery}
                onChange={(e) => setPublishGallery(e.target.checked)}
              />
              <span>
                Completed projects gallery
                <small>Adds a tile using the cover photo.</small>
              </span>
            </label>

            <button
              type="button"
              className="post-btn post-btn-primary"
              onClick={handlePublish}
              disabled={publishing}
            >
              {publishing ? "Publishing…" : "Publish"}
            </button>

            <button type="button" className="post-btn post-btn-ghost" onClick={resetAll}>
              Discard draft
            </button>
          </section>
        </>
      )}
    </>
  )}
</div>
);
}
