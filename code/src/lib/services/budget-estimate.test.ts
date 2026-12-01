import { beforeAll, describe, expect, it } from "vitest";
import {
  answerCostQuestion,
  answerTripCostQuestion,
  describeEstimate,
  describeTripBudget,
  estimateTripCost,
} from "@/lib/services/budget-estimate";
import { checkTripBudget, minimumTrip, tripCost } from "@/lib/services/budget-check";
import { chatWithTravis } from "@/lib/services/travis";
import { runTripAgent } from "@/lib/services/trip-agent";
import { toRequestMessages } from "@/lib/travis-client";
import { formatMoney } from "@/lib/utils";
import { costQuestionSchema, type CostQuestion } from "@/lib/validation/cost-question";
import { llmTravisTurnSchema, MAX_ASSISTANT_MESSAGE_CHARS, type LlmTravisTurn } from "@/lib/validation/travis";
import { llmTripEditSchema, type LlmTripEdit } from "@/lib/validation/trip-agent";
import type { AIProvider } from "@/lib/services/ai";
import type { PlacesProvider } from "@/lib/services/places/provider";
import { buildThailandTrip } from "@/test-support/trip-fixture";
import type { AgentTrip } from "@/types/trip-agent";

const TODAY = "2026-12-01";

const asking = (fields: Partial<CostQuestion> = {}): CostQuestion => ({
  destination: "Canada",
  focus: null,
  days: null,
  travelers: null,
  month: null,
  origin: null,
  currency: null,
  ...fields,
});

describe("estimating a trip that doesn't exist yet", () => {
  it("answers 'how much for Canada' with assumptions it lists back", () => {
    const estimate = estimateTripCost(asking(), TODAY)!;
    expect(estimate).toMatchObject({ place: "Canada", days: 7, travelers: 1, originCity: "Delhi", currency: "INR" });
    expect(estimate.assumed).toEqual(["7 days", "1 traveller", "flying from Delhi", "travel in January 2027"]);
  });

  it("prices the budget version the way the budget check does, and the comfortable one higher", () => {
    const { budget, comfortable } = estimateTripCost(asking(), TODAY)!;
    expect(budget.budget).toBeGreaterThan(0);
    expect(budget.parts.flights).toBeGreaterThan(0);
    expect(comfortable.parts.flights).toBe(budget.parts.flights);
    expect(comfortable.parts.hotels).toBeGreaterThan(budget.parts.hotels);
    expect(comfortable.parts.food).toBeGreaterThan(budget.parts.food);
    expect(comfortable.budget).toBeGreaterThan(budget.budget);
  });

  it("uses what the traveller said and assumes nothing about it", () => {
    const estimate = estimateTripCost(asking({ days: 10, travelers: 4, month: 5, origin: "Bombay" }), TODAY)!;
    expect(estimate).toMatchObject({ days: 10, travelers: 4, when: "May 2027", originCity: "Mumbai", assumed: [] });
    expect(estimate.budget.budget).toBeGreaterThan(estimateTripCost(asking(), TODAY)!.budget.budget);
  });

  it("takes a place named as the destination to mean that place in its country", () => {
    expect(estimateTripCost(asking({ destination: "Goa" }), TODAY)!.place).toBe("Goa, India");
  });

  it("says so when it can't price flights from the city named", () => {
    const estimate = estimateTripCost(asking({ origin: "London" }), TODAY)!;
    expect(estimate.unknownOrigin).toBe(true);
    expect(describeEstimate(estimate)).toContain("only price flights from Indian airports");
  });

  it("keeps an absurd length within what a trip can be", () => {
    expect(estimateTripCost(asking({ days: 300, travelers: 90 }), TODAY)).toMatchObject({ days: 30, travelers: 20 });
  });

  it("writes the figures it worked out, labelled as estimates", () => {
    const estimate = estimateTripCost(asking({ travelers: 2 }), TODAY)!;
    const text = describeEstimate(estimate);
    expect(text).toContain(formatMoney(estimate.budget.budget, "INR"));
    expect(text).toContain(formatMoney(estimate.comfortable.budget, "INR"));
    expect(text).toContain("per person");
    expect(text).toContain("not live prices");
    expect(text).toMatch(/Sightseeing tickets, shopping.*are extra/);
  });

  it("shows another currency when asked for it", () => {
    expect(describeEstimate(estimateTripCost(asking({ currency: "USD" }), TODAY)!)).toContain("$");
  });

  it("says when a country isn't one it prices, and stays quiet when none is named", () => {
    expect(estimateTripCost(asking({ destination: "Atlantis" }), TODAY)).toBeNull();
    expect(answerCostQuestion(asking({ destination: "Atlantis" }), TODAY)).toContain("only estimate costs for the countries");
    expect(answerCostQuestion(asking({ destination: null }), TODAY)).toBeNull();
  });

  it("keeps the budget check's floor the same as the budget level", () => {
    const input = { destination: "Japan", cities: [{ name: "Tokyo", nights: 4 }], dayCount: 5, travelers: 2, currency: "INR", flightsInr: 80_000, transfersInr: 0 };
    expect(minimumTrip(input)).toEqual(tripCost(input, "budget"));
  });
});

describe("a cost question as a model reports it", () => {
  it("drops a detail that makes no sense instead of rejecting the answer", () => {
    const parsed = costQuestionSchema.parse({ destination: "Canada", days: "a week", month: 14, travelers: -1, currency: "BTC" });
    expect(parsed).toMatchObject({ destination: "Canada", days: null, month: null, travelers: null, currency: null });
  });

  it("is optional on both assistants' answers", () => {
    expect(llmTravisTurnSchema.safeParse({ reply: "Hi", suggestions: [], followUps: [] }).success).toBe(true);
    expect(llmTripEditSchema.safeParse({ reply: "Hi", operations: [], costQuestion: "nonsense" }).success).toBe(true);
  });
});

const travisSaying = (turn: Partial<LlmTravisTurn> & Pick<LlmTravisTurn, "reply">) =>
  ({ converse: async () => ({ suggestions: [], followUps: [], ...turn }) }) as unknown as AIProvider;
const question = [{ role: "user" as const, content: "how much budget should i take for canada trip" }];

describe("Travis asked about budget", () => {
  it("adds TripEase's estimate below the model's sentence", async () => {
    const provider = travisSaying({ reply: "Here is a rough idea.", costQuestion: asking() });
    const result = await chatWithTravis(question, provider, TODAY);
    expect(result.reply.startsWith("Here is a rough idea.\n\nEstimate for Canada")).toBe(true);
    expect(result.reply).toContain(formatMoney(estimateTripCost(asking(), TODAY)!.budget.budget, "INR"));
    expect(result.attempts).toBe(1);
  });

  it("drops a figure the model made up and shows only its own", async () => {
    const provider = travisSaying({ reply: "Take INR 9,99,999 with you.", costQuestion: asking() });
    const result = await chatWithTravis(question, provider, TODAY);
    expect(result.reply).not.toContain("9,99,999");
    expect(result.reply).toContain("Here is a rough idea of what that would cost.");
    expect(result.reply).toContain("Estimate for Canada");
  });

  it("doesn't claim to have suggested places when a price was all there was", async () => {
    const result = await chatWithTravis(question, travisSaying({ reply: "About INR 2,00,000." }), TODAY);
    expect(result.reply).toBe("I can't quote prices myself. Tell me the country, and TripEase can work out an estimate.");
  });

  it("adds nothing to an ordinary answer", async () => {
    const result = await chatWithTravis(question, travisSaying({ reply: "Pack warm layers." }), TODAY);
    expect(result.reply).toBe("Pack warm layers.");
  });

  it("trims a long reply before sending it back as history", () => {
    const [sent] = toRequestMessages([{ id: "1", role: "assistant", content: "x".repeat(MAX_ASSISTANT_MESSAGE_CHARS + 500) }]);
    expect(sent.content).toHaveLength(MAX_ASSISTANT_MESSAGE_CHARS);
  });
});

describe("the trip agent asked about budget", () => {
  let trip: AgentTrip;
  beforeAll(async () => {
    trip = await buildThailandTrip();
  });

  const agentSaying = (turn: Partial<LlmTripEdit> & Pick<LlmTripEdit, "reply">) =>
    ({ proposeTripEdit: async () => ({ operations: [], ...turn }) }) as unknown as AIProvider;
  const run = (provider: AIProvider) =>
    runTripAgent({ trip, messages: [{ role: "user", content: "how much should i carry" }] }, provider, {} as PlacesProvider, TODAY);
  const thisTrip = (fields: Partial<CostQuestion> = {}) => asking({ destination: null, ...fields });

  it("answers about this trip from its own saved estimate", async () => {
    const result = await run(agentSaying({ reply: "Here is what I estimate.", costQuestion: thisTrip() }));
    expect(result.changeSet).toBeNull();
    expect(result.reply).toBe(`Here is what I estimate.\n\n${describeTripBudget(trip)}`);
    expect(result.reply).toContain(formatMoney(trip.budget.estimatedTotal, trip.currency));
    expect(result.reply).toContain(formatMoney(checkTripBudget(trip).minimum.budget, trip.currency));
  });

  it("works it out afresh when the question changes something", () => {
    const more = answerTripCostQuestion(trip, thisTrip({ travelers: trip.travelers + 2 }), TODAY);
    expect(more).toContain("Estimate for");
    expect(more).toContain(`${trip.travelers + 2} travellers`);
    expect(more).toContain(`${trip.dayCount} days`);
  });

  it("is not fooled by a model repeating the trip's own details, or filing 'budget' as a place", () => {
    const echoed = costQuestionSchema.parse({
      destination: null,
      focus: "budget",
      days: trip.dayCount,
      travelers: trip.travelers,
      month: Number(trip.startDate.slice(5, 7)),
      origin: "Delhi",
    });
    expect(echoed.focus).toBeNull();
    const delhiTrip = { ...trip, flights: trip.flights ? { ...trip.flights, origin: { code: "DEL", city: "Delhi" } } : trip.flights };
    expect(answerTripCostQuestion(delhiTrip, echoed, TODAY)).toBe(describeTripBudget(delhiTrip));
  });

  it("says how a fresh figure for the same country relates to the plan", () => {
    const month = (Number(trip.startDate.slice(5, 7)) % 12) + 1;
    const moved = answerTripCostQuestion(trip, thisTrip({ month }), TODAY);
    expect(moved).toContain("Your plan as it stands is estimated at about");
    expect(moved).toContain(formatMoney(trip.budget.estimatedTotal, trip.currency));
  });

  it("estimates another country with this trip's length and party", () => {
    const other = answerTripCostQuestion(trip, asking({ destination: "Canada" }), TODAY);
    expect(other).toContain("Estimate for Canada");
    expect(other).toContain(`${trip.dayCount} days`);
  });

  it("treats the trip's own country, named, as this trip", () => {
    expect(answerTripCostQuestion(trip, asking({ destination: trip.destination }), TODAY)).toBe(describeTripBudget(trip));
  });

  it("never offers a change that isn't there when the model's answer was only a price", async () => {
    const result = await run(agentSaying({ reply: "About INR 2,00,000." }));
    expect(result.reply).toContain("I can't quote prices myself");
    expect(result.reply).not.toContain("Here is what I'd change");
  });
});
