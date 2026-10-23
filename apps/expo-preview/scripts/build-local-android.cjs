const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { satisfies } = require('semver');

const appRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appRoot, '..', '..');
const toolsRoot = process.env.EDUJP_ANDROID_BUILD_ROOT || path.join(repoRoot, '.tmp', 'android-build');
const verifyExisting = process.argv.includes('--verify-existing');
const resumeBuild = process.argv.includes('--resume-build');
if (verifyExisting && resumeBuild) throw new Error('Choose either verification or resuming the native build.');
const outputArgs = process.argv.slice(2).filter(argument => !['--verify-existing', '--resume-build'].includes(argument));
const apkOutput = path.resolve(outputArgs[0] || path.join(appRoot, 'dist', 'edujp-google-login.apk'));
const bundleOutput = path.resolve(outputArgs[1] || apkOutput.replace(/\.apk$/i, '') + '.aab');
if (apkOutput === bundleOutput) throw new Error('APK and AAB output paths must differ.');
const credentials = JSON.parse(fs.readFileSync(path.join(appRoot, 'credentials.json'), 'utf8')).android.keystore;
const keystore = path.resolve(appRoot, credentials.keystorePath);
const jdkDir = process.env.JAVA_HOME || path.join(toolsRoot, 'jdk', fs.readdirSync(path.join(toolsRoot, 'jdk')).find(name => name.startsWith('jdk-')));
const java = path.join(jdkDir, 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
const keytool = path.join(jdkDir, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool');
const jarsigner = path.join(jdkDir, 'bin', process.platform === 'win32' ? 'jarsigner.exe' : 'jarsigner');
const sdk = process.env.ANDROID_HOME || path.join(toolsRoot, 'sdk');
const productionEnv = JSON.parse(fs.readFileSync(path.join(appRoot, 'eas.json'), 'utf8')).build.production.env;
if (!productionEnv.EXPO_PUBLIC_API_URL?.startsWith('https://') || !productionEnv.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID) {
  throw new Error('Production API URL and Google Web client ID must be configured in eas.json.');
}
const env = {
  ...process.env, ...productionEnv, JAVA_HOME: jdkDir, ANDROID_HOME: sdk, ANDROID_SDK_ROOT: sdk,
  ANDROID_USER_HOME: path.join(toolsRoot, 'android-user-home'),
  GRADLE_USER_HOME: path.join(toolsRoot, 'gradle-home'), TEMP: toolsRoot, TMP: toolsRoot,
  EXPO_NO_TELEMETRY: '1', NODE_ENV: 'production',
};
fs.mkdirSync(env.ANDROID_USER_HOME, { recursive: true });
const uploadSha256 = 'EA7AC55FB172ED1E7306BB0FE8D60C417E7117EBEC32A7F6008029538636C085';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: appRoot, env, stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Local build step failed (exit ${result.status}).`);
  return result;
}

function verifyOutput(command, args, pattern) {
  const result = run(command, args, { stdio: 'pipe', encoding: 'utf8' });
  const report = result.stdout + result.stderr;
  process.stdout.write(report);
  const fingerprints = [...report.matchAll(pattern)].map(match => match[1].replace(/:/g, '').toUpperCase());
  if (fingerprints.length !== 1 || fingerprints[0] !== uploadSha256) {
    throw new Error('Release artifact must contain exactly the existing Google Play upload signing certificate.');
  }
}

if (!fs.existsSync(keystore)) throw new Error('Local Android keystore is missing. Download the existing credentials first.');
if (!credentials.keystorePassword || !credentials.keyPassword || !credentials.keyAlias) throw new Error('Local signing credentials are incomplete.');
for (const output of [apkOutput, bundleOutput]) fs.mkdirSync(path.dirname(output), { recursive: true });
// CNG owns the native directory; generate it from the Expo configuration.
if (!verifyExisting && !resumeBuild) run(process.execPath, [require.resolve('@expo/cli', { paths: [appRoot] }), 'prebuild', '--platform', 'android', '--no-install']);
// Validate the actual native resolver, not just the JavaScript package manifest.
const autolinkingCli = require.resolve('expo/bin/autolinking', { paths: [appRoot] });
const nativeConfig = JSON.parse(run(process.execPath, [autolinkingCli, 'react-native-config', '--platform', 'android', '--json'], { stdio: 'pipe', encoding: 'utf8' }).stdout);
const googleAndroid = nativeConfig.dependencies?.['@react-native-google-signin/google-signin']?.platforms?.android;
if (!googleAndroid?.packageImportPath || !googleAndroid.packageInstance) throw new Error('Google Sign-In is missing from Android native autolinking. Repair installed dependencies before building.');
const sdkVersions = JSON.parse(fs.readFileSync(path.join(path.dirname(require.resolve('expo/package.json', { paths: [appRoot] })), 'bundledNativeModules.json'), 'utf8'));
for (const [name, dependency] of Object.entries(nativeConfig.dependencies)) {
  const expected = sdkVersions[name];
  if (!expected) continue;
  const actual = JSON.parse(fs.readFileSync(path.join(dependency.root, 'package.json'), 'utf8')).version;
  if (!satisfies(actual, expected)) throw new Error(`${name} ${actual} does not match the Expo SDK native requirement ${expected}. Run expo install for this package.`);
}
const expoModules = JSON.parse(run(process.execPath, [autolinkingCli, 'resolve', '--platform', 'android', '--json'], { stdio: 'pipe', encoding: 'utf8' }).stdout).modules;
if (!expoModules?.some(module => module.packageName === 'expo-secure-store')) throw new Error('SecureStore is missing from Android native autolinking.');
console.log(`Native preflight: Google Sign-In and ${expoModules.length} Expo modules resolved.`);
const androidRoot = path.join(appRoot, 'android');
const distribution = process.env.EDUJP_GRADLE_DISTRIBUTION;
const gradleLauncher = distribution ? [
  `-javaagent:${path.join(distribution, 'lib', 'agents', 'gradle-instrumentation-agent-9.3.1.jar')}`,
  '-jar', path.join(distribution, 'lib', 'gradle-gradle-cli-main-9.3.1.jar'),
] : ['-classpath', path.join(androidRoot, 'gradle', 'wrapper', 'gradle-wrapper.jar'), 'org.gradle.wrapper.GradleWrapperMain'];
// AGP signing overrides apply to both release tasks without editing generated native code.
// Passwords stay in the child-process environment, never arguments or generated source files.
const signingEnv = {
  ...env,
  'ORG_GRADLE_PROJECT_android.injected.signing.store.file': keystore,
  'ORG_GRADLE_PROJECT_android.injected.signing.store.password': credentials.keystorePassword,
  'ORG_GRADLE_PROJECT_android.injected.signing.key.alias': credentials.keyAlias,
  'ORG_GRADLE_PROJECT_android.injected.signing.key.password': credentials.keyPassword,
};
if (!verifyExisting) run(java, [`-Djava.io.tmpdir=${toolsRoot}`, `-Duser.home=${toolsRoot}`, ...gradleLauncher,
  'app:assembleRelease', 'app:bundleRelease', '--no-daemon', '--console=plain', '--max-workers=2',
], { cwd: androidRoot, env: signingEnv });
const packages = fs.readFileSync(path.join(androidRoot, 'app/build/generated/autolinking/src/main/java/com/facebook/react/PackageList.java'), 'utf8');
const googlePackageClass = googleAndroid.packageImportPath.replace(/^import\s+/, '').replace(/;$/, '').trim();
const importedRegistration = packages.includes(googleAndroid.packageImportPath) && packages.includes(googleAndroid.packageInstance);
const qualifiedRegistration = packages.includes(`new ${googlePackageClass}(`);
if (!importedRegistration && !qualifiedRegistration) throw new Error('Generated release package list does not register Google Sign-In.');

const apk = path.join(androidRoot, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
const bundle = path.join(androidRoot, 'app', 'build', 'outputs', 'bundle', 'release', 'app-release.aab');
const buildTools = fs.readdirSync(path.join(sdk, 'build-tools')).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
const apkSigner = path.join(sdk, 'build-tools', buildTools, 'lib', 'apksigner.jar');
verifyOutput(java, ['-jar', apkSigner, 'verify', '--verbose', '--print-certs', apk], /Signer #\d+ certificate SHA-256 digest:\s*([a-fA-F0-9:]+)/g);
run(jarsigner, ['-verify', bundle]);
verifyOutput(keytool, ['-J-Duser.language=en', '-printcert', '-jarfile', bundle], /SHA256:\s*([a-fA-F0-9:]+)/g);
fs.copyFileSync(apk, apkOutput);
fs.copyFileSync(bundle, bundleOutput);
console.log(`Local signed APK: ${apkOutput}`);
console.log(`Local signed AAB: ${bundleOutput}`);
