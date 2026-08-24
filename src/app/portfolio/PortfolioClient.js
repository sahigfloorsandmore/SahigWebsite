"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  X, 
  ArrowLeft, 
  Maximize2, 
  Tag, 
  ChevronLeft, 
  ChevronRight, 
  Upload, 
  Plus, 
  Image as ImageIcon, 
  CheckCircle, 
  AlertCircle, 
  RefreshCw,
  Camera,
  Lock
} from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Link from "next/link";
import "./portfolio.css";

export default function PortfolioPage() {
  const [projects, setProjects] = useState([]);
  const [categories, setCategories] = useState(["All", "Flooring", "Renovations", "Floor Prep", "Specialty"]);
  const [activeCategory, setActiveCategory] = useState("All");
  const [filteredProjects, setFilteredProjects] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  // In-modal photo upload state
  const [showUploadPanel, setShowUploadPanel] = useState(false);
  const [uploadFiles, setUploadFiles] = useState([]);
  const [uploadPassword, setUploadPassword] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [uploadError, setUploadError] = useState("");
  const fileInputRef = useRef(null);

  // Load stored admin password if available
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedPass = localStorage.getItem("sahig_admin_pass") || sessionStorage.getItem("sahig_admin_pass") || "";
      if (savedPass) setUploadPassword(savedPass);
    }
  }, []);

  // Fetch portfolio data and categories
  useEffect(() => {
    async function loadPortfolio() {
      try {
        const res = await fetch("/api/portfolio");
        if (res.ok) {
          const data = await res.json();
          const sorted = data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
          setProjects(sorted);
          setFilteredProjects(sorted);
        }

        const catRes = await fetch("/api/categories");
        if (catRes.ok) {
          const catData = await catRes.json();
          setCategories(["All", ...catData]);
        }
      } catch (err) {
        console.error("Failed to load portfolio items:", err);
      } finally {
        setLoading(false);
      }
    }
    loadPortfolio();
  }, []);

  // Filter projects when activeCategory changes
  useEffect(() => {
    if (activeCategory === "All") {
      setFilteredProjects(projects);
    } else {
      setFilteredProjects(projects.filter(p => p.category.toLowerCase() === activeCategory.toLowerCase()));
    }
  }, [activeCategory, projects]);

  // Open modal and reset active photo
  const handleOpenProject = (project) => {
    setSelectedProject(project);
    setActivePhotoIndex(0);
    setShowUploadPanel(false);
    setUploadFiles([]);
    setUploadError("");
    setUploadSuccess("");
  };

  const projectPhotos = selectedProject 
    ? (selectedProject.images && selectedProject.images.length > 0 
        ? selectedProject.images 
        : [selectedProject.image || "/images/services/flooring_default.png"])
    : [];

  const handleNextPhoto = (e) => {
    e?.stopPropagation();
    if (projectPhotos.length > 1) {
      setActivePhotoIndex((prev) => (prev + 1) % projectPhotos.length);
    }
  };

  const handlePrevPhoto = (e) => {
    e?.stopPropagation();
    if (projectPhotos.length > 1) {
      setActivePhotoIndex((prev) => (prev - 1 + projectPhotos.length) % projectPhotos.length);
    }
  };

  // Handle selecting multiple files
  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length > 0) {
      setUploadFiles(files);
      setUploadError("");
    }
  };

  // Upload photos to the current project
  const handleUploadPhotos = async (e) => {
    e.preventDefault();
    if (!uploadFiles || uploadFiles.length === 0) {
      setUploadError("Please select at least one photo to upload.");
      return;
    }
    if (!uploadPassword) {
      setUploadError("Admin password is required to upload photos.");
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    try {
      const formData = new FormData();
      formData.append("id", selectedProject.id);
      uploadFiles.forEach((file) => {
        formData.append("imageFiles", file);
      });

      const res = await fetch("/api/portfolio", {
        method: "PUT",
        headers: {
          "x-admin-password": uploadPassword
        },
        body: formData
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.message || "Upload failed. Check admin password.");
      }

      // Save password for session
      if (typeof window !== "undefined") {
        localStorage.setItem("sahig_admin_pass", uploadPassword);
      }

      // Update project in local state
      const updatedProject = data.project;
      setSelectedProject(updatedProject);
      setProjects((prev) => prev.map((p) => (p.id === updatedProject.id ? updatedProject : p)));
      
      // Point viewer to newly uploaded photo
      if (updatedProject.images && updatedProject.images.length > 0) {
        setActivePhotoIndex(updatedProject.images.length - 1);
      }

      setUploadSuccess(`Successfully uploaded ${uploadFiles.length} photo(s)!`);
      setUploadFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setTimeout(() => setShowUploadPanel(false), 2000);
    } catch (err) {
      setUploadError(err.message || "Failed to upload photos");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="portfolio-page-wrapper">
      <Navbar />

      <header className="portfolio-header">
        <div className="container header-container">
          <Link href="/" className="back-link">
            <ArrowLeft size={16} />
            <span>Back to Home</span>
          </Link>
          <motion.h1
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            Our Work
          </motion.h1>
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="portfolio-subtitle"
          >
            Explore our curated showcase of completed residential and commercial craftsmanship throughout British Columbia.
          </motion.p>
        </div>
      </header>

      <section className="portfolio-gallery-section">
        <div className="container">
          {/* Category Filter Tabs */}
          <div className="portfolio-tabs-container">
            {categories.map((cat, idx) => (
              <button
                key={idx}
                className={`portfolio-tab ${activeCategory === cat ? 'active' : ''}`}
                onClick={() => setActiveCategory(cat)}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grid Gallery */}
          {loading ? (
            <div className="gallery-loading">
              <div className="spinner"></div>
              <p>Loading projects...</p>
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="gallery-empty">
              <p>No projects found in this category.</p>
            </div>
          ) : (
            <motion.div 
              layout 
              className="portfolio-grid"
            >
              <AnimatePresence mode="popLayout">
                {filteredProjects.map((project) => {
                  const photoCount = project.images?.length || 1;
                  return (
                    <motion.div
                      layout
                      key={project.id}
                      className="portfolio-card glass-panel"
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      transition={{ duration: 0.4 }}
                      onClick={() => handleOpenProject(project)}
                    >
                      <div className="portfolio-img-container">
                        <img 
                          src={project.image} 
                          alt={project.title} 
                          className="portfolio-img" 
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = '/images/services/flooring_default.png';
                          }}
                        />
                        <div className="portfolio-hover-overlay">
                          <Maximize2 size={20} className="zoom-icon" />
                          <span className="hover-view-text">
                            View Gallery ({photoCount} {photoCount === 1 ? 'Photo' : 'Photos'})
                          </span>
                        </div>
                        <span className="portfolio-card-category-badge">{project.category}</span>
                        
                        {/* Multi-Photo Count Badge */}
                        {photoCount > 1 && (
                          <span className="portfolio-photo-count-badge">
                            <Camera size={12} />
                            <span>{photoCount}</span>
                          </span>
                        )}

                        <span className={`portfolio-card-status-badge ${(project.status || 'Completed').toLowerCase()}`}>
                          <span className="status-dot"></span>
                          {project.status || 'Completed'}
                        </span>
                      </div>
                      
                      <div className="portfolio-card-info">
                        <h3>{project.title}</h3>
                        <p>{project.description}</p>
                      </div>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </section>

      {/* Lightbox / Project Details Modal */}
      <AnimatePresence>
        {selectedProject && (
          <motion.div 
            className="lightbox-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedProject(null)}
          >
            <motion.div 
              className="lightbox-content glass-panel"
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button className="lightbox-close-btn" onClick={() => setSelectedProject(null)}>
                <X size={20} />
              </button>

              <div className="lightbox-grid">
                {/* LEFT: Multi-photo Interactive Gallery */}
                <div className="lightbox-gallery-column">
                  <div className="lightbox-image-wrapper">
                    <img 
                      src={projectPhotos[activePhotoIndex] || selectedProject.image} 
                      alt={`${selectedProject.title} - Photo ${activePhotoIndex + 1}`} 
                      onError={(e) => {
                        e.target.onerror = null;
                        e.target.src = '/images/services/flooring_default.png';
                      }}
                    />

                    {/* Left / Right Carousel Controls */}
                    {projectPhotos.length > 1 && (
                      <>
                        <button 
                          className="gallery-nav-btn prev" 
                          onClick={handlePrevPhoto}
                          aria-label="Previous Photo"
                        >
                          <ChevronLeft size={22} />
                        </button>
                        <button 
                          className="gallery-nav-btn next" 
                          onClick={handleNextPhoto}
                          aria-label="Next Photo"
                        >
                          <ChevronRight size={22} />
                        </button>
                        <div className="gallery-counter-pill">
                          {activePhotoIndex + 1} / {projectPhotos.length}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Thumbnail Strip */}
                  {projectPhotos.length > 1 && (
                    <div className="lightbox-thumbnails-strip">
                      {projectPhotos.map((photoUrl, idx) => (
                        <button
                          key={idx}
                          className={`lightbox-thumbnail-btn ${activePhotoIndex === idx ? 'active' : ''}`}
                          onClick={() => setActivePhotoIndex(idx)}
                        >
                          <img src={photoUrl} alt={`Thumbnail ${idx + 1}`} />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Button to toggle In-Modal Photo Upload */}
                  <div className="in-project-upload-trigger">
                    <button
                      type="button"
                      className="btn-add-photos"
                      onClick={() => setShowUploadPanel(!showUploadPanel)}
                    >
                      {showUploadPanel ? <X size={15} /> : <Plus size={15} />}
                      <span>{showUploadPanel ? "Close Photo Uploader" : "Upload Photos to this Project"}</span>
                    </button>
                  </div>

                  {/* IN-PROJECT PHOTO UPLOADER PANEL */}
                  {showUploadPanel && (
                    <motion.div 
                      className="project-upload-panel glass-panel"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                    >
                      <h4>
                        <Camera size={16} />
                        <span>Add Photos to "{selectedProject.title}"</span>
                      </h4>

                      <form onSubmit={handleUploadPhotos} className="upload-form-inner">
                        <div className="upload-file-dropzone" onClick={() => fileInputRef.current?.click()}>
                          <input 
                            type="file" 
                            ref={fileInputRef}
                            multiple 
                            accept="image/*" 
                            onChange={handleFileChange}
                            style={{ display: "none" }}
                          />
                          <Upload size={24} className="upload-icon" />
                          <p>
                            {uploadFiles.length > 0 
                              ? `Selected ${uploadFiles.length} file(s)` 
                              : "Click to choose or drop photos from your device"}
                          </p>
                          <small>Supports JPG, PNG, WEBP (Multiple allowed)</small>
                        </div>

                        {uploadFiles.length > 0 && (
                          <div className="selected-files-preview">
                            {uploadFiles.slice(0, 4).map((f, i) => (
                              <span key={i} className="file-chip">
                                <ImageIcon size={12} />
                                <span>{f.name}</span>
                              </span>
                            ))}
                            {uploadFiles.length > 4 && <span>+{uploadFiles.length - 4} more</span>}
                          </div>
                        )}

                        <div className="upload-auth-row">
                          <div className="auth-input-wrap">
                            <Lock size={14} />
                            <input 
                              type="password" 
                              placeholder="Admin Password"
                              value={uploadPassword}
                              onChange={(e) => setUploadPassword(e.target.value)}
                              required
                              className="upload-password-input"
                            />
                          </div>
                          <button 
                            type="submit" 
                            disabled={uploading || uploadFiles.length === 0}
                            className="btn btn-upload-submit"
                          >
                            {uploading ? (
                              <>
                                <RefreshCw size={14} className="spinner" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <Upload size={14} />
                                <span>Upload Now</span>
                              </>
                            )}
                          </button>
                        </div>

                        {uploadSuccess && (
                          <div className="upload-alert success">
                            <CheckCircle size={14} />
                            <span>{uploadSuccess}</span>
                          </div>
                        )}

                        {uploadError && (
                          <div className="upload-alert error">
                            <AlertCircle size={14} />
                            <span>{uploadError}</span>
                          </div>
                        )}
                      </form>
                    </motion.div>
                  )}
                </div>

                {/* RIGHT: Project Details Column */}
                <div className="lightbox-details-wrapper">
                  <div className="lightbox-meta-badges">
                    <span className="lightbox-category-badge">
                      <Tag size={12} />
                      <span>{selectedProject.category}</span>
                    </span>
                    <span className={`lightbox-status-badge ${(selectedProject.status || 'Completed').toLowerCase()}`}>
                      <span className="status-dot"></span>
                      <span>{selectedProject.status || 'Completed'} Project</span>
                    </span>
                  </div>
                  <h2>{selectedProject.title}</h2>
                  <div className="lightbox-divider"></div>
                  <h3>Project Overview</h3>
                  <p className="lightbox-desc">{selectedProject.description}</p>
                  
                  <div className="lightbox-actions">
                    <Link href="/#contact" className="btn btn-lightbox-quote" onClick={() => setSelectedProject(null)}>
                      Inquire About Similar Project
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
}

