import { Suspense } from 'react';
import TeachingFlows from '@/src/xpages/TeachingFlow';

export default function Page() {
  return <Suspense fallback={null}><TeachingFlows /></Suspense>;
}

