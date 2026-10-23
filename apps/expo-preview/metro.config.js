const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
const workspaceRoot = path.resolve(__dirname, '../..');
const escaped = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// These independent apps are never imported by the native client. Avoid crawling
// their server packages, Next.js caches, and legacy native build directories.
// The Windows crawler uses backslashes; its fallback watcher normalizes to '/'.
// Match both, including the directory itself, so watcher startup skips these roots.
const excluded = ['apps/backend', 'apps/frontend', 'apps/mobile', 'apps/expo-preview/android', '.pnpm-store', '.tmp']
  .map(folder => {
    const segments = path.join(workspaceRoot, folder).replaceAll('\\', '/').split('/');
    return new RegExp(`^${segments.map(escaped).join('[\\\\/]')}(?:[\\\\/]|$)`);
  });
config.resolver.blockList = [
  ...(Array.isArray(config.resolver.blockList) ? config.resolver.blockList : [config.resolver.blockList].filter(Boolean)),
  ...excluded,
];
// Ignore native build caches while keeping dependency JS available to the resolver.
const rootModules = path.join(workspaceRoot, 'node_modules');
const rootModulesPattern = rootModules.replaceAll('\\', '/').split('/').map(escaped).join('[\\\\/]');
config.resolver.blockList.push(new RegExp(
  `^${rootModulesPattern}[\\\\/](?:@[^\\\\/]+[\\\\/])?[^\\\\/]+[\\\\/](?:android|ReactAndroid)[\\\\/](?:build|[.]cxx)(?:[\\\\/]|$)`
));
// SDK 57 resolves hoisted dependencies on demand. Crawling the entire root
// node_modules also watches unrelated server/web dependencies and delays the
// Windows watcher. Keep the app and shared source folders watched instead.
config.watchFolders = [...new Set(config.watchFolders)]
  .filter(folder => folder !== rootModules && !excluded.some(pattern => pattern.test(folder)));

module.exports = config;
