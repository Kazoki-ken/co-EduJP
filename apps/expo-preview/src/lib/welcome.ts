import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const KEY = 'edujp.welcome.seen';

export async function hasSeenWelcome(): Promise<boolean> {
  try { return (Platform.OS === 'web' ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY)) === '1'; }
  catch { return false; }
}

export async function markWelcomeSeen(): Promise<void> {
  try {
    if (Platform.OS === 'web') localStorage.setItem(KEY, '1');
    else await SecureStore.setItemAsync(KEY, '1');
  } catch { /* Welcome can continue even when storage is unavailable. */ }
}

const ANSWERS_KEY = 'edujp.welcome.answers';

/** The goal and daily minutes picked on the welcome screen, in onboarding's ids. */
export interface WelcomeAnswers { goal?: string; time?: string }

/**
 * The welcome screen asks for the goal and the daily time before the learner
 * has an account. They are kept here so onboarding sends them to the server
 * (admin statistics) instead of asking the same two questions again.
 */
export async function saveWelcomeAnswers(answers: WelcomeAnswers): Promise<void> {
  try {
    const value = JSON.stringify(answers);
    if (Platform.OS === 'web') localStorage.setItem(ANSWERS_KEY, value);
    else await SecureStore.setItemAsync(ANSWERS_KEY, value);
  } catch { /* Onboarding simply asks again. */ }
}

export async function readWelcomeAnswers(): Promise<WelcomeAnswers> {
  try {
    const raw = Platform.OS === 'web' ? localStorage.getItem(ANSWERS_KEY) : await SecureStore.getItemAsync(ANSWERS_KEY);
    return raw ? JSON.parse(raw) as WelcomeAnswers : {};
  } catch { return {}; }
}
