import { z } from "zod";

/**
 * What a model reports when a traveller asks about cost.
 *
 * The model never writes an amount of money. It only says what was asked about
 * (where, how long, how many, when, from where); TripEase's own price rules
 * work out the figures from that (`@/lib/services/budget-estimate`).
 *
 * Lenient on purpose: a detail the model gets wrong is dropped, and the
 * estimate assumes a value and says so, rather than losing the whole answer.
 */

const text = (max: number) => z.string().trim().max(max).nullish().catch(null);
const whole = (min: number, max: number) => z.number().int().min(min).max(max).nullish().catch(null);

// A model sometimes files a word from the question as the place ("budget").
const NOT_A_PLACE = /^(budget|cost|price|money|expenses?|trip|travel|holiday|vacation|comfortable|luxury|cheap)\b/i;
const place = text(120).transform((value) => (value && NOT_A_PLACE.test(value) ? null : value));

export const costQuestionSchema = z.object({
  /** One of the supported countries. In a trip's chat, null means "this trip". */
  destination: text(80),
  /** A place inside the country, when one was named. */
  focus: place,
  days: whole(1, 365),
  travelers: whole(1, 100),
  month: whole(1, 12),
  /** The city the traveller flies from. */
  origin: text(80),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).nullish().catch(null),
});

export type CostQuestion = z.infer<typeof costQuestionSchema>;

const nullableString = { type: ["string", "null"] };
const nullableInteger = { type: ["integer", "null"] };

/** The same shape for providers that constrain output to a JSON schema. */
export const COST_QUESTION_JSON_SCHEMA = {
  type: ["object", "null"],
  properties: {
    destination: nullableString,
    focus: nullableString,
    days: nullableInteger,
    travelers: nullableInteger,
    month: nullableInteger,
    origin: nullableString,
    currency: { type: ["string", "null"], enum: ["INR", "USD", "EUR", "GBP", null] },
  },
  required: ["destination", "focus", "days", "travelers", "month", "origin", "currency"],
  additionalProperties: false,
} as const;
