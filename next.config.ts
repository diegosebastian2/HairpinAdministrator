import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Habilitar hot reload en desarrollo
  experimental: {
    // Fast refresh para mejor experiencia de desarrollo
    optimizeCss: true,
  },
  // Configuración para desarrollo con Docker
  webpackDevMiddleware: (config: any) => {
    config.watchOptions = {
      poll: 1000,
      aggregateTimeout: 300,
    };
    return config;
  },
  // Habilitar source maps para debugging
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
};

export default nextConfig;
