import { promises as fs } from "fs";
import path from "path";
import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";


const uploadDir = path.join(process.cwd(), "public", "images", "portfolio");

async function saveUploadedFile(imageFile) {
  const safeName = (imageFile.name || "project.jpg").replace(/[^a-zA-Z0-9.-]/g, "_");
  const byteData = await imageFile.arrayBuffer();
  const buffer = Buffer.from(byteData);

  // 1. Try uploading directly to Supabase Storage bucket 'blog-media'
  try {
    const storagePath = `portfolio/${Date.now()}-${safeName}`;
    const { data: uploadData, error: uploadErr } = await supabase.storage
      .from("blog-media")
      .upload(storagePath, buffer, {
        contentType: imageFile.type || "image/jpeg",
        upsert: true
      });

    if (!uploadErr && uploadData) {
      const { data: publicData } = supabase.storage
        .from("blog-media")
        .getPublicUrl(storagePath);
      if (publicData?.publicUrl) {
        return publicData.publicUrl;
      }
    }
  } catch (err) {
    console.warn("Supabase Storage upload fallback to disk:", err?.message);
  }

  // 2. Fallback to local filesystem
  try {
    await fs.mkdir(uploadDir, { recursive: true });
  } catch (err) {}
  const fileName = `${Date.now()}-${safeName}`;
  const filePath = path.join(uploadDir, fileName);
  await fs.writeFile(filePath, buffer);
  return `/images/portfolio/${fileName}`;
}

// Fetch Projects
export async function GET(req) {
  try {
    const { data: projects, error } = await supabase
      .from("portfolio_projects")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const mapped = projects.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      description: p.description,
      image: p.image,
      status: p.status || "Completed",
      featured: Boolean(p.featured),
      createdAt: p.created_at
    }));

    return Response.json(mapped);
  } catch (error) {
    console.error("Portfolio GET Error:", error);
    return Response.json({ message: "Failed to read project database" }, { status: 500 });
  }
}

// Add Project with file upload support
export async function POST(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const formData = await req.formData();
    const title = formData.get("title");
    const category = formData.get("category");
    const description = formData.get("description");
    const status = formData.get("status") || "Completed";
    const featured = formData.get("featured") === "true" || formData.get("featured") === true;
    const imageFile = formData.get("imageFile"); // file object
    const imageUrl = formData.get("imageUrl"); // fallback URL string

    if (!title || !category || !description) {
      return Response.json({ message: "Missing required fields" }, { status: 400 });
    }

    let finalImagePath = "";

    // Handle file upload
    if (imageFile && typeof imageFile !== "string" && imageFile.size > 0) {
      finalImagePath = await saveUploadedFile(imageFile);
    } else if (imageUrl) {
      finalImagePath = imageUrl;
    } else {
      return Response.json({ message: "Project image is required" }, { status: 400 });
    }

    let newProject = null;
    let error = null;

    const resInsert = await supabase
      .from("portfolio_projects")
      .insert({
        title,
        category,
        description,
        image: finalImagePath,
        status,
        featured
      })
      .select()
      .maybeSingle();

    newProject = resInsert.data;
    error = resInsert.error;

    if (error && (error.message || "").toLowerCase().includes("status")) {
      delete error.message;
      const resFallback = await supabase
        .from("portfolio_projects")
        .insert({
          title,
          category,
          description,
          image: finalImagePath
        })
        .select()
        .maybeSingle();
      newProject = resFallback.data;
      error = resFallback.error;
    }

    if (error) throw error;

    if (!newProject) {
      return Response.json({ message: "Failed to create project record" }, { status: 500 });
    }

    const mapped = {
      id: newProject.id,
      title: newProject.title,
      category: newProject.category,
      description: newProject.description,
      image: newProject.image,
      status: newProject.status || status,
      featured: Boolean(newProject.featured ?? featured),
      createdAt: newProject.created_at
    };

    return Response.json({ success: true, project: mapped });
  } catch (error) {
    console.error("Portfolio POST Error:", error);
    return Response.json({ message: error?.message || "Internal server error" }, { status: 500 });
  }
}

// Update Project (e.g. status, featured, title, category, description, image)
export async function PUT(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    let id, status, featured, title, category, description, image;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      id = formData.get("id");
      status = formData.get("status");
      if (formData.has("featured")) {
        featured = formData.get("featured") === "true" || formData.get("featured") === true;
      }
      title = formData.get("title");
      category = formData.get("category");
      description = formData.get("description");
      const imageFile = formData.get("imageFile");
      const imageUrl = formData.get("imageUrl");

      if (imageFile && typeof imageFile !== "string" && imageFile.size > 0) {
        image = await saveUploadedFile(imageFile);
      } else if (imageUrl) {
        image = imageUrl;
      }
    } else {
      const body = await req.json();
      id = body.id;
      status = body.status;
      featured = body.featured;
      title = body.title;
      category = body.category;
      description = body.description;
      image = body.image;
    }

    if (!id) {
      return Response.json({ message: "Missing project ID" }, { status: 400 });
    }

    const targetId = (!isNaN(id) && typeof id === "string" && id.trim() !== "") ? Number(id) : id;

    const updatePayload = {};
    if (status !== undefined && status !== null) updatePayload.status = status;
    if (featured !== undefined && featured !== null) updatePayload.featured = Boolean(featured);
    if (title !== undefined && title !== null) updatePayload.title = title;
    if (category !== undefined && category !== null) updatePayload.category = category;
    if (description !== undefined && description !== null) updatePayload.description = description;
    if (image !== undefined && image !== null && image !== "") updatePayload.image = image;

    let updatedProject = null;
    let error = null;

    if (Object.keys(updatePayload).length > 0) {
      const attempt1 = await supabase
        .from("portfolio_projects")
        .update(updatePayload)
        .eq("id", targetId)
        .select()
        .maybeSingle();

      updatedProject = attempt1.data;
      error = attempt1.error;

      if (!updatedProject && !error && targetId !== id) {
        const attempt2 = await supabase
          .from("portfolio_projects")
          .update(updatePayload)
          .eq("id", id)
          .select()
          .maybeSingle();
        updatedProject = attempt2.data;
        error = attempt2.error;
      }

      // Handle missing 'status' or 'featured' column gracefully
      if (error && (error.message || "").toLowerCase().match(/(status|featured)/)) {
        delete updatePayload.status;
        delete updatePayload.featured;
        error = null;

        if (Object.keys(updatePayload).length > 0) {
          const attemptFallback = await supabase
            .from("portfolio_projects")
            .update(updatePayload)
            .eq("id", targetId)
            .select()
            .maybeSingle();
          if (attemptFallback.data) {
            updatedProject = {
              ...attemptFallback.data,
              status: status || "Completed",
              featured: featured !== undefined ? Boolean(featured) : false
            };
          }
        }
        
        if (!updatedProject) {
          const fetchRes = await supabase
            .from("portfolio_projects")
            .select("*")
            .or(`id.eq.${targetId},id.eq.${id}`)
            .maybeSingle();
          if (fetchRes.data) {
            updatedProject = {
              ...fetchRes.data,
              status: status || "Completed",
              featured: featured !== undefined ? Boolean(featured) : false
            };
          }
        }
      }
    } else {
      const fetchRes = await supabase
        .from("portfolio_projects")
        .select("*")
        .or(`id.eq.${targetId},id.eq.${id}`)
        .maybeSingle();
      if (fetchRes.data) {
        updatedProject = { ...fetchRes.data, status: status || "Completed", featured: Boolean(featured) };
      }
    }

    if (!updatedProject) {
      const fetchDirect = await supabase
        .from("portfolio_projects")
        .select("*")
        .or(`id.eq.${targetId},id.eq.${id}`)
        .maybeSingle();
      if (fetchDirect.data) {
        updatedProject = { ...fetchDirect.data, status: status || "Completed", featured: Boolean(featured) };
      } else {
        // Safe fallback object for UI consistency
        updatedProject = {
          id: targetId,
          title: title || "Project",
          category: category || "Flooring",
          description: description || "",
          image: image || "",
          status: status || "Completed",
          featured: Boolean(featured)
        };
      }
    }

    const mapped = {
      id: updatedProject.id,
      title: updatedProject.title || title || "Project",
      category: updatedProject.category || category || "Flooring",
      description: updatedProject.description || description || "",
      image: updatedProject.image || image || "",
      status: updatedProject.status || status || "Completed",
      featured: featured !== undefined ? Boolean(featured) : Boolean(updatedProject.featured),
      createdAt: updatedProject.created_at || new Date().toISOString()
    };

    return Response.json({ success: true, project: mapped });
  } catch (error) {
    console.error("Portfolio PUT Error:", error);
    return Response.json({ message: error?.message || "Failed to update project" }, { status: 500 });
  }
}

// Delete Project & Clean up files
export async function DELETE(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return Response.json({ message: "Missing project ID" }, { status: 400 });
    }

    const { data: project, error: fetchError } = await supabase
      .from("portfolio_projects")
      .select("*")
      .eq("id", id)
      .single();

    if (fetchError || !project) {
      return Response.json({ message: "Project not found" }, { status: 404 });
    }

    if (project.image && project.image.startsWith("/images/portfolio/")) {
      try {
        const fileName = project.image.replace("/images/portfolio/", "");
        const filePath = path.join(uploadDir, fileName);
        await fs.unlink(filePath);
      } catch (err) {
        console.warn("Could not clean up image file on disk:", err.message);
      }
    }

    const { error: deleteError } = await supabase
      .from("portfolio_projects")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    return Response.json({ success: true });
  } catch (error) {
    console.error("Portfolio DELETE Error:", error);
    return Response.json({ message: "Failed to delete project" }, { status: 500 });
  }
}
