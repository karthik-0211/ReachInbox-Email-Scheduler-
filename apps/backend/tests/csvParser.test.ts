// apps/backend/tests/csvParser.test.ts
import { describe, it, expect } from 'vitest';
import { parseLeadsText, isValidEmail } from '../src/utils/csvParser.js';

describe('CSV & Text Lead Parser Unit Tests', () => {
  it('should validate email format accurately', () => {
    expect(isValidEmail('test@example.com')).toBe(true);
    expect(isValidEmail('user.name+tag@sub.domain.co')).toBe(true);
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('@missinguser.com')).toBe(false);
    expect(isValidEmail('missingdomain@')).toBe(false);
  });

  it('should parse simple single-column emails and remove duplicates', () => {
    const csvData = `
      email
      alex@reachinbox.ai
      sarah@cyberdyne.io
      alex@reachinbox.ai
      john@example.com
    `;

    const result = parseLeadsText(csvData);
    expect(result.totalCount).toBe(4);
    expect(result.validCount).toBe(3);
    expect(result.duplicateCount).toBe(1);
    expect(result.invalidCount).toBe(0);
    expect(result.validLeads.map((l) => l.email)).toEqual([
      'alex@reachinbox.ai',
      'sarah@cyberdyne.io',
      'john@example.com',
    ]);
  });

  it('should parse multi-column CSV with name and company', () => {
    const csvData = `
      email,name,company
      oliver@reachinbox.ai,Oliver Brown,ReachInbox
      clara@oscorp.org,Clara Oswald,Oscorp
      malformed_lead,Bad Entry,Unknown
    `;

    const result = parseLeadsText(csvData);
    expect(result.validCount).toBe(2);
    expect(result.invalidCount).toBe(1);
    expect(result.validLeads[0]).toEqual({
      email: 'oliver@reachinbox.ai',
      name: 'Oliver Brown',
      company: 'ReachInbox',
    });
    expect(result.validLeads[1]).toEqual({
      email: 'clara@oscorp.org',
      name: 'Clara Oswald',
      company: 'Oscorp',
    });
  });
});
