import test from 'node:test';
import assert from 'node:assert/strict';
import { bidiTextParts } from '../lib/bidiText';

function isolatedValues(text: string) {
  const parts = bidiTextParts(text);
  assert.ok(parts);
  assert.equal(parts.map(part => part.value).join(''), text);
  return parts.filter(part => part.isolate).map(part => part.value);
}

test('RTL transcription keeps all six lines, blank lines, codes and original digits', () => {
  const text = [
    'سجل المبالغ', '',
    'رمز الطلب QA-407 معتمد',
    'تاريخ الدفع 18.04.2026',
    'المبلغ ٧٦٠٦٫١٨ درهم', '',
    'رقم المرجع ٣٢٨٤', '',
    'المجموع 958.35 USD',
  ].join('\n');
  assert.deepEqual(isolatedValues(text), ['958.35 USD']);
});

test('amounts keep their signs, currency, digit grouping and original spaces', () => {
  const amounts = ['-1,234.56 USD', '١٬٢٣٤٫٥٠ EUR', '12\u202f345,67\u00a0PLN', '42 ILS'];
  assert.deepEqual(isolatedValues('المبلغ ' + amounts.join(' / ')), amounts);
  assert.deepEqual(isolatedValues('סה״כ 450 ILS'), ['450 ILS']);
});

test('no currency span crosses lines, splits a code, or consumes a word prefix', () => {
  const text = 'طلب QA-407 USD\n18.04.2026 USD\nA123 EUR\n20 USDT\n45\r\nUSD\n<text> & ٣٢٨٤';
  assert.deepEqual(isolatedValues(text), []);
});

test('plain LTR input keeps the existing rendering path', () => {
  assert.equal(bidiTextParts('Разом 958.35 USD\nRef QA-407\n18.04.2026'), null);
});
