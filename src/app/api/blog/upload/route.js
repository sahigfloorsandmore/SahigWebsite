import { supabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const BUCKET = "blog-media";

// Authenticated: mint short-lived signed upload URLs so the browser can upload
// blog photos directly to Supabase Storage (bypasses the serverless request
// body size limit). The service-role key stays server-side here.
export async function POST(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const body = await req.json();
    const files = Array.isArray(body?.files) ? body.files : [];

    if (files.length === 0) {
      return Response.json({ message: "No files provided" }, { status: 400 });
    }

    const results = [];

    for (const file of files) {
      const name = typeof file?.name === "string" ? file.name : "";
      const type = typeof file?.type === "string" ? file.type : "";

      // Only allow image uploads through this endpoint.
      if (!type.startsWith("image/")) {
        return Response.json(
          { message: `Only image files are allowed (rejected: ${name || type || "unknown"})` },
          { status: 400 }
        );
      }

      const safeName = (name || "upload").replace(/[^a-zA-Z0-9.-]/g, "_");
      const rand = Math.random().toString(36).substring(2, 10);
      const path = `blog/${Date.now()}-${rand}-${safeName}`;

      const { data: signed, error: signError } = await supabase.storage
        .from(BUCKET)
        .createSignedUploadUrl(path);

      if (signError) throw signError;

      const { data: publicData } = supabase.storage.from(BUCKET).getPublicUrl(path);

      results.push({
        path,
        token: signed.token,
        publicUrl: publicData.publicUrl
      });
    }

    return Response.json({ uploads: results });
  } catch (error) {
    console.error("Blog Upload URL Error:", error);
    return Response.json(
      { message: "Failed to prepare uploads. Is the 'blog-media' storage bucket created?" },
      { status: 500 }
    );
  }
}
