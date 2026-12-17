'use client';

import { onCLS, onLCP, onTTFB, onINP, type Metric } from 'web-vitals';

interface WebVitalsPayload {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  delta: number;
  id: string;
  navigationType: string;
  url: string;
  userAgent: string;
}

function sendToAnalytics(metric: Metric) {
  if (process.env.NODE_ENV !== 'production') {
    return;
  }

  const body: WebVitalsPayload = {
    name: metric.name,
    value: metric.value,
    rating: metric.rating,
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
    url: window.location.href,
    userAgent: navigator.userAgent,
  };

  const blob = new Blob([JSON.stringify(body)], { type: 'application/json' });
  if (navigator.sendBeacon) {
    navigator.sendBeacon('/api/analytics/web-vitals', blob);
  } else {
    fetch('/api/analytics/web-vitals', {
      method: 'POST',
      body: blob,
      keepalive: true,
    }).catch(console.error);
  }
}

export function reportWebVitals() {
  try {
    onCLS(sendToAnalytics);
    onLCP(sendToAnalytics);
    onTTFB(sendToAnalytics);
    onINP(sendToAnalytics);
  } catch (err) {
    console.error('Failed to initialize Web Vitals:', err);
  }
}
