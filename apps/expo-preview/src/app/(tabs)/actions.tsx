import { Redirect } from 'expo-router';
import { FEATURES } from '../../lib/features';

export default function ActionsTab() { return <Redirect href={FEATURES.studyMap ? '/(tabs)/lessons' : '/(tabs)'} />; }
