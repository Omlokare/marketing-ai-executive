# Portfolio walkthrough

## Project summary

Marketing AI Executive is a local Node.js application that helps a small business plan social content and organize consent-based lead follow-ups. It combines a campaign generator, persistent history and a human approval step.

## Three-minute demo

1. Start the app with `npm start` and open the local address. Explain whether it is in template demo mode or connected to your model account.
2. Use the prefilled Pune Brew Co. brief. Generate a campaign and point out the audience, goal, suggested keywords and three channel drafts.
3. Capture a fictional inquiry, then select **Draft follow-up** and **Approve draft**. Show the copy action. Explain that sending remains manual.
4. Open a saved campaign from history. Explain how the server validates inputs and stores records locally.
5. Close with the next improvement you would prioritize, such as integrating a consent-aware CRM with authentication and audit logs.

## Explain the design

- The browser calls a local API. The API keeps credentials on the server.
- The engine has a deterministic demo mode so the project can be demonstrated without a paid API.
- Model output is parsed and checked before saving. A failed request displays an error.
- Lead status transitions from new to drafted to approved. Duplicate email and missing consent are rejected.
- The local JSON store is suitable for a single-user demo. A multi-user deployment would need a database, authentication and concurrency controls across processes.

## Resume entry

**Marketing AI Executive | Node.js, JavaScript, OpenAI API**

Built a local campaign planning and lead follow-up application with optional AI generation, input validation, persistent campaign history and a human approval workflow. Added automated tests for campaign generation and lead status transitions.

Use this description after you have run and understood the project. Avoid claiming real client results or ad performance without evidence.
