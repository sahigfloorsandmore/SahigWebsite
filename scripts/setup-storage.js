const fs = require("fs");
const path = require("path");
const { createClient } = require("@supabase/supabase-js");

// Creates the public "blog-media" Supabase Storage bucket used for blog photo
// uploads. Run once: `node scripts/setup-storage.js`
// Mirrors the env-loading approach in scripts/seed-supabase.js.

function loadEnv() {
  const envPath = path.join(__dirname, "..", ".env.local");
  if (!fs.existsSync(envPath)) {
    console.error("Error: .env.local file not found.");
    process.exit(1);
  }

  const envContent = fs.readFileSync(envPath, "utf8");
  const env = {};
  envContent.split("\n").forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const match = trimmed.match(/^([^=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      let val = match[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.substring(1, val.length - 1);
      }
      env[key] = val;
    }
  });
  return env;
}

const env = loadEnv();
const supabaseUrl = env.SUPABASE_URL;
const supabaseKey = env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.error("Error: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY not found in .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);
const BUCKET = "blog-media";

async function setup() {
  console.log(`Ensuring public storage bucket "${BUCKET}" exists...`);

  const { data: existing } = await supabase.storage.getBucket(BUCKET);
  if (existing) {
    // Make sure it is public even if it already existed.
    const { error: updateError } = await supabase.storage.updateBucket(BUCKET, {
      public: true
    });
    if (updateError) {
      console.error("Bucket exists but could not be updated to public:", updateError.message);
      process.exit(1);
    }
    console.log(`✓ Bucket "${BUCKET}" already exists and is public.`);
    return;
  }

  const { error } = await supabase.storage.createBucket(BUCKET, {
    public: true,
    fileSizeLimit: "50MB"
  });

  if (error) {
    console.error(`Error creating bucket "${BUCKET}":`, error.message);
    process.exit(1);
  }

  console.log(`✓ Public bucket "${BUCKET}" created successfully.`);
}

setup();
