import { createSecureHeaders } from 'next-secure-headers';
import { combineSecureHeaders, knownSecureHeadersExternalUrls } from '@signalco/data/node';

const isDevelopment = process.env.NODE_ENV === 'development';

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    images: {
        dangerouslyAllowSVG: true,
        contentSecurityPolicy: 'default-src \'self\'; script-src \'none\'; sandbox;',
        remotePatterns: [
            {
                hostname: 'workingparty.ai',
                pathname: '/images/**',
                protocol: 'https',
            },
            {
                hostname: 'workingparty.ai',
                pathname: '/assets/**',
                protocol: 'https',
            }
        ]
    },
    experimental: {
        reactCompiler: true
    },
    async headers() {
        return [{
            source: '/api/:resource(users|accounts|workers|auth)/:path*',
            headers: [{ key: 'Cache-Control', value: 'private, no-store' }]
        }, {
            source: '/(.*)',
            headers: createSecureHeaders(combineSecureHeaders(
                ['workingparty.ai', 'next.workingparty.ai'],
                false,
                isDevelopment,
                [
                    knownSecureHeadersExternalUrls.vercel,
                    knownSecureHeadersExternalUrls.stripe,
                    knownSecureHeadersExternalUrls.googleFonts,
                ]
            ))
        }];
    },
};

export default nextConfig;
