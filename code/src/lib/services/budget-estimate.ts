import { resolveCountry } from "@/lib/countries";
import { addDaysIso } from "@/lib/date";
import { INDIAN_AIRPORTS, indianAirport } from "@/lib/flights/airports";
import { quoteFlights } from "@/lib/flights/quote";
import { nightsInCity } from "@/lib/hotel-nights";
import { checkTripBudget, tripCost, type CheckableTrip, type MinimumTrip } from "@/lib/services/budget-check";
import { planCitiesDeterministically } from "@/lib/services/planning/fallback-planner";
import { suggestDates } from "@/lib/services/travis/dates";
import { cleanFocus, destinationLabel, placeFromQuery } from "@/lib/trip-focus";
import { MAX_TRIP_DAYS } from "@/lib/trip-input-checks";
import { formatMoney } from "@/lib/utils";
import type { CostQuestion } from "@/lib/validation/cost-question";
import type { BudgetCategory } from "@/types/budget";

/**
 * "How much should I take for Canada?"
 *
 * Answered by the same rules that price a real trip, so the assistants can give
 * a figure without a model ever making one up. Two versions are worked out: the
 * cheapest one the budget check knows, and a comfortable one with 4-star hotels
 * and mid-range meals. Neither can know which sights will be visited, so
 * tickets and shopping are left out and the answer says so.
 *
 * Whatever the traveller didn't say is assumed, and listed back to them.
 */

const DEFAULT_DAYS = 7;
const DEFAULT_TRAVELERS = 1;
const MAX_TRAVELERS = 20;
/** How far ahead a trip with no month is taken to be. */
const DEFAULT_LEAD_DAYS = 60;

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September",
  "October", "November", "December"];

/** What to take for granted before falling back to the general defaults: a trip's own details. */
export interface CostDefaults {
  destination?: string;
  focus?: string | null;
  days?: number;
  travelers?: number;
  /** IATA code. */
  origin?: string;
  startDate?: string;
  currency?: string;
}

export interface CostEstimate {
  /** "Canada", or "Goa, India". */
  place: string;
  days: number;
  travelers: number;
  /** "May 2027". */
  when: string;
  originCity: string;
  currency: string;
  /** More than one city, so there are transfers the figures leave out. */
  severalCities: boolean;
  budget: MinimumTrip;
  comfortable: MinimumTrip;
  /** What the traveller didn't say and was assumed, in plain words. */
  assumed: string[];
  /** A departure city was named that flights can't be priced from. */
  unknownOrigin: boolean;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, Math.round(value)));

/** The airport for a city or code the traveller named. */
function airportFor(name: string) {
  const wanted = name.trim().toLowerCase();
  return (
    indianAirport(wanted) ??
    INDIAN_AIRPORTS.find((a) => a.city.toLowerCase() === wanted || a.serves.includes(wanted))
  );
}

/** Null when the destination isn't one TripEase prices. `today` is `YYYY-MM-DD`. */
export function estimateTripCost(question: CostQuestion, today: string, defaults: CostDefaults = {}): CostEstimate | null {
  const named = question.destination?.trim() || defaults.destination || "";
  const country = resolveCountry(named);
  if (!country) return null;

  // "Goa" given as the destination still means Goa, as it does in the wizard.
  const sameCountry = defaults.destination !== undefined && resolveCountry(defaults.destination)?.code === country.code;
  const focus =
    cleanFocus(question.focus ?? undefined, country.name) ??
    placeFromQuery(named, country.name) ??
    (sameCountry ? cleanFocus(defaults.focus ?? undefined, country.name) : undefined) ??
    undefined;

  const assumed: string[] = [];
  const days = clamp(question.days ?? defaults.days ?? DEFAULT_DAYS, 1, MAX_TRIP_DAYS);
  if (!question.days && !defaults.days) assumed.push(`${days} days`);
  const travelers = clamp(question.travelers ?? defaults.travelers ?? DEFAULT_TRAVELERS, 1, MAX_TRAVELERS);
  if (!question.travelers && !defaults.travelers) assumed.push(travelers === 1 ? "1 traveller" : `${travelers} travellers`);

  const asked = question.origin?.trim() ? airportFor(question.origin) : undefined;
  const unknownOrigin = Boolean(question.origin?.trim()) && !asked;
  const origin = asked ?? indianAirport(defaults.origin) ?? indianAirport("DEL")!;
  if (!asked && !defaults.origin) assumed.push(`flying from ${origin.city}`);

  const upcoming = sameCountry && defaults.startDate && defaults.startDate >= today ? defaults.startDate : undefined;
  const startDate = question.month
    ? suggestDates({ startMonth: question.month, endMonth: question.month, days, today }).startDate
    : (upcoming ?? addDaysIso(today, DEFAULT_LEAD_DAYS));
  const when = `${MONTHS[Number(startDate.slice(5, 7)) - 1]} ${startDate.slice(0, 4)}`;
  if (!question.month && !upcoming) assumed.push(`travel in ${when}`);

  const currency = question.currency ?? defaults.currency ?? "INR";
  const allocations = planCitiesDeterministically({
    destination: country.name,
    focus,
    startDate,
    endDate: addDaysIso(startDate, days - 1),
    dayCount: days,
    travelers,
    budget: 0,
    currency,
    preferences: [],
  });
  const cities = allocations.map((a, i) => ({ name: a.name, nights: nightsInCity(a.days, i === allocations.length - 1) }));
  const flights = quoteFlights({
    origin: origin.code,
    destination: country.name,
    firstCity: cities[0]?.name,
    startDate,
    travelers,
    now: new Date(`${today}T00:00:00Z`),
  });
  const input = {
    destination: country.name,
    cities,
    dayCount: days,
    travelers,
    currency,
    flightsInr: flights?.totalInr ?? 0,
    transfersInr: 0,
  };

  return {
    place: destinationLabel(country.name, focus),
    days,
    travelers,
    when,
    originCity: origin.city,
    currency,
    severalCities: cities.length > 1,
    budget: tripCost(input, "budget"),
    comfortable: tripCost(input, "mid"),
    assumed,
    unknownOrigin,
  };
}

const people = (count: number) => (count === 1 ? "1 traveller" : `${count} travellers`);
const length = (days: number) => (days === 1 ? "1 day" : `${days} days`);

function listed(items: string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** The estimate as the assistant shows it: plain text, one figure per line. */
export function describeEstimate(estimate: CostEstimate): string {
  const money = (amount: number) => formatMoney(amount, estimate.currency);
  const total = (trip: MinimumTrip) =>
    estimate.travelers > 1
      ? `about ${money(trip.budget)} (about ${money(trip.budget / estimate.travelers)} per person)`
      : `about ${money(trip.budget)}`;
  const { parts } = estimate.budget;

  const extras = ["sightseeing tickets", "shopping", ...(estimate.severalCities ? ["travel between cities"] : [])];
  const notes = [
    `Both include a little for miscellaneous costs and emergencies. ${listed(extras).replace(/^s/, "S")} are extra. These are TripEase's estimates, not live prices.`,
    ...(estimate.unknownOrigin
      ? [`I can only price flights from Indian airports, so this assumes you fly from ${estimate.originCity}.`]
      : []),
    ...(estimate.assumed.length > 0
      ? [`I assumed ${listed(estimate.assumed)}. Tell me yours and I'll work it out again.`]
      : []),
  ];

  return [
    `Estimate for ${estimate.place}: ${length(estimate.days)}, ${people(estimate.travelers)}, ${estimate.when}, flying from ${estimate.originCity}.`,
    "",
    `Budget trip (3-star hotels, simple meals): ${total(estimate.budget)}`,
    parts.flights > 0 ? `- Flights: ${money(parts.flights)}` : "- Flights: none needed",
    `- Hotels: ${money(parts.hotels)}`,
    `- Food: ${money(parts.food)}`,
    `- Local transport: ${money(parts.transport)}`,
    "",
    `Comfortable trip (4-star hotels, mid-range meals): ${total(estimate.comfortable)}`,
    "",
    ...notes,
  ].join("\n");
}

const CATEGORY_LABELS: Record<BudgetCategory, string> = {
  flights: "Flights",
  hotels: "Hotels",
  food: "Food",
  activities: "Activities",
  transport: "Transport",
  shopping: "Shopping",
  misc: "Miscellaneous",
  buffer: "Emergency buffer",
};

/** What a trip that has already been planned is estimated to cost. */
export function describeTripBudget(trip: CheckableTrip): string {
  const { budget } = trip;
  const money = (amount: number) => formatMoney(amount, budget.currency);
  const check = checkTripBudget(trip);
  const gap = budget.estimatedTotal - budget.total;
  const lines = (Object.keys(CATEGORY_LABELS) as BudgetCategory[])
    .filter((key) => (budget.categories[key] ?? 0) > 0)
    .map((key) => `- ${CATEGORY_LABELS[key]}: ${money(budget.categories[key])}`);

  return [
    `This trip is estimated at about ${money(budget.estimatedTotal)} for ${people(trip.travelers)} over ${length(trip.dayCount)}.`,
    ...lines,
    "",
    gap > 0
      ? `That is ${money(gap)} over your budget of ${money(budget.total)}.`
      : `That is within your budget of ${money(budget.total)}.`,
    `The cheapest version of this trip (3-star hotels, simple meals, no paid sights) is about ${money(check.minimum.budget)}.`,
    "These are TripEase's estimates, not live prices.",
  ].join("\n");
}

const UNPRICED = "I can only estimate costs for the countries TripEase plans trips to.";

/**
 * The text to add below the assistant's reply when the traveller asked about
 * cost before having a trip. Null when no country was named: the assistant asks.
 */
export function answerCostQuestion(question: CostQuestion, today: string): string | null {
  if (!question.destination?.trim()) return null;
  const estimate = estimateTripCost(question, today);
  return estimate ? describeEstimate(estimate) : UNPRICED;
}

/** What a trip's chat knows about the trip a cost question is asked from. */
export type CostedTrip = CheckableTrip & {
  focus?: string | null;
  startDate: string;
  flights?: { totalInr: number; origin?: { code: string } } | null;
};

/**
 * The same, asked from a trip's page. A question about the trip as it stands is
 * answered from its saved estimate; one that changes something (another country,
 * more people, another month) is worked out afresh, borrowing the rest from the trip.
 */
export function answerTripCostQuestion(trip: CostedTrip, question: CostQuestion, today: string): string {
  const asksDestination = question.destination?.trim();
  const otherCountry = Boolean(asksDestination) && resolveCountry(asksDestination!)?.code !== resolveCountry(trip.destination)?.code;
  // Models often repeat the trip's own details back, so only a different value counts.
  const tripOrigin = trip.flights?.origin?.code ?? "DEL";
  const changes =
    otherCountry ||
    (question.month != null && question.month !== Number(trip.startDate.slice(5, 7))) ||
    (Boolean(question.origin?.trim()) && airportFor(question.origin!)?.code !== tripOrigin) ||
    (question.days != null && question.days !== trip.dayCount) ||
    (question.travelers != null && question.travelers !== trip.travelers) ||
    (question.currency != null && question.currency !== trip.currency);

  if (!changes) return describeTripBudget(trip);

  const estimate = estimateTripCost(question, today, {
    destination: trip.destination,
    focus: otherCountry ? null : trip.focus,
    days: trip.dayCount,
    travelers: trip.travelers,
    origin: trip.flights?.origin?.code,
    startDate: trip.startDate,
    currency: trip.currency,
  });
  if (!estimate) return UNPRICED;
  if (otherCountry) return describeEstimate(estimate);
  // The same country: say how this figure relates to the plan on the page.
  const planned = formatMoney(trip.budget.estimatedTotal, trip.budget.currency);
  return `${describeEstimate(estimate)}\n\nYour plan as it stands is estimated at about ${planned}. The figures above are a separate rough estimate that doesn't use your chosen places.`;
}
