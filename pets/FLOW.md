# Companion flow

How a member meets, hatches and keeps a pet companion. Status: **agreed 2026-10-01, built in mock mode**: try it in `pets/sandbox.html`. Rules live in `helpers/pet-api-mock.js`, with tests in `tests/pet-api-mock.test.mjs`.

## Rules

- **One active companion:** an egg or a pet. Only the active one makes progress: an egg ticks off hatch actions and can hatch only while active, and a pet earns minigame XP only while active.
- **Overlay:** the active companion sits in a corner of every page. Hiding the overlay doesn't change what's active; progress then shows only in the Collection.
- **Where settings live:** Collection → Companion settings. That covers the corner, show or hide the overlay, the active companion, and "Always make new companions active".
- **"Always make new companions active":** off by default. When it's on, a new egg becomes active without asking. When it's off, every new egg prompts. The prompt has a checkbox that turns the setting on.
- **Size:** fixed by the site, not a member setting. Smaller on phones.

## 1. Buy an egg

Shop → Redeem → confirm the spend → unlock celebration (the site-standard flow for any Shop item).

- **No active companion yet:** the egg becomes active by itself.
- **Already has one, setting off:** the celebration asks "Make the Curious Egg your active companion?" with Yes and Not now. Small print: *Only your active companion can hatch or earn XP.* Plus the "Always make new companions active" checkbox.
- **Already has one, setting on:** the egg becomes active with no prompt. The celebration says so.

## 2. First-time setup

Shown once, after the celebration for a member's first egg.

- A corner dropdown moves the egg live as it changes.
- Text: *You can change this any time in Collection → Companion settings: move your companion, switch which one is active, or hide it. A hidden companion stays active, and its progress shows in your Collection.*
- One button: Done.

## 3. Egg in the corner

- **Idle:** one wobble at a random interval of 12–20 seconds.
- **Hover:** a wobble, nothing else.
- **Click (or tap):** a wobble, and the progress panel opens: the hatch checklist with "n / total". Another click, or a click anywhere else, closes it.
- **Check-off:** a wobble and a floating "n / total" each time an action is ticked off.

## 4. Ready to hatch

- When the last action is done, a "!" alert badge pops onto the egg. Idle wobbles carry on, and nothing hatches by itself.
- Clicking the egg opens the panel with a **Hatch** button instead of the checklist, so hatching happens only when the member chooses to be there for it.

## 5. Hatch

1. A dimmed backdrop appears and the egg moves from its corner to the center of the screen.
2. Two wobbles, then a crack draws across the shell.
3. A white flash covers the egg. As it fades, the monster is there in the egg's place.
4. Congratulations popup: *"Baby has been added to your collection. Baby is now your active companion."* The only button is Nice!.
    - Only the active egg can hatch, so the new pet simply takes over its active slot. There's no prompt.
5. The backdrop closes and the overlay shows the new pet.

## 6. Pet in the corner

- No animation art for now. The idle is a gentle rock: a small tilt clockwise, then counter-clockwise, every 12–20 seconds.
- Hover rocks it, nothing else. A click rocks it and opens its panel: nickname, level with an XP bar, and a link to the Collection.
- Hovering any XP bar (in the corner, the panel or the Collection) grows it slightly and shows the fraction across it, such as "65 / 100 XP", in light bold text. At the hidden cap it shows total XP instead.
- Minigame XP floats "+13 XP", or "Level 2!" on a level-up.

## Decisions

- **2026-10-01:** One "Always make new companions active" setting. It skips the activate prompt, which otherwise appears for every new egg.
- **2026-10-01:** A hatched pet always takes over the egg's active slot. Hatching never prompts.
- **2026-10-01:** Overlay size isn't a member setting for now.
- **2026-10-02:** Panels open on click only, and hover just wobbles or rocks. A hover-opened panel closed as the mouse moved to its Hatch button, and a quieter hover looks better.
