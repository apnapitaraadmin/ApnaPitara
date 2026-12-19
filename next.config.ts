import type { NextConfig } from "next";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseImagePattern = supabaseUrl
  ? (() => {
      const url = new URL(supabaseUrl);
      const protocol: "http" | "https" =
        url.protocol === "http:" ? "http" : "https";
      return {
        protocol,
        hostname: url.hostname,
        port: url.port,
        pathname: "/storage/v1/object/sign/product-media/**",
      };
    })()
  : undefined;

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.1.100"],
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      ...(supabaseImagePattern ? [supabaseImagePattern] : []),
    ],
  },
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
