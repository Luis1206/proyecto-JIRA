import { describe, expect, it } from 'vitest';
import { createRandomPassword, getInitials } from './formatters';

describe('formatters', () => {
  it('extracts up to 2 uppercase initials', () => {
    expect(getInitials('Luis Munoz')).toBe('LM');
    expect(getInitials('Administrador FMS Portal')).toBe('AF');
    expect(getInitials('Ana')).toBe('A');
  });

  it('generates temporary password matching Fms-XXXX-XXXX pattern with length >= 10', () => {
    const pwd = createRandomPassword();
    expect(pwd).toMatch(/^Fms-[A-Za-z0-9]{4}-[A-Za-z0-9]{4}$/);
    expect(pwd.length).toBeGreaterThanOrEqual(10);
  });
});
