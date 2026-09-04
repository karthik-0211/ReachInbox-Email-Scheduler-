// apps/frontend/src/pages/SlackIntegrationPage.tsx
import React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Slack, CheckCircle2, ShieldCheck, Zap, Bell } from 'lucide-react';
import { slackApi } from '../api/slackApi.js';
import { Button } from '../components/common/Button.js';
import { useToast } from '../context/ToastContext.js';

export const SlackIntegrationPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();

  const { data: slackStatus, isLoading } = useQuery({
    queryKey: ['slackStatus'],
    queryFn: slackApi.getStatus,
  });

  const disconnectMutation = useMutation({
    mutationFn: slackApi.disconnect,
    onSuccess: () => {
      toast.success('Slack integration disconnected');
      queryClient.invalidateQueries({ queryKey: ['slackStatus'] });
    },
    onError: () => {
      toast.error('Failed to disconnect Slack');
    },
  });

  const handleConnectSlack = () => {
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    window.location.href = `${apiBase}/slack/connect`;
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2.5">
          <Slack className="w-5 h-5 text-[#4A154B]" />
          <span>Slack OAuth 2.0 Integration</span>
        </h1>
        <p className="text-xs text-gray-500 mt-0.5">
          Connect your Slack workspace to receive real-time rate limit alerts whenever a sender hits hourly thresholds.
        </p>
      </div>

      {/* Integration Status Card */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-gray-100">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#4A154B]/10 flex items-center justify-center text-[#4A154B]">
              <Slack className="w-7 h-7" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                {slackStatus?.connected
                  ? `Connected to ${slackStatus.teamName || 'Slack Workspace'}`
                  : 'Slack Not Connected'}
              </h3>
              <p className="text-xs text-gray-500">
                {slackStatus?.connected
                  ? `Alerts active for channel: #${slackStatus.channelName || 'general'}`
                  : 'Authorize the ReachInbox Slack app to enable automated rate limit notifications.'}
              </p>
            </div>
          </div>

          <div>
            {slackStatus?.connected ? (
              <Button
                variant="outline"
                onClick={() => disconnectMutation.mutate()}
                isLoading={disconnectMutation.isPending}
                className="text-red-600 hover:bg-red-50 border-red-200"
              >
                Disconnect
              </Button>
            ) : (
              <Button
                onClick={handleConnectSlack}
                isLoading={isLoading}
                className="bg-[#4A154B] hover:bg-[#3d113e] text-white"
                leftIcon={<Slack className="w-4 h-4" />}
              >
                Connect Slack Workspace
              </Button>
            )}
          </div>
        </div>

        {/* Rate Limit Alert Preview */}
        <div className="pt-6">
          <h4 className="text-xs font-bold text-gray-900 uppercase tracking-wider text-[11px] mb-3 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-brand-600" />
            <span>Automated Slack Alert Example</span>
          </h4>

          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 font-sans text-xs space-y-2 text-gray-800">
            <div className="flex items-center gap-2 text-gray-900 font-bold">
              <span>🚨 ReachInbox Rate Limit Notification</span>
            </div>
            <div className="text-gray-700 space-y-1 pl-1 border-l-2 border-amber-500">
              <p>• <b>Sender:</b> <code>oliver.brown@reachinbox.ai</code></p>
              <p>• <b>Hourly Limit:</b> 200 emails</p>
              <p>• <b>Current Window:</b> 2026-09-04T14:00 UTC</p>
              <p>• <b>Action:</b> Additional jobs automatically rescheduled to next hour window.</p>
              <p>• <b>Status:</b> Zero emails dropped. Queue safely paused.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Architecture Highlights */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200 text-xs">
          <Zap className="w-4 h-4 text-brand-600 mb-2" />
          <h5 className="font-bold text-gray-900 mb-1">Deduplicated Delivery</h5>
          <p className="text-gray-500 text-[11px]">
            Alerts are deduplicated via Redis keys per sender and hour window, preventing notification floods.
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 text-xs">
          <ShieldCheck className="w-4 h-4 text-brand-600 mb-2" />
          <h5 className="font-bold text-gray-900 mb-1">Graceful Worker Fallback</h5>
          <p className="text-gray-500 text-[11px]">
            If Slack is disconnected or API is unreachable, email processing continues safely without worker crashes.
          </p>
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 text-xs">
          <CheckCircle2 className="w-4 h-4 text-brand-600 mb-2" />
          <h5 className="font-bold text-gray-900 mb-1">Secure OAuth Tokens</h5>
          <p className="text-gray-500 text-[11px]">
            Slack access tokens are stored securely in PostgreSQL and never exposed through frontend client APIs.
          </p>
        </div>
      </div>
    </div>
  );
};
