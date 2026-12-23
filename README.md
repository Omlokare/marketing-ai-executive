# Marketing AI Executive

A local portfolio project for a fresher digital marketing and AI automation interview. It turns a campaign brief into suggested keywords, social posts and a workflow, and tracks consenting leads through draft and approval.

## Run it

Install Node.js 20.12 or newer. From this folder run:

```powershell
npm start
```

Open http://127.0.0.1:3030. No package installation or API key is needed for the local demo. Change the prefilled coffee campaign and select **Generate campaign**. Capture a fictional lead with consent, draft its follow-up and approve it. Campaigns and leads persist in `data/workspace.json`.

## Enable model generation

Copy `.env.example` to `.env` and set `OPENAI_API_KEY` to your own API key. Optionally change `OPENAI_MODEL` to a model your account can access. Restart the server. API usage may incur charges. Keep the key in the server-side file and never commit it. The UI displays the active generation mode.

The app uses the OpenAI Responses API with JSON output and validates the returned fields. See the [API guide](https://developers.openai.com/api/docs/guides/text). Live API access requires your own credentials and network access.

## What is automated

1. The server validates a brief and generates a campaign using local templates or the configured model.
2. It saves the campaign and displays drafts for Instagram, Facebook and LinkedIn.
3. A lead is recorded only when consent is supplied. Duplicate email addresses are rejected.
4. A follow-up template is drafted and a person approves it. The approved text can be copied for manual use.

Keywords are suggestions. The project does not retrieve search volume, publish posts, run ad campaigns or send email. The lead follow-up uses a local template. Review all generated content for accuracy and brand compliance.

## Architecture

```text
Browser forms → Node HTTP API → campaign engine → optional OpenAI API
                       ↓
               local JSON store
                       ↓
             lead draft → approval
```

The server binds to the loopback address. This is a single-user demonstration with no authentication or production-grade database. Use fictional lead data. Do not expose it publicly without adding access controls, appropriate data protection and operational monitoring.

## Verify

```powershell
npm test
```

Tests cover validation, demo generation, mocked model responses, failure handling and the local campaign and lead API. The tests use a temporary data directory and do not require a key.

## Present it

See [Portfolio walkthrough](PORTFOLIO.md) for a three-minute demonstration and resume wording. See [Interview preparation](INTERVIEW.md) for practice questions and a study plan.
