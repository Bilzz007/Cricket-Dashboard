'use client';

import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Individual } from '@/lib/types';

interface PersonNodeProps {
  data: {
    individual: Individual;
    isSelected?: boolean;
    isHighlighted?: boolean;
    onClick?: () => void;
    onDoubleClick?: () => void;
  };
}

export default function PersonNode({ data }: PersonNodeProps) {
  const { individual, isSelected, isHighlighted, onClick, onDoubleClick } = data;

  const border = () => {
    if (isSelected) return 'border-navy-800 ring-2 ring-gold-400';
    if (isHighlighted) return 'border-red-600 ring-1 ring-red-300';
    if (individual.highlight) return 'border-amber-700';
    if (individual.status === 'deceased') return 'border-gray-500';
    if (!individual.confirmed) return 'border-dashed border-amber-600';
    return 'border-navy-700';
  };

  const bg = () => {
    if (individual.highlight) return 'bg-amber-100';
    if (individual.status === 'deceased') return 'bg-gray-200';
    if (individual.gender === 'male') return 'bg-sky-50';
    if (individual.gender === 'female') return 'bg-rose-50';
    return 'bg-white';
  };

  return (
    <div
      className={`
        relative h-full w-full rounded-md border px-2 py-1.5 cursor-pointer
        shadow-sm hover:shadow-md transition-shadow
        ${border()} ${bg()}
        ${individual.status === 'deceased' ? 'text-gray-600' : 'text-navy-900'}
      `}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      {/* Chart flows left → right */}
      <Handle type="target" position={Position.Left} className="!w-2 !h-2 !bg-navy-700" />
      <Handle type="source" position={Position.Right} className="!w-2 !h-2 !bg-navy-700" />

      <div className="flex h-full flex-col justify-center gap-0.5">
        <h3 className="text-[12px] font-semibold leading-tight">
          {individual.fullName}
          {individual.status === 'deceased' ? ' †' : ''}
        </h3>
        {individual.nickname && (
          <p className="text-[10px] italic text-navy-500">“{individual.nickname}”</p>
        )}
        {individual.biography && (
          <p className="text-[10px] leading-tight text-navy-500">{individual.biography}</p>
        )}
        {!individual.confirmed && (
          <span className="absolute right-1 top-0.5 text-[10px] font-bold text-amber-700">?</span>
        )}
      </div>
    </div>
  );
}
