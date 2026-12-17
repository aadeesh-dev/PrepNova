'use client';

import { useEffect } from 'react';
import { reportWebVitals } from '@/lib/analytics/web-vitals';

export function WebVitalsReporter() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') {
      reportWebVitals();
    }
  }, []);

  return null;
}
