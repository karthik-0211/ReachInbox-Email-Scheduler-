// apps/frontend/src/pages/SendersPage.tsx
import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Users, Plus, Shield, Edit2 } from 'lucide-react';
import { senderApi } from '../api/senderApi.js';
import { Button } from '../components/common/Button.js';
import { Input } from '../components/common/Input.js';
import { Modal } from '../components/common/Modal.js';
import { useToast } from '../context/ToastContext.js';
import { Sender } from '../types/index.js';

export const SendersPage: React.FC = () => {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSender, setEditingSender] = useState<Sender | null>(null);

  // Form State
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [hourlyLimit, setHourlyLimit] = useState(200);
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPassword, setSmtpPassword] = useState('');

  const { data: senders = [] } = useQuery({
    queryKey: ['senders'],
    queryFn: senderApi.getSenders,
  });

  const createMutation = useMutation({
    mutationFn: senderApi.createSender,
    onSuccess: () => {
      toast.success('Sender account added successfully');
      queryClient.invalidateQueries({ queryKey: ['senders'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error?.message || 'Failed to add sender account');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Sender> }) =>
      senderApi.updateSender(id, data),
    onSuccess: () => {
      toast.success('Sender account updated');
      queryClient.invalidateQueries({ queryKey: ['senders'] });
      setIsModalOpen(false);
      resetForm();
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.error?.message || 'Failed to update sender');
    },
  });

  const resetForm = () => {
    setEditingSender(null);
    setEmail('');
    setDisplayName('');
    setHourlyLimit(200);
    setSmtpHost('');
    setSmtpPort(587);
    setSmtpUser('');
    setSmtpPassword('');
  };

  const handleOpenEdit = (sender: Sender) => {
    setEditingSender(sender);
    setEmail(sender.email);
    setDisplayName(sender.displayName);
    setHourlyLimit(sender.hourlyLimit);
    setSmtpHost(sender.smtpHost || '');
    setSmtpPort(sender.smtpPort || 587);
    setSmtpUser(sender.smtpUser || '');
    setSmtpPassword('');
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingSender) {
      updateMutation.mutate({
        id: editingSender.id,
        data: {
          displayName,
          hourlyLimit: Number(hourlyLimit),
          smtpHost: smtpHost || undefined,
          smtpPort: smtpPort ? Number(smtpPort) : undefined,
          smtpUser: smtpUser || undefined,
          smtpPassword: smtpPassword || undefined,
        },
      });
    } else {
      createMutation.mutate({
        email,
        displayName: displayName || email,
        hourlyLimit: Number(hourlyLimit),
        smtpHost: smtpHost || undefined,
        smtpPort: smtpPort ? Number(smtpPort) : undefined,
        smtpUser: smtpUser || undefined,
        smtpPassword: smtpPassword || undefined,
      });
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <Users className="w-5 h-5 text-brand-600" />
            <span>Sender Accounts</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            Configure multiple outbound senders with individual hourly rate limits and SMTP settings.
          </p>
        </div>
        <Button
          onClick={() => {
            resetForm();
            setIsModalOpen(true);
          }}
          leftIcon={<Plus className="w-4 h-4" />}
          size="sm"
        >
          Add Sender
        </Button>
      </div>

      {/* Senders List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {senders.map((sender) => (
          <div
            key={sender.id}
            className="bg-white rounded-xl border border-gray-200 p-5 shadow-sm space-y-3"
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-brand-700 flex items-center justify-center font-bold text-sm">
                  {sender.displayName.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-gray-900">{sender.displayName}</h3>
                  <p className="text-xs text-gray-500">{sender.email}</p>
                </div>
              </div>
              <button
                onClick={() => handleOpenEdit(sender)}
                className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="pt-2 border-t border-gray-100 flex items-center justify-between text-xs text-gray-600">
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-brand-600" />
                <span>Hourly Limit: <b>{sender.hourlyLimit} emails/hr</b></span>
              </span>
              <span className="text-[11px] font-medium text-gray-400 bg-gray-50 px-2 py-0.5 rounded border border-gray-100">
                {sender.provider === 'custom' ? 'Custom SMTP' : 'Ethereal SMTP'}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Add / Edit Sender Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingSender ? 'Edit Sender Account' : 'Add New Sender Account'}
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <Input
            label="Email Address"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={!!editingSender}
            required
          />
          <Input
            label="Display Name"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Oliver Brown (ReachInbox)"
            required
          />
          <Input
            label="Hourly Rate Limit"
            type="number"
            min={1}
            value={hourlyLimit}
            onChange={(e) => setHourlyLimit(Number(e.target.value))}
            helperText="Maximum allowed emails dispatched by this sender per UTC hour window"
            required
          />

          <div className="pt-2 border-t border-gray-100">
            <h4 className="font-bold text-gray-900 mb-2">Custom SMTP Configuration (Optional)</h4>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="SMTP Host"
                placeholder="smtp.example.com"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
              />
              <Input
                label="SMTP Port"
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
              />
            </div>
            <div className="grid grid-cols-2 gap-2 mt-2">
              <Input
                label="SMTP Username"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
              />
              <Input
                label="SMTP Password"
                type="password"
                placeholder="Leave blank to keep existing"
                value={smtpPassword}
                onChange={(e) => setSmtpPassword(e.target.value)}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending || updateMutation.isPending}>
              {editingSender ? 'Save Changes' : 'Create Sender'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
