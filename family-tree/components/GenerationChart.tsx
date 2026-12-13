'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Individual, Relationship } from '@/lib/types';
import {
  buildChartLayout,
  descentPath,
  ChartCard,
} from '@/lib/chart-layout';
import { Minus, Plus, Maximize2 } from 'lucide-react';

interface GenerationChartProps {
  individuals: Individual[];
  relationships: Relationship[];
  onPersonClick?: (individual: Individual) => void;
  selectedPersonId?: string;
}

export default function GenerationChart({
  individuals,
  relationships,
  onPersonClick,
  selectedPersonId,
}: GenerationChartProps) {
  const layout = useMemo(
    () => buildChartLayout(individuals, relationships),
    [individuals, relationships]
  );

  const cardById = useMemo(() => {
    const map = new Map<string, ChartCard>();
    layout.cards.forEach((c) => map.set(c.id, c));
    return map;
  }, [layout]);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(0.9);

  useEffect(() => {
    // Focus Bilal / highlighted person on first load
    const focus =
      layout.cards.find((c) => c.individual.highlight) ||
      layout.cards.find((c) => c.individual.fullName.includes('Bilal')) ||
      layout.cards[0];
    if (!focus || !scrollerRef.current) return;
    const el = scrollerRef.current;
    const targetX = focus.x * zoom - el.clientWidth * 0.35;
    const targetY = focus.y * zoom - el.clientHeight * 0.3;
    el.scrollTo({ left: Math.max(0, targetX), top: Math.max(0, targetY), behavior: 'smooth' });
  }, [layout, zoom]);

  if (!individuals.length) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--chart-paper)] text-navy-800">
        Loading family chart…
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--chart-paper)]">
      <div className="z-10 flex shrink-0 items-end justify-between gap-3 border-b border-navy-200/60 bg-[var(--chart-paper)] px-4 py-2.5">
        <div>
          <p className="font-[family-name:var(--font-display)] text-base tracking-wide text-navy-900 md:text-lg">
            Bilal Shaikh Family Tree
          </p>
          <p className="text-[11px] text-navy-600 md:text-xs">
            Shaikh · Pathan · Khan · {individuals.length} people · six generations
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-md border border-navy-200 bg-white/80 p-0.5">
          <button
            type="button"
            aria-label="Zoom out"
            className="rounded p-1.5 text-navy-800 hover:bg-navy-50"
            onClick={() => setZoom((z) => Math.max(0.45, z - 0.1))}
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom in"
            className="rounded p-1.5 text-navy-800 hover:bg-navy-50"
            onClick={() => setZoom((z) => Math.min(1.6, z + 0.1))}
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Reset view"
            className="rounded p-1.5 text-navy-800 hover:bg-navy-50"
            onClick={() => setZoom(0.9)}
          >
            <Maximize2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div ref={scrollerRef} className="min-h-0 flex-1 overflow-auto overscroll-contain">
        <div
          className="relative origin-top-left"
          style={{
            width: layout.width * zoom,
            height: layout.height * zoom,
          }}
        >
          <div
            className="absolute left-0 top-0"
            style={{
              width: layout.width,
              height: layout.height,
              transform: `scale(${zoom})`,
              transformOrigin: 'top left',
            }}
          >
            {/* Generation bands */}
            {layout.generations.map((gen, idx) => (
              <div
                key={gen}
                className="absolute top-0"
                style={{
                  left: idx * layout.colWidth,
                  width: layout.colWidth,
                  height: layout.height,
                  background: idx % 2 === 0 ? 'var(--chart-band-a)' : 'var(--chart-band-b)',
                }}
              >
                <div className="sticky top-0 z-[1] px-3 pt-3">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-navy-500">
                    Generation {gen}
                  </span>
                </div>
              </div>
            ))}

            {/* Relationship lines */}
            <svg
              className="pointer-events-none absolute inset-0"
              width={layout.width}
              height={layout.height}
            >
              {layout.descents.map((d) => (
                <path
                  key={d.id}
                  d={descentPath(d, cardById, layout.colWidth)}
                  fill="none"
                  stroke={d.color}
                  strokeWidth={2}
                  strokeLinecap="square"
                  opacity={0.9}
                />
              ))}
              {layout.marriages.map((m) => (
                <line
                  key={m.id}
                  x1={m.x}
                  y1={m.y1}
                  x2={m.x}
                  y2={m.y2}
                  stroke="#b45309"
                  strokeWidth={3}
                  strokeLinecap="round"
                />
              ))}
            </svg>

            {/* Person cards */}
            {layout.cards.map((card) => {
              const ind = card.individual;
              const selected = selectedPersonId === ind.id;
              const deceased = ind.status === 'deceased';
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onPersonClick?.(ind)}
                  className={`
                    absolute flex flex-col justify-center rounded-md border px-2.5 text-left shadow-sm
                    transition-transform hover:-translate-y-0.5 hover:shadow-md
                    ${ind.highlight ? 'border-amber-700 bg-amber-100' : ''}
                    ${!ind.highlight && deceased ? 'border-gray-400 bg-gray-200 text-gray-700' : ''}
                    ${!ind.highlight && !deceased && ind.gender === 'male' ? 'border-sky-800/40 bg-[#f7fbff]' : ''}
                    ${!ind.highlight && !deceased && ind.gender === 'female' ? 'border-rose-800/30 bg-[#fff8f8]' : ''}
                    ${!ind.highlight && !deceased && ind.gender === 'unknown' ? 'border-navy-300 bg-white' : ''}
                    ${!ind.confirmed ? 'border-dashed' : ''}
                    ${selected ? 'ring-2 ring-navy-800 ring-offset-1' : ''}
                  `}
                  style={{
                    left: card.x,
                    top: card.y,
                    width: card.w,
                    height: card.h,
                  }}
                >
                  <span className="truncate text-[12px] font-semibold leading-tight text-navy-950">
                    {ind.fullName}
                    {deceased ? ' †' : ''}
                  </span>
                  {ind.nickname && (
                    <span className="truncate text-[10px] italic text-navy-500">
                      “{ind.nickname}”
                    </span>
                  )}
                  {ind.biography && (
                    <span className="truncate text-[10px] text-navy-500">{ind.biography}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

    </div>
  );
}
