# Raccoon Chalet visual system

The site feels like a cinematic mountain journal: landscape photography carries the arrival, warm editorial type carries the story, and dark evergreen surfaces create quiet pauses between warmer rooms. Motion follows a single arc from arrival through the retreat rituals to booking. The interface stays restrained so the property can lead.

## Core materials

- Deep evergreen `#101d19` for immersion and nighttime sections.
- Warm paper `#f3eee5` and sand `#e3d8ca` for reading and practical details.
- Ember `#9c563e` for restrained wayfinding and active states.
- Instrument Serif for large, expressive lines; DM Sans for navigation, content, and controls. Both are self-hosted.
- Property photography stays recognizable. Image treatments are gentle and preserve the real setting.
- Place-specific SVG artwork gives open color fields a sense of the mountain: layered ridges, falling leaves, a chairlift, a snowboard, and quieter lake and trail contours. The drawings use the section's text color at low opacity and recede further on phones. Photo surfaces and dense reading areas stay clear.
- The supplied mountain-and-wordmark lockup anchors every header and footer. White sits over photography and evergreen; evergreen sits over the guest manual's paper hero. The mountain alone appears in browser icons and the Story cover.

## Composition

The first viewport is an asymmetric three-photo gallery showing the deck, great room, and hot tub. A compact paper band carries the offer, an immediate gallery action, and a date-checking path while leaving the photographs unobscured. The paper flows into the 30-photo gallery, with a faint mountain panorama behind its heading; twelve curated views show the home, deck, hot tub, sauna, bedrooms, theater, and kids' loft without asking visitors to scroll through prose first. Visitors can expand the gallery or open any image in a full-screen viewer. A large Stories section follows: the chalet's vertical tour is always available, selected Instagram Story exports can be added to its on-site viewer, and two official Reels load on request. Room breakdown, local context, and a practical calendar follow. Captions identify spaces without covering the photographs. Booking options for Airbnb and Vrbo remain available from the calendar and close.

One transparent masthead sits over the opening photography or dark hero on every page, so the place begins at the top of the screen. Its links and inline date action share one layout; a compact inset evergreen surface appears when scrolling. Navigation hover and current states change color without underlines. On the manual's split hero, the wordmark turns dark over paper. Small screens use the same photo-backed menu throughout the site, with the date action visible inside it.

## Motion

The deck has a slow GPU current and a localized pointer-responsive glass lens. Its shader crop aligns with the original photo, which remains visible if WebGL is unavailable. The full-screen gallery changes photos with a brief GPU wavefront transition, while the gallery grid keeps every room legible as an ordinary photograph. On phones, the gallery fills the screen, overlays its controls, and offers a full-photo fit option for inspecting the uncropped room. Arrow keys, buttons, and swipes all drive the same transition. Reduced-motion and data-saving visitors see still photography with immediate navigation. The hero loop pauses offscreen and is capped near 30 frames per second; the gallery canvas renders only during a photo change.

The direction draws on [Units](https://www.awwwards.com/sites/units) for making a residential gallery the homepage's central interaction, [Son Daven](https://www.awwwards.com/sites/son-daven) for a hospitality experience built around landscape imagery and WebGL, and [Springs](https://videinfra.com/work/springs/ajax) for a localized water-like effect connected to the place. The transfer is selective: the chalet's real rooms and views stay recognizable, and checking dates stays within one action from the hero.

## Interaction and accessibility

Controls are keyboard reachable, use visible focus rings, and keep native labels. Site headers consistently offer Photo gallery, Stories, Local guide, Guest manual, and Check dates. The mobile menu contains focus and makes the page inert while open. The photo and Story viewers use native dialogs with touch swipes, arrow-key navigation, Escape to close, a visible count, and focus return to their triggers. Instagram Reel iframes load only after a visitor chooses one to watch. The calendar offers large date targets, clear status states, and visible Airbnb and Vrbo paths. Airbnb links can carry selected dates; Vrbo links do not prefill dates. Availability is a guide because the booking platform confirms final dates and terms. Outbound links carry consistent source tags. Clarity loads asynchronously in the footer only after consent.

The guide and article hero photographs use a gentle WebGL current, with the original images as complete fallbacks. The effect pauses offscreen and is omitted for reduced motion and data saving preferences. Story sections reveal on scroll, while long generated titles wrap within their grids and mobile image captions sit below the photograph.

During December through February in Basye, sparse flakes drift across the site and gather in thin, uneven layers on selected photo, card, and header edges. Moving a mouse or pen along a snowy edge brushes it clear and scatters a few flakes; the layer slowly gathers again. The overlay never intercepts controls, hides behind open menus and viewers, and is omitted for reduced motion or data saving preferences.
