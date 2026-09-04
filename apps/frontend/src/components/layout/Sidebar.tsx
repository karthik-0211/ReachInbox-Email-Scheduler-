// apps/frontend/src/components/layout/Sidebar.tsx
import React from 'react';
import { NavLink } from 'react-router-dom';
import { Plus, Clock, Send, Slack, Users, Activity } from 'lucide-react';
import { Button } from '../common/Button.js';

interface SidebarProps {
  onOpenCompose: () => void;
  scheduledCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenCompose, scheduledCount = 0 }) => {
  const navItems = [
    {
      to: '/scheduled',
      label: 'Scheduled',
      icon: <Clock className="w-4 h-4" />,
      badge: scheduledCount > 0 ? scheduledCount : null,
    },
    {
      to: '/sent',
      label: 'Sent',
      icon: <Send className="w-4 h-4" />,
    },
    {
      to: '/integrations/slack',
      label: 'Slack Alerts',
      icon: <Slack className="w-4 h-4" />,
    },
    {
      to: '/senders',
      label: 'Senders',
      icon: <Users className="w-4 h-4" />,
    },
  ];

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col shrink-0 h-screen sticky top-0">
      {/* Brand Logo */}
      <div className="h-16 flex items-center px-6 border-b border-gray-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center text-white font-bold text-lg shadow-sm">
            O
          </div>
          <div>
            <span className="font-bold text-gray-900 tracking-tight text-base">Outbox</span>
            <span className="text-[10px] font-semibold text-brand-600 ml-1.5 px-1.5 py-0.5 bg-emerald-50 rounded">
              SCHEDULER
            </span>
          </div>
        </div>
      </div>

      {/* Primary Action Button (Compose New Email) */}
      <div className="p-4">
        <Button
          onClick={onOpenCompose}
          className="w-full justify-center shadow-sm text-sm font-semibold py-2.5"
          leftIcon={<Plus className="w-4 h-4" />}
        >
          Compose
        </Button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? 'bg-emerald-50 text-brand-700 font-semibold'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`
            }
          >
            <div className="flex items-center gap-3">
              {item.icon}
              <span>{item.label}</span>
            </div>
            {item.badge !== null && (
              <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-emerald-100 text-brand-800">
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Live BullMQ Queue Link Footer */}
      <div className="p-3 border-t border-gray-100">
        <a
          href="/admin/queues"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-gray-500 hover:text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
        >
          <Activity className="w-4 h-4 text-emerald-600" />
          <span>BullMQ Dashboard</span>
          <span className="ml-auto text-[10px] text-gray-400">↗</span>
        </a>
      </div>
    </aside>
  );
};
