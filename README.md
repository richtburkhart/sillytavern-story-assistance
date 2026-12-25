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
