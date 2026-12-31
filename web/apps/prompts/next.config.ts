import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    poweredByHeader: false,
    devIndicators: false,
    async headers() {
        return [{
            source: '/:path*',
            headers: [
                { key: 'X-Content-Type-Options', value: 'nosniff' },
                { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'" },
            ],
        }];
    },
};

export default nextConfig;
