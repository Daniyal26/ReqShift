# How ReqShift handles your documents

This is the policy of the hosted ReqShift pilot. Every statement below describes what
the software does today. The website's Security page quotes it.

## Where your document goes

1. **Your browser to the ReqShift server.** The PDF is sent over HTTPS to the ReqShift
   server, which runs in the European Union.
2. **The ReqShift server to the AI model.** The text of the document is sent to
   Anthropic's API (Claude) to draft the list of parts and how they depend on each
   other. Anthropic does not use data sent through its commercial API to train its
   models.
3. **Everything after that runs on the ReqShift server.** The gap report, the solver,
   the clarification letter and every download are computed there. No other service
   sees the document.

## What is stored, and for how long

| What | Why | Deleted |
| -- | -- | -- |
| The uploaded PDF | To hand it back with the gaps highlighted | After 30 days, or at once with "Delete now" |
| The analysis (text, gaps, model) | So you can reopen the report | After 30 days, or at once with "Delete now" |
| Your browser's local copy of your edits | So a reload keeps your work | When you clear your browser data |

"Delete now" removes the analysis, its uploaded PDF and anything built from them.

## Who can see an analysis

* Each pilot customer has an access code. An analysis belongs to the code that started
  it. Any other code, or no code, gets "not found" for it.
* ReqShift's operators can see which analyses exist and what they cost to run, to keep
  the service working. They do not read your documents unless you ask for support.

## If you cannot upload at all

On-premise installation, where the whole tool runs inside your network and only the AI
call leaves it, is available on request.

## Settings (for the operator)

| Setting | Meaning | Default |
| -- | -- | -- |
| `REQSHIFT_ACCESS_CODES` | Comma-separated pilot access codes. Turns on per-customer separation and automatic deletion. | not set (local use) |
| `REQSHIFT_RETENTION_DAYS` | Days before analyses and uploads are deleted | 30 |
| `REQSHIFT_DATA_DIR` | Where analyses and uploads are stored | the program folder |
| `REQSHIFT_JOB_BUDGET_USD` | Most one analysis may spend on AI calls | 10 |
| `REQSHIFT_ADMIN_TOKEN` | Enables `/api/admin/costs` for the operator | not set |
