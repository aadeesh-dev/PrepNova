"use client";

import { useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

const images = [
  // Left Column (2 panels)
  { src: "/images/about-gallery/1.jpeg", alt: "2nd Runner-Up Award at IIT Delhi", gridClass: "md:col-start-1 md:col-span-1 md:row-start-1 md:row-span-3" },
  { src: "/images/about-gallery/4.jpeg", alt: "AI Vidya Setu Hackathon Presentation", gridClass: "md:col-start-1 md:col-span-1 md:row-start-4 md:row-span-3" },
  // Middle Column (1 tall panel)
  { src: "/images/about-gallery/3.jpeg", alt: "Receiving AI Vidya Setu 2nd Runner-Up Award", gridClass: "md:col-start-2 md:col-span-1 md:row-start-1 md:row-span-6" },
  // Right Column (3 panels)
  { src: "/images/about-gallery/2.jpeg", alt: "Receiving Award", gridClass: "md:col-start-3 md:col-span-1 md:row-start-1 md:row-span-2" },
  { src: "/images/about-gallery/5.jpeg", alt: "PrepNova Scheduler (Winning Entry)", gridClass: "md:col-start-3 md:col-span-1 md:row-start-3 md:row-span-2" },
  { src: "/images/about-gallery/6.jpeg", alt: "Giving speech at school post-victory", gridClass: "md:col-start-3 md:col-span-1 md:row-start-5 md:row-span-2" },
];

export function AboutGallery() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);

  return (
    <section className="mb-24">
      {/* The Premium 2-1-3 Varied-Height Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 md:grid-rows-6 gap-4 sm:gap-6 md:h-[700px] lg:h-[800px]">
        {images.map((img, i) => (
          <motion.div
            key={img.src}
            layoutId={`gallery-image-${img.src}`}
            onClick={() => setSelectedImage(img.src)}
            className={`group relative overflow-hidden cursor-pointer rounded-3xl border border-white/10 shadow-sm bg-white/5 h-64 sm:h-72 md:h-full ${img.gridClass}`}
          >
            <div className="relative w-full h-full">
              <Image
                src={img.src}
                alt={img.alt}
                fill
                className="object-cover transition-transform duration-700 group-hover:scale-105"
                sizes="(max-width: 768px) 50vw, (max-width: 1200px) 33vw, 25vw"
                priority={i === 2} // prioritize the central trophy image
              />
              {/* Smooth dark gradient overlay fading from bottom */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              
              {/* Elegant Fade-in Caption */}
              <div className="absolute bottom-0 left-0 p-6 translate-y-4 group-hover:translate-y-0 opacity-0 group-hover:opacity-100 transition-all duration-500 pointer-events-none">
                <p className="text-white text-sm sm:text-base font-semibold tracking-wide drop-shadow-md">
                  {img.alt}
                </p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* The Premium Lightbox */}
      <AnimatePresence>
        {selectedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedImage(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-xl p-4 sm:p-8"
          >
            {/* Close Button */}
            <button
              onClick={() => setSelectedImage(null)}
              className="absolute top-6 right-6 p-3 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors z-[60] backdrop-blur-md"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>

            {/* The Expanded Swipeable Image */}
            <motion.div
              layoutId={`gallery-image-${selectedImage}`}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={0.8}
              onDragEnd={(e, info) => {
                if (Math.abs(info.offset.y) > 100 || Math.abs(info.velocity.y) > 500) {
                  setSelectedImage(null);
                }
              }}
              className="relative w-full max-w-5xl aspect-square sm:aspect-video rounded-[2rem] overflow-hidden shadow-2xl border border-white/10 bg-[#09090f] cursor-grab active:cursor-grabbing"
              onClick={(e) => e.stopPropagation()}
            >
              <Image
                src={selectedImage}
                alt="Expanded gallery view"
                fill
                className="object-contain"
                sizes="100vw"
                quality={85}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
