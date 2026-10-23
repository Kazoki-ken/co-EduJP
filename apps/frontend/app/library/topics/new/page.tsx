'use client';

import { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { TopicEditor } from '@/components/library/TopicEditor';

export default function NewTopicPage() {
  return <Suspense fallback={<div className="page-container py-16 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>}><TopicEditor /></Suspense>;
}
