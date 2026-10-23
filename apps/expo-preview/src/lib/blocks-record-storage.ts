import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { createBlocksRecordStore } from './blocks-record';

export const blocksRecordStore = createBlocksRecordStore({
  async get(key) { return Platform.OS === 'web' ? localStorage.getItem(key) : SecureStore.getItemAsync(key); },
  async set(key, value) {
    if (Platform.OS === 'web') localStorage.setItem(key, value);
    else await SecureStore.setItemAsync(key, value);
  },
});
