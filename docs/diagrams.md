# TripEase Diagrams

The `.dot` source of each diagram is kept next to its image in `docs/diagrams/`. To regenerate an image after editing a source file, run `dot -Tpng <name>.dot -o <name>.png` (Graphviz). The ER, use case and activity diagrams are laid out with `neato` instead, and their commands are on the [Data Model](data-model.md), [Use Cases](use-cases.md) and [Activity Diagram](activity-diagram.md) pages.

## DFD Level 0 (Context Diagram)

TripEase is shown as a single process with its external entities: the traveller, Firebase Authentication, the places provider (Google Places), the AI provider (Groq or Gemini) and the OpenStreetMap tile server.

![DFD Level 0](diagrams/dfd0.png)

## DFD Level 1

Notation: a circle is a process, a rounded rectangle is an external entity, and a name between two parallel lines is a data store.

- **1.0 Authenticate User:** the traveller signs in through Firebase Authentication, which returns an ID token. The API routes for planning, generation, rebuilding, place search, Travis and the trip agent verify this token on every request. The photo route uses signed links instead, because an image request cannot carry the token.
- **2.0 Plan Cities:** the AI provider (Groq or Gemini) suggests how many days to spend in each city. The suggestion is validated, and a deterministic fallback planner is used if it is missing or invalid, or if no AI provider is set up.
- **3.0 Generate Itinerary:** places are fetched from Google Places and arranged into days. TripEase estimates the flight fare with its own fare model, chooses how dear the meals and nights out may be from what the budget leaves, and checks with the feasibility engine whether an activity fits in a day. The budget is then calculated and checked. If the budget is too low for even the cheapest version of the trip, the AI provider is asked for a short note that says why. It also rebuilds the itinerary when the city list is edited.
- **4.0 Manage Trip:** saves the trip record to D1 and handles edits, renaming, deletion and replacing a place (which searches Google Places). The budget is recalculated after every edit.
- **5.0 Analyse Feasibility:** reads the trip record and works out travel time between stops and days that are too full.
- **6.0 Show Roadmap, Map and Budget:** shows the roadmap with place photos, the map with OpenStreetMap tiles, the budget breakdown, savings suggestions and feasibility warnings.
- **7.0 Answer Travis:** Travis, the trip assistant, suggests where to go. The question goes to the AI provider and the answer comes back to the traveller. Nothing is saved.
- **8.0 Propose Trip Change:** when the traveller asks for a change to a trip, the AI provider reads the request and Google Places is searched for real places where one is needed. The result is a proposal and nothing is changed. If the traveller applies it, the change is saved through 4.0 Manage Trip.

**D1 Trips:** one Firestore document per trip, readable and writable only by its owner (enforced by Firestore security rules).

A Google Places key is required: without it a trip cannot be built and place search says it is not available. An AI key (Groq or Gemini) is optional: without it the fallback planner makes the city split, and Travis and the trip agent say they are unavailable.

![DFD Level 1](diagrams/dfd1.png)

## Architecture

![Architecture](diagrams/arch.png)

## ER Diagram

The ER diagram is on its own page, [Data Model](data-model.md). It has the entities, relationships and attributes, and a note on how a trip is stored in Firestore.

## Use Case Diagram

The use case diagram is on its own page, [Use Cases](use-cases.md). It has the actors, the relationships between use cases and a description of each use case in the course template.

## Activity Diagram

The activity diagram of the Create a trip use case is on its own page, [Activity Diagram](activity-diagram.md). It shows the steps from the wizard to the saved trip, including the AI retry, the fallback planner and the error shown when the places cannot be found, with swimlanes for the traveller, TripEase, the AI provider, the places provider and Cloud Firestore.
