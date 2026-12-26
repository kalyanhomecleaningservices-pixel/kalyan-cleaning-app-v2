import React, { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { BeforeAfterItem } from '../types';
import { SafeImage } from './SafeImage';

interface BeforeAfterSliderProps {
  item: BeforeAfterItem;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({ item }) => {
  const [position, setPosition] = useState(50);

  return (
    <article className="flex flex-col bg-white border border-neutral-200 rounded-2xl overflow-hidden">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100 select-none">
        {/* After image (base layer) */}
        <SafeImage
          src={item.afterImage}
          alt={`${item.title} after deep cleaning`}
          fallbackTitle="After cleaning"
          className="absolute inset-0 h-full w-full object-cover"
          draggable={false}
        />

        {/* Before image (clipped left side) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
        >
          <SafeImage
            src={item.beforeImage}
            alt={`${item.title} before deep cleaning`}
            fallbackTitle="Before cleaning"
            className="h-full w-full object-cover"
            draggable={false}
          />
        </div>

        {/* Measured scrim labels */}
        <div className="pointer-events-none absolute top-3 left-3 bg-neutral-950/80 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white rounded-md backdrop-blur-sm">
          Before
        </div>
        <div className="pointer-events-none absolute top-3 right-3 bg-white/95 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-neutral-950 rounded-md shadow-sm">
          After
        </div>

        {/* Vertical divider line & handle */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-white shadow-[0_0_8px_rgba(0,0,0,0.45)]"
          style={{ left: `${position}%` }}
          aria-hidden="true"
        >
          <div className="absolute top-1/2 left-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-neutral-950 text-white border-2 border-white shadow-md">
            <MoveHorizontal className="h-4 w-4" />
          </div>
        </div>

        {/* Accessible interactive range overlay */}
        <input
          type="range"
          min={5}
          max={95}
          value={position}
          onChange={(e) => setPosition(Number(e.target.value))}
          aria-label={`Slide to compare before and after for ${item.title}`}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>

      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-neutral-950 leading-snug">
            {item.title}
          </h3>
          <p className="mt-1 text-sm text-neutral-600 leading-relaxed">
            {item.summary}
          </p>
        </div>
        <div className="mt-2 pt-3 border-t border-neutral-100 flex items-center gap-2 text-xs text-neutral-500">
          <span>{item.location}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{item.duration}</span>
          <span aria-hidden="true">·</span>
          <span>Drag image to compare</span>
        </div>
      </div>
    </article>
  );
};
