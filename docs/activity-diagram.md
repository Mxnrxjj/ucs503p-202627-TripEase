# Activity Diagram

This page has the activity diagram of the main use case, UC-2 Create a trip (see [Use Cases](use-cases.md)). It shows what happens between the moment the traveller presses **Generate my trip** and the moment the new roadmap opens, and which part of the system does each step.

## 1. Notation

The notation is the one from the course slides on activity diagrams.

| Symbol | Meaning |
|---|---|
| Filled circle | Start. There is only one, with one transition leaving it. |
| Circle with a ring around a filled centre | End. There can be more than one. |
| Long rounded rectangle | An action. |
| Arrow | A transition. It shows the order of the actions. |
| Large diamond with several exits | A decision. Every exit carries a guard in square brackets, and together the guards cover all cases. |
| Small empty diamond | A merge. Several arrows enter it and one leaves. It is used instead of letting several arrows enter an action directly. |
| Vertical columns (swimlanes) | Who performs the action. Each action is placed in the lane of the part of the system that does it. |

There are five lanes: the **Traveller**, **TripEase** (the browser and the API routes) and three outside systems, the **AI provider**, the **Places provider** and **Cloud Firestore**. The diagram has no fork and join, because all the actions are done one after another. The four place searches for a city do run at the same time in the code, but they are shown as one action.

## 2. Diagram

[![Activity diagram of Create a trip](diagrams/activity.png)](diagrams/activity.png)

## 3. Walkthrough

1. **Validate the trip details.** The wizard first calls `POST /api/trips/plan`. Every API route first checks the Firebase ID token of the signed-in user. The route then checks the trip details with a Zod schema and checks that the end date is not before the start date. If the check fails, the traveller sees an error and stays on the wizard.
2. **Ask the AI for a city split.** TripEase asks the AI provider (Groq or Gemini, whichever is set up) how many days to spend in each city. If no AI provider is set up, this step is skipped and the fallback planner is used (see step 4).
3. **Plan valid?** The answer must pass the Zod schema and the constraint checks: the days add up to the length of the trip, no city is repeated, every city gets at least one day, there are at most 8 cities (and no more cities than days), and the plan is for the destination the traveller asked for.
4. **Retry allowed?** If the plan is not valid, TripEase retries exactly once, and only when the error is something a model can fix: a plan that breaks a constraint, or an answer that is not valid JSON in the required shape. The second request carries a repair note that says what was wrong, and goes back to the AI through the merge before the request. Timeouts, authentication errors and quota errors are not retried. If there is no retry, or if the retry fails as well, TripEase uses the deterministic fallback planner. The same fallback is used when no AI provider is configured. The saved plan records whether it came from the AI or from the fallback.
5. **Re-check the plan on the server.** The wizard then calls `POST /api/trips/generate` and sends the plan it received. A plan that arrives over the network is treated as client input, so the server checks it again and plans again if the check fails.
6. **Request places for every city.** For each city, TripEase asks Google Places for hotels, attractions, restaurants and nightlife. The class of hotel it asks for comes from the share of the budget a hotel may use (40% of the budget, divided over the nights and the rooms). If a search fails, or a city has no hotel or no sights, no trip is built: the wizard shows an error and the traveller stays on the wizard. There is no stand-in data. A city with no restaurants or no nightlife is still built, with a lighter day.
7. **Quote the flight and set the price levels.** Unless the traveller turned flights off, TripEase estimates the fare from its own fare model (there is no live fare source), from the starting airport to the first city, for these dates and this many travellers. What is then left of the budget for each person each day decides how dear the meals and the nights out may be. The flights, the hotels, the transfers into new cities and the daily local transport are paid for first, and the miscellaneous amount and the buffer are taken off. Meals may use up to 70% of what is left and nights out up to 20%, each at the dearest price level (budget, mid, upscale or luxury) that fits, priced with the destination's own figures. If even the cheapest meals do not fit, the meals still use the cheapest level, because a trip needs food, and the budget shows as tight. A night out that does not fit is left out.
8. **Build each day.** Attractions are grouped into days by distance and visited nearest first. A stop is added to a day only if the day, travel time included, still fits in the 09:00 to 21:00 window, and time is held back for dinner. This uses the same arithmetic as the feasibility engine, so the generator does not create a day that the engine would then flag.
9. **Add a transfer.** On the first day of every city except the first one, a transfer from the previous city is added as an estimated activity, with a travel mode (car, train or flight) chosen by distance. The distance is measured when the places of the cities are known, so the cost of the transfers is already counted in step 7.
10. **Work out and check the budget.** The budget engine adds up the eight categories (flights, hotels, food, activities, transport, shopping, miscellaneous and the emergency buffer) and compares the estimate with the budget the traveller entered. If the budget is below even the cheapest version of the trip, the trip is still built, and an optional short note says why. The check decides this and works out every figure. The AI only writes the short note, in words and without any numbers, and the trip does not wait for it for more than 8 seconds. With no AI, a slow answer or a note that breaks these rules, there is no note and the traveller still sees the check's own message. The savings suggestions are not made at this point. They are worked out when the trip page is shown.
11. **Save the trip.** The server checks the generated itinerary against its schema and returns it. The browser then saves it as one document in Cloud Firestore, which only its owner can read or change, and opens the roadmap.

The error from a failed places search is drawn in the diagram, because it is the most likely failure. If any other step after the first one fails (for example, the generated itinerary does not pass its schema, or the trip cannot be saved), the wizard also shows the error message and the traveller can try again. These error paths are left out of the diagram to keep it readable.

## 4. Regenerating the image

The diagram is laid out with fixed positions, so it needs `neato -n`:

```
neato -n -Tpng -Gdpi=130 docs/diagrams/activity.dot -o docs/diagrams/activity.png
```
