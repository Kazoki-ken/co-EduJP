import type { Metadata } from 'next';
import { CourseStaffLogin } from '@/components/course/CourseStaffLogin';

export const metadata: Metadata = { title: 'Tekshiruvchi paneliga kirish — KitsuGO', robots: { index: false, follow: false } };
export default function ReviewerLogin() { return <CourseStaffLogin mode="reviewer" />; }
