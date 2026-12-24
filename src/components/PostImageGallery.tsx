"use client";

import { useEffect, useState } from "react";

interface GalleryImage {
  id: string;
  url: string;
}

interface PostImageGalleryProps {
  images: GalleryImage[];
  title: string;
}

export function PostImageGallery({ images, title }: PostImageGalleryProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    if (activeIndex === null) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setActiveIndex(null);
      if (e.key === "ArrowRight") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev + 1) % images.length
        );
      }
      if (e.key === "ArrowLeft") {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + images.length) % images.length
        );
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, images.length]);

  if (images.length === 0) return null;

  return (
    <>
      <div
        className={`grid gap-3 ${
          images.length === 1
            ? "grid-cols-1"
            : images.length === 2
            ? "grid-cols-2"
            : "grid-cols-2 sm:grid-cols-3"
        }`}
      >
        {images.map((img, idx) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className={`group relative overflow-hidden rounded-lg border border-[#E5E9F0] bg-[#F5F7FA] text-left focus:outline-none focus:ring-2 focus:ring-[#3B5BDB]/30 ${
              images.length === 1 ? "max-h-[560px]" : "aspect-[4/3]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.url}
              alt={`${title} - 图片 ${idx + 1}`}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
            />
          </button>
        ))}
      </div>

      {/* 点击放大灯箱 */}
      {activeIndex !== null && images[activeIndex] && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setActiveIndex(null)}
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-lg text-white transition-colors hover:bg-white/25"
            aria-label="关闭预览"
          >
            ×
          </button>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex(
                  (activeIndex - 1 + images.length) % images.length
                );
              }}
              className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xl text-white transition-colors hover:bg-white/25"
              aria-label="上一张"
            >
              ‹
            </button>
          )}

          <div
            className="relative max-h-[88vh] max-w-[90vw]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[activeIndex].url}
              alt={`${title} - 大图 ${activeIndex + 1}`}
              className="max-h-[88vh] max-w-[90vw] rounded-lg object-contain"
            />
            <p className="mt-2 text-center text-xs text-white/80">
              {activeIndex + 1} / {images.length}（按 ESC 关闭，左右方向键切换）
            </p>
          </div>

          {images.length > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIndex((activeIndex + 1) % images.length);
              }}
              className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xl text-white transition-colors hover:bg-white/25"
              aria-label="下一张"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
