'use client';

import { Suspense } from 'react';
import { useParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { TopicEditor } from '@/components/library/TopicEditor';

export default function EditTopicPage() {
  const params = useParams();
  const topicId = String(params.topicId ?? '');
  return <Suspense fallback={<div className="page-container py-16 flex justify-center"><Loader2 className="animate-spin text-primary" /></div>}><TopicEditor key={topicId} topicId={topicId} /></Suspense>;
}
