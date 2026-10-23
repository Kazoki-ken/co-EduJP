import { randomUUID } from 'crypto';
import * as XLSX from 'xlsx';
import { courseQuestionSchema, type CourseQuestion } from './content';
import { createError } from '../middleware/error.middleware';

export const questionColumns = ['type', 'instruction', 'instructionUz', 'passage', 'focus', 'stem', 'choice1', 'choice2', 'choice3', 'choice4', 'correct', 'explanation', 'imageAssetId', 'audioAssetId', 'transcript'] as const;
const required = ['stem', 'choice1', 'choice2', 'choice3', 'choice4', 'correct'];
function validateZip(bytes: Buffer) {
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (bytes.readUInt32LE(i) === 0x06054b50) { end = i; break; }
  if (end < 0) throw createError('XLSX fayli buzilgan.', 400);
  const count = bytes.readUInt16LE(end + 10), offset = bytes.readUInt32LE(end + 16);
  if (count > 2000 || offset >= bytes.length) throw createError('Excel fayli juda katta.', 400);
  let cursor = offset, total = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) throw createError('XLSX tuzilmasi noto‘g‘ri.', 400);
    total += bytes.readUInt32LE(cursor + 24);
    if (total > 30 * 1024 * 1024) throw createError('Excel ochilganda 30 MB dan oshmasin.', 400);
    cursor += 46 + bytes.readUInt16LE(cursor + 28) + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
  }
}
export function previewQuestionImport(bytes: Buffer, filename: string) {
  if (!bytes.length || bytes.length > 5 * 1024 * 1024) throw createError('Fayl 5 MB dan oshmasin.', 400);
  const csv = filename.toLowerCase().endsWith('.csv');
  if (!csv && !filename.toLowerCase().endsWith('.xlsx')) throw createError('Faqat .xlsx yoki UTF-8 .csv fayl yuboring.', 400);
  if (!csv) validateZip(bytes);
  let workbook: XLSX.WorkBook;
  try { workbook = XLSX.read(csv ? bytes.toString('utf8') : bytes, { type: csv ? 'string' : 'buffer', raw: true, cellFormula: true, cellHTML: false, sheetRows: 302, sheets: 0 }); }
  catch { throw createError('Faylni o‘qib bo‘lmadi. Excel shablonidan foydalaning.', 400); }
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet?.['!ref']) throw createError('Birinchi varaq bo‘sh.', 400);
  const bounds = XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref']);
  if (bounds.e.r > 300 || bounds.e.c > 30) throw createError('Bitta importda 300 savol va 31 ustundan oshmasin.', 400);
  const errors: { row: number; column: string; message: string }[] = [];
  for (const [address, cell] of Object.entries(sheet)) {
    if (address.startsWith('!')) continue;
    if ((cell as XLSX.CellObject).f) errors.push({ row: XLSX.utils.decode_cell(address).r + 1, column: address, message: 'Formulalarni oddiy matnga almashtiring.' });
  }
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: '', blankrows: true });
  const headers = (matrix[0] ?? []).map(value => String(value).trim());
  for (const name of required) if (!headers.includes(name)) errors.push({ row: 1, column: name, message: 'Majburiy ustun topilmadi.' });
  for (const name of headers) if (name && (!questionColumns.includes(name as typeof questionColumns[number]) || headers.filter(header => header === name).length > 1)) errors.push({ row: 1, column: name, message: 'Noma’lum yoki takroriy ustun.' });
  const questions: CourseQuestion[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const cells = matrix[i];
    if (!cells.some(value => String(value).trim())) continue;
    const row = Object.fromEntries(headers.map((name, index) => [name, String(cells[index] ?? '').trim()]));
    const correct = Number(row.correct);
    for (const field of required) if (!row[field]) errors.push({ row: i + 1, column: field, message: 'Bo‘sh bo‘lmasin.' });
    if (!Number.isInteger(correct) || correct < 1 || correct > 4) errors.push({ row: i + 1, column: 'correct', message: '1, 2, 3 yoki 4 bo‘lishi kerak.' });
    const optional = Object.fromEntries(questionColumns.filter(name => !required.includes(name) && name !== 'explanation').filter(name => row[name]).map(name => [name, row[name]]));
    const candidate = courseQuestionSchema.safeParse({ id: randomUUID(), stem: row.stem ?? '', explanation: row.explanation ?? '', ...optional, choices: [1, 2, 3, 4].map(number => ({ id: randomUUID(), text: row[`choice${number}`] ?? '', correct: number === correct })) });
    if (candidate.success) {
      if (candidate.data.type?.startsWith('LISTEN_') && !candidate.data.audioAssetId) errors.push({ row: i + 1, column: 'audioAssetId', message: 'Tinglash savoliga audio kerak.' });
      questions.push(candidate.data);
    } else for (const issue of candidate.error.issues) errors.push({ row: i + 1, column: issue.path.join('.'), message: issue.message });
  }
  if (!questions.length && !errors.length) errors.push({ row: 2, column: 'stem', message: 'Kamida bitta savol yozing.' });
  return { valid: !errors.length, count: questions.length, errors, questions: errors.length ? [] : questions };
}
export function questionTemplate() {
  const workbook = XLSX.utils.book_new();
  const example = ['CONTEXT_FILL', 'ただしいものを えらんでください。', 'To‘g‘ri javobni tanlang.', '', '', 'わたしは がくせい（　）。', 'です', 'ます', 'いる', 'ある', 1, 'です ot bilan kesim yasaydi.', '', '', ''];
  const sheet = XLSX.utils.aoa_to_sheet([Array.from(questionColumns), example]);
  sheet['!cols'] = questionColumns.map(name => ({ wch: ['stem', 'passage', 'explanation'].includes(name) ? 45 : 24 }));
  XLSX.utils.book_append_sheet(workbook, sheet, 'Savollar');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer;
}
