/** A percent the contract gives as a plain number from 0 to 100, in the reader's own digits. */
export const percent = (value: number, locale: string) =>
  new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 2 }).format(value / 100);
