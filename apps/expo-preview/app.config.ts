import type { ConfigContext, ExpoConfig } from 'expo/config';

export default ({ config }: ConfigContext): ExpoConfig => {
  const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID;
  return {
    ...config,
    name: config.name ?? 'KitsuGO',
    slug: config.slug ?? 'vocabjp-preview',
    ios: { ...config.ios, usesAppleSignIn: true, bundleIdentifier: config.ios?.bundleIdentifier ?? 'uz.edujp.app' },
    plugins: [...(config.plugins ?? []), 'expo-apple-authentication', ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }], 'expo-notifications', ...(iosClientId ? [['@react-native-google-signin/google-signin', {
        iosUrlScheme: 'com.googleusercontent.apps.' + iosClientId.replace('.apps.googleusercontent.com', ''),
      }] as [string, Record<string, string>]] : [])],
  };
};
