// apps/frontend/src/pages/SentPage.tsx
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useOutletContext } from 'react-router-dom';
import { format } from 'date-fns';
import { Send, ExternalLink, AlertCircle, CheckCircle2 } from 'lucide-react';
import { emailApi } from '../api/emailApi.js';
import { Badge } from '../components/common/Badge.js';
import { TableSkeleton } from '../components/common/LoadingSkeleton.js';
import { EmptyState } from '../components/common/EmptyState.js';
import { Pagination } from '../components/common/Pagination.js';
import { EmailDetailModal } from '../components/email/EmailDetailModal.js';
import { EmailJob } from '../types/index.js';
import { useDebounce } from '../hooks/useDebounce.js';

export const SentPage: React.FC = () => {
  const { searchQuery } = useOutletContext<{ searchQuery: string }>();
  const debouncedSearch = useDebounce(searchQuery, 300);

  const [page, setPage] = useState(1);
  const [selectedEmail, setSelectedEmail] = useState<EmailJob | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['sentEmails', page, debouncedSearch],
    queryFn: async () => {
      if (debouncedSearch.trim()) {
        return emailApi.searchEmails({
          q: debouncedSearch,
          status: 'sent',
          page,
          limit: 25,
        });
      }
      return emailApi.getSentEmails(page, 25);
    },
    refetchInterval: 5000,
  });

  const emails = (data?.data || []) as EmailJob[];
  const meta = data?.meta;

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Title & Stats */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <span>Sent & Delivered Emails</span>
            {meta && meta.total > 0 && (
              <span className="text-xs font-semibold px-2 py-0.5 bg-gray-100 text-gray-700 rounded-full">
                {meta.total}
              </span>
            )}
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            History of dispatched emails delivered via Nodemailer / Ethereal SMTP.
          </p>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {isLoading ? (
          <TableSkeleton rows={6} />
        ) : emails.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon={<Send className="w-6 h-6 text-brand-600" />}
              title="No sent emails yet"
              description={
                debouncedSearch
                  ? `No sent emails matching "${debouncedSearch}" found.`
                  : 'Emails sent by workers will appear here with live Ethereal preview links.'
              }
            />
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-b border-gray-200 text-gray-500 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-6">Recipient</th>
                    <th className="py-3 px-6">Subject</th>
                    <th className="py-3 px-6">Dispatched At</th>
                    <th className="py-3 px-6">Ethereal Preview</th>
                    <th className="py-3 px-6 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {emails.map((email) => (
                    <tr
                      key={email.id}
                      onClick={() => setSelectedEmail(email)}
                      className="hover:bg-gray-50/80 cursor-pointer transition-colors group"
                    >
                      {/* Recipient */}
                      <td className="py-3.5 px-6 font-medium text-gray-900">
                        <div className="flex items-center gap-2">
                          <div
                            className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ${
                              email.status === 'sent'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {email.recipient.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <span className="block font-semibold text-gray-900">
                              {email.recipient}
                            </span>
                            {email.recipientName && (
                              <span className="text-[11px] text-gray-400">
                                {email.recipientName}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Subject */}
                      <td className="py-3.5 px-6 text-gray-700 max-w-xs truncate">
                        <span className="font-medium">{email.subject}</span>
                      </td>

                      {/* Dispatched At */}
                      <td className="py-3.5 px-6 text-gray-600 whitespace-nowrap">
                        {email.sentAt ? (
                          <span className="flex items-center gap-1.5 text-gray-700">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            {format(new Date(email.sentAt), 'MMM d, h:mm a')}
                          </span>
                        ) : email.failedAt ? (
                          <span className="flex items-center gap-1.5 text-red-600">
                            <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                            {format(new Date(email.failedAt), 'MMM d, h:mm a')}
                          </span>
                        ) : (
                          'N/A'
                        )}
                      </td>

                      {/* Ethereal Mail Link */}
                      <td className="py-3.5 px-6 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {email.etherealPreviewUrl ? (
                          <a
                            href={email.etherealPreviewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-emerald-600 hover:text-emerald-800 font-semibold hover:underline"
                          >
                            <span>View Email</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <Badge status={email.status} size="sm" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {meta && (
              <Pagination
                currentPage={page}
                totalPages={meta.totalPages}
                totalItems={meta.total}
                limit={meta.limit}
                onPageChange={setPage}
              />
            )}
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <EmailDetailModal email={selectedEmail} onClose={() => setSelectedEmail(null)} />
    </div>
  );
};
