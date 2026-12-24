# Portfolio walkthrough

## Project summary

Marketing AI Executive is a local Node.js workspace for campaign planning, content calendars, lead management and performance reporting. It supports local templates and optional OpenAI generation.

## Three-minute demo

1. Start the app with `npm start` and open the local address. Select local templates for a demo without an API key.
2. Create a campaign for a fictional business. Review the suggested keywords and channel drafts, then edit captions and add dates.
3. Open the content calendar to show saved dates. Campaign and post statuses track the review process.
4. Add a consenting fictional lead, update its pipeline stage, then draft and approve a follow-up. Show the copy action.
5. Enter sample performance results and explain CTR and ROAS. Export a CSV from the performance view.
6. Close with the next improvement you would prioritize, such as integrating a consent-aware CRM with authentication and audit logs.

## Explain the design

- The browser calls a local API. The API keeps credentials on the server.
- Local templates support campaign creation without an API key.
- Calendar dates and publishing statuses are tracking fields. Social publishing and email sending remain manual.
- Model output is parsed and checked before saving. A failed request displays an error.
- Lead status transitions from new to drafted to approved. Duplicate email and missing consent are rejected.
- The local JSON store is suitable for a single-user demo. A multi-user deployment would need a database, authentication and concurrency controls across processes.

## Resume entry

**Marketing AI Executive | Node.js, JavaScript, OpenAI API**

Built a local campaign planning and lead follow-up application with optional AI generation, input validation, persistent campaign history and a human approval workflow. Added automated tests for campaign generation and lead status transitions.

Use this description after you have run and understood the project. Avoid claiming real client results or ad performance without evidence.
