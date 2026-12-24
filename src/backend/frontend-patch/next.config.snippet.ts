// Add this inside your existing nextConfig object in next.config.ts.
// (Your AGENTS.md says this Next version differs from older docs: if rewrites() errors,
//  check node_modules/next/dist/docs/ for the current signature.)
async rewrites() {
  return [
    {
      source: "/v1/:path*",
      destination: `${process.env.BACKEND_URL ?? "http://127.0.0.1:8000"}/v1/:path*`,
    },
  ];
},
