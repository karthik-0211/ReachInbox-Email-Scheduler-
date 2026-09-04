// apps/frontend/src/components/common/LoadingSkeleton.tsx
import React from 'react';

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => {
  return (
    <div className="w-full bg-white rounded-xl border border-gray-200 overflow-hidden divide-y divide-gray-100 animate-pulse">
      <div className="h-11 bg-gray-50 flex items-center px-6 gap-4">
        <div className="h-4 bg-gray-200 rounded w-1/4" />
        <div className="h-4 bg-gray-200 rounded w-1/3" />
        <div className="h-4 bg-gray-200 rounded w-1/5" />
        <div className="h-4 bg-gray-200 rounded w-16 ml-auto" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-16 flex items-center px-6 gap-4">
          <div className="h-4 bg-gray-100 rounded w-1/4" />
          <div className="h-4 bg-gray-100 rounded w-1/3" />
          <div className="h-4 bg-gray-100 rounded w-1/5" />
          <div className="h-6 bg-gray-100 rounded-full w-20 ml-auto" />
        </div>
      ))}
    </div>
  );
};
