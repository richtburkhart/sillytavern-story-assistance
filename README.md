# Story Assistance for SillyTavern 1.20.1
Read-only, on-demand Story Assistant and Suggested Responses, using the dedicated subscription-only connection profile from the existing story-state extension. The two dialogs independently default to GLM-5.4, with DeepSeek V4.1 Flash available through a session-only selector.
- Story Assistant searches accepted transcript rows and reads only bound canon, memories with explicit provenance limits, and exact-scope calendar/thread state. It cites bounded evidence and cannot write to story state.
- Suggestions use only accepted recent scene evidence and the bound persona; exactly four validated choices, with explicit draft replacement and no auto-submission.
- No background requests, no automatic retry, no Narrator model or setting changes, no chat/lore/metadata saves, and no conversation persistence. Results are invalidated when the current accepted timeline changes.
- Story Assistant appears in the native wand menu; Suggested Responses is adjacent to the composer. Optional unified toolbar v0.1.7 routes both under Tools.
- Native 1.20.1 actions and connection profile service; no external dependencies or uploaded user story data.
- v0.1.2 was hosted QA-only. v0.1.3 enables exact configured playthrough scopes after disposable testing.

## 0.1.5 disposable QA candidate

Full accepted-transcript lexical search with rare-term ranking and exact recurring named-phrase links across distinct conversation clusters, direct message references, complete relevant messages and adjacent exchanges, and carry-forward citation anchors for a side conversation. Full enabled bound canon entries are preferred. The assistant uses a normal selective budget, expanding only for high-priority indivisible sources (hard bounded context); exceptionally large individual sources that cannot fit are explicitly labelled partial. Search further is a user-initiated question using the previous conversation and additional targeted evidence. No automatic model requests. The Suggestions path remains restricted to the immediate playable scene and persona; it selects complete recent rows where possible and labels an exceptional oversized latest passage. No transcript, lore, memory, state, settings or account writes.

0.1.6 enables the 0.1.5 retrieval logic after hosted disposable QA. Only the UI QA gate changed.

## 0.1.7 disposable QA candidate

Preserves the 0.1.5 complete-message, multi-exchange retrieval path. For history/accepted-transcript questions, character profiles and incidental body-only Lorebook hits are withheld unless explicitly requested or relevant prior canon citations; meaningful subject-matched lore remains available. Current calendar notices and generic due reminders are not automatically supplied to historical questions. Explicit canon/calendar questions retain full reference retrieval. The auxiliary connection now reports safe categories for timeline changes, context budget, profile restrictions, network/server failure, invalid JSON, rate limiting, timeout, rejected and empty responses; no raw error bodies or credentials are displayed. One user-initiated request only, no auto retry.

## 0.1.8 disposable QA candidate

Adds read-only academic timetable references from the existing server-backed stage v0.4.0 modules, only when the exact active playthrough opted in and its shared template and revision-anchored enrollment ledger validate. Current classes, timetable, and academic schedule queries select complete relevant individual/template references by A-* IDs; direct ID and contextual follow-up citations are supported. Historical course-selection questions remain grounded in complete accepted messages, not current enrollment as retroactive evidence. Existing calendar and thread retrieval continues if academic data is unavailable or invalid. Legacy timetable example clauses are adjusted in a cloned prompt reference only, never in the underlying shared canon. No timetable state is included in Suggested Responses. No new model requests, data writes, or raw error diagnostics.

## 0.1.10 disposable QA candidate

Historical retrieval now separates substantive questions from appended citation/output directives, uses bounded local exact named-phrase linking over multiple accepted exchanges, and prioritizes recurring player-mentioned subjects across up to three independent conversations before selecting neighboring replies. Ordinary searches cap at 12 full transcript sources, with up to 14 for strongly linked multi-exchange questions; complete messages remain subject to the existing bounded wire budget. No additional model calls. The assistant explicitly must not infer disagreement, refusal, or nonattendance from missing evidence or an earlier uncertainty. The 0.1.8 opt-in academic timetable references, timeline isolation, safe error categories, and on-demand suggestions are unchanged.

The production gate is enabled after the complete local regression passes, including multiple paraphrases and direct-reference searches. The already-hosted transport, timetable integration and suggestion path are unchanged.
