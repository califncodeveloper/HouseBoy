/**
 * Utilities for secure, RFC 4180-compliant CSV generation with formula-injection prevention.
 */

/**
 * Sanitizes an individual cell value to protect against CSV formula injection attacks
 * and ensure standard RFC 4180 quoting.
 *
 * Vulnerability prevented:
 * If an untrusted cell begins with '=', '+', '-', '@', '\t', or '\r', spreadsheet
 * software (Excel, LibreOffice, Google Sheets) may interpret the content as a formula/macro.
 * We prepend a single quote (') to force text evaluation.
 */
export function sanitizeCsvField(val: unknown): string {
  if (val === null || val === undefined) {
    return '';
  }

  let str = String(val);

  // If string begins with dangerous formula triggers or tab/carriage return, neutralise with leading apostrophe
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }

  // If field contains commas, double quotes, or newlines, quote the entire field and escape double quotes
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }

  return str;
}

/**
 * Builds a complete CSV file string from headers and 2D row arrays.
 */
export function buildCsv(
  headers: string[],
  rows: (string | number | boolean | null | undefined)[][]
): string {
  const headerLine = headers.map(sanitizeCsvField).join(',');
  const rowLines = rows.map((row) => row.map(sanitizeCsvField).join(','));
  return [headerLine, ...rowLines].join('\r\n');
}

/**
 * Formats a currency amount in INR representation for CSV exports.
 */
export function formatInrForCsv(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(amount)) {
    return '0.00';
  }
  return amount.toFixed(2);
}

/**
 * Generates filename for a report export.
 */
export function buildExportFilename(
  reportType: string,
  startDate: string,
  endDate: string
): string {
  const cleanType = reportType.toLowerCase().replace(/[^a-z0-9_-]/g, '_');
  return `houseboy_${cleanType}_report_${startDate}_to_${endDate}.csv`;
}
