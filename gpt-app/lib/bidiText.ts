// Let the browser resolve each line. Isolate the number together with its
// Latin currency suffix because digits alone have no strong direction.
const rtlScript = /[\p{Script=Arabic}\p{Script=Hebrew}]/u;
// Bound grouped numbers and keep matches within a line and outside IDs like QA-407.
const amountWithCurrency =
  /(?<![\p{L}\p{N}_.,٫٬+−-])([-+−]?\p{Nd}{1,18}(?:[.,٬ \u00a0\u202f]\p{Nd}{3}){0,5}(?:[.,٫]\p{Nd}{1,6})?[ \u00a0\u202f]+[A-Z]{3})(?![\p{L}\p{N}_])/gu;

export function bidiTextParts(text: string) {
  if (!rtlScript.test(text)) return null;
  // Keep the original characters, including whitespace, for selection and copy.
  return text.split(amountWithCurrency).map((value, index) => ({
    value,
    isolate: index % 2 === 1,
  }));
}
