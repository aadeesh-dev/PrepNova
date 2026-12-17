"use client";
import dynamic from "next/dynamic";

// Dynamic import lives in a Client Component so ssr:false is allowed.
// Defers Framer Motion (motion, AnimatePresence) bundle out of the critical path
// since the gallery is deeply below-fold anyway.
const AboutGallery = dynamic(
  () => import("./AboutGallery").then(m => ({ default: m.AboutGallery })),
  {
    ssr: false,
    loading: () => (
      <div className="h-96 rounded-3xl bg-gray-100 dark:bg-white/5 animate-pulse" />
    ),
  }
);

export { AboutGallery };
