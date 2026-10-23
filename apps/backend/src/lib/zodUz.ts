import { z, ZodIssueCode } from 'zod';

/**
 * Uzbek wording for Zod's built-in messages ("Required", "Invalid email",
 * "String must contain at least 3 character(s)"). Schemas that pass their own
 * message keep it; this only replaces the English defaults learners would
 * otherwise see. Imported once, before any route is registered.
 */
z.setErrorMap((issue, ctx) => {
  switch (issue.code) {
    case ZodIssueCode.invalid_type:
      return { message: issue.received === 'undefined' || issue.received === 'null' ? 'Majburiy maydon to‘ldirilmagan.' : 'Maydon qiymati noto‘g‘ri.' };
    case ZodIssueCode.too_small:
      if (issue.type === 'string') return { message: Number(issue.minimum) <= 1 ? 'Maydon bo‘sh bo‘lmasin.' : `Kamida ${issue.minimum} ta belgi kiriting.` };
      if (issue.type === 'array') return { message: `Kamida ${issue.minimum} ta element tanlang.` };
      return { message: `Qiymat kamida ${issue.minimum} bo‘lsin.` };
    case ZodIssueCode.too_big:
      if (issue.type === 'string') return { message: `Ko‘pi bilan ${issue.maximum} ta belgi kiriting.` };
      if (issue.type === 'array') return { message: `Ko‘pi bilan ${issue.maximum} ta element tanlang.` };
      return { message: `Qiymat ko‘pi bilan ${issue.maximum} bo‘lsin.` };
    case ZodIssueCode.invalid_string:
      if (issue.validation === 'email') return { message: 'Email manzili noto‘g‘ri.' };
      if (issue.validation === 'url') return { message: 'Havola noto‘g‘ri.' };
      return { message: 'Format noto‘g‘ri.' };
    case ZodIssueCode.invalid_enum_value:
    case ZodIssueCode.invalid_literal:
    case ZodIssueCode.invalid_union:
    case ZodIssueCode.invalid_union_discriminator:
      return { message: 'Tanlangan qiymat noto‘g‘ri.' };
    case ZodIssueCode.invalid_date:
      return { message: 'Sana noto‘g‘ri.' };
    case ZodIssueCode.unrecognized_keys:
      return { message: 'Keraksiz maydon yuborildi.' };
    default:
      return { message: ctx.defaultError && /[a-z]/i.test(ctx.defaultError) ? 'Ma’lumot noto‘g‘ri.' : ctx.defaultError };
  }
});
