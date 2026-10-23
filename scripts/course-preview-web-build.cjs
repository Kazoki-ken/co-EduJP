/** Export a separate copy of the real Expo UI. Never edits the mobile project. */
const fs = require('node:fs');
const path = require('node:path');
const cp = require('node:child_process');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..'), original = path.join(root, 'apps/expo-preview');
const stamp = new Date().toISOString().replace(/[-:.]/g, '');
const project = path.join(root, '.tmp', `course-staff-web-${stamp}`);
fs.mkdirSync(project, { recursive: true });
for (const directory of ['src', 'assets']) fs.cpSync(path.join(original, directory), path.join(project, directory), { recursive: true });
for (const name of ['package.json', 'app.json', 'app.config.ts', 'babel.config.js', 'tsconfig.json', 'expo-env.d.ts', 'eslint.config.js']) if (fs.existsSync(path.join(original, name))) fs.copyFileSync(path.join(original, name), path.join(project, name));
fs.symlinkSync(path.join(original, 'node_modules'), path.join(project, 'node_modules'), process.platform === 'win32' ? 'junction' : 'dir');
const app = JSON.parse(fs.readFileSync(path.join(project, 'app.json')));
app.expo.experiments = { ...app.expo.experiments, baseUrl: '/api/course-preview/app', typedRoutes: false };
app.expo.web = { ...app.expo.web, bundler: 'metro', output: 'single' };
fs.writeFileSync(path.join(project, 'app.json'), JSON.stringify(app, null, 2));
fs.writeFileSync(path.join(project, 'metro.config.js'), `const {getDefaultConfig}=require('expo/metro-config');const path=require('node:path');const c=getDefaultConfig(__dirname);c.watchFolders=[${JSON.stringify(original)},${JSON.stringify(path.join(root,'node_modules'))}];c.resolver.nodeModulesPaths=[${JSON.stringify(path.join(original,'node_modules'))},${JSON.stringify(path.join(root,'node_modules'))}];module.exports=c;`);
const sourceHashes = {};
function scopeCopy(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) scopeCopy(file);
    else if (/\.(ts|tsx)$/.test(file)) {
      const relative = path.relative(project, file);
      sourceHashes[relative] = crypto.createHash('sha256').update(fs.readFileSync(path.join(original, relative))).digest('hex');
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replaceAll('vocabjp.', 'edujp.staff-preview.'));
    }
  }
}
scopeCopy(path.join(project, 'src'));
// The copy has its own authentication entry. The public mobile app is untouched.
const bridge = `import {useEffect,useRef} from 'react';
import {router} from 'expo-router';
import {useAuth} from './auth';
export function PreviewBridge(){const {user,completePhoneLogin}=useAuth();const accepted=useRef(false);
useEffect(()=>{if(typeof window==='undefined'||window.parent===window)return;const receive=async(event:MessageEvent)=>{if(accepted.current||event.origin!==window.location.origin||event.source!==window.parent||event.data?.type!=='EDUJP_PREVIEW_START')return;const {accessToken,refreshToken,user}=event.data;if(typeof accessToken!=='string'||typeof refreshToken!=='string'||!user?.id)return;accepted.current=true;await completePhoneLogin({accessToken,refreshToken},user);};const announce=()=>{if(!accepted.current)window.parent.postMessage({type:'EDUJP_PREVIEW_READY'},window.location.origin);};window.addEventListener('message',receive);announce();const timer=window.setInterval(announce,1000);return()=>{window.clearInterval(timer);window.removeEventListener('message',receive);};},[completePhoneLogin]);
useEffect(()=>{if(user&&accepted.current)router.replace('/lessons');},[user]);return null;}
`;
fs.writeFileSync(path.join(project, 'src/lib/preview-bridge.tsx'), bridge);
const layout = path.join(project, 'src/app/_layout.tsx');
let code = fs.readFileSync(layout, 'utf8');
code = `import {PreviewBridge} from '../lib/preview-bridge';\n` + code;
code = code.replace('<AuthProvider>', '<AuthProvider><PreviewBridge />');
fs.writeFileSync(layout, code);
// Keep the exact course screens and learner components, without the unrelated home flow.
fs.writeFileSync(path.join(project, 'src/app/index.tsx'), `import {Redirect} from 'expo-router';import {Text,View} from 'react-native';import {useAuth} from '../lib/auth';export default function Entry(){const {user}=useAuth();return user?<Redirect href="/lessons"/>:<View style={{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#fbfcf6'}}><Text>Admin sinov sessiyasi ochilmoqda…</Text></View>;}`);
// Protected routes otherwise redirect a fresh iframe into the public welcome flow.
fs.writeFileSync(path.join(project, 'src/app/welcome.tsx'), `export {default} from './index';`);
const env = { ...process.env, NODE_ENV: 'production', EXPO_NO_DOTENV: '1', EXPO_NO_TELEMETRY: '1', CI: '1', EXPO_PUBLIC_API_URL: 'https://edujp.uz/api/course-preview' };
const cli = require.resolve('expo/bin/cli', { paths: [original] });
const logPath = path.join(root, 'artifacts/course-platform/production/preview-web-build.log'), log = fs.openSync(logPath, 'w');
const result = cp.spawnSync(process.execPath, [cli, 'export', '--clear', '--platform', 'web', '--output-dir', 'dist'], { cwd: project, env, stdio: ['ignore', log, log], timeout: 600_000 });
fs.closeSync(log);
if (result.status === 0) {
  const html = fs.readFileSync(path.join(project, 'dist/index.html'), 'utf8');
  const entry = [...html.matchAll(/<script[^>]+src="([^"]+)/g)][0]?.[1];
  const bundle = entry && fs.readFileSync(path.join(project, 'dist', entry.replace('/api/course-preview/app/', '')), 'utf8');
  if (!bundle?.includes('thumbnail.jpg') || bundle.includes('Video yuklanmoqda')) throw new Error('Expo export must include the current video poster UI; stale bundle refused.');
}
for (const [relative, hash] of Object.entries(sourceHashes)) if (crypto.createHash('sha256').update(fs.readFileSync(path.join(original, relative))).digest('hex') !== hash) throw new Error('Original mobile source changed during the export.');
const report = { builtAt: new Date().toISOString(), project, output: path.join(project, 'dist'), passed: result.status === 0, sourceFilesUnchanged: Object.keys(sourceHashes).length, scope: 'Independent copy/export only; no original Expo config, app, env, API URL, dev server or APK changed.' };
fs.writeFileSync(path.join(root, 'artifacts/course-platform/production/preview-web-build.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2)); if (!report.passed) process.exitCode = 1;
