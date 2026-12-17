import { describe, it, expect } from 'vitest';
import { evaluateExpression, evaluateStringTemplate, hasExpressionToken } from '../expressions';

describe('expressions', () => {
  describe('hasExpressionToken', () => {
    it('detects {parameters.*}, {grids.*}, and {index} tokens', () => {
      expect(hasExpressionToken('{parameters.width} + 2')).toBe(true);
      expect(hasExpressionToken('{grids.A}')).toBe(true);
      expect(hasExpressionToken('{grids.1} + 12')).toBe(true);
      expect(hasExpressionToken('{index} * 16')).toBe(true);
      expect(hasExpressionToken('42')).toBe(false);
      expect(hasExpressionToken(42)).toBe(false);
      expect(hasExpressionToken('plain text')).toBe(false);
    });
  });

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

    it('interpolates parameters, grids, and {index} inside string templates', () => {
      expect(
        evaluateStringTemplate('No. {parameters.licenseNumber}', { licenseNumber: 'PE000000' })
      ).toBe('No. PE000000');
      expect(
        evaluateStringTemplate('Grid {index}', { index: 3 })
      ).toBe('Grid 3');
      expect(
        evaluateStringTemplate('X={grids.A}, Y={grids.1}', { grids: { A: 0, '1': 120 } })
      ).toBe('X=0, Y=120');
      expect(evaluateStringTemplate('', { a: 1 })).toBe('');
      expect(evaluateStringTemplate(42, {})).toBe('42');
    });
  });

  describe('evaluateExpression', () => {
    it('evaluates numeric expressions with {parameters.*}, {grids.*}, and {index}', () => {
      expect(evaluateExpression('{parameters.diameter} / 2', { diameter: 1.75 })).toBeCloseTo(0.875);
      expect(evaluateExpression('{index} * {parameters.spacing}', { index: 3, spacing: 6 })).toBe(18);
      expect(evaluateExpression('{grids.B} - {grids.A}', { grids: { A: 0, B: 288 } })).toBe(288);
      expect(evaluateExpression('{grids.A} + {parameters.offset}', { grids: { A: 12 }, offset: 6 })).toBe(18);
      expect(evaluateExpression('{grids.C}', { 'grids.C': 144 })).toBe(144);
      expect(evaluateExpression('12', {})).toBe(12);
    });
  });
});
