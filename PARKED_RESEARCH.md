# Forge × Anthropic: A PARKED.md Candidate Set

**Scope:** Parked research for evolving the *Forge methodology itself* — not an instance of the per-project PARKED.md holding-pen template that Forge generates inside a build.

**Prepared for:** Forge v1.7 (model-agnostic AI-assisted software methodology)
**Purpose:** Holding-pen candidates harvested from Anthropic's published technical work, for LATER triage. Nothing adopted now — collected and assessed only.

## Triage status — 2026-12-14 (updated for Forge v1.15)

Adopted since this file was prepared (v1.7-era); entries kept below as the research record:
- **A1/A2 — deterministic guardrail stack** → ADOPTED v1.8 (`FORGE_AUTONOMOUS_MODE.md`
  appendix: deny/ask baseline, PreToolUse hook as optional secondary, startup canary).
- **C1/C2 — headless mode + dev-ops automation** → ADOPTED v1.9 (`PROJECT_FORGE.md` Dev-ops
  section + Claude Code/GitHub appendix; GitHub Action studied and parked,
  agentic-Verifier-in-CI explicitly rejected).
- **B1 — tamper-resistant JSON acceptance ledger** → ADOPTED v1.10 (`ACCEPTANCE.json`,
  flip-only contract).
- **B4 — Verifier over-flagging counterweight** → ADOPTED v1.10 (`VERIFICATION.md` §0).
- **B2 — structured evals for the Verifier** → ADOPTED v1.12 (`evals/verifier/`: fixture +
  10 graded cases covering both drift directions + the `/forge-eval-verifier` runner).

Still parked: A3 sandboxing
(threshold unchanged: unattended runs / untrusted code), A4 managed settings, A5 secret
hygiene, A6 ranked security findings, B3 modal blind spot, D1–D3 context budget /
progressive disclosure, E1–E4, G1–G8 (v1.16 candidates). F1–F3 stay rejected.

## TL;DR

- **Forge is strikingly well-aligned with Anthropic's own published guidance** — your two-context split, milestone gating, independent Verifier, and HANDOFF files are nearly one-to-one with Anthropic's "Effective harnesses for long-running agents," "Effective context engineering for AI agents," and the Claude Agent SDK's "gather context → take action → verify → repeat" loop. The biggest wins are *refinements* of things you already have, not new capabilities.
- **The two named next-up threads are the highest-value targets.** For security guardrails (Thread 4), Anthropic ships deterministic primitives (PreToolUse exit-2 hooks, deny/ask rules that survive bypass mode, OS-level sandboxing) that can turn Forge's "hard tripwires" from prose into enforced gates. For dev-ops (Thread 3), headless `claude -p` + the official GitHub Action + the agent loop's verification step map directly onto Forge's Verifier.
- **The biggest genuinely-new idea worth parking: structured evals (LLM-as-judge + a ~20-case test set) for the Verifier itself,** plus the tamper-resistant JSON acceptance-ledger pattern. The biggest leanness *trap* to resist: multi-agent build orchestration (~15× tokens) and over-built skill/plugin ecosystems.

## Key Findings

Ranked by value. Each maps to a Forge area and flags whether it IMPROVES an existing component or is GENUINELY NEW, with effort and tension reads.

1. **Deterministic guardrail stack for "hard tripwires" (Security/Thread 4) — IMPROVE, high value, low-medium effort.** Forge's autonomous tripwires are currently policy described in prose; Anthropic ships the enforcement layer.
2. **Tamper-resistant JSON acceptance-ledger pattern (Verification + Planning) — IMPROVE, high value, low effort.** Directly attacks the "looks done but isn't" gremlin.
3. **Structured evals for the Verifier itself (Verification) — NEW, high value, medium effort.** You verify builds; you don't yet verify your Verifier.
4. **Observable-outcome verification via browser automation (Verification) — IMPROVE, high value, low effort.** You already do this; Anthropic's evidence sharpens it.
5. **Headless mode + GitHub Action for dev-ops automation (Dev-ops/Thread 3) — NEW/IMPROVE, high value, medium effort.**
6. **Context-budget discipline as explicit policy (Token economy) — IMPROVE, medium-high value, low effort.**
7. **Progressive disclosure / Agent Skills as the model for KNOWLEDGE.md (Memory) — IMPROVE, medium value, low-medium effort.**
8. **The "right altitude" system-prompt principle for CLAUDE.md (Harness) — IMPROVE, medium value, low effort.**
9. **Initializer-vs-coding agent split for Milestone 0 (Planning/Harness) — IMPROVE, medium value, low effort.**
10. **Rules-based feedback over LLM-judgment in hooks (Hooks) — IMPROVE, medium value, low effort.**
11. **Multi-agent build orchestration (Architecture) — PARK WITH PREJUDICE, low value for Forge, high cost.**

## Details

### A. Security guardrails (Thread 4) — the highest-leverage thread

Forge's Autonomous Mode names "hard tripwires that STOP on irreversible operations." Today that is intent expressed in Markdown the model is asked to honour. Anthropic ships a deterministic enforcement layer that runs regardless of what the model decides — the exact gap Forge's autonomous profile has.

**A1. PreToolUse hooks with exit code 2 (IMPROVE; the core tripwire mechanism).** A `PreToolUse` hook is a shell command that fires before any matching tool call; returning **exit code 2 blocks the call before it runs** and feeds stderr back to Claude as a correction message. This is the canonical mechanism to block `rm -rf`, `git push --force`, `git reset --hard`, `DROP TABLE`, and reads/writes of `.env`. Source: Claude Code hooks reference (code.claude.com/docs/en/hooks). Crucial reliability caveat for a methodology that depends on hard guarantees: **only exit code 2 blocks — exit 1, and any uncaught exception in your validator script, silently passes the dangerous command through.** Tripwire scripts must wrap everything and explicitly `exit 2`. There are also open bug reports that exit-2 blocking is reliable for Bash but has been inconsistent for Write/Edit in some versions, and that a recent Opus model sometimes treats a block as a user-denial and goes idle — so treat hooks as a strong layer, not an absolute one.

**A2. Permission deny/ask rules that survive bypass mode (IMPROVE; the structural backstop).** In `settings.json`, `permissions` has `allow`/`ask`/`deny` arrays evaluated **deny → ask → allow, first match wins.** The decisive property for Forge Autonomous Mode: **deny rules and ask rules are evaluated before the permission-mode check, so they still block even in `bypassPermissions` ("YOLO") mode.** This means Forge can let the Verifier auto-proceed on PASS while a deny-list of irreversible ops remains un-bypassable. Rule syntax: `Read(./.env)`, `Bash(rm *)`, `Bash(git push *)`, `WebFetch(domain:...)`. The four permission modes (`default`, `acceptEdits`, `plan`, `bypassPermissions`) map cleanly onto Forge tiers and the auto-verifiable/needs-human-check tagging. Caveat (official): Read/Edit deny rules cover Claude's file tools, not an arbitrary subprocess opening a file directly — pair with hooks + sandboxing. Source: code.claude.com/docs/en/settings; platform.claude.com/docs/en/agent-sdk/permissions.

**A3. OS-level sandboxing (NEW capability for Forge; filesystem + network isolation).** `/sandbox` enforces filesystem and network boundaries at the OS level using Linux bubblewrap and macOS seatbelt, covering subprocesses too. Per Anthropic's engineering post "Making Claude Code more secure and autonomous with sandboxing" (shipped Oct 2025): **"In our internal usage, we've found that sandboxing safely reduces permission prompts by 84%"** — directly relevant to Forge's goal of more autonomy with less human gating (note: this is internal-usage data, not an independent benchmark). Key settings: `sandbox.failIfUnavailable: true` turns the soft "run unsandboxed if sandbox can't start" fallback into a **hard stop** (a genuine Forge tripwire); `sandbox.network.allowedDomains` allowlists outbound calls (maps to "spending money"/external-call tripwires); `sandbox.allowUnsandboxedCommands: false` closes a documented self-bypass where the agent disables its own sandbox. The primitives are also available standalone as `@anthropic-ai/sandbox-runtime`. This is the cleanest path to the "touching production / spending money" tripwires. Source: code.claude.com/docs/en/sandboxing; anthropic.com/engineering/claude-code-sandboxing.

**A4. Managed (non-overridable) settings (IMPROVE; for the never-lean-able security floor).** Since Forge's Security principle is a "never-lean-able floor," the managed-settings tier is conceptually important even for a solo developer: `allowManagedHooksOnly`, `allowManagedPermissionRulesOnly`, and `disableBypassPermissionsMode: "disable"` enforce rules that project/user settings cannot override. For a solo user this is lower priority, but it's the right model if Forge is ever published as a shareable methodology where a repo shouldn't be able to weaken the floor. Source: code.claude.com/docs/en/settings. (Note: one related setting I looked for, `allowedNonWriteUsers`, could not be confirmed in official docs — flagged as unverified.)

**A5. Secret hygiene primitives (IMPROVE; supports the secret/auth tripwire).** `CLAUDE_CODE_SUBPROCESS_ENV_SCRUB` strips Anthropic/cloud credentials from subprocess environments (mitigates supply-chain leaks where a spawned script exfiltrates `AWS_SECRET_ACCESS_KEY`/`GITHUB_TOKEN`); `apiKeyHelper` fetches secrets at runtime instead of hardcoding them. Both feed Forge's "secret/auth changes" tripwire and its model-agnostic, no-hardcoded-credentials stance. Source: code.claude.com/docs/en/sandboxing; code.claude.com/docs/en/settings.

**A6. Claude's own security-review pattern as a Verifier sub-check (IMPROVE; feeds the "never shortcut" floor).** Anthropic's Claude Code Security and internal CLUE platform use a pattern worth stealing for Forge's Verifier security check. Per the Claude Security product page: **"Every finding goes through multi-stage verification. Claude re-examines each result to prove or disprove it, filters false positives, and assigns severity and confidence ratings so your team works a short, ranked list instead of a noisy report."** This maps onto Forge's eight-check battery and could make the security floor produce ranked, confidence-scored findings rather than a flat pass/fail. The capability is credible at scale: per Anthropic's "Making frontier cybersecurity capabilities available to defenders" (Feb 2026), using Claude Opus 4.6 the team **"found over 500 vulnerabilities in production open-source codebases — bugs that had gone undetected for decades, despite years of expert review."** Source: anthropic.com/news/claude-code-security; claude.com/product/claude-security; claude.com/blog/how-anthropic-uses-claude-cybersecurity.

### B. Verification — sharpening Forge's core differentiator

**B1. The tamper-resistant JSON acceptance ledger (IMPROVE; directly kills "looks done but isn't").** This is the single most on-point finding for Forge's founding thesis. In "Effective harnesses for long-running agents," Anthropic hit Forge's exact failure modes — the agent "declares victory on the entire project too early" and "marks features as done prematurely." Their fix: the initializer agent writes a structured **JSON** file of end-to-end feature descriptions (200+ in their claude.ai-clone example), all initially marked `"passes": false`, and coding agents may edit it **only by changing the status of a `passes` field.** They state plainly: **"we landed on using JSON for this, as the model is less likely to inappropriately change or overwrite JSON files,"** paired with strongly-worded instructions — **"It is unacceptable to remove or edit tests because this could lead to missing or buggy functionality."** Forge's acceptance criteria and MILESTONES.md are currently Markdown; converting the acceptance ledger to tamper-resistant JSON with a flip-only contract is a low-effort, high-value hardening of the verification gate. Source: anthropic.com/engineering/effective-harnesses-for-long-running-agents.

**B2. Structured evals for the Verifier itself (NEW; you don't yet verify your Verifier).** Forge verifies builds but has no described mechanism to know whether the Verifier is itself reliable. Anthropic's strongest evaluation guidance: start immediately with ~20 representative test cases (a prompt tweak can move success 30%→80%, so small samples reveal big effects); use a single **LLM-as-judge** call outputting a 0.0–1.0 score plus pass/fail against an explicit rubric (factual accuracy, completeness, etc.); and keep human spot-checks because they catch what automation misses. Parking a small "Verifier eval set" — a handful of known-good and known-bad diffs the Verifier should correctly grade — would let Forge detect Verifier drift. Source: anthropic.com/engineering/multi-agent-research-system; anthropic-cookbook `misc/building_evals.ipynb`.

**B3. Observable-outcome verification via browser automation (IMPROVE; validates a tactic Forge already uses).** Forge's `/forge-verify` already runs a Playwright walkthrough. Anthropic's harness post is strong corroboration and adds nuance: Claude "would fail to recognize that the feature didn't work end-to-end" until explicitly prompted to use browser automation and "do all testing as a human user would" (they used the Puppeteer MCP and had Claude take screenshots). It also flags a real limitation to park: **Claude can't see browser-native alert modals through Puppeteer**, so modal-dependent features stay buggy — a known blind spot for Forge's observable-outcome check. The Agent SDK echoes that rules-based checks and result screenshots are more reliable than LLM self-judgment. Source: anthropic.com/engineering/effective-harnesses-for-long-running-agents; anthropic.com/engineering/building-agents-with-the-claude-agent-sdk.

**B4. The fresh-context reviewer principle (IMPROVE; the theory behind Forge's separate Verifier).** Anthropic's Claude Code best practices explicitly endorse Forge's principle 2: "a fresh context improves code review since Claude won't be biased toward code it just wrote," recommending a Writer/Reviewer split. A sharp warning to park alongside it: "a reviewer prompted to find gaps will usually report some, even when the work is sound… Chasing every finding leads to over-engineering." Forge's Verifier prompt should explicitly tell the reviewer to flag only gaps affecting correctness or stated requirements and treat the rest as optional — otherwise the Verifier itself becomes a leanness violator. Source: anthropic.com/engineering/claude-code-best-practices.

### C. Dev-ops automation (Thread 3)

**C1. Headless mode (`claude -p`) as the automation primitive (NEW/IMPROVE; the foundation of Thread 3).** `claude -p` runs the full agent loop non-interactively and exits with machine-readable (`--output-format json`) output your pipeline can act on — the building block for running Forge's Verifier or milestone steps in CI. Pair with `--allowedTools` and `--max-turns` to scope it. A vivid cautionary tale to park: one practitioner's first CI run "ran for 47 minutes and racked up $18 in tokens reformatting a file nobody asked it to touch," and a second "silently passed a test suite that contained zero actual tests" — both are Forge failure modes (scope creep, looks-done-but-isn't) that the Verifier exists to catch, which argues for running Forge's gate *inside* the pipeline rather than trusting raw `claude -p`. Source: code.claude.com/docs/en/github-actions; hidekazu-konishi.com CI/CD guide.

**C2. The official GitHub Action + CLAUDE.md as CI policy (IMPROVE).** `anthropics/claude-code-action@v1` wraps a headless run, responds to `@claude` mentions, and creates PRs/reviews. The reusable patterns worth parking: **CLAUDE.md acts as the version-controlled CI policy file** that applies identically to interactive and automated runs; cost controls (path filters, max-turns, token caps ~20K/PR review, ~60K/fix); OIDC/Workload-Identity auth over stored keys; and least-privilege workflow permissions (granting `contents: write` to a review-only job is a common, audited misconfiguration). This is the natural home for Forge's "deploy early, human owns billable/irreversible steps." Source: github.com/anthropics/claude-code-action; code.claude.com/docs/en/github-actions.

**C3. Hook handler types for dev-ops gates (IMPROVE).** Beyond the report-only PostToolUse hook Forge already runs, hooks now support four handler types — **command, prompt (a fast LLM evaluates a condition), agent (deep codebase analysis), and http (remote policy server)** — plus `async: true` for non-blocking background checks and a Stop hook that can force Claude to keep working until a real condition clears. The prompt/agent handler types let Forge add semantic dev-ops gates (e.g., "did this change touch the deploy config?") without writing brittle regex. Park with restraint — this is exactly where leanness can erode. Source: code.claude.com/docs/en/hooks-guide.

### D. Token economy / context engineering

**D1. Explicit context-budget thresholds (IMPROVE; makes Forge's leanness measurable).** Forge already routes sub-agents to Sonnet and compacts at gates. Anthropic's framing makes the *why* concrete: context is a finite resource subject to "context rot," and per "Effective context engineering for AI agents," **"good context engineering means finding the smallest possible set of high-signal tokens that maximize the likelihood of some desired outcome."** Practitioner guidance circulating from Anthropic staff usage gives parkable numbers: keep working context under ~40% (a degraded "dumb zone" begins around there), wrap up by ~60%, and on the 1M-context model context rot becomes serious around 300–400K tokens. Forge could encode an explicit context-budget threshold that triggers `/compact` or a handoff, rather than only compacting at gate boundaries. Source: anthropic.com/engineering/effective-context-engineering-for-ai-agents; Claude Code best practices.

**D2. Compaction vs. note-taking vs. sub-agents as named tools (IMPROVE; validates HANDOFF architecture).** Anthropic names three long-horizon techniques and when each fits: **compaction** (conversational flow), **structured note-taking / agentic memory** (iterative work with milestones — a NOTES.md/to-do persisted outside context), and **sub-agents** (parallel exploration). Forge's HANDOFF.md (curated narrative) + HANDOFF.snapshot.md (deterministic facts) + the PreCompact/SessionEnd hooks are essentially a sophisticated implementation of structured note-taking — strong validation. The parkable refinement: Anthropic's "tool result clearing" (the lightest-touch compaction — dropping raw tool outputs once consumed) is now a platform feature and could trim Forge's mid-build context cheaply. Source: anthropic.com/engineering/effective-context-engineering-for-ai-agents.

**D3. Just-in-time context loading / progressive disclosure (IMPROVE; the model for KNOWLEDGE.md).** Anthropic's "just-in-time" pattern — keep lightweight identifiers (file paths, queries) and load data only at runtime, letting folder names/timestamps act as signals — is exactly the design philosophy behind Forge's KNOWLEDGE.md "memory map of small linked nodes." The **Agent Skills** three-tier progressive-disclosure model (name+description ~30–80 tokens at startup → full SKILL.md on match → bundled files only when needed) is a concrete, proven template for how KNOWLEDGE.md nodes should be indexed and traversed to keep working context lean. Forge's memory-map traversal pattern and Skills' progressive disclosure are the same idea; Skills give you a battle-tested file structure to borrow. Source: anthropic.com/engineering/effective-context-engineering-for-ai-agents; anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills.

### E. Planning / harness refinements

**E1. "Right altitude" for CLAUDE.md and planning prompts (IMPROVE).** Anthropic's context-engineering post defines the Goldilocks zone for system prompts: not brittle hardcoded if-else logic, not vague high-level guidance, but "specific enough to guide behavior… yet flexible enough to provide strong heuristics." This is a direct quality bar for Forge's CLAUDE.md and PROJECT_FORGE.md. They also recommend organizing prompts into delineated sections (XML tags / Markdown headers) and starting minimal, adding only on observed failure — itself a leanness principle. Source: anthropic.com/engineering/effective-context-engineering-for-ai-agents.

**E2. Initializer-agent vs. coding-agent split for Milestone 0 (IMPROVE).** Anthropic uses a *different prompt for the very first context window* — an initializer agent that writes the `init.sh`, the progress log, the feature list, and the first git commit, so every later session starts by reading state and running a basic smoke test. Forge's Milestone 0 is conceptually this; the parkable refinement is the explicit "get your bearings" startup ritual (pwd → read progress/handoff → read acceptance ledger → run smoke test → only then pick the next item) baked into the coding-agent prompt. Source: anthropic.com/engineering/effective-harnesses-for-long-running-agents.

**E3. Extended thinking / plan mode at gate boundaries (IMPROVE).** Forge plans in Claude.ai chat, but the Claude Code side could use **plan mode** (read-only; proposes a plan and waits — a built-in stop-and-wait gate) and **extended-thinking keywords** ("think"/"think hard"/"ultrathink") at planning moments. Anthropic's research found extended thinking improves instruction-following and is best used during the plan phase and "stuck-in-a-loop" moments. This reinforces Forge's planning/execution split *within* the harness without breaking it. Caveat: thinking keywords work in Claude Code, not the API/app, which sits fine with model-agnosticism only if treated as a Claude-specific optimization, not a dependency. Source: anthropic.com/engineering/claude-think-tool; Claude Code plan-mode docs.

**E4. Spec↔harness change coupling as a CI check (IMPROVE; parked 2026-09-23, Forge v1.14).** The shipped gate command (`harness/claude-code/commands/forge-verify.md`) operationalises `VERIFICATION.md`, and the harness `settings.json` operationalises the `FORGE_AUTONOMOUS_MODE.md` appendix — so a spec edit that never reaches the harness leaves projects running a gate that quietly disagrees with the methodology. The parkable mechanism is a CI tripwire: fail a push or PR whose changed files touch `VERIFICATION.md` without `forge-verify.md` (or `FORGE_AUTONOMOUS_MODE.md` without `settings.json`), with a `[harness-unaffected]` commit-message escape for spec edits that genuinely need no harness change. **Not adopted in v1.14, deliberately:** the suspicion that prompted it came from a stale planning-side snapshot of this repo — the Claude.ai Project’s copy of the harness predated v1.13 — not from drift in the repo itself; v1.13 shipped the spec and harness changes in the same commit. A tripwire with no demonstrated trigger is speculative generality, which the leanness floor rejects. **Threshold to adopt:** a real gate is ever found running on a harness that disagrees with the spec — drift originating in *this* repo, not in a downstream copy. At that point the coupling rule is evidence-backed and becomes a second check in `scripts/forge-drift-check.sh`, the same growth rule the Verifier eval set uses.

### G. v1.16 candidates — trial in the auction site's M0 (parked 2026-12-14, Forge v1.15)

Harvested alongside the v1.15 Die Weskus Huis patterns, but not yet proven on a real build.
**Shared trigger: trial in the auction site's Milestone 0.** Each is adopted only if it works
there; until then none of it is in the harness.

**G1. `onFailure: "block"` guard hooks.** A hook setting that makes a crashing or erroring guard
hook block the call instead of passing it through — would close the fail-open gap the
autonomous appendix's Layer 2 warns about (exit 1 / uncaught error pass through).

**G2. Node exec-form hooks.** Hooks run as `node <script>.mjs` in exec form, with no Git Bash
dependency — would retire the LF / jq-free / Git Bash constraints the `.sh` hooks carry on Windows.

**G3. `/run-skill-generator` + a project verify skill.** Generate a project skill that launches
and drives the app, so outcome capture (VERIFICATION.md §3) starts from a tested recipe instead
of being re-derived per project.

**G4. `.claude/launch.json` `autoVerify`.** A launch configuration that lets the harness verify
the running app automatically after changes. Check it stays deterministic capture, not the
model driving the run.

**G5. Official Cloudflare plugin with least-privilege OAuth.** Replace a broad `wrangler login`
credential with scoped OAuth — least privilege for the deploy path.

**G6. Separate Cloudflare account for staging (Tier 3).** Account-level separation, so a
staging credential cannot reach production at all — the "any credential that reaches staging
can do whatever staging can" rule, taken one level up.

**G7. Weekly Dependabot / branch-prune scheduled task.** A scheduled run that reviews the week's
Dependabot PRs and prunes merged branches. Model in the loop → must obey the Dev-ops cap-and-watch rule.

**G8. Re-prove the guards before Autonomous Mode is trusted (precondition, not a feature).**
At that M0: re-run the startup canary under auto mode (now the default permission mode) —
including the v1.15 `PowerShell(...)` deny twins and `gh pr merge` — and re-run the Verifier
eval on current models. Autonomous Mode is not trusted on that build until both pass.

### F. Things to park with prejudice (honest pushback)

**F1. Multi-agent build orchestration — resist for Forge's core loop.** Anthropic's multi-agent research system is impressive — a Claude Opus 4 lead with Claude Sonnet 4 subagents **"outperformed single-agent Claude Opus 4 by 90.2% on our internal research eval"** — but it explicitly costs more: **"agents typically use about 4× more tokens than chat interactions, and multi-agent systems use about 15× more tokens than chats."** And Anthropic states plainly that **"most coding tasks involve fewer truly parallelizable tasks than research, and LLM agents are not yet great at coordinating and delegating to other agents in real time."** Forge's Verifier-as-separate-agent is the *right* amount of multi-agent for coding; expanding into orchestrator-worker swarms for builds would violate leanness and burn budget for little gain. Park as "studied and rejected for the core loop," keeping only the orchestrator→subagent *delegation-prompt discipline* (give each subagent an objective, output format, tool guidance, and clear boundaries) as a prompt-writing tip for Forge's existing sub-agents. Source: anthropic.com/engineering/multi-agent-research-system.

**F2. Skills/plugins marketplace ecosystem — adopt the format, not the sprawl.** The Agent Skills open standard is genuinely useful as a *structure* (see D3), but the ecosystem (hundreds of community subagents, 400k+ skills, plugin marketplaces) is a shiny-object minefield for a solo system designer optimizing for shipping. Park the SKILL.md progressive-disclosure pattern; do **not** park "adopt a 154-subagent collection." Source: agentskills.io; github.com/VoltAgent/awesome-claude-code-subagents.

**F3. Self-improving prompts / agents-writing-agents — interesting, premature.** Anthropic found Claude can diagnose its own prompt failures and rewrite tool descriptions (a 40% task-time reduction in one case), and Petri uses auditor+judge agents to probe for misbehaviour. Fascinating, but for Forge this is research-grade tooling that conflicts with shipping discipline. Park as "watch," not "build." Source: anthropic.com/engineering/multi-agent-research-system; anthropic.com/research/petri-open-source-auditing.

## Recommendations

Staged, with thresholds that change the call.

**Stage 1 — Adopt-candidates for the two named threads (do these first):**
1. **Thread 4:** Prototype a Forge tripwire layer as `PreToolUse` exit-2 hooks + a `deny`/`ask` permission baseline (destructive DB, force-push, history rewrite, `.env` read/write, prod paths). Verify the deny/ask-survive-bypass behaviour yourself, because it's what lets Autonomous Mode auto-proceed safely. **Threshold to escalate to sandboxing:** if you ever run Autonomous Mode unattended or on untrusted code, add `/sandbox` with `failIfUnavailable: true` and `allowUnsandboxedCommands: false`.
2. **Verification:** Convert the acceptance ledger to a tamper-resistant **JSON file with a flip-only `passes` contract** (B1). This is the lowest-effort, highest-thesis-alignment change in the whole set.
3. **Thread 3:** Stand up one headless `claude -p --output-format json` job that runs `/forge-verify` in CI, with `--max-turns` and a token cap. Use CLAUDE.md as the CI policy file.

**Stage 2 — Quality hardening (after Stage 1 ships):**
4. Build a ~20-case **Verifier eval set** (known-good + known-bad diffs) and an LLM-as-judge rubric to detect Verifier drift (B2).
5. Add explicit **context-budget thresholds** (~40%/60%) that trigger `/compact` or handoff (D1), and adopt tool-result clearing (D2).
6. Tighten the Verifier prompt to "flag only correctness/requirement gaps" to stop the reviewer over-engineering (B4).

**Stage 3 — Structural borrowings (lower urgency):**
7. Restructure KNOWLEDGE.md nodes on the Agent Skills three-tier progressive-disclosure template (D3).
8. Add the initializer "get your bearings" startup ritual to the coding-agent prompt (E2).

**Do-not-do (for now):** multi-agent build orchestration (F1), subagent/skill marketplaces (F2), self-improving prompt machinery (F3). Re-open only if Forge's scope expands from solo methodology to a team product.

## Caveats

- **Anthropic-centricity vs. model-agnosticism.** Almost every primitive here (hooks, sandboxing, permission modes, plan mode, thinking keywords, the GitHub Action) is Claude Code-specific. They fit Forge's *execution* harness (which already runs in Claude Code) but several are not portable. Treat them as Claude-specific optimizations layered on a model-agnostic core, not as dependencies — anything that hardcodes Claude behaviour into the methodology violates Forge's own principle.
- **Reliability of "deterministic" guardrails is not absolute.** Only hook exit code 2 blocks (exit 1 and uncaught exceptions pass through); there are open bugs on exit-2 blocking of Write/Edit and on a model idling after a block. The 84% prompt-reduction figure is Anthropic internal-usage data, not an independent benchmark. Build tripwires defensively and test them.
- **One unverified item:** the managed setting `allowedNonWriteUsers` could not be confirmed in official docs; verify against the live settings reference before relying on it.
- **Recency/velocity.** Claude Code's hooks (now ~21–30 lifecycle events, four handler types), sandboxing, and permission modes are changing fast (much shipped late 2025–2026). Re-check official docs before hardcoding any field name into Forge.
- **The two gremlins.** This set is deliberately ranked to fight both: it pushes you toward the two threads you already named (anti-tunnelling) and explicitly parks-with-prejudice the seductive-but-heavy ideas (anti-over-research). The single most valuable item (tamper-resistant JSON acceptance ledger) is also one of the cheapest — start there, not with the exciting multi-agent material.