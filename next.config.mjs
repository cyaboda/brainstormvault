export default {
  devIndicators: false,
  experimental: { proxyClientMaxBodySize: "12mb" },
  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.itsmebrainstorm.com" }],
        destination: "https://itsmebrainstorm.com/:path*",
        permanent: true,
      },
    ];
  },
};
