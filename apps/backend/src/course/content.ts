import { createHash } from 'crypto';
import { z } from 'zod';

const label = z.string().trim().min(1).max(160);
const block = z.discriminatedUnion('type', [
  z.object({ id: z.string().min(1).max(80), type: z.literal('text'), enabled: z.boolean(), title: z.string().max(160), text: z.string().max(20000) }).strict(),
  z.object({ id: z.string().min(1).max(80), type: z.literal('image'), enabled: z.boolean(), title: z.string().max(160), assetId: z.string().max(80) }).strict(),
  z.object({ id: z.string().min(1).max(80), type: z.literal('pdf'), enabled: z.boolean(), title: z.string().max(160), assetId: z.string().max(80) }).strict(),
]);
const section = z.object({ title: label, description: z.string().max(4000), videoAssetId: z.string().max(80).nullable(), blocks: z.array(block).max(50) }).strict();
export const courseQuestionTypes = ['CONTEXT_FILL', 'KANJI_READING', 'KANJI_WRITING', 'PARAPHRASE', 'USAGE', 'GRAMMAR_FILL', 'SENTENCE_ORDER', 'CLOZE_PASSAGE', 'READING_SHORT', 'READING_MID', 'READING_LONG', 'INFO_SEARCH', 'LISTEN_TASK', 'LISTEN_POINT', 'LISTEN_SPEECH', 'LISTEN_RESPONSE'] as const;
export const courseQuestionSchema = z.object({
  id: z.string().min(1).max(80), stem: z.string().max(12000), explanation: z.string().max(8000),
  type: z.enum(courseQuestionTypes).optional(),
  instruction: z.string().max(4000).optional(), instructionUz: z.string().max(4000).optional(),
  passage: z.string().max(20000).optional(), focus: z.string().max(1000).optional(),
  imageAssetId: z.string().min(1).max(80).optional(), audioAssetId: z.string().min(1).max(80).optional(),
  transcript: z.string().max(20000).optional(),
  choices: z.array(z.object({ id: z.string().min(1).max(80), text: z.string().max(4000), correct: z.boolean() }).strict()).length(4),
}).strict().superRefine((item, ctx) => {
  if (new Set(item.choices.map(choice => choice.id)).size !== 4) ctx.addIssue({ code: 'custom', message: 'Variant IDlari takrorlanmasin.' });
});
export const courseExamContentSchema = z.object({ title: label, minutes: z.number().int().min(1).max(180), questions: z.array(courseQuestionSchema).max(300) }).strict();
export type CourseQuestion = z.infer<typeof courseQuestionSchema>;
export const lessonContentSchema = z.object({
  title: label, subtitle: z.string().max(500),
  sections: z.object({ vocabulary: section, grammar: section, examples: section }).strict(),
  topicIds: z.array(z.string().min(1).max(80)).max(20),
  exam: courseExamContentSchema,
}).strict().superRefine((content, ctx) => {
  if (new Set(content.topicIds).size !== content.topicIds.length) ctx.addIssue({ code: 'custom', message: 'Mavzular takrorlanmasin.' });
  if (new Set(content.exam.questions.map(question => question.id)).size !== content.exam.questions.length) ctx.addIssue({ code: 'custom', message: 'Savol IDlari takrorlanmasin.' });
  const blocks = Object.values(content.sections).flatMap(section => section.blocks);
  if (new Set(blocks.map(block => block.id)).size !== blocks.length) ctx.addIssue({ code: 'custom', message: 'Blok IDlari takrorlanmasin.' });
});
export type LessonContent = z.infer<typeof lessonContentSchema>;
export function emptyLessonContent(number: number): LessonContent {
  const createSection = (title: string) => ({ title, description: '', videoAssetId: null, blocks: [] });
  return { title: `${number}-dars`, subtitle: '', sections: { vocabulary: createSection('Vokabulyar'), grammar: createSection('Grammatika'), examples: createSection('Misollar') }, topicIds: [], exam: { title: 'Imtihon', minutes: 30, questions: [] } };
}
export const contentHash = (content: LessonContent) => createHash('sha256').update(JSON.stringify(lessonContentSchema.parse(content))).digest('hex');
export function publicationProblems(content: LessonContent): string[] {
  const problems = Object.entries(content.sections).filter(([, section]) => !section.videoAssetId).map(([key]) => `${key}: video qo‘shilmagan.`);
  if (!content.topicIds.length) problems.push('Vokabulyarga mavzu biriktirilmagan.');
  if (!content.exam.questions.length) problems.push('Imtihon savollari qo‘shilmagan.');
  for (const [index, question] of content.exam.questions.entries()) {
    if (!question.stem.trim() || question.choices.some(choice => !choice.text.trim()) || question.choices.filter(choice => choice.correct).length !== 1) problems.push(`${index + 1}-savol: matn, to‘rtta variant va aynan bitta to‘g‘ri javob kerak.`);
    if (question.type?.startsWith('LISTEN_') && !question.audioAssetId) problems.push(`${index + 1}-savol: tinglash uchun audio kerak.`);
  }
  return problems;
}
export function studentQuestion(question: CourseQuestion) {
  const { explanation: _explanation, transcript: _transcript, choices, ...visible } = question;
  return { ...visible, choices: choices.map(({ id, text }) => ({ id, text })) };
}
/** Published lesson info never contains the exam paper or answer key. */
export function studentLessonContent(content: LessonContent) {
  return { title: content.title, subtitle: content.subtitle, topicIds: content.topicIds, sections: Object.fromEntries(Object.entries(content.sections).map(([key, section]) => [key, { ...section, blocks: section.blocks.filter(block => block.enabled) }])), exam: { title: content.exam.title, minutes: content.exam.minutes, questionCount: content.exam.questions.length } };
}
