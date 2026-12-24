# Marketing AI Executive

A local marketing workspace for campaign planning, content calendars, lead management and performance reporting.

## Start

Install Node.js 20.12 or newer. From the project folder run

```powershell
npm start
```

Open http://127.0.0.1:3030. If an older version is running, stop it with Ctrl+C and start it again.

## Campaigns

Select **New campaign**, enter the brand, offer, audience and goal, then choose a generation method. Local templates work without an API key. OpenAI live generation requires a valid key configured in the server environment.

Edit captions, add posts, set dates and track draft, scheduled or published status. The content calendar displays saved dates. Scheduling and publishing statuses are tracking fields. The app does not publish to social platforms.

## Leads and performance

Capture consenting leads, maintain pipeline stages and notes, and draft and approve follow-ups for manual sending. Enter channel results to calculate click-through rate and return on ad spend. Export campaign summaries and performance records as CSV.

## Storage

Workspace records are stored in `data/workspace.json`. The app runs on the local computer and has no user login. Use fictional contact details for demonstrations.

## Optional live generation

Set `OPENAI_API_KEY` in the server environment or in a local `.env` file. The example file lists the available settings. Restart the server after changing them. API usage may incur charges. Keep secrets out of Git and shared files.
