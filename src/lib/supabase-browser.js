import { createClient } from "@supabase/supabase-js";

// Browser-side Supabase client. Uses the PUBLIC anon key only.
// This is used exclusively for uploading blog media directly to Supabase
// Storage via short-lived signed upload URLs (the signed token authorizes
// each upload, so the anon key needs no broad insert permissions).
// The service-role key must NEVER be exposed here — see src/lib/supabase.js
// for the server client.
const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_PROJECT_URL ||
  "https://placeholder-url-for-build.supabase.co";

const supabaseAnonKey =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "placeholder-key-for-build";

export const supabaseBrowser = createClient(supabaseUrl, supabaseAnonKey);

// Shared bucket name for blog media uploads.
export const BLOG_MEDIA_BUCKET = "blog-media";
