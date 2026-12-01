import { describe, it, expect } from 'vitest';
import { evaluateExpression, evaluateStringTemplate } from '../expressions';

describe('expressions', () => {
  describe('evaluateStringTemplate', () => {
    it('preserves leading zeros and hyphenated license numbers verbatim', () => {
      expect(evaluateStringTemplate('000123', {})).toBe('000123');
      expect(evaluateStringTemplate('12-345', {})).toBe('12-345');
      expect(
        evaluateStringTemplate('{parameters.licenseNumber}', { licenseNumber: '000123' })
      ).toBe('000123');
      expect(
        evaluateStringTemplate('{parameters.licenseNumber}', { licenseNumber: '12-345' })
      ).toBe('12-345');
    });

    it('interpolates parameters and {index} inside string templates', () => {
      expect(
        evaluateStringTemplate('No. {parameters.licenseNumber}', { licenseNumber: 'PE000000' })
      ).toBe('No. PE000000');
      expect(
        evaluateStringTemplate('Grid {index}', { index: 3 })
      ).toBe('Grid 3');
      expect(evaluateStringTemplate('', { a: 1 })).toBe('');
      expect(evaluateStringTemplate(42, {})).toBe('42');
    });
  });

  describe('evaluateExpression', () => {
    it('evaluates numeric expressions with {parameters.*} and {index}', () => {
      expect(evaluateExpression('{parameters.diameter} / 2', { diameter: 1.75 })).toBeCloseTo(0.875);
      expect(evaluateExpression('{index} * {parameters.spacing}', { index: 3, spacing: 6 })).toBe(18);
      expect(evaluateExpression('12', {})).toBe(12);
    });
  });
});
