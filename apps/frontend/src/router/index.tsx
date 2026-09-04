// apps/frontend/src/router/index.tsx
import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout.js';
import { LoginPage } from '../pages/LoginPage.js';
import { ScheduledPage } from '../pages/ScheduledPage.js';
import { SentPage } from '../pages/SentPage.js';
import { SlackIntegrationPage } from '../pages/SlackIntegrationPage.js';
import { SendersPage } from '../pages/SendersPage.js';
import { useAuth } from '../context/AuthContext.js';

// Protected Route Guard
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#F8F9FA]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-brand-600 border-t-transparent rounded-full animate-spin" />
          <span className="text-xs font-semibold text-gray-500">Loading Outbox Scheduler...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: <Navigate to="/scheduled" replace />,
      },
      {
        path: 'dashboard',
        element: <Navigate to="/scheduled" replace />,
      },
      {
        path: 'scheduled',
        element: <ScheduledPage />,
      },
      {
        path: 'sent',
        element: <SentPage />,
      },
      {
        path: 'integrations/slack',
        element: <SlackIntegrationPage />,
      },
      {
        path: 'senders',
        element: <SendersPage />,
      },
    ],
  },
  {
    path: '*',
    element: <Navigate to="/scheduled" replace />,
  },
]);
