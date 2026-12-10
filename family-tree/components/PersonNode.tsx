'use client';

import React from 'react';
import { Handle, Position } from '@xyflow/react';
import { Individual } from '@/lib/types';
import { User, UserCircle } from 'lucide-react';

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

  const getBorderColor = () => {
    if (isSelected) return 'border-blue-600 ring-4 ring-blue-300';
    if (isHighlighted) return 'border-red-600 ring-2 ring-red-300';
    if (individual.status === 'deceased') return 'border-gray-500';
    if (!individual.confirmed) return 'border-dashed border-yellow-500';
    return 'border-blue-800';
  };

  const getBackgroundColor = () => {
    if (individual.status === 'deceased') {
      return 'bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900';
    }
    if (individual.gender === 'male') {
      return 'bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950 dark:to-blue-900';
    }
    if (individual.gender === 'female') {
      return 'bg-gradient-to-br from-pink-50 to-pink-100 dark:from-pink-950 dark:to-pink-900';
    }
    return 'bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950 dark:to-purple-900';
  };

  const getTextColor = () => {
    if (individual.status === 'deceased') {
      return 'text-gray-600 dark:text-gray-400';
    }
    return 'text-gray-900 dark:text-gray-100';
  };

  const formatDate = (date?: string) => {
    if (!date) return '';
    const d = new Date(date);
    return d.getFullYear().toString();
  };

  return (
    <div
      className={`
        relative rounded-lg shadow-lg border-2 p-3 cursor-pointer
        transition-all duration-200 hover:shadow-xl
        ${getBorderColor()}
        ${getBackgroundColor()}
        ${getTextColor()}
      `}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
    >
      <Handle type="target" position={Position.Top} className="w-3 h-3" />
      
      <div className="flex flex-col items-center space-y-2">
        {/* Photo or Icon */}
        <div className="w-16 h-16 rounded-full bg-white dark:bg-gray-700 flex items-center justify-center overflow-hidden border-2 border-blue-800 dark:border-blue-400">
          {individual.photoUrl ? (
            <img 
              src={individual.photoUrl} 
              alt={individual.fullName}
              className="w-full h-full object-cover"
            />
          ) : (
            <UserCircle className="w-12 h-12 text-blue-800 dark:text-blue-400" />
          )}
        </div>

        {/* Name */}
        <div className="text-center">
          <h3 className="font-bold text-sm leading-tight">
            {individual.fullName}
          </h3>
          {individual.nickname && (
            <p className="text-xs text-gray-600 dark:text-gray-400 italic">
              "{individual.nickname}"
            </p>
          )}
        </div>

        {/* Dates */}
        <div className="text-xs text-center space-y-0.5">
          {individual.dateOfBirth && (
            <p>
              b. {formatDate(individual.dateOfBirth)}
            </p>
          )}
          {individual.status === 'deceased' && individual.dateOfDeath && (
            <p className="text-gray-500 dark:text-gray-500">
              d. {formatDate(individual.dateOfDeath)}
            </p>
          )}
        </div>

        {/* Generation/Branch */}
        {individual.generation && (
          <div className="text-xs bg-blue-800 dark:bg-blue-600 text-white px-2 py-0.5 rounded">
            Gen {individual.generation}
          </div>
        )}

        {/* Status indicators */}
        {!individual.confirmed && (
          <div className="absolute top-1 right-1">
            <span className="text-yellow-600 text-xs font-semibold">?</span>
          </div>
        )}
      </div>

      <Handle type="source" position={Position.Bottom} className="w-3 h-3" />
    </div>
  );
}
