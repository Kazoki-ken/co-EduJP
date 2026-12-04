const fs = require('node:fs');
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
// Apple 2.5.19 forbids dormant features in the binary. A section switched off in
// src/lib/features.ts is therefore left out of the bundle entirely: its screens and
// components are blocked here, not just hidden. The files stay in the repository;
// set the flag back to true and they return with the next bundle.
const featuresSource = fs.readFileSync(path.join(__dirname, 'src/lib/features.ts'), 'utf8');
const featureOn = name => new RegExp(`\\b${name}:\\s*true\\b`).test(featuresSource);
const FEATURE_FILES = {
  videoLessons: [
    'src/app/video-course.tsx', 'src/app/video-lesson', 'src/app/lesson-section', 'src/app/course-reminders.tsx',
    'src/app/(tabs)/lessons.tsx', 'src/components/course-asset.tsx', 'src/components/course-exam.tsx',
    'src/components/course-landscape.tsx', 'src/components/course-lesson-guard.tsx', 'src/components/course-map-art.tsx',
    'src/components/course-section-detail.tsx', 'src/components/course-video-player.tsx', 'src/components/course-video-player.web.tsx',
  ],
  premium: [
    'src/app/premium.tsx', 'src/components/premium-plan-sheet.tsx', 'src/components/apple-premium-store.tsx',
    'src/components/play-premium-sheet.tsx', 'src/components/play-premium-sheet.ios.tsx', 'src/components/play-premium-sheet.android.tsx',
    'src/lib/apple-purchase-queue.ts',
  ],
  comingSoon: ['src/app/coming-soon.tsx'],
};
const strippedFeatures = Object.keys(FEATURE_FILES).filter(name => !featureOn(name));
for (const name of strippedFeatures) for (const file of FEATURE_FILES[name]) {
  const segments = path.join(__dirname, file).replaceAll('\\', '/').split('/');
  config.resolver.blockList.push(new RegExp(`^${segments.map(escaped).join('[\\\\/]')}(?:[\\\\/]|$)`));
}
if (strippedFeatures.length) console.log(`[kitsugo] Left out of the bundle: ${strippedFeatures.join(', ')}`);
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

// The Supertonic voice model ships inside the app (assets/supertonic, fetched by
// scripts/fetch-supertonic.cjs): ONNX graphs and its binary tables are plain assets.
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'onnx', 'bin'])];

module.exports = config;
