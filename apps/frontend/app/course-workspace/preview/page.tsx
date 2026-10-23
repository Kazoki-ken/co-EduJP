import type { Metadata } from 'next';
import { CourseLearnerPreview } from '@/components/course/CourseLearnerPreview';
export const metadata: Metadata = { title: 'Darslarni ilovada sinash — KitsuGO', robots: { index: false, follow: false } };
export default function PreviewPage() { return <CourseLearnerPreview />; }
