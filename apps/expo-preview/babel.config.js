// Resolve the preset that ships with this app's Expo SDK. The workspace root
// also has an older Expo install for legacy packages, which Metro can otherwise
// pick up through Node's parent-directory resolution.
const expoPackage = require.resolve('expo/package.json');
const expoPreset = require.resolve('babel-preset-expo', { paths: [expoPackage] });

module.exports = function (api) {
  api.cache(true);
  return { presets: [expoPreset] };
};
