const withPWA = require("next-pwa")({
  dest: "public",
  register: true,
  skipWaiting: true,
  clientsClaim: true,
  cacheOnFrontEndNav: true,
  reloadOnOnline: true,
  disable: process.env.NODE_ENV === "development",
  fallbacks: {
    document: "/offline.html"
  },
  runtimeCaching: [
    {
      urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "google-fonts",
        expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 }
      }
    },
    {
      urlPattern: /^https:\/\/i\.ytimg\.com\/.*/i,
      handler: "StaleWhileRevalidate",
      options: {
        cacheName: "youtube-thumbnails",
        expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 }
      }
    }
  ]
});

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false
};

module.exports = withPWA(nextConfig);
