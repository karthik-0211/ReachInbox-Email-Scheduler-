// apps/frontend/src/components/common/Badge.tsx
import React from 'react';

export interface BadgeProps {
  status: 'scheduled' | 'processing' | 'sent' | 'failed' | string;
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({ status, size = 'md' }) => {
  const normalized = status.toLowerCase();

  const styles = {
    scheduled: 'bg-amber-50 text-amber-700 border-amber-200',
    processing: 'bg-blue-50 text-blue-700 border-blue-200 animate-pulse',
    sent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    failed: 'bg-rose-50 text-rose-700 border-rose-200',
  }[normalized] || 'bg-gray-100 text-gray-700 border-gray-200';

  const dotColor = {
    scheduled: 'bg-amber-500',
    processing: 'bg-blue-500',
    sent: 'bg-emerald-500',
    failed: 'bg-rose-500',
  }[normalized] || 'bg-gray-400';

  const sizeClass = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  const label = {
    scheduled: 'Scheduled',
    processing: 'Processing',
    sent: 'Sent',
    failed: 'Failed',
  }[normalized] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium rounded-md border capitalize ${sizeClass} ${styles}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotColor}`} />
      {label}
    </span>
  );
};
