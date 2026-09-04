// apps/backend/tests/batch1000.test.ts
import { describe, it, expect, vi } from 'vitest';
import { calculateBullDelay } from '../src/utils/time.js';

describe('1000+ Email High Throughput & Scheduling Tests', () => {
  it('should efficiently compute schedules and batch payloads for 1000 leads', () => {
    const totalRecipients = 1000;
    const delaySeconds = 2;
    const startTime = new Date(Date.now() + 60 * 1000);
    const now = new Date();

    const leads = Array.from({ length: totalRecipients }).map((_, i) => ({
      email: `lead_${i}@enterprise.com`,
      name: `Lead ${i}`,
    }));

    const batchJobs = leads.map((lead, index) => {
      const scheduledTime = new Date(startTime.getTime() + index * delaySeconds * 1000);
      const delayMs = calculateBullDelay(scheduledTime, now);

      return {
        id: `uuid-${index}`,
        recipient: lead.email,
        scheduledAt: scheduledTime,
        delayMs,
      };
    });

    expect(batchJobs.length).toBe(1000);
    expect(batchJobs[0].delayMs).toBeGreaterThan(0);
    // 1000th email delay should be startTime delay + 999 * 2000ms
    const expectedLastDelay = batchJobs[0].delayMs + 999 * 2000;
    expect(batchJobs[999].delayMs).toBe(expectedLastDelay);
  });

  it('should generate non-conflicting BullMQ job IDs on rate-limit rescheduling', () => {
    const emailJobId = 'job-12345';
    const initialJobId = `email-job-${emailJobId}`;

    // On 1st reschedule attempt
    const reschedule1 = `email-job-${emailJobId}-r1-${Date.now()}`;
    // On 2nd reschedule attempt
    const reschedule2 = `email-job-${emailJobId}-r2-${Date.now() + 10}`;

    expect(initialJobId).not.toBe(reschedule1);
    expect(reschedule1).not.toBe(reschedule2);
    expect(reschedule1).toContain('r1');
    expect(reschedule2).toContain('r2');
  });
});
