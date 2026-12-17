'use client';

import { Suspense, useEffect } from 'react';
import dynamic from 'next/dynamic';

const Spline = dynamic(() => import('@splinetool/react-spline'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/20 dark:to-purple-900/20">
      <div className="text-center space-y-3">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto" />
        <p className="text-xs text-gray-400 font-medium tracking-wide">LOADING 3D SCENE...</p>
      </div>
    </div>
  ),
});

const SPLINE_NOISE = /morphTargetInfluences/;

interface SplineSceneProps {
  sceneUrl: string;
  className?: string;
}

export default function SplineScene({ sceneUrl, className }: SplineSceneProps) {
  useEffect(() => {
    const original = console.error.bind(console);
    console.error = (...args: unknown[]) => {
      if (typeof args[0] === 'string' && SPLINE_NOISE.test(args[0])) return;
      original(...args);
    };
    return () => {
      console.error = original;
    };
  }, []);

  return (
    <Suspense
      fallback={
        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/20 dark:to-purple-900/20">
          <div className="text-center space-y-3">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mx-auto" />
            <p className="text-xs text-gray-400 font-medium tracking-wide">LOADING 3D SCENE...</p>
          </div>
        </div>
      }
    >
      <div className={className}>
        <Spline scene={sceneUrl} />
      </div>
    </Suspense>
  );
}
