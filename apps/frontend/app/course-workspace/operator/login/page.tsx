import type { Metadata } from 'next';
import { CourseStaffLogin } from '@/components/course/CourseStaffLogin';

export const metadata: Metadata = { title: 'Admin paneliga kirish — KitsuGO', robots: { index: false, follow: false } };
export default function OperatorLogin() { return <CourseStaffLogin mode="operator" />; }
