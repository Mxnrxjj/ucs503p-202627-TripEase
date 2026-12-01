# Requirements

This page has the requirements for TripEase as of the final submission. We follow the classification from the course: functional requirements, non-functional requirements (product, organisational and external) and domain requirements. Every requirement has an ID so we can refer to it in the report. "Shall" marks a mandatory requirement. "Done" means it works in the current build. "Not implemented" means it is not built; these items are kept as future work.

## 1. Scope

TripEase is meant to replace the usual mix of WhatsApp chats, notes, Google Maps and a spreadsheet that people use to plan a trip. The itinerary, the map and the budget are all part of one trip, so when you change one the others update too.

What it does not do: it does not book anything and it does not show live prices. All costs in the app are estimates.

Two things changed from the proposal. First, in the proposal we kept AI-generated itineraries out of scope. We now use an AI model for four small jobs: deciding how many days to spend in each city, answering Travis (the trip assistant), proposing a change when a traveller asks for one, and writing an optional short note when the budget is too low for the trip. It does not pick places or prices. We check its answers with our own rules, and if the AI is down or gives a bad answer we use a normal (non-AI) planner for the city split. So a trip can still be built without it. Second, places always come from Google Places. There is no built-in demo data, so without a Google Places key the app tells the traveller that place search is not available instead of building a trip from invented places.

## 2. Who and what uses the system

| Actor | Role |
|---|---|
| Traveller | The user. Makes trips, edits them, looks at the map and budget. Has to be signed in for everything except the landing page. |
| Firebase Authentication | Sign-up and sign-in (email/password or Google). |
| Cloud Firestore | Where users and trips are stored. |
| Places provider | Gives us hotels, sights, restaurants and nightlife. Google Places only; there is no stand-in. |
| AI provider | Suggests the city split, answers Travis, proposes trip changes and writes the optional budget note. Groq or Gemini. |
| OpenStreetMap | Map tiles. |

## 3. Functional requirements

These say what the system does, how it reacts to inputs and how it behaves in different situations.

### Accounts

| ID | Requirement | Status |
|---|---|---|
| FR-1 | The system shall let a user sign up and sign in with an email and password. | Done |
| FR-2 | The system shall let a user sign in with Google. | Done |
| FR-3 | The system shall let a user sign out. | Done |
| FR-4 | The system shall allow only signed-in users to open the dashboard and trip pages. | Done |
| FR-5 | If a user starts a trip on the landing page and then signs up, the system shall keep what they entered. | Done |

### Creating a trip

| ID | Requirement | Status |
|---|---|---|
| FR-6 | The system shall let a user create a trip through a wizard with these steps: destination (one of the supported countries, with an optional place inside it), dates, budget and currency (with the Include flights switch and the airport the user is flying from), who is travelling, travel style, and a final review. | Done |
| FR-7 | The system shall check what the user enters in the wizard and show an error if a value is not allowed (the limits are in NFR-11). | Done |
| FR-8 | The system shall decide which cities to visit and how many days each one gets. | Done |
| FR-9 | The system shall accept a city plan only if the days add up to the trip length, no city is repeated, every city gets at least 1 day, there are not more than 8 cities, and there are no more cities than days. | Done |
| FR-10 | If the AI gives a plan that is broken or breaks FR-9, the system shall ask it once more. If the AI fails, takes too long, or is still wrong, the system shall use the non-AI planner. The trip shall record which planner was used. | Done |
| FR-11 | The system shall build a day-by-day plan with a hotel for each city and meals and activities for each day. | Done |
| FR-12 | The system shall show where each place came from. A place without a real source (one typed in by the user, or in a trip saved by an older version) shall be marked "Not verified". | Done |

### Managing trips

| ID | Requirement | Status |
|---|---|---|
| FR-13 | The dashboard shall show the user's own trips and let the user open or delete one. | Done |
| FR-14 | The system shall let a user rename a trip from its trip page. | Done |
| FR-15 | The system shall let a user add, edit, remove and reorder activities. Reordering is by drag and drop. | Done |
| FR-16 | The system shall let a user change a city's hotel and swap an activity with a place picked from search. | Done |
| FR-17 | The system shall let a user add, remove, rename and re-time cities. The days are rebalanced and FR-9 is checked again. | Done |
| FR-18 | The system shall save every change to the trip as soon as it is made. | Done |

### Map, feasibility and budget

| ID | Requirement | Status |
|---|---|---|
| FR-19 | The map shall show a pin for every place that has real coordinates, and a line joining each day's stops in order. | Done |
| FR-20 | The map shall be filterable by whole trip, city or day. Clicking a pin shall open that place in the roadmap and the other way round. | Done |
| FR-21 | The system shall estimate travel time between stops and between cities. | Done |
| FR-22 | The system shall mark a day red if it does not fit between 09:00 and 21:00, and amber if it is tight. | Done |
| FR-23 | The system shall show the budget split into flights, hotels, food, activities, transport, shopping, misc and buffer, and recalculate it after every edit. | Done |
| FR-24 | If the trip goes over budget, the system shall show up to three ways to save money. | Done |

### Flights, Travis, the trip agent and budget fit

| ID | Requirement | Status |
|---|---|---|
| FR-28 | When a trip includes flights, the system shall quote a round-trip economy fare for every traveller from the chosen starting airport, show it as an estimate, save it with the trip, and keep the fare the same when the trip is rebuilt unless the first city changes. The Include flights switch shall be on by default for a trip outside India. | Done |
| FR-29 | The system shall give a traveller who has not decided yet an assistant (Travis) that suggests up to three places with the best months to go, and turns a chosen suggestion into a trip. Travis shall also answer general travel questions. The AI shall never write a price: a suggestion's cost shall be given only as lower, typical or higher for that time of year, with the reason. When the traveller asks what a trip would cost, in Travis or on a trip's page, the system shall show an estimate worked out by its own rules, labelled as an estimate and saying what it assumed. | Done |
| FR-30 | The system shall let a user ask for a change to a trip in plain words (longer or shorter, add, remove or swap a city, change a place or a hotel). It shall show exactly what would change, save nothing until the user confirms, and let the user undo the change afterwards. | Done |
| FR-31 | If the budget is below the cheapest version of the trip (DR-8), the budget tab shall say so and show that minimum, and the trip shall still be built. The last wizard step shall show a rough warning before the trip is generated, without blocking it. A short AI note that explains the shortfall in words may be added; it shall contain no numbers, and the trip shall be saved without it if the AI fails or takes more than 8 seconds. | Done |

### Not implemented (future work)

These three are not built. The budget tab shows the planned cost of the trip; it does not record what was actually spent.

| ID | Requirement | Status |
|---|---|---|
| FR-25 | The system shall let a user log what was actually spent and compare it with the plan. | Not implemented (future work) |
| FR-26 | The system shall let a user share a trip through a read-only link. | Not implemented (future work) |
| FR-27 | The system shall record the time from creating a trip to finishing it (TTCI), for the pilot study. | Not implemented (future work) |

## 4. Non-functional requirements

These are constraints on how the system works. We have grouped them the way the course does: product, organisational and external. Where we could, we wrote them so they can be tested.

### 4.1 Product requirements

| ID | Type | Requirement | How we check it | Status |
|---|---|---|---|---|
| NFR-1 | Reliability | The app shall never build a trip from invented places. Without a Google Places key, or when a search fails, the traveller shall be told that place search is not available. The AI is optional: without an AI key, or when the AI fails, the non-AI planner shall make the city split and the trip shall still be built. | Run the app with no Places key (trip creation says place search is not available) and with no AI key (a trip is still built). The AI provider factory tests cover the no-key case. | Done |
| NFR-2 | Reliability | Sign-in and saving a trip shall be available at least 99% of the time on staging during the pilot. | Uptime during the pilot window. | Not implemented (future work) |
| NFR-3 | Efficiency (performance) | A call to the AI shall time out (after 20 seconds for Groq and 30 for Gemini), after which the non-AI planner shall be used. The optional budget note gives up after 8 seconds and is left out. | Groq provider tests (timeout case) and planning pipeline tests (fallback). | Done |
| NFR-4 | Efficiency (performance) | Place searches shall be cached on the server for 10 minutes (500 entries at most), so the same search is not paid for twice. | Cache unit tests. | Done |
| NFR-5 | Usability | A first-time user shall be able to finish a 3-day trip with at least 5 stops in 15 minutes or less (median). This is the TTCI target from the proposal. | Pilot study, 12 to 20 participants. | Not implemented (future work) |
| NFR-6 | Usability | The layout shall adapt to phone and laptop screens, and both light and dark themes shall be supported. | Check by hand in a narrow window. | Done |
| NFR-7 | Security | Only the owner of a trip shall be able to read, edit or delete it, and the owner shall not be changeable after the trip is created. Everything else is denied by default (Firestore security rules). | Security rules tests on the emulator, run in CI. | Done |
| NFR-8 | Security | The routes for planning, generation, rebuilding, place search, Travis chat and the trip agent shall need a valid Firebase login token, and each shall limit how often one signed-in user can call it (planning 10, generation 10, rebuilding 20, place search 30, Travis 20 and the trip agent 30 requests per 10 minutes). The photo route shall accept only signed URLs. | A request without a token gets 401 (403 for photos) and a request over the limit gets 429; token checks and the rate limiter have unit tests. The counts are kept in each server instance's memory, so the limit is a best-effort protection and not a guarantee. | Done |
| NFR-9 | Security | The Google Places, Groq and Gemini keys shall be read only on the server and never sent to the browser. | Keys have no `NEXT_PUBLIC_` prefix. | Done |
| NFR-10 | Maintainability | Places and AI shall sit behind interfaces, and all database access shall go through service files, so a provider can be switched without changing the rest of the code. | Code review. | Done |
| NFR-11 | Data limits | Destination shall be one of the 45 supported countries for a new trip (older saved trips with a free-text destination still rebuild), with an optional place inside the country of 2 to 60 characters, the starting airport (when given) shall be one from the list, budget at most 100,000,000 and, for a new trip, at least 5,000 rupees or the equivalent in the trip currency, a new trip at most 30 days long, travellers 1 to 20, travel styles 0 to 8 (choosing a style is optional), currency one of INR, USD, EUR or GBP, the end date shall not be before the start date, a new trip shall not start in the past, and a trip shall have at most 8 cities. | Zod schemas in the API routes (supported country, starting airport, budget, trip length and real calendar days), the date and budget checks in the wizard and the landing page (which also stop a start date in the past; the server does not check that), and the plan checks (FR-9). | Done |

### 4.2 Organisational requirements

| ID | Type | Requirement | Status |
|---|---|---|---|
| NFR-12 | Implementation | The app shall be built with Next.js, React and TypeScript, with Firebase for login and storage and no separate backend server. Server-side work shall be done in Next.js API routes. | Done |
| NFR-13 | Standards (process) | Every push shall run lint, unit tests, the security rules tests and a production build on GitHub Actions. Work shall be done on separate branches and merged into `main`. | Done |
| NFR-14 | Delivery | Every merge into `main` shall be deployed automatically to a staging site on Vercel. | Done |

### 4.3 External requirements

| ID | Type | Requirement | Status |
|---|---|---|---|
| NFR-15 | Interoperability | The map shall use OpenStreetMap tiles with the attribution their usage policy asks for, and places shall be fetched from Google Places through the provider interface. | Done |
| NFR-16 | Ethical | Travel times, distances and costs shall always be labelled as estimates, and a place shall never be shown as verified unless it has a real source. | Done |
| NFR-17 | Privacy | A trip shall be visible only to its owner. The pilot shall not collect location history or contact details, and participants shall be told what is recorded. | Done (trips) / Not implemented (pilot) |

## 5. Domain requirements

These come from the travel and budgeting domain. If they are wrong, the output looks wrong to anyone who has planned a trip.

| ID | Requirement |
|---|---|
| DR-1 | A sightseeing day shall be measured against a 09:00 to 21:00 window. Time at places, travel between them and a buffer for queues all count towards it. |
| DR-2 | The budget shall add a small fixed daily allowance (500 rupees) for local transport, a miscellaneous amount of 4% of the other costs, and a buffer of 5% of the user's budget, with a minimum of 3000 rupees. Both fixed amounts are converted into the trip's currency. |
| DR-3 | The trip shall be priced for the whole group. Flights shall be quoted for every traveller, hotels shall be charged for one room per two travellers (rounded up), meals and sights shall be paid once per traveller, and intercity transfers, local transport and shopping are costs for the group as a whole. |
| DR-4 | The stops in a day shall be visited nearest-first starting from the hotel, so the day does not zigzag across the city. |
| DR-5 | A change of city shall appear as its own travel step on the arrival day, with a mode and a duration. |
| DR-6 | A hotel's nightly price shall be the typical price of its class (3, 4 or 5-star) in its city, from researched averages, because the places service gives no hotel price or star rating. The class shall be the highest one whose price fits 40% of the trip budget spread over its nights and rooms (3-star when none fits), and the hotel search shall ask for that class. A city with no figures of its own shall be modelled from its country's main city, scaled by the median ratio for its kind of place (beach, nature, heritage or big city) worked out from the cities that do have figures; failing that it shall use its country's main city, then its region's median, then the median of all cities. India's GST (5% up to ₹7,500 a night, 18% above) shall be included. The price shall be shown as an estimate with what it is based on, and a 3 or 5-star price that was worked out from the city's 4-star price shall say so. When the traveller asks Travis for a cheaper or dearer hotel, the hotel shall move one class and be priced at that class. |
| DR-7 | Meals and nights out shall fit what is left of the budget. The days shall be built after flights, hotels and transfers are priced, and the money left per person per day sets how dear a meal (up to 70% of it) and a night out (up to 20% of it) can be; the rest is for tickets and shopping. A place's Google price level (inexpensive, moderate, expensive or very expensive) shall be priced as that country's budget, mid-range, upscale or luxury meal, from resident prices (Numbeo; the sources are in `lib/spending/price-data.ts`). A restaurant or bar with no price level shall be priced as mid-range, not as free. Restaurants and nights out above the limit shall be left out, and expensive sights shall be planned last. |
| DR-8 | The cheapest version of a trip shall be its flights, 3-star hotels, three simple meals a day, transfers and the local transport allowance, plus miscellaneous and the buffer, rounded up. A budget below it shall be reported as too low (FR-31). |

## 6. Use cases

### UC-1: Sign up / sign in

Actors: Traveller, Firebase Authentication

1. The user opens sign-in or sign-up.
2. They enter email and password, or pick Google.
3. Firebase checks it and gives back a token.
4. They land on the dashboard.

If the details are wrong, an error is shown and they stay on the same page.

### UC-2: Create a trip

Actors: Traveller, AI provider, places provider. The user must be signed in.

1. The user goes through the wizard.
2. The app asks the AI how to split the days between cities.
3. The split is checked against FR-9.
4. Places are fetched for each city and the days are filled in, checking that each day fits. If flights are included, the fare is quoted.
5. The budget is worked out and the trip is saved.
6. The trip page opens with the roadmap, map and budget.

If the AI fails at step 2 or 3, the non-AI planner makes the split and the loading screen tells the user. If place search is not available, the user is told and no trip is built. If the budget is below the cheapest version of the trip, the trip is still built and the budget tab shows the minimum (FR-31).

### UC-3: Edit the itinerary

Actor: Traveller (owner of the trip)

1. The user adds, edits, removes or drags an activity, or changes a hotel.
2. The change is saved.
3. The budget, warnings and map update.

### UC-4: Edit cities

Actors: Traveller, places provider

1. The user opens "Edit cities" and makes changes.
2. The days are rebalanced and FR-9 is checked.
3. The server checks it again and only rebuilds the cities that are new or changed. Cities that weren't touched keep their activities.

If a rule is broken, the problem is shown and nothing is saved.

### UC-5: Replace a place

Actors: Traveller, places provider

1. From an activity, the user searches for a place.
2. Matching places come back from the provider.
3. The user picks one and it replaces the activity.

If the search fails, the user is told that place search is not available.

### UC-6: View map and budget

Actors: Traveller, OpenStreetMap

1. The user opens the map or budget tab.
2. The map shows the places and the day lines, for the whole trip, a city or a day.
3. The budget tab shows each category, and savings tips if the trip is over budget, or a notice with the minimum if the budget is too low for the trip.

### UC-7: Manage trips

Actor: Traveller

1. The user opens the dashboard and sees their trips.
2. They open one, or delete one from its card.
3. On the trip page they can rename it.

### UC-8: Ask Travis where to go

Actors: Traveller, AI provider

1. The user opens Travis and says what they want, for example a beach holiday in summer.
2. Travis suggests up to three places. Each has the best months to go and whether that time of year is usually lower, typical or higher in cost. Asked a general travel question, Travis answers it. Asked what a trip would cost, the system shows its own estimate; the AI never writes a price.
3. The user picks one and a trip is started from it.

If the AI is not available, Travis says so and nothing else happens.

### UC-9: Change a trip by asking

Actors: Traveller, AI provider, places provider

1. On the trip page the user asks for a change, for example "make it a day longer" or "swap the hotel in Jaipur".
2. The AI proposes the change. The app finds the real places and checks the days and the budget again.
3. The user sees exactly what would change and confirms it.
4. The change is saved. The user can undo it.

If the trip is changed after the proposal was made, the card says so and offers no Apply.

## 7. Assumptions and limits of the current build

- Travel times are worked out from distance, not from a routing service, and the cost of a transfer between cities uses one set of rates for every country. We don't fetch opening hours either.
- Google Places charges per request, which is why results are cached and why the restaurant search is not filtered by price (that would cost an extra request for each city).
- The automated tests use a test double in place of Google Places, not the live service.
- Hotel prices are typical prices for the class of hotel, not live rates (DR-6). Flights are modelled fares, not live quotes.
- Meal prices come from what residents pay (Numbeo), so in tourist areas the real bill is usually higher.
- Google gives no price for most sights. Such a sight is counted as free and shown as "Free", so the activities total can be too low. This is a known limitation; we did not add a separate "price not available" label.
- Trips saved before the budget-fit change keep their old meal prices until they are rebuilt.
- The note on a too-low budget is written once, when the trip is generated. After an edit that changes the budget or the minimum it is hidden, not rewritten.
- Travis's advice about seasons, and its answers to travel questions such as visa rules, are the model's general knowledge, not checked data, and can be wrong.
- A cost estimate for a trip that hasn't been planned leaves out sightseeing tickets, shopping and travel between cities.
- The rate limits are kept in each server instance's memory, so they are a best-effort protection.
- A Firebase login token that has been revoked still works until it expires (up to an hour), because we check tokens against Google's public keys and not with the Firebase Admin SDK.
