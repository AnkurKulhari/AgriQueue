const api = process.env.API_URL || "http://127.0.0.1:8000";

const config = {
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    return [{ source: "/api/:path*", destination: api + "/:path*" }];
  },
};

export default config;
