import { useMemo, useSyncExternalStore } from 'react';
import { ObjectDictAny } from '@signalco/js';
import UserSettingsProvider from '../services/UserSettingsProvider';
import hr from '../../locales/hr.json';
import en from '../../locales/en.json';

export type LocalizeFunc = (key: string, data?: object | undefined) => string;

function resolvePathDot(data: ObjectDictAny, path: string) {
    return resolvePathSplit(data, path.split('.'));
}

function resolvePathSplit(data: ObjectDictAny, pathParts: string[]) {
    let namespaceKeys = data;
    for (let i = 0; i < pathParts.length; i++) {
        const nextNamespaceKey = pathParts[i];
        if (!nextNamespaceKey) {
            break;
        }
        namespaceKeys = namespaceKeys[nextNamespaceKey] as ObjectDictAny;
    }

    return namespaceKeys;
}

function formatString(text: string, data?: object) {
    return text.replace(/\{((\d+|[a-zA-Z_$]\w*(?:\.[a-zA-Z_$]\w*|\[\d+\])*)(?:\,(-?\d*))?(?:\:([^\}]*(?:(?:\}\})+[^\}]+)*))?)\}|(\{\{)|(\}\})/g, function (...args) {
        if (args[5]) return '{';
        if (args[6]) return '}';
        const path = args[2];
        return resolvePathDot(data as ObjectDictAny, path)?.toString() ?? `{${path}}`;
    });
}

export const availableLocales = ['hr', 'en'];

function currentLocale() {
    return UserSettingsProvider.value<string>('locale', 'en') === 'hr' ? 'hr' : 'en';
}

function subscribeLocale(listener: () => void) {
    window.addEventListener('storage', listener);
    return () => window.removeEventListener('storage', listener);
}

export function localizer(...namespace: string[]): LocalizeFunc {
    return createLocalizer(currentLocale(), namespace);
}

function createLocalizer(userLocale: string, namespace: string[]): LocalizeFunc {
    const namespaceKeys = resolvePathSplit(userLocale === 'en' ? en : hr, namespace);

    return (key: string, data?: object) => {
        const valueUnknown = namespaceKeys[key];
        const value = typeof valueUnknown === 'string' ? valueUnknown : undefined;
        return typeof value !== 'undefined'
            ? formatString(value, data)
            : `{${key}}`;
    };
}

export function useLocalePlaceholders() {
    return useLocale('App', 'Placeholders');
}

export function useLocaleHelpers() {
    return useLocale('Helpers');
}

export default function useLocale(...namespace: string[]): { t: LocalizeFunc; locale: string } {
    // The browser's first render must match the server before reading its locale preference.
    const locale = useSyncExternalStore(subscribeLocale, currentLocale, () => 'en');
    const t = useMemo(() => createLocalizer(locale, namespace), [locale, ...namespace]);
    return { t, locale };
}
