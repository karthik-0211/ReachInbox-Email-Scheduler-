// apps/frontend/src/components/compose/ComposeModal.tsx
import React, { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Upload, FileText, Clock, X } from 'lucide-react';
import { Modal } from '../common/Modal.js';
import { Button } from '../common/Button.js';
import { Input } from '../common/Input.js';
import { senderApi } from '../../api/senderApi.js';
import { campaignApi, CreateCampaignPayload } from '../../api/campaignApi.js';
import { useToast } from '../../context/ToastContext.js';
import { LeadParseResult } from '../../types/index.js';

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form State
  const [senderId, setSenderId] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [startTimePreset, setStartTimePreset] = useState<'1min' | '5min' | 'tomorrow' | 'custom'>('1min');
  const [customStartTime, setCustomStartTime] = useState('');
  const [delaySeconds, setDelaySeconds] = useState(2);
  const [hourlyLimit, setHourlyLimit] = useState(200);

  // Lead Parsing State
  const [parseResult, setParseResult] = useState<LeadParseResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  // Fetch senders for dropdown
  const { data: senders = [] } = useQuery({
    queryKey: ['senders'],
    queryFn: senderApi.getSenders,
    enabled: isOpen,
  });

  // Set default sender
  useEffect(() => {
    if (senders.length > 0 && !senderId) {
      setSenderId(senders[0].id);
    }
  }, [senders, senderId]);

  // Compute actual ISO start time based on preset or custom picker
  const computeStartTime = (): string => {
    const now = new Date();
    if (startTimePreset === '1min') {
      return new Date(now.getTime() + 60 * 1000).toISOString();
    }
    if (startTimePreset === '5min') {
      return new Date(now.getTime() + 5 * 60 * 1000).toISOString();
    }
    if (startTimePreset === 'tomorrow') {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(9, 0, 0, 0);
      return tomorrow.toISOString();
    }
    if (customStartTime) {
      return new Date(customStartTime).toISOString();
    }
    return new Date(now.getTime() + 60 * 1000).toISOString();
  };

  // Handle CSV/text file upload
  const handleFileUpload = async (file: File) => {
    if (!file) return;
    setIsParsing(true);
    setFileName(file.name);

    try {
      const text = await file.text();
      const res = await campaignApi.parseLeads(text);
      setParseResult(res);
      toast.success(`${res.validCount} valid leads detected from ${file.name}`);
    } catch (err: any) {
      toast.error('Failed to parse lead list file');
    } finally {
      setIsParsing(false);
    }
  };

  // Create Campaign Mutation
  const createMutation = useMutation({
    mutationFn: (payload: CreateCampaignPayload) => campaignApi.createCampaign(payload),
    onSuccess: (data) => {
      toast.success(`Campaign created! ${data.scheduledCount} emails scheduled.`);
      queryClient.invalidateQueries({ queryKey: ['scheduledEmails'] });
      queryClient.invalidateQueries({ queryKey: ['emailStats'] });
      resetForm();
      onSuccess?.();
    },
    onError: (err: any) => {
      const errorMsg = err.response?.data?.error?.message || err.message || 'Failed to schedule emails';
      toast.error(errorMsg);
    },
  });

  const resetForm = () => {
    setSubject('');
    setBody('');
    setParseResult(null);
    setFileName(null);
    setStartTimePreset('1min');
    setCustomStartTime('');
    setDelaySeconds(2);
    setHourlyLimit(200);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!senderId) {
      toast.error('Please select a sender account');
      return;
    }
    if (!subject.trim()) {
      toast.error('Please enter an email subject');
      return;
    }
    if (!body.trim()) {
      toast.error('Please enter a message body');
      return;
    }
    if (!parseResult || parseResult.validLeads.length === 0) {
      toast.error('Please upload a CSV file with at least one valid recipient');
      return;
    }

    const payload: CreateCampaignPayload = {
      subject: subject.trim(),
      body: body.trim(),
      senderId,
      startTime: computeStartTime(),
      delaySeconds: Number(delaySeconds) || 2,
      hourlyLimit: Number(hourlyLimit) || 200,
      recipients: parseResult.validLeads,
    };

    createMutation.mutate(payload);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Compose New Email" maxWidth="3xl">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* From / Sender Selection */}
        <div>
          <label className="block text-xs font-semibold text-gray-700 mb-1.5">From</label>
          <select
            value={senderId}
            onChange={(e) => setSenderId(e.target.value)}
            className="w-full bg-white border border-gray-200 rounded-lg px-3 py-2 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
          >
            {senders.map((s) => (
              <option key={s.id} value={s.id}>
                {s.displayName} ({s.email}) — Limit: {s.hourlyLimit}/hr
              </option>
            ))}
          </select>
        </div>

        {/* To / CSV Upload */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-gray-700">To (Upload Leads CSV / TXT)</label>
            {parseResult && (
              <button
                type="button"
                onClick={() => {
                  setParseResult(null);
                  setFileName(null);
                }}
                className="text-xs text-red-600 hover:underline flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Clear file
              </button>
            )}
          </div>

          {!parseResult ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-200 hover:border-brand-500 rounded-xl p-4 text-center cursor-pointer transition-colors bg-gray-50/50 hover:bg-emerald-50/20"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.txt"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileUpload(file);
                }}
              />
              <Upload className="w-5 h-5 mx-auto text-gray-400 mb-1.5" />
              <p className="text-xs font-medium text-gray-700">
                Click to upload leads file (.csv, .txt)
              </p>
              <p className="text-[11px] text-gray-400 mt-0.5">
                Supported columns: <code>email</code> or <code>email,name</code>
              </p>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>{fileName || 'Leads file'}</span>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                  {parseResult.validCount} Valid Leads
                </span>
              </div>

              {/* Stats Badges */}
              <div className="flex flex-wrap gap-2 text-[11px]">
                <span className="px-2 py-0.5 bg-white border border-emerald-200 rounded-md text-emerald-800 font-medium">
                  {parseResult.totalCount} Total Rows
                </span>
                <span className="px-2 py-0.5 bg-white border border-emerald-200 rounded-md text-emerald-800 font-medium">
                  {parseResult.validCount} Valid
                </span>
                {parseResult.duplicateCount > 0 && (
                  <span className="px-2 py-0.5 bg-amber-50 border border-amber-200 rounded-md text-amber-800 font-medium">
                    {parseResult.duplicateCount} Duplicates Removed
                  </span>
                )}
                {parseResult.invalidCount > 0 && (
                  <span className="px-2 py-0.5 bg-rose-50 border border-rose-200 rounded-md text-rose-800 font-medium">
                    {parseResult.invalidCount} Invalid Emails
                  </span>
                )}
              </div>

              {/* Lead Chips Preview */}
              <div className="mt-2.5 flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                {parseResult.validLeads.slice(0, 10).map((lead, idx) => (
                  <span
                    key={idx}
                    className="inline-flex items-center px-2 py-0.5 text-[11px] bg-white border border-gray-200 rounded text-gray-700"
                  >
                    {lead.email}
                  </span>
                ))}
                {parseResult.validLeads.length > 10 && (
                  <span className="text-[11px] text-gray-500 self-center pl-1">
                    +{parseResult.validLeads.length - 10} more...
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Subject */}
        <Input
          label="Subject"
          placeholder="e.g. Special Early Access: AI Automated Outbox Scheduler"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />

        {/* Message Body */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-semibold text-gray-700">Message Body</label>
            <span className="text-[11px] text-gray-400">
              Template tag: <code>{'{{name}}'}</code>
            </span>
          </div>
          <textarea
            rows={5}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Hi {{name}},&#10;&#10;I wanted to introduce ReachInbox..."
            className="w-full bg-white border border-gray-200 rounded-lg p-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 font-mono text-xs"
            required
          />
        </div>

        {/* Scheduling & Rate Controls */}
        <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 space-y-3">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 mb-1">
            <Clock className="w-4 h-4 text-brand-600" />
            <span>Scheduling & Rate Limiting Controls</span>
          </div>

          {/* Preset Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {[
              { id: '1min', label: 'In 1 Minute' },
              { id: '5min', label: 'In 5 Minutes' },
              { id: 'tomorrow', label: 'Tomorrow 9AM' },
              { id: 'custom', label: 'Custom Time' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setStartTimePreset(p.id as any)}
                className={`py-1.5 px-3 text-xs font-medium rounded-lg border text-center transition-colors ${
                  startTimePreset === p.id
                    ? 'bg-white border-brand-500 text-brand-700 shadow-sm ring-1 ring-brand-500'
                    : 'bg-white/60 border-gray-200 text-gray-600 hover:bg-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {startTimePreset === 'custom' && (
            <Input
              type="datetime-local"
              label="Select Custom Start Date & Time"
              value={customStartTime}
              onChange={(e) => setCustomStartTime(e.target.value)}
              required
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Input
              type="number"
              min={0}
              label="Delay between emails (Seconds)"
              value={delaySeconds}
              onChange={(e) => setDelaySeconds(Number(e.target.value))}
              helperText="Enforced by worker with atomic Redis locks"
            />
            <Input
              type="number"
              min={1}
              label="Hourly Email Limit"
              value={hourlyLimit}
              onChange={(e) => setHourlyLimit(Number(e.target.value))}
              helperText="Exceeding emails are automatically rescheduled"
            />
          </div>
        </div>

        {/* Modal Action Buttons */}
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createMutation.isPending || isParsing}
            disabled={!parseResult || parseResult.validCount === 0}
          >
            Schedule Campaign
          </Button>
        </div>
      </form>
    </Modal>
  );
};
