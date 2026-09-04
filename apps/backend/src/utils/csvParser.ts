// apps/backend/src/utils/csvParser.ts

export interface ParsedLead {
  email: string;
  name?: string;
  company?: string;
}

export interface LeadParseResult {
  validLeads: ParsedLead[];
  totalCount: number;
  validCount: number;
  invalidCount: number;
  duplicateCount: number;
  invalidEmails: string[];
}

export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

export const isValidEmail = (email: string): boolean => {
  if (!email || typeof email !== 'string') return false;
  return EMAIL_REGEX.test(email.trim());
};

export const parseLeadsText = (content: string): LeadParseResult => {
  if (!content || !content.trim()) {
    return {
      validLeads: [],
      totalCount: 0,
      validCount: 0,
      invalidCount: 0,
      duplicateCount: 0,
      invalidEmails: [],
    };
  }

  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const seenEmails = new Set<string>();
  const validLeads: ParsedLead[] = [];
  const invalidEmails: string[] = [];
  let duplicateCount = 0;
  let totalCount = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if line is CSV header (e.g. "email,name" or "Email")
    if (i === 0 && (line.toLowerCase().startsWith('email') || line.toLowerCase().startsWith('"email"'))) {
      continue;
    }

    totalCount++;

    // Split CSV line by commas (handling quotes if any)
    const parts = line.split(',').map((p) => p.replace(/^["']|["']$/g, '').trim());
    const rawEmail = parts[0]?.toLowerCase();
    const name = parts[1] || undefined;
    const company = parts[2] || undefined;

    if (!isValidEmail(rawEmail)) {
      invalidEmails.push(line);
      continue;
    }

    if (seenEmails.has(rawEmail)) {
      duplicateCount++;
      continue;
    }

    seenEmails.add(rawEmail);
    validLeads.push({
      email: rawEmail,
      name,
      company,
    });
  }

  return {
    validLeads,
    totalCount,
    validCount: validLeads.length,
    invalidCount: invalidEmails.length,
    duplicateCount,
    invalidEmails,
  };
};
