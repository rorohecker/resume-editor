# AI Feature Guides

Researched against official provider documentation on 2026-12-04.

This is the human-readable companion to `src/utils/aiGuides.ts`. Every BYOK
prompt builder should call `buildFeaturePrompt(...)` so Claude, OpenAI, and
Gemini receive the same universal rules plus feature-specific steps.

## Provider Research Baseline

| Provider | App default | Why | API notes |
| --- | --- | --- | --- |
| Claude | `claude-haiku-5-5` | Fast, low-cost default for resume edits. `claude-sonnet-5-5`, `claude-opus-5-5`, `claude-fable-5-2`, and custom IDs remain available. | Current Claude 5.x models use adaptive thinking; Claude 4.7+ rejects non-default `temperature`, `top_p`, and `top_k`, so the app omits those parameters. Structured ops use `output_config.format` JSON schemas. |
| OpenAI | `gpt-6-luna` | Cost-sensitive default for high-volume BYOK calls. `gpt-6.1-terra`, `gpt-6.2-sol`, and `gpt-6.2-astra` remain available. | Uses the Responses API. Reasoning effort is `none` on Luna/Terra and `low` on Sol/Astra (which reject `none`). Structured outputs use `text.format` with `json_schema`. |
| Gemini | `gemini-4-hydrogen` | Current Gemini 4 efficiency default. `gemini-4-neon`, `gemini-4-carbon`, `gemini-3.8-flash`, and `gemini-3.5-flash-lite` remain available. | Uses `generateContent`. JSON output via `generationConfig.responseMimeType` plus `responseJsonSchema`. |

Official docs:

- OpenAI models: https://platform.openai.com/docs/models
- OpenAI structured outputs: https://platform.openai.com/docs/guides/structured-outputs
- Claude models: https://docs.anthropic.com/en/docs/about-claude/models/overview
- Claude Messages API: https://docs.anthropic.com/en/api/prompt-validation
- Claude structured outputs: https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Gemini models: https://ai.google.dev/gemini-api/docs/models
- Gemini structured outputs: https://ai.google.dev/gemini-api/docs/structured-output

## Universal Rules

All model prompts must include these rules:

1. Truth only: never invent employers, schools, titles, dates, tools, metrics,
   or outcomes.
2. Use exact inventory IDs when IDs are required.
3. Prefer concise ATS-friendly wording in XYZ form: strong action verb +
   task/project + result/impact when possible.
4. If JSON is requested, return only valid JSON: no markdown fences, preamble,
   or trailing commentary.
5. If a step cannot be completed honestly, omit that item instead of
   fabricating.
6. Keep results short and decisive so smaller, faster models can comply.

## Writing Style (The Sanitizer)

All features that draft or rewrite prose also receive resume-adapted Sanitizer
rules from `RESUME_WRITING_RULES` in `src/utils/aiGuides.ts`. The full research
guide and revision method live in [THE_SANITIZER.md](./THE_SANITIZER.md).

In short: lead with information; name actors and mechanisms; prefer weighted
details over inflated vocabulary; cut stock phrases and corporate filler; match
certainty to evidence; no em dashes or unearned slogans; never invent facts or
fake imperfections to sound human.

### Bullet writing (XYZ + verb bank)

When drafting or rewriting bullets, models also receive:

1. **XYZ method:** action verb + task/project + result/impact.
2. **Action verb bank:** prefer openers from `ACTION_VERBS` in `aiAssist.ts`
   (same bank as the AI drawer Verbs tab), injected into `RESUME_WRITING_RULES`.
3. **Quantify truthfully:** use %, $, users, time, or volume only when present
   in the source bullet, resume context, or user clarifications — never invent
   metrics.
4. **Skill through work:** prefer wording that demonstrates a skill, tool, or
   domain via what was done — not generic soft-skill fluff.

Local bullet rewrite (`rewriteBullet` in `aiAssist.ts`) opens with bank verbs
and preserves source facts without inventing metric padding.

## Chat subscriptions (Free / Pro / Plus) without API credits

Claude Pro and ChatGPT Plus are **chat** plans. They do not unlock the
provider API for third-party apps. Anthropic forbids Claude.ai OAuth in other
apps; OpenAI’s “Sign in with ChatGPT” plan-sharing is partner-only and needs a
backend, so this static app cannot offer it.

Instead, the AI drawer’s **Chat in browser** control copies the same feature
prompt to the clipboard, opens Claude.ai / ChatGPT / Gemini, and accepts a
paste-back reply. That path works with free and paid chat plans and never
asks for chat credentials.

## Provider Implementation Rules

1. Keep BYOK keys client-owned. The browser sends keys directly or through the
   same-origin `/byok/*` CORS proxy; the app never stores a developer key.
2. Use provider-native structured output when safe:
   - OpenAI: `text.format` with `json_schema` for GPT-4o / GPT-5 / GPT-6 families.
   - Claude: `output_config.format` with `json_schema` for Claude 4.5+.
   - Gemini: `generationConfig.responseMimeType` and `responseJsonSchema`.
   - Freeform agent + Organize send `AGENT_PLAN_SCHEMA` so ops come back as
     structured JSON instead of freeform fences.
3. Keep plain-text prompts for features that intentionally return prose.
4. Always keep local fallbacks for non-network features.
5. Keep parser/validator guardrails even when schema mode is enabled.
   Provider schemas reduce malformed output; they do not replace app-side
   truthfulness and ID checks.

## Feature Inventory

| Feature | UI entry | Code entry | Output type | Reliability guardrails |
| --- | --- | --- | --- | --- |
| Generate variant - company research | Generate variant for role | `researchCompanyAndRole` | JSON research brief (company/role overview, hiring signals, culture/review themes, tailoring notes, sources) | Public Wikipedia + DuckDuckGo Instant Answer snippets, AI synthesis when keyed, local fallback from JD, no invented Glassdoor quotes. |
| Generate variant - role plan | Generate variant for role | `planVariantForRole` | JSON plan (role, key factors, highlight/reframe/rewrite/deprioritize, optional clarifyingQuestions) | Provider JSON schema, local plan fallback, full bullet inventory + research context, may pause for user answers before scoring + rewrite. |
| Generate variant - AI scoring | Generate variant for role | `scoreBlocksWithAi` | JSON object/array of Experience, Skills, Projects, and Leadership entry/bullet scores | Provider JSON schema, chunked inventories, semantic marker fallback, ID validation, duplicate-bullet pressure, clustered-score calibration, page-fill packing around fixed Education, plan-aware scoring (uses clarifications + research when present). |
| Generate variant - keyword rewrite | Generate variant for role | `rewriteVariantBulletsWithAi` | JSON rewrites with whyUseful / reframeAngle | Provider JSON schema, known bullet IDs only, full-bullet context for inference, unchanged text ignored, duplicate rewrite avoidance, rewrite review before create, plan + research-aware reframes (uses clarifications when present). |
| Generate variant - visibility | Generate variant preview | `isManualVisibilitySection` + eye toggles | Manual entry show/hide for Skills / Additional Information / custom | Overrides packing for those sections before create; Education stays pinned. Editor left panel also has eye toggles on skill categories. |
| Tailor to job | Tailor modal | `generateTailoring` | JSON outcome | Provider JSON schema, max 10 rewrites, fake-skill filtering, duplicate/unchanged rewrite removal, summary/cover length caps. |
| Bullet rewrite | AI drawer, Bulk edit | `promptForRewrite` | 3 plain text lines | Shared guide prompt, local rewrite fallback, UI keeps first 3 clean options. |
| Summary | AI drawer | `promptForSummary` | Plain text | Shared guide prompt, local summary fallback, insert via `upsertSummarySection`. |
| Cover letter | Cover letter modal | `promptForCoverLetter` | Plain text | Shared guide prompt, local cover-letter fallback, editable TipTap draft, TXT/DOCX/PDF export. |
| ATS keywords | AI drawer | `promptForAtsKeywords` | Plain pipe-delimited lines | Shared guide prompt plus local `scanAtsKeywords` output while typing. |
| Organize/consolidate | AI drawer | `promptForReorganize` | JSON ops plan | Shared guide prompt, ops parser normalization, known IDs only, preview before apply. |
| Freeform agent | AI drawer | `promptForAgentControl` | JSON ops plan | Same structured ops pipeline as Organize; honors standing instructions. |
| Import enrichment | Import modal | `enrichWithBYOK` | Corrected resume JSON | Shared guide prompt, ID-preserving merge, schema normalization, bullet wording preserved. |
| Test connection | AI settings | `testAiConnection` | `OK` | Shared guide prompt, larger output budget for reasoning models. |
| XYZ bullet quality | AI drawer, health score | `analyzeBullets` | Local analysis | No API; checks action verb, metric, length. |
| Weak language | AI drawer, Bulk edit | `detectWeakLanguage` | Local hits | No API; hits include exact `bulletId` for safe bulk fixes. |
| Spell & Grammar | AI drawer | `checkGrammar` / `checkLocalSpelling` / `collectGrammarSnippets` | Local spelling + LanguageTool over titles/skills/bullets; jump-to-edit + category filters | No BYOK key; applies only suggestions user chooses manually. Offline local spelling still works. |
| Local keyword match | Tailor modal | `matchKeywords` | Local score | No API; gives instant missing/covered keyword signal. |
| Health score | Tips panel | `healthScore` helpers | Local score | No API; aggregates bullet quality and weak-language checks. |

## Per-Feature Process

### Generate Variant - AI Scoring

User steps:

1. Start from a master resume with extra relevant detail.
2. Open Generate variant for role.
3. Paste a full job description. This is required for AI and local scoring.
4. Keep target pages tight, usually 1 page.
5. Run generation. AI researches the company/role from the JD plus public web
   snippets, then builds a target-role plan from the full bullet inventory. If
   it has a reframe idea that needs a metric/scope/outcome missing from the
   resume, it asks clarifying questions — answer or skip, then scoring (and
   optional rewrite) continue with those details. Review research, plan, and
   preview before creating. Creating the variant opens it immediately.
6. Education stays fixed at the top of the generated variant.
7. Use eye toggles on Skills / Additional Information (editor + variant preview)
   to show or hide categories.
8. If the master resume has enough relevant detail, expect the preview to use
   enough selected Experience, Skills, Projects, and Leadership content to fill
   at least one page instead of stopping early. Page-usage % should not
   systematically overstate occupancy.

Model steps:

1. Use company/role research + must-have job skills, tools, domain, seniority,
   and impact themes.
2. Score only Experience, Skills, Projects, and Leadership entries/bullets on a
   harsh 0-10 scale.
3. Force score spread: many bullets should be low relevance; only direct
   evidence gets 8-10.
4. Do not score or rewrite Education, classes/coursework, summaries, awards,
   certifications, publications, research, or custom sections.
5. Score repeated bullets inside the same entry lower so duplicate claims do
   not crowd out distinct evidence.
6. Return exact IDs only.

Root cause fixed in 0.2.50:

1. Gemini schema mode was using snake_case fields that are not the documented
   REST request shape, so Gemini could return normal prose instead of enforced
   JSON.
2. Large resumes were scored in one giant response. A long score array can be
   truncated or wrapped, which creates malformed JSON even when the model
   understood the task.
3. The old path treated two malformed provider replies as a feature failure
   instead of falling back to a stronger local semantic scorer.

App steps:

1. Parse JSON from either a raw score array or `{ "scores": [...] }`.
2. Drop unknown IDs and unusable scores.
3. Score inventories in chunks of roughly 32 rows so the provider returns small,
   parseable JSON.
4. Send the job's local semantic markers alongside each chunk so small models
   have a compact guide to role intent.
5. Keep Education visible and pinned before generator-reworkable sections.
6. Fill skipped or malformed chunks with the local semantic marker/vector model.
7. Fuse provider scores with semantic scores so over-broad LLM answers are
   corrected by deterministic role similarity.
8. Calibrate clustered or over-generous scores.
9. Bypass the AI response cache for scoring so one malformed response cannot
   poison future attempts.
10. Retry once with a compact JSON-only prompt if the first response is
   malformed or wrapped in prose.
11. Repair common malformed payloads before giving up: fenced blocks, smart
   quotes, trailing commas, truncated braces/brackets, and score objects
   recovered from surrounding prose.
12. Pack with page-fill intent: start from fixed Education/non-generator
   visibility, then add relevant Experience, Skills, Projects, and Leadership
   blocks up to the target page limit when enough content exists.
13. Keep Education section order first and preserve Education entries,
   coursework/classes, and wording.
14. Reorder entries and bullets only inside Experience, Skills, Projects, and
   Leadership.
15. Hide lower-priority duplicate bullets within the same allowed entry.

Acceptance checks:

1. A job description is required.
2. Preview hides unrelated bullets.
3. No experience entry appears as an empty shell.
4. One role cannot swallow the whole page.
5. Relevant variants fill at least one page when enough resume detail exists.
6. Education appears first and is not rewritten, reordered, or class-filtered by
   Generate Variant.
7. Bullets from the same entry do not repeat the same task, tool, metric, or
   outcome.

### Generate Variant - Keyword Rewrite

User steps:

1. Run scoring first.
2. Enable keyword rewrite only when a BYOK key is configured.
3. Review each rewrite before creating the variant.

Model steps:

1. Consider only kept bullet IDs.
2. Rewrite only when an honest keyword-aware improvement exists.
3. Preserve facts and approximate length; use XYZ form (verb-bank action verb +
   task/project + result/impact). Quantify only from source/clarifications;
   imply skill/tool through the work.
4. Only rewrite Experience, Projects, and Leadership bullets.
5. Do not create two bullets in the same entry that say the same thing. Keep
   the stronger distinct claim and skip the weaker duplicate.
6. Never rewrite Education, coursework/classes, awards, certifications,
   publications, summaries, research, or custom sections.

App steps:

1. Parse JSON from either a raw array or `{ "rewrites": [...] }`.
2. Drop unknown bullet IDs.
3. Drop unchanged rewrites.
4. Default-select rewrites for review, not blind application.

### Tailor To Job

User steps:

1. Open Tailor.
2. Paste the full job description.
3. Review keyword match, bullet rewrites, summary, and cover letter.
4. Apply rewrites individually or apply all after review.

Model steps:

1. Match job requirements to existing resume evidence only.
2. Return at most 10 bullet rewrites in XYZ form (verb-bank opener preferred;
   quantify only from evidence; imply skill/tool through the work).
3. Use exact bullet IDs.
4. Choose skills only from existing skill inventory.
5. Write a 2-sentence summary and short cover letter.

App steps:

1. Send provider JSON schema where supported.
2. Filter skills against resume skills/text.
3. Drop unknown, duplicate, or unchanged rewrites.
4. Trim bullet, summary, and cover-letter length.

### Bullet Rewrite

User steps:

1. Pick a bullet.
2. Add optional instruction.
3. Generate BYOK options or use local options.
4. Click the chosen rewrite to apply.

Model steps:

1. Return exactly three alternatives, one per line.
2. Keep each truthful and concise in XYZ form (verb-bank action verb +
   task/project + result/impact). Quantify only from the source; imply
   skill/tool through the work.
3. Avoid numbering, bullets, or commentary.

### Summary

User steps:

1. Open AI drawer Summary.
2. Generate BYOK summary or use local summary.
3. Add to resume or copy.

Model steps:

1. Use only roles, skills, and wins present in the resume.
2. Return exactly two sentences.

### Cover Letter

User steps:

1. Open Cover letter.
2. Paste optional job description.
3. Generate with BYOK or local fallback.
4. Edit and export.

Model steps:

1. Draft 120-180 words.
2. Use resume evidence only.
3. Return the letter body without extra commentary.

### ATS Keywords

User steps:

1. Paste a job description in the AI drawer Keywords tab.
2. Review local keyword hits immediately.
3. Generate BYOK keyword lines when desired.

Model steps:

1. Extract 15-20 high-signal job terms.
2. Mark each Found or Missing.
3. Suggest a section for missing terms.

### Organize / Consolidate

User steps:

1. Add optional instruction.
2. Generate a plan.
3. Review the plan before applying.

Model steps:

1. Operate through JSON ops only.
2. Prefer consolidation over deleting unique evidence.
3. When rewriting bullets, use XYZ form, verb-bank openers, truthful
   quantification, and skill-through-work wording.
4. Use catalog IDs only.

### Freeform Agent

User steps:

1. Write a focused instruction.
2. Review generated ops.
3. Apply only when the plan looks right.

Model steps:

1. Plan the smallest truthful set of ops.
2. When writing or rewriting bullets, use XYZ form, verb-bank openers,
   truthful quantification, and skill-through-work wording.
3. Use only allowed ops and catalog IDs.
4. Never invent new resume facts.

### Import Enrichment

User steps:

1. Import a PDF/DOCX/image/text resume.
2. Opt in to AI enrichment only if a BYOK key is configured.
3. Review the import preview before accepting.

Model steps:

1. Compare raw text to preliminary parse.
2. Fix structure, dates, contact fields, and entry grouping.
3. Preserve original bullet text exactly.

### Local-Only Checks

These never require a BYOK key:

1. XYZ quality: checks action verb, metric, and length.
2. Weak language: flags common weak phrases and replacement options.
3. Spell & Grammar: local spelling + LanguageTool across titles, skills, and bullets; Jump opens the matching sidebar field.
4. Local keyword match: compares job terms against resume text.
5. Health score: aggregates quality signals for tips.

## QA Checklist

Run this after any AI prompt, provider, or parser change:

1. `npm test`
2. `npm run typecheck`
3. `npm run build`
4. Test Settings -> Test connection for each configured provider.
5. Test Generate variant with a specific job description and confirm the
   preview hides unrelated details.
6. Test Tailor with the same job description and confirm rewrites are selective.
7. Test AI drawer Rewrite, Summary, ATS Keywords, Organize, and Agent.
8. Test Cover letter with and without a job description.
9. Test Import enrichment on a simple pasted resume.
10. Confirm static OpenAI/Gemini builds document the `/byok` proxy requirement.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Variant keeps almost everything | Model returned clustered/high scores, or old build | Update and rerun; score calibration and strict packing should now cull aggressively. |
| AI scoring falls back to local | Key, CORS, unavailable model, or provider outage | Test connection, use built-in model IDs, and run `npm run dev` for OpenAI/Gemini. Malformed JSON now falls back inside scoring through semantic markers. |
| Claude returns 400 on generation | Unsupported request parameter on newer Claude model | Do not send temperature/top_p/top_k; app now omits Claude temperature. |
| Empty provider reply | Output budget too low or reasoning consumed visible tokens | Retry with Haiku/Luna/Hydrogen or increase token budget for that feature. |
| OpenAI quota error | API credits missing; ChatGPT Plus is separate | Add API credits in OpenAI platform billing. |
| Browser Failed to fetch | Static build CORS for OpenAI/Gemini | Use `npm run dev`, or deploy with `VITE_BYOK_PROXY=1` and a `/byok` reverse proxy. |
| Tailor suggests unsupported skills | Model drift | App filters the list; add the skill to resume content/tags if it is real. |

## Maintenance Checklist

1. Update `src/utils/aiGuides.ts` first.
2. Keep this document synchronized with guide behavior.
3. Confirm every BYOK prompt builder calls `buildFeaturePrompt(...)`.
4. Use provider structured output only where the schema is simple enough to
   validate safely across providers.
5. Add or update focused tests for parsing, scoring, or apply-operation changes.
6. Run the full QA checklist before release.
