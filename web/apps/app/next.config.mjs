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
                hostname: 'www.signalco.io',
                pathname: '/images/**',
                protocol: 'https',
            },
            {
                hostname: 'www.signalco.io',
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
            source: '/(.*)',
            headers: createSecureHeaders(combineSecureHeaders(
                ['app.signalco.io', 'app.signalco.dev'],
                true,
                isDevelopment,
                [
                    knownSecureHeadersExternalUrls.signalco,
                    knownSecureHeadersExternalUrls.hcaptcha,
                    {
                        scriptSrc: ['https://accounts.google.com/gsi/client'],
                        frameSrc: ['https://accounts.google.com/gsi/'],
                        connectSrc: ['https://accounts.google.com/gsi/'],
                        styleSrc: ['https://accounts.google.com/gsi/style']
                    },
                    knownSecureHeadersExternalUrls.google,
                    knownSecureHeadersExternalUrls.googleFonts,
                    knownSecureHeadersExternalUrls.mapbox,
                    knownSecureHeadersExternalUrls.azureSignalR,
                    knownSecureHeadersExternalUrls.polygon,
                    knownSecureHeadersExternalUrls.vercel
                ]
            ))
        }];
    },
};

export default nextConfig;
