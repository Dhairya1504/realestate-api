const i = require('../src/utils/india');

test('lakh/crore grouping', () => {
  expect(i.formatINR(123456789)).toBe('₹12,34,567.89');
  expect(i.formatINR(123456789000)).toBe('₹1,23,45,67,890.00');
  expect(i.formatINR(0)).toBe('₹0.00');
  expect(i.formatINR(99999)).toBe('₹999.99');
  expect(i.formatNumber(1234567)).toBe('12,34,567');
});
test('short form', () => {
  expect(i.shortINR(1250000000)).toBe('₹1.25 Cr');
  expect(i.shortINR(4500000000 / 10)).toBe('₹45 Lakh');
  expect(i.shortINR(1250000)).toBe('₹12,500');
  expect(i.shortINR(10000000000)).toBe('₹10 Cr');
});
test('rupees to paise is exact', () => {
  expect(i.rupeesToPaise(10.1)).toBe(1010);
  expect(i.rupeesToPaise(0.29)).toBe(29);
  expect(i.rupeesToPaise(10.005)).toBeNull();
});
test('dates', () => {
  expect(i.parseIndianDate('29/02/2028')).toBe('2028-02-29');
  expect(i.parseIndianDate('29/02/2027')).toBeNull();
  expect(i.parseIndianDate('1-1-2027')).toBe('2027-01-01');
  expect(i.displayDate('2026-12-11')).toBe('11/12/2026');
});
test('IST conversion', () => {
  expect(i.formatIST('2026-12-11T18:29:59Z')).toBe('11/12/2026, 11:59:59 PM IST');
  expect(i.formatIST('2026-12-11T18:30:00Z')).toBe('12/12/2026, 12:00:00 AM IST');
});