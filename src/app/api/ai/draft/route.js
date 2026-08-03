import { supabase } from "@/lib/supabase";
import { generateProjectDraft, activeProvider } from "@/lib/ai-provider";

export const dynamic = "force-dynamic";

// Photos are already uploaded to Supabase Storage by the browser (via
// /api/blog/upload). This route only takes their public URLs, asks the model
// to write a draft, and hands it back for review. Nothing is published here.
export async function POST(req) {
  try {
    const passwordHeader = req.headers.get("x-admin-password");
    const configuredPassword = process.env.ADMIN_PASSWORD || "sahigadmin";

    if (passwordHeader !== configuredPassword) {
      return Response.json({ message: "Unauthorized access" }, { status: 401 });
    }

    const body = await req.json();
    const notes = typeof body?.notes === "string" ? body.notes.trim() : "";

    const imageUrls = Array.isArray(body?.imageUrls)
      ? body.imageUrls.filter((url) => typeof url === "string" && url.startsWith("http"))
      : [];

    if (imageUrls.length === 0) {
      return Response.json({ message: "Add at least one photo first." }, { status: 400 });
    }

    // Cap the batch: every extra photo costs tokens and adds latency, and the
    // model has plenty to work with well before this limit.
    if (imageUrls.length > 8) {
      return Response.json(
        { message: "Use up to 8 photos per post — pick the best ones." },
        { status: 400 }
      );
    }

    const { data: categoryRows } = await supabase.from("categories").select("name");
    const categories = (categoryRows || []).map((row) => row.name).filter(Boolean);

    const draft = await generateProjectDraft({ imageUrls, notes, categories });

    return Response.json({ draft, provider: activeProvider() });
  } catch (error) {
    console.error("AI Draft Error:", error);

    // Credential problems are the most common first-run failure — say so
    // plainly instead of returning a generic 500.
    const message = /api[_ ]?key|ANTHROPIC_API_KEY|GEMINI_API_KEY|401|authentication/i.test(
      error.message || ""
    )
      ? "The AI provider rejected the credentials. Check your API key in .env.local / Vercel."
      : error.message || "Could not generate a draft. Please try again.";

    return Response.json({ message }, { status: 500 });
  }
}
