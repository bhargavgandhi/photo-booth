# Photo Booth: Phase 1 Plan

**Event:** Christmas Party 2026, HARIPRABODHAM PARIVAR CLIFTON-PASSAIC, evening of Dec 26, 2026.

**Goal:** Guests scan a poster, take a photo on their own phone, add a postcard frame, and save it.

## Guest flow

1. Scan the QR poster. A web page opens.
2. Take a photo (front or back camera), or upload one.
3. See 3 random frames. Tap "All" to see the rest.
4. Save or share the finished 4x6 postcard (1200 x 1800 px).

## Rules

- No server code. Photos stay on the phone unless the guest shares them.
- No names, emails, codes, or accounts.
- Plain HTML, CSS, and JavaScript. No build step.
- Every frame shows the event name, group name, and date.

## When things go wrong

| Problem | What the guest gets |
|---|---|
| Camera blocked or missing | A clear message and the upload button |
| Page opened inside another app | A tip to open it in Safari or Chrome |
| Save or share does not work | The picture, with "press and hold to save" |
| Photo deleted later | It is gone. Accepted for phase 1. |

## Schedule

| Day | Work |
|---|---|
| Dec 23 | Build with 6 code-drawn frames. First phone try. |
| Dec 24 | Custom art due by evening (optional). Put page online. Print poster. |
| Dec 25 | Test on a real iPhone and Android. Bug fixes only. |
| Dec 26 | Test at the venue in the daytime. No new changes. |

## Custom art

PNG, 1200 x 1800 px, with a see-through hole for the photo.

## Phase 2 (later, not built now)

Shared booth tablet, photo server, QR link plus 8-character code, limit on wrong tries, and a photo delete rule.
