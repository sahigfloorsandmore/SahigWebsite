// Turns job-site photos into a draft blog post + gallery entry.
//
// Provider is chosen with AI_PROVIDER ("claude" | "gemini"). Both adapters
// return the exact same shape, so the rest of the app never knows which one
// ran. Gemini has a free tier; Claude generally writes better prose. Swap
// freely — nothing else in the codebase needs to change.

const DRAFT_FIELDS = {
  title: {
    type: "string",
    description:
      "Blog post headline, 4-10 words. Concrete and specific to what is visible in the photos. No clickbait, no exclamation marks."
  },
  excerpt: {
    type: "string",
    description:
      "One-sentence summary under 130 characters, used as the card preview on the blog index."
  },
  content: {
    type: "string",
    description:
      "The blog post body: 3-5 short paragraphs separated by blank lines. Plain text, no markdown headings or bullet points."
  },
  category: {
    type: "string",
    description:
      "The single best-fitting category, copied exactly from the allowed list given in the prompt."
  },
  galleryDescription: {
    type: "string",
    description:
      "One or two sentences describing the finished work, for the completed-projects gallery card."
  }
};

const DRAFT_SCHEMA = {
  type: "object",
  properties: DRAFT_FIELDS,
  required: ["title", "excerpt", "content", "category", "galleryDescription"],
  additionalProperties: false
};

function buildPrompt({ notes, categories }) {
  const categoryList = categories.length ? categories.join(", ") : "Flooring";

  return [
    "You write the project journal for Sahig Floors and More, a flooring and renovation contractor.",
    "The attached photos are from a job the crew just finished. Write a short blog post about this project.",
    "",
    "Voice: plain, confident tradesperson. First person plural (\"we\"). No marketing fluff, no superlatives",
    "like \"stunning\" or \"transformative\", no emoji, no exclamation marks.",
    "",
    "Ground every claim in what is actually visible in the photos. Describe the materials, surfaces, layout,",
    "and finish you can genuinely see. If you are unsure whether something is oak or laminate, describe it in",
    "general terms rather than guessing a specific product.",
    "",
    "Never invent: client names, addresses, neighbourhoods, prices, square footage, dates, timelines, brand",
    "names, or quotes from anyone. If a detail is not visible in the photos or supplied in the notes below,",
    "leave it out entirely rather than filling the gap.",
    "",
    `Choose the category from exactly this list: ${categoryList}`,
    notes ? `\nNotes from the crew (treat as reliable, work them in naturally):\n${notes}` : ""
  ]
    .join("\n")
    .trim();
}

// --- Claude -----------------------------------------------------------------

async function draftWithClaude({ imageUrls, notes, categories }) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic(); // reads ANTHROPIC_API_KEY

  const response = await client.messages.create({
    model: process.env.AI_MODEL || "claude-opus-5",
    max_tokens: 16000,
    // Writing a short post from photos is routine work — medium keeps the
    // wait on a phone reasonable. Raise to "high" if drafts feel thin.
    output_config: {
      effort: process.env.AI_EFFORT || "medium",
      format: { type: "json_schema", schema: DRAFT_SCHEMA }
    },
    messages: [
      {
        role: "user",
        content: [
          ...imageUrls.map((url) => ({
            type: "image",
            source: { type: "url", url }
          })),
          { type: "text", text: buildPrompt({ notes, categories }) }
        ]
      }
    ]
  });

  if (response.stop_reason === "refusal") {
    throw new Error("The AI declined to describe these photos. Try different images.");
  }

  const text = response.content.find((block) => block.type === "text")?.text;
  if (!text) throw new Error("The AI returned an empty draft.");

  return JSON.parse(text);
}

// --- Gemini -----------------------------------------------------------------

// Gemini cannot fetch remote images itself, so the bytes are inlined.
async function fetchAsInlineData(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not read uploaded photo (${res.status}).`);

  const buffer = Buffer.from(await res.arrayBuffer());
  return {
    inline_data: {
      mime_type: res.headers.get("content-type") || "image/jpeg",
      data: buffer.toString("base64")
    }
  };
}

async function draftWithGemini({ imageUrls, notes, categories }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY is not set.");

  const model = process.env.AI_MODEL || "gemini-3.6-flash";
  const imageParts = await Promise.all(imageUrls.map(fetchAsInlineData));

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [...imageParts, { text: buildPrompt({ notes, categories }) }]
          }
        ],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "OBJECT",
            properties: Object.fromEntries(
              Object.entries(DRAFT_FIELDS).map(([key, value]) => [
                key,
                { type: "STRING", description: value.description }
              ])
            ),
            required: DRAFT_SCHEMA.required
          }
        }
      })
    }
  );

  if (!res.ok) {
    const detail = await res.text();
    throw new Error(`Gemini request failed (${res.status}): ${detail.slice(0, 200)}`);
  }

  const payload = await res.json();
  const text = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Gemini returned an empty draft.");

  return JSON.parse(text);
}

// --- Public API -------------------------------------------------------------

export function activeProvider() {
  return (process.env.AI_PROVIDER || "claude").toLowerCase();
}

export async function generateProjectDraft({ imageUrls, notes = "", categories = [] }) {
  if (!Array.isArray(imageUrls) || imageUrls.length === 0) {
    throw new Error("At least one photo is required.");
  }

  const provider = activeProvider();
  const draft =
    provider === "gemini"
      ? await draftWithGemini({ imageUrls, notes, categories })
      : await draftWithClaude({ imageUrls, notes, categories });

  // The model is told to pick from the list, but a stray value would create a
  // gallery filter nobody can click. Fall back to the first real category.
  const category =
    categories.find((c) => c.toLowerCase() === String(draft.category || "").toLowerCase()) ||
    categories[0] ||
    "Flooring";

  return {
    title: String(draft.title || "").trim(),
    excerpt: String(draft.excerpt || "").trim(),
    content: String(draft.content || "").trim(),
    galleryDescription: String(draft.galleryDescription || "").trim(),
    category
  };
}
