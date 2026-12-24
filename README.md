# Story Assistance for SillyTavern 1.20.1
Read-only, on-demand Story Assistant and Suggested Responses, using the dedicated subscription-only connection profile from the existing story-state extension. The two dialogs independently default to GLM-5.4, with DeepSeek V4.1 Flash available through a session-only selector.
- Story Assistant searches accepted transcript rows and reads only bound canon, memories with explicit provenance limits, and exact-scope calendar/thread state. It cites bounded evidence and cannot write to story state.
- Suggestions use only accepted recent scene evidence and the bound persona; exactly four validated choices, with explicit draft replacement and no auto-submission.
- No background requests, no automatic retry, no Narrator model or setting changes, no chat/lore/metadata saves, and no conversation persistence. Results are invalidated when the current accepted timeline changes.
- Story Assistant appears in the native wand menu; Suggested Responses is adjacent to the composer. Optional unified toolbar v0.1.7 routes both under Tools.
- Native 1.20.1 actions and connection profile service; no external dependencies or uploaded user story data.
- v0.1.2 was hosted QA-only. v0.1.3 enables exact configured playthrough scopes after disposable testing.
