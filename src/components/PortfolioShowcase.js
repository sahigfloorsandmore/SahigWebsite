"use client";

import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowRight, Maximize2, Tag, X, Star } from "lucide-react";
import Link from "next/link";
import "./PortfolioShowcase.css";

export default function PortfolioShowcase() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => {
    async function fetchShowcaseProjects() {
      try {
        const res = await fetch("/api/portfolio");
        if (res.ok) {
          const data = await res.json();
          setProjects(data);
        }
      } catch (err) {
        console.error("Failed to load showcase projects:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchShowcaseProjects();
  }, []);

  // Determine showcased projects: use admin featured items, or randomly pick 3-6 projects
  const showcasedProjects = useMemo(() => {
    if (!projects || projects.length === 0) return [];
    
    const featuredItems = projects.filter((p) => p.featured);
    if (featuredItems.length >= 3) {
      return featuredItems.slice(0, 6);
    }

    // Fallback: shuffle and pick up to 6 curated projects
    const copy = [...projects];
    const seededShuffle = copy.sort(() => 0.5 - Math.random());
    return seededShuffle.slice(0, 6);
  }, [projects]);

  if (loading) {
    return (
      <section className="showcase-section">
        <div className="showcase-container">
          <div className="showcase-loading">
            <div className="showcase-spinner"></div>
            <p>Loading showcased craftsmanship...</p>
          </div>
        </div>
      </section>
    );
  }

  if (showcasedProjects.length === 0) return null;

  return (
    <section className="showcase-section">
      <div className="showcase-container">
        
        {/* Header */}
        <div className="showcase-header">
          <motion.div 
            className="showcase-sub-tag"
            initial={{ opacity: 0, y: 15 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
          >
            <span>Explore Our Craftsmanship</span>
          </motion.div>

          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.1 }}
          >
            Featured <span>Projects</span> Across BC
          </motion.h2>

          <motion.p 
            className="showcase-subtitle"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, delay: 0.2 }}
          >
            A curated showcase of our recent residential and commercial flooring, prep, and renovation transformations.
          </motion.p>
        </div>

        {/* Showcase Grid */}
        <div className="showcase-grid">
          {showcasedProjects.map((project, idx) => (
            <motion.div
              key={project.id}
              className="showcase-card glass-panel"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: idx * 0.1 }}
              whileHover={{ y: -6 }}
              onClick={() => setSelectedProject(project)}
            >
              <div className="showcase-img-wrapper">
                <img 
                  src={project.image} 
                  alt={project.title}
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src = "/images/services/flooring_default.png";
                  }}
                />
                <div className="showcase-overlay">
                  <Maximize2 size={22} className="showcase-zoom-icon" />
                  <span className="showcase-overlay-text">View Project Details</span>
                </div>
                
                <span className="showcase-cat-badge">{project.category}</span>
                
                <span className={`showcase-status-badge ${(project.status || 'Completed').toLowerCase()}`}>
                  <span className="status-dot"></span>
                  {project.status || 'Completed'}
                </span>

                {project.featured && (
                  <span className="showcase-featured-star" title="Featured Selection">
                    <Star size={12} fill="#c48b5e" color="#c48b5e" />
                  </span>
                )}
              </div>

              <div className="showcase-card-body">
                <h3>{project.title}</h3>
                <p>{project.description}</p>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Bottom CTA Button */}
        <motion.div 
          className="showcase-footer"
          initial={{ opacity: 0, y: 15 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.4 }}
        >
          <Link href="/portfolio" className="btn showcase-btn-cta">
            <span>Explore All Projects</span>
            <ArrowRight size={16} />
          </Link>
        </motion.div>

      </div>

      {/* Showcase Lightbox Modal */}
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
                <div className="lightbox-image-wrapper">
                  <img 
                    src={selectedProject.image} 
                    alt={selectedProject.title} 
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = '/images/services/flooring_default.png';
                    }}
                  />
                </div>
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
    </section>
  );
}
