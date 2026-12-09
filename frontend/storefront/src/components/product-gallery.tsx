"use client";

import { useState } from "react";

import type { ProductImage } from "@/lib/types";
import { initials } from "@/lib/format";

export function ProductGallery({
  images,
  name,
}: {
  images: ProductImage[];
  name: string;
}) {
  const ordered = [...images].sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.ordering - b.ordering,
  );
  const [active, setActive] = useState(0);
  const current = ordered[active] ?? ordered[0];
  const hasImages = ordered.length > 0;

  return (
    <div>
      <div className="relative aspect-square overflow-hidden rounded-3xl border border-slate-200 bg-slate-100">
        {hasImages && current ? (
          <img
            src={current.image_url}
            alt={current.alt_text || name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 via-white to-brand/10">
            <span className="text-6xl font-black tracking-tight text-slate-300">
              {initials(name)}
            </span>
          </div>
        )}
      </div>

      {ordered.length > 1 && (
        <div className="mt-4 grid grid-cols-5 gap-3">
          {ordered.map((image, index) => (
            <button
              key={image.id}
              type="button"
              onClick={() => setActive(index)}
              aria-label={`Show image ${index + 1}`}
              className={
                "aspect-square overflow-hidden rounded-xl border bg-slate-100 transition " +
                (index === active
                  ? "border-brand ring-2 ring-brand/30"
                  : "border-slate-200 hover:border-slate-300")
              }
            >
              <img
                src={image.image_url}
                alt={image.alt_text || `${name} thumbnail ${index + 1}`}
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
