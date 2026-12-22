import { isDeveloper } from './services/EnvProvider';

const domainTld = isDeveloper ? 'dev' : 'io';

export const KnownPages = {
    App: `https://app.signalco.${domainTld}`,
    Blog: '/',

    LegalPrivacyPolicy: 'https://www.signalco.io/legal/privacy-policy',
    LegalTermsOfService: 'https://www.signalco.io/legal/terms-of-service',
    LegalCookiePolicy: 'https://www.signalco.io/legal/cookie-policy',
    LegalAcceptableUsePolicy: 'https://www.signalco.io/legal/acceptable-use-policy',
    LegalSla: 'https://www.signalco.io/legal/sla'
} as const;
