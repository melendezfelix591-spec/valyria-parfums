/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  // PGlite es solo para probar las visitas en la computadora: no se sube a Vercel
  outputFileTracingExcludes: { '*': ['node_modules/@electric-sql/**'] },
  experimental: {
    // Fotos que sube el panel (ya comprimidas en el navegador)
    serverActions: { bodySizeLimit: '4mb' }
  },
  async rewrites() {
    // La portada es la web de siempre (public/index.html)
    return { beforeFiles: [{ source: '/', destination: '/index.html' }] };
  },
  async headers() {
    return [
      { source: '/', headers: [{ key: 'Cache-Control', value: 'no-cache, must-revalidate' }] },
      { source: '/index.html', headers: [{ key: 'Cache-Control', value: 'no-cache, must-revalidate' }] },
      { source: '/assets/img/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
      { source: '/assets/css/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
      { source: '/assets/js/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
      { source: '/admin/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }, { key: 'Cache-Control', value: 'no-store' }] }
    ];
  }
};
export default nextConfig;
