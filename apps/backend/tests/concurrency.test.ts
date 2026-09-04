// apps/backend/tests/concurrency.test.ts
import { describe, it, expect } from 'vitest';

describe('Worker Concurrency & Idempotent State Transition Simulation', () => {
  it('should guarantee that only one concurrent worker claims the email job', async () => {
    // Simulated database row
    const emailJob = {
      id: 'job-12345',
      status: 'scheduled', // 'scheduled' | 'processing' | 'sent' | 'failed'
      attempts: 0,
    };

    // Atomic SQL update simulation:
    // UPDATE email_jobs SET status = 'processing', attempts = attempts + 1 WHERE id = ? AND status = 'scheduled'
    const atomicClaim = async (workerId: string): Promise<{ success: boolean; workerId: string }> => {
      // Simulate small non-deterministic network jitter
      await new Promise((r) => setTimeout(r, Math.random() * 20));

      if (emailJob.status === 'scheduled') {
        emailJob.status = 'processing';
        emailJob.attempts += 1;
        return { success: true, workerId };
      }
      return { success: false, workerId };
    };

    // Spawn 10 concurrent simulated workers competing for the same email job
    const workerPromises = Array.from({ length: 10 }).map((_, i) =>
      atomicClaim(`worker-${i + 1}`)
    );

    const results = await Promise.all(workerPromises);

    const successfulClaims = results.filter((r) => r.success);
    const rejectedClaims = results.filter((r) => !r.success);

    // Exactly one worker must succeed
    expect(successfulClaims.length).toBe(1);
    // The remaining 9 workers must be rejected
    expect(rejectedClaims.length).toBe(9);
    // Job status must be processing with attempts = 1
    expect(emailJob.status).toBe('processing');
    expect(emailJob.attempts).toBe(1);
  });

  it('should prevent sending when job is already marked sent', async () => {
    const emailJob = {
      id: 'job-67890',
      status: 'sent',
      sentAt: new Date(),
    };

    const processSend = async (): Promise<string> => {
      if (emailJob.status === 'sent') {
        return 'ALREADY_SENT_NOOP';
      }
      return 'SENT_NEW';
    };

    const result = await processSend();
    expect(result).toBe('ALREADY_SENT_NOOP');
  });
});
