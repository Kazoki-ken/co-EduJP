import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import { previewQuestionImport, questionTemplate } from './question-import';
import { studentQuestion } from './content';

function workbook(rows: unknown[][], change?: (sheet: XLSX.WorkSheet) => void) {
  const book = XLSX.utils.book_new(), sheet = XLSX.utils.aoa_to_sheet(rows);
  change?.(sheet); XLSX.utils.book_append_sheet(book, sheet, 'Savollar');
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer;
}
const header = ['stem', 'choice1', 'choice2', 'choice3', 'choice4', 'correct'];
const row = ['わたしは 学生です。', 'ha', 'yo‘q', 'uch', 'to‘rt', 1];
describe('course question import', () => {
  it('round trips Japanese template with one correct answer and no writes', () => {
    const result = previewQuestionImport(questionTemplate(), 'savol.xlsx');
    expect(result.valid).toBe(true); expect(result.count).toBe(1);
    expect(result.questions[0].choices.filter(choice => choice.correct)).toHaveLength(1);
    expect(result.questions[0].stem).toContain('がくせい');
  });
  it('does not expose partial questions when any row is invalid', () => {
    const result = previewQuestionImport(workbook([header, row, [...row.slice(0, 5), 5]]), 'savol.xlsx');
    expect(result.valid).toBe(false); expect(result.questions).toEqual([]);
    expect(result.errors).toContainEqual({ row: 3, column: 'correct', message: '1, 2, 3 yoki 4 bo‘lishi kerak.' });
  });
  it('rejects formulas even when they have a cached valid answer', () => {
    const result = previewQuestionImport(workbook([header, row], sheet => { sheet.F2.f = '1+0'; }), 'savol.xlsx');
    expect(result.valid).toBe(false); expect(result.errors.some(error => error.column === 'F2')).toBe(true);
  });
  it('refuses oversized sheet without silently truncating questions', () => {
    expect(() => previewQuestionImport(workbook([header, ...Array.from({ length: 301 }, () => row)]), 'savol.xlsx')).toThrow('300');
  });
  it('validates listening media, duplicate headers and corrupt ZIP', () => {
    expect(previewQuestionImport(workbook([[...header, 'type'], [...row, 'LISTEN_TASK']]), 'x.xlsx').valid).toBe(false);
    expect(previewQuestionImport(workbook([[...header, 'stem'], [...row, 'extra']]), 'x.xlsx').valid).toBe(false);
    expect(() => previewQuestionImport(Buffer.from('not a zip'), 'x.xlsx')).toThrow('buzilgan');
  });
  it('supports UTF-8 CSV and scrubs answer key plus transcript from active papers', () => {
    const result = previewQuestionImport(Buffer.from(`${header.join(',')}\n${row.join(',')}`, 'utf8'), 'x.csv');
    expect(result.valid).toBe(true);
    const visible = studentQuestion({ ...result.questions[0], transcript: 'secret transcript', explanation: 'secret explanation', passage: 'visible passage' });
    expect(JSON.stringify(visible)).not.toContain('secret');
    expect(visible.passage).toBe('visible passage'); expect(visible.choices[0]).not.toHaveProperty('correct');
  });
});
