// apps/frontend/src/components/layout/AppLayout.tsx
import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar.js';
import { Header } from './Header.js';
import { ComposeModal } from '../compose/ComposeModal.js';
import { useQuery } from '@tanstack/react-query';
import { emailApi } from '../../api/emailApi.js';

export const AppLayout: React.FC = () => {
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch stats for live scheduled count badge
  const { data: stats, refetch: refetchStats } = useQuery({
    queryKey: ['emailStats'],
    queryFn: emailApi.getEmailStats,
    refetchInterval: 5000,
  });

  return (
    <div className="flex h-screen bg-[#F8F9FA] overflow-hidden">
      {/* Left Navigation Sidebar */}
      <Sidebar
        onOpenCompose={() => setIsComposeOpen(true)}
        scheduledCount={stats?.scheduled || 0}
      />

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <main className="flex-1 overflow-y-auto p-8">
          <Outlet context={{ searchQuery, refetchStats }} />
        </main>
      </div>

      {/* Compose New Email Modal */}
      <ComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSuccess={() => {
          setIsComposeOpen(false);
          refetchStats();
        }}
      />
    </div>
  );
};
