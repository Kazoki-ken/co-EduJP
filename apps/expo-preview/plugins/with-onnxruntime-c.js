/**
 * onnxruntime-react-native (Supertonic voice) depends on the `onnxruntime-c` pod,
 * whose trunk podspecs all download from download.onnxruntime.ai. That host has
 * served a wrong certificate and no files since about 2026-11-20, so pod install
 * fails. This plugin points the pod at plugins/onnxruntime-c/onnxruntime-c.podspec.json:
 * the same 1.24.3 framework, taken from Microsoft's official NuGet package
 * (Microsoft.ML.OnnxRuntime 1.24.3, its SHA-512 matching the nuget.org catalog)
 * and pinned by sha256. Keep the version equal to onnxruntime-react-native's.
 */
const fs = require('node:fs');
const path = require('node:path');
const { withDangerousMod } = require('expo/config-plugins');

const LINE = "  pod 'onnxruntime-c', :podspec => File.join(__dir__, '..', 'plugins', 'onnxruntime-c', 'onnxruntime-c.podspec.json')";

module.exports = function withOnnxruntimeC(config) {
  return withDangerousMod(config, ['ios', async (cfg) => {
    const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
    let contents = fs.readFileSync(podfile, 'utf8');
    if (!contents.includes("pod 'onnxruntime-c'")) {
      if (!/^\s*use_expo_modules!.*$/m.test(contents)) throw new Error('with-onnxruntime-c: use_expo_modules! not found in the Podfile.');
      contents = contents.replace(/^(\s*use_expo_modules!.*)$/m, `$1\n${LINE}`);
      fs.writeFileSync(podfile, contents);
    }
    return cfg;
  }]);
};
