import { shortTimeAgo } from '../../utils/shortTimeAgo';

const NOW = new Date('2026-11-27T12:00:00Z').getTime();
const ago = (ms) => new Date(NOW - ms).toISOString();
const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

describe('hace cuánto, corto', () => {
  it('número y primera letra', () => {
    expect(shortTimeAgo(ago(20 * 1000), NOW)).toBe('ahora');
    expect(shortTimeAgo(ago(8 * MIN), NOW)).toBe('8m');
    expect(shortTimeAgo(ago(8 * HOUR), NOW)).toBe('8h');
    expect(shortTimeAgo(ago(8 * DAY), NOW)).toBe('8d');
    expect(shortTimeAgo(ago(29 * DAY), NOW)).toBe('29d');
    expect(shortTimeAgo(ago(45 * DAY), NOW)).toBe('6s');
    expect(shortTimeAgo(ago(800 * DAY), NOW)).toBe('2a');
  });

  it('una fecha del futuro (reloj adelantado) es "ahora"; una inválida, nada', () => {
    expect(shortTimeAgo(new Date(NOW + 5 * MIN).toISOString(), NOW)).toBe('ahora');
    expect(shortTimeAgo(null, NOW)).toBe('');
    expect(shortTimeAgo('no es fecha', NOW)).toBe('');
  });
});
