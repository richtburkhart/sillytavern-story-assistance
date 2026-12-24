# Story Assistance UI — disposable QA candidate
This is a code-only candidate for native SillyTavern 1.20.1. It does not include private story data, credentials, or artwork. It purposely uses no upstream Choices! code and does not install that extension. Source review showed upstream auto-submits, writes chat metadata and automatically generates using the regular context. Directly installing it would violate the target behavior.

## Candidate gate and integration
* **QA_ONLY = true** in `ui.js`: native actions are only visible on an expressly disposable QA card, with a matching exact server-backed stage scope and an explicitly configured independent profile. Do not set false until hosted disposable acceptance passes and release is authorized. The final release must retain exact scope and dedicated subscription-only profile requirements. No request falls back to the active narrator.
* Install files in the same extension path: `manifest.json`, `index.js`, `ui.js`, `retrieval.js`, `style.css`.
* Suggestions uses the native ST 1.20.1 `actions.register` input placement, adjacent to the composer. Story Assistant registers a native wand menu entry. No extra row or fifth toolbar control is created.
* `toolbar-integration.patch` is an optional **two-line** source change against `unified-toolbar-016.mjs` in the existing unified toolbar. It routes the existing native action into Tools when a visible source is registered, and hides the legacy launcher through the unified toolbar's own existing source mechanism. Existing four controls, badges, and handlers remain intact. The candidate works without that patch via the native wand entry. The hidden QAction does not add a production Tools menu entry.
* Native 1.20.1 `actions.register` produces a `div[data-action-id]` and dispatches click through the native handler. UI adds ARIA/button roles and tabindex and leaves native action handling in place.

## Behavior
No automatic requests, persistent storage, story edits, chat saves, or narrator/profile changes. Close/reload/change timeline discards in-flight results. A same-revision reopened panel retains only in-memory side conversation; accepted story mutations reset it. Source citations are plainly rendered and unsupported cite IDs flagged; expandable context sources include bounded excerpts. A suggested response is strictly a JSON array of four distinct strings, validated before display. Choosing one fills the existing composer and emits its normal input event. It does not click Send, submit a form, execute slash commands or alter the chat. An existing unsent draft requires explicit replacement or is kept.

## Verification
Run `node synthetic-ui.test.mjs` for local synthetic fixtures. Covers both 390 and 1280 viewport states; no writes or submits; explicit draft replacement; follow-up history passed to retrieval; citation warnings and inert text; swipe/edit invalidation and race; stale responses; malformed output; exact QA-only gate. Static CSS checks test 44px touch targets, safe-area and viewport rules.

`node ui.test.mjs` is provided for real local headless Chromium layout/interaction, 390x844 and 1280x800. This environment lacks the Chromium executable under /usr/lib/chromium despite a wrapper at /usr/bin/chromium, so this visual browser suite was not verified here. A physical iPhone was not tested. Test on hosted disposable QA and re-check browser layout, source excerpts, input and non-submission, profile consumption, and unmodified story/metadata export before releasing.

References (official source): ST 1.20.1 public/scripts/actions.js, public/scripts/st-context.js, public/scripts/extensions/shared.js. No external fonts or third-party rendering libraries.
