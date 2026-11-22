import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  // Ship the SQL bootstrap dump with every serverless function so a fresh
  // cloud database (Vercel + Neon/Supabase) is created automatically.
  outputFileTracingIncludes: {
    "/**": ["./database/shauoor_ngo_complete.sql"],
  },
};

export default nextConfig;
