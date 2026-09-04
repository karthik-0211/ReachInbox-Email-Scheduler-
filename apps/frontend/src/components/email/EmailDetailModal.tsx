// apps/frontend/src/components/email/EmailDetailModal.tsx
import React from 'react';
import { ExternalLink, Clock, Send, AlertTriangle, CheckCircle2, User, Mail } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Badge } from '../common/Badge.js';
import { EmailJob } from '../../types/index.js';
import { format } from 'date-fns';

interface EmailDetailModalProps {
  email: EmailJob | null;
  onClose: () => void;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({ email, onClose }) => {
  if (!email) return null;

  return (
    <Modal isOpen={!!email} onClose={onClose} title="Email Details" maxWidth="3xl">
      <div className="space-y-5">
        {/* Header summary */}
        <div className="flex items-start justify-between pb-4 border-b border-gray-100">
          <div>
            <h2 className="text-base font-bold text-gray-900 mb-1">{email.subject}</h2>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span>Campaign: {email.campaign?.name || 'Custom'}</span>
              <span>•</span>
              <span>Attempts: {email.attempts}</span>
            </div>
          </div>
          <Badge status={email.status} size="md" />
        </div>

        {/* Sender and Recipient Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl text-xs">
          <div className="space-y-1">
            <span className="text-gray-400 font-medium">FROM</span>
            <div className="flex items-center gap-1.5 font-semibold text-gray-800">
              <User className="w-3.5 h-3.5 text-gray-400" />
              <span>{email.sender?.displayName || email.sender?.email || 'Sender'}</span>
            </div>
            <div className="text-gray-500">{email.sender?.email}</div>
          </div>

          <div className="space-y-1">
            <span className="text-gray-400 font-medium">TO</span>
            <div className="flex items-center gap-1.5 font-semibold text-gray-800">
              <Mail className="w-3.5 h-3.5 text-gray-400" />
              <span>{email.recipientName || email.recipient}</span>
            </div>
            <div className="text-gray-500">{email.recipient}</div>
          </div>
        </div>

        {/* Timestamps */}
        <div className="flex flex-wrap gap-4 text-xs text-gray-600 bg-white p-3 rounded-lg border border-gray-100">
          <div className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>Scheduled for: {format(new Date(email.scheduledAt), 'PPpp')}</span>
          </div>

          {email.sentAt && (
            <div className="flex items-center gap-1.5 text-emerald-700">
              <Send className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sent at: {format(new Date(email.sentAt), 'PPpp')}</span>
            </div>
          )}

          {email.failedAt && (
            <div className="flex items-center gap-1.5 text-red-600">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" />
              <span>Failed at: {format(new Date(email.failedAt), 'PPpp')}</span>
            </div>
          )}
        </div>

        {/* Ethereal Mail Preview Banner */}
        {email.etherealPreviewUrl && (
          <div className="flex items-center justify-between p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs">
            <div className="flex items-center gap-2 text-emerald-900 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Delivered via Ethereal SMTP</span>
            </div>
            <a
              href={email.etherealPreviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold transition-colors shadow-sm"
            >
              <span>Open in Ethereal Mail</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        )}

        {/* Error message if failed */}
        {email.errorMessage && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-800">
            <span className="font-semibold block mb-1">Failure Reason:</span>
            <p className="font-mono text-[11px] break-words">{email.errorMessage}</p>
          </div>
        )}

        {/* Email Body Preview */}
        <div>
          <span className="text-xs font-semibold text-gray-700 block mb-1.5">Email Body</span>
          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs font-sans text-gray-800 whitespace-pre-wrap leading-relaxed">
            {email.body}
          </div>
        </div>
      </div>
    </Modal>
  );
};
