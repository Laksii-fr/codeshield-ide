import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  // Prisma must not be bundled (Turbopack/webpack) or engines fail to load →
  // "@prisma/client did not initialize yet"
  serverExternalPackages: ["@prisma/client", "prisma"],
  transpilePackages: ["@monaco-editor/react"],
};

export default nextConfig;
