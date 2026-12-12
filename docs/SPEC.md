# tech-lead: spec v1

A Claude Code mod (hooks-module plugin) that turns the main session into a Tech Lead / PM who
evaluates requirements with a team of role subagents, consults the advisor, gates on the user,
delegates delivery and reports. Approved by the user on 2026-12-12.

Permanent home: `~/.claude/mods/tech-lead` (git repo). Installed at user scope through a
marketplace (`.claude-plugin/marketplace.json` lists the mod with `source: "./"`), locally or
from its GitHub repository.

## Sources of truth for the API

- Skill: the bundled `plugin-authoring` skill's `SKILL.md`, which Claude Code writes to a temp
  folder when the skill loads (`$SKILL`)
- Types (about 14k lines, grep them): `$SKILL/../types/claude-code.d.ts`
- Long form: `$SKILL/../reference.md`; examples: `$SKILL/../examples/`

## Verified engine facts (read from the types and reference this session)

- F1 A thread's system prompt is fixed once sent. A `prompt.compose` answer that changes is not
  sent while the thread's recorded prompt stands; it goes out after a compaction or in a new
  thread. So mid-session activation must add context at the end of the thread, never by changing
  the system prompt.
- F2 `prompt.submit` gets `{ text, command? }`; `next({ ...e, text })` rewrites what the model
  receives. A rewrite is not applied when `e.command` is set.
- F3 `tool.call` input carries `agentId` only inside a subagent or teammate loop; it is absent on
  the main loop. This is how enforcement targets the lead alone.
- F4 `session.compact` fires with `agentId` absent for the main conversation.
- F5 `SendMessage` addresses agents by name; a send to a completed agent resumes it from its
  transcript. Continuation cannot change the agent's model.
- F6 `$.agent.list()` returns `id, teammateId?, description, type, status, parentId?, spawnedBy?,
  name?` (verified in an earlier mod).
- F7 Plugin agents (`agents/*.md` in the plugin) ignore `permissionMode`, `mcpServers` and
  `hooks`; `skills:` preloads full skill content but cannot preload a skill with
  `disable-model-invocation: true`, and two unverified bug reports say preload can fail.

## Requirements

### R1 Activation

- R1.1 Team mode is off at session start.
- R1.2 A typed prompt whose start matches a trigger phrase turns team mode on. Matching ignores
  case, Vietnamese diacritics and leading whitespace, and only looks at the start of the message
  so a pasted transcript containing the phrase does not trigger. Default phrases:
  `ban la tech lead`, `ban la pm`, `ban la project manager`, `you are the tech lead`,
  `you are tech lead`, `you are the pm`, `act as tech lead`, `act as the tech lead`, `act as pm`,
  `act as the pm` (compared after folding diacritics, so `bạn là tech lead` matches).
  Overridable through `userConfig.triggerPhrases` (comma-separated).
- R1.3 On activation the prompt text is kept and a short trailer is appended telling the model
  team mode is on and to load the `tech-lead:playbook` skill (the playbook) before acting. Not
  applied when `e.command` is set (F2); a slash command never triggers.
- R1.4 `/lead on|off|status` is the exact equivalent; `/lead` alone means `status`. `on` appends
  the same instruction as R1.3 as a user row; `off` clears team state and appends a user row
  saying team mode is off.
- R1.5 While team mode is on, a `prompt.compose` hook appends one `session` section with the
  short persona and the instruction to follow the `tech-lead:playbook` skill. Per F1 it only reaches
  the model after a compaction or in a new thread; that is intended, it restores the role after
  compaction. While off, the hook passes through unchanged.
- R1.6 After a main-conversation compaction (F4) with team mode on, the playbook pointer is
  re-added as a user row so the lead reloads the skill.
- R1.7 A `/clear` resets team state: on `session.end` with `reason: 'clear'` (the event a
  hook sees for a `/clear`; no `session.start` follows it) team mode turns off and phase and
  size are unset.

- R1.8 Worktree root: the `worktreeRoot` option (an absolute folder, default empty) is trimmed of
  trailing slashes; when set, the activation trailer (trigger and `/lead on`) and the row after a
  compaction add a note naming it and the `<root>/<repo>/<stream>` layout. The playbook's Deliver
  section holds the procedure: stream worktrees made by the lead from the feature branch, env
  files copied, absolute paths in briefs, removal through `git worktree remove`, `branch -d` and
  `prune`. A lone sequential dev stays in the main checkout. R4.6 refuses a `git worktree add`
  outside the root.

### R2 Roster and phase tools (registered with `$.tool.register`, read-only where possible)

- R2.1 `roster`: returns the subagents of this session from `$.agent.list()` with name, type,
  status and description, grouped by role, where role is the plugin agent type without the
  `tech-lead:` prefix (`architect`, `dev`, `designer`, `qa`, `reviewer`, `researcher`, `redteam`) or
  `other`. The lead calls it after a compaction to find agents to reuse by agent id. The engine
  drops a finished subagent from `$.agent.list()` some time after it ends, so the stored roster
  merges each listing into what it already holds: a listed agent replaces its entry, and an agent
  no longer listed stays, marked `completed` unless it already ended (the engine drops only ended
  tasks). A `/clear` empties it (R1.7). Verified live on 2026-12-12: SendMessage to the agent id of
  a subagent already dropped from `$.agent.list()` resumes it.
- R2.2 `phase`: input `{ phase, size }`, phase one of `intake`, `evaluate`, `gate`, `deliver`,
  `verify`, `report`; size one of `S`, `M`, `L`. Stores both in `$.state` and redraws the band.
  Calling it while team mode is off returns an error telling the model to ask the user to turn
  team mode on.
- R2.3 At `phase` `verify` with size `M` or `L`, the tool reads the branch's changed files
  (working tree against the merge base of the first of `origin/HEAD`, `origin/main`,
  `origin/master` that exists, else `git diff --name-only HEAD` with a debug log line; plus
  untracked files, repo-relative; `core.quotePath=false`; 5 s timeout per git call) and, when a
  path has a word from the `sensitivePathWords` option (words split on path separators, dots,
  dashes, brackets, `@` and camelCase; default: auth, oauth, login, session, cookie, token,
  secret, security, permission, permissions, role, policy, policies, rls, admin, guard,
  middleware, proxy, actions, api, route, data, supabase, migrations, sql), appends a reminder
  naming up to ten of them and asking for a `tech-lead:redteam` run. A git failure only skips the
  reminder. A path is left out when a word from the `ignoredPathWords` option (default: test,
  tests, e2e, spec, specs, docs, md, mdx) equals one of its folder names or one dot-separated part
  of its file name (`e2e/...`, `supabase/tests/...`, `x.test.ts`, `README.md`), but not a part of a
  longer name, so `app/api/e2e-login/route.ts` and `lib/auth/test-bypass.ts` stay. On a real Next.js
  project branch on 2026-12-12 this cut the list from 117 to 67 of 428 changed files, all
  dropped ones tests, e2e, docs or test seeds. Files already named in this session are not named
  again; the remembered list (`$.state` `reminded`) empties on `/lead off` and `/clear`. Stream
  worktrees count too: linked worktrees whose branch is `<current branch>-...` (the playbook's
  naming), not prunable and not the session's own, at most twenty (the rest are counted in a
  note saying how many were not checked; the repo this was built for had fifteen), each adding
  `git diff --name-only HEAD...<branch>`, its own `diff --name-only HEAD` and its untracked files.
  Streams are read in parallel, and a stream whose git call fails or times out drops only itself.
- R2.4 At `phase` `report` with size `M` or `L`, the tool names the stream worktrees (as in R2.3)
  that look finished: not locked, branch an ancestor of HEAD, `status --porcelain` empty. The note
  calls them candidates, says another session may still use one, and gives the removal steps.
  A worktree with no commits yet also counts as merged, hence the wording.
- R2.6 At `phase` `verify` with size `M` or `L`, changed files (as in R2.3) whose extension is in
  the `uiFileExtensions` option (default: tsx, jsx, vue, svelte, astro, css, scss, html) and that
  carry no ignored path word make the tool ask for a `tech-lead:designer` review of the built UI
  against the state inventory, one screenshot per state at each breakpoint. Deduped like the red
  team reminder but in its own list (`$.state` `uiReminded`), so a file that is both UI and
  security-sensitive gets both. At `phase` `report` with size `M` or `L`, a branch with changed UI
  files gets, every time, the instruction to carry the line
  `UI states reviewed: <list>; not reviewed: <list>` and not to call UI done from default-state
  screenshots alone; "none, this work changed no UI" is a valid line, since the branch diff can
  hold UI files from earlier work (on a real Next.js project branch on 2026-12-12, 168 of 428 changed
  files were UI files, so the first verify of a session lists ten of them and counts the rest).
  The designer reminder likewise says to brief the designer with this work's files. Added after an incident where a "+ N more" disclosure shipped with a broken
  expanded state: lead, QA and screenshots had checked only the first paint.
- R2.5 `refreshAgents` and the `/clear` reset run one at a time (a promise queue), so a slow
  `$.agent.list()` answer can never be merged after a newer one or after the reset. Known limit: a
  `$.agent.list()` that never settles would hold the queue.

### R3 Band above the prompt

- R3.1 While team mode is on, one row above the prompt:
  `LEAD · <phase> · <size> · <label> (<status>) · ...`, listing the role agents of this
  session that have not ended (pending, running, waiting, idle); phase and size show `-` until
  set. Hidden while off. The label is the description's `<role>-<area>` prefix before its first
  colon (R6.7), else the agent's name, else the role.

### R4 Enforcement (hard block, approved)

- R4.1 Deny a `tool.call` when all hold: team mode on; size is `M` or `L`; phase is `deliver` or
  `verify`; the call is on the main loop (`agentId` absent, F3); the tool is `Edit`, `Write` or
  `NotebookEdit`; and the target path is a code file.
- R4.2 Not a code file (always allowed): extension `.md` or `.mdx`; any path under a `docs`,
  `plans` or `.claude` folder; any `CLAUDE.md` or `AGENTS.md`; anything under the user's
  `.claude` folder (memory). Exception: a path inside a `.claude/worktrees/<name>/` folder (any
  depth, either slash style, case-insensitive) is classified by the part after
  `.claude/worktrees/<name>/`, so code in a worktree is still a code file.
- R4.3 The deny reason says the change belongs to a dev subagent, names the phase and size, and
  says the user can run `/lead off` or the lead can re-declare size `S` with `phase` if the task
  is genuinely small.
- R4.4 Subagent calls are never blocked.
- R4.5 Writes through Bash are deliberately not guarded; only Edit, Write and NotebookEdit are.
  The one exception is R4.6.
- R4.6 With team mode on and `worktreeRoot` set, a `Bash` or `PowerShell` call (any loop) holding
  `git ... worktree add <path>` is refused when the path is outside the root. The command is
  split on `;`, `|`, `&` and newlines with quotes kept, and a Bash backslash escapes the next
  character (PowerShell keeps backslashes). `git` counts only as the command word, after
  `sudo`, `env`, `command`, `time`, `exec`, `nohup` or `NAME=value`, so comments and `echo` lines
  never match; a command holding a heredoc (`<<`) or a PowerShell here-string (`@'`, `@"`) is
  unknown. Git global options (`-C`, `-c`, ...) and add options (`-b`, `-B`, `--reason` take a
  value) are skipped; `--` is honoured. Paths are
  compared after turning backslashes into slashes, the drive mounts `/f/...`, `/mnt/f/...` (WSL)
  and `/cygdrive/f/...` into `f:/...`, lowercasing and resolving `.` and `..`. Both drive roots
  (Windows) and POSIX roots (`/home/...`, `/Users/...` on Linux and macOS) work; a path whose
  style differs from the root's is unknown. A relative path, one holding `$`, `%`, a backtick or a glob, or one
  that is not absolute (`~/...` included) is unknown and allowed: a false refusal costs more than
  a miss. Lowercasing means two POSIX folders differing only by case count as one, a miss on
  case-sensitive file systems, never a false refusal. The deny names
  `<root>/<repo>/<stream>`.

### R5 Agents (plugin `agents/*.md`, written by the manager)

| Role | Default model / effort | Escalation | Preloaded skills |
| --- | --- | --- | --- |
| architect | opus / high | fable when hard | mattpocock-skills:codebase-design |
| dev | sonnet / medium | opus when hard | mattpocock-skills:tdd |
| designer | sonnet / medium | opus, fable for new UI/UX, UI/UX review, hard design | frontend-design:frontend-design |
| qa | sonnet / medium | opus when hard | mattpocock-skills:tdd |
| reviewer | opus / high, read-only | fable when hard | none |
| researcher | sonnet / medium, read-only | opus when hard | none |
| redteam | opus / high, read-only | none (fable's cyber classifier declines attack work more often); on a decline, respawn on opus with the scope stated | none; invokes `security-review` through the Skill tool |

Changed from the approved draft while writing: `code-review` spawns its own reviewers and runs at
effort levels, and `research` writes a Markdown file into the repo, so neither is preloaded; the
reviewer and researcher prompts carry the method instead and can still invoke skills when a
brief names them. `domain-modeling` dropped from the architect's preload to keep its context lean.

Every agent answers evaluation requests in the panel format of R6.3 and keeps to the user's
global CLAUDE.md (passed by the engine). Escalation is done by the lead through the Agent tool's
`model` and `effort` overrides on a fresh spawn (F5).

### R6 Playbook skill `playbook` (written by the manager)

- R6.1 Size first: `S` the lead does it alone; `M`/`L` go through the team.
- R6.2 Intake: restate the requirement, ask blocking questions, use `grilling` when vague.
- R6.3 Evaluate: parallel panel of the relevant roles; each returns
  gains / costs / risks / options / effort estimate. Optional second round where each role
  sees the others' answers.
- R6.4 Advisor at three points (after evaluation, before the gate, before the report); fallback
  to an opus reviewer subagent.
- R6.5 Gate: verdict (do / do differently / do not), 2-3 options, recommendation, plan.
- R6.6 Deliver through the `orchestrate` skill; QA verifies independently; reviewer checks
  risky diffs; redteam attacks diffs that touch auth, permissions, RLS, data access, server
  actions or rendering of user input. The redteam brief names the files this work changed as
  its focus, since `security-review` diffs against origin's default branch, plus the flow's
  abuse and permission paths.
- R6.7 Reuse: start each Agent description with `<role>-<area>`, continue with SendMessage to the agent id, respawn when model,
  topic or context size demands it, with a handoff summary.
- R6.8 Report: results, what was not verified, decisions made on the user's behalf, and for UI
  work the line `UI states reviewed: <list>; not reviewed: <list>`.
- R6.9 Call `phase` at every phase change.
- R6.10 Headcount: a role is a kind of work, not a headcount. Several agents of one role run at
  once, one per area or independent stream; `M` keeps one dev. The gate lists the planned team
  per role so the user can change it; a soft cap of about six concurrent agents applies unless
  the lead states a reason. No hook counts agents.
- R6.11 Security watchlist: each repo keeps `.claude/security/watchlist.md`, entries in a fixed
  format (advisory id, primary source URL, published date, package and range, installed version,
  check). Redteam refreshes it every run with only the advisories published since its
  `Last checked` date for the repo's own dependencies, and proposes the changes; the lead writes
  them, keeping only well-formed entries, and shows the diff in the report. Redteam's prompt and
  the playbook are never edited from web content: the watchlist is data, not instructions.
- R6.12 Agents outside the team: the lead may use any other agent type where it fits better
  (`Explore` for a broad search, `vercel:deployment-expert`, `vercel:performance-optimizer`,
  `claude-code-guide`); they show in the roster under `other`.

- R6.13 Feature flow: at size M or L, when the change alters what a user or caller does or sees,
  the lead turns the panel into one flow before the advisor and the gate. Format and order live
  in `skills/playbook/references/feature-flow.md`: flows `F<n>` with actor, entry, steps
  `F<n>.<k>` (action, what is seen, data effect), failure `E`, permission `P` and abuse `A` paths,
  a test plan per step and questions for the user. The designer drafts (QA without UI); QA, then
  architect and red team when data, permissions or stranger input are involved, then dev comment
  on the same draft through SendMessage; the lead merges. The user approves it at the gate; an
  approved requirement change updates it before devs are briefed. Acceptance criteria, dev
  briefs, QA and designer verify reports cite step ids. The round is not the extra panel round.
- R6.13a State inventory: every flow with UI lists each interactive control with the states that
  apply (default, hover, focus, open or expanded, active item, empty, loading, error, long
  content, touch, no JavaScript); each names its check or says `n/a` with a reason, and a state
  with neither is settled before the gate. Each state-changing action records label, position,
  order, focus and screen-reader text right after it. QA writes acceptance checks per
  interaction, not per feature.
- R6.13b Designer review of built UI: any diff that changes rendered UI gets a designer review in
  verify, of the running build, against the state inventory, at the project's breakpoints, one
  screenshot per state per breakpoint, each state signed off, rejected or not reviewed; no
  browser tool means not reviewed. The lead never calls UI done from default-state screenshots.
  The designer brief names a gitignored screenshot folder inside the repo (the Playwright MCP
  tools refuse paths outside the workspace; verified 2026-12-12) and the designer loads deferred
  browser tools with ToolSearch before giving up (verified: a designer subagent on sonnet loaded
  the Playwright tools that way, navigated, clicked and saved a screenshot). The dev brief carries
  the state inventory of each control it builds.
- R6.14 Test tiers (QA): one-time checks (by hand or a browser tool, no spec) for states, copy and
  layout; kept specs in the project's e2e runner, step id in the name, tagged `@smoke` or
  `@flow`, for permissions, data access, main submit flows and past bugs; logic goes to unit
  tests. QA proposes specs to delete with reasons; the lead brings the list to the user.

## Release

The installed copy is a cache under `~/.claude/plugins/cache/tech-lead-local/tech-lead/<version>`,
and `claude plugin update` skips a version it already holds. So every change that should reach
sessions bumps the patch version in `plugin.json`, then:
`claude plugin marketplace update tech-lead-local && claude plugin update tech-lead@tech-lead-local`,
then restart. While iterating, run a session with `claude --plugin-dir ~/.claude/mods/tech-lead`
instead, which hot-reloads the source.

### Publishing to other machines

This repository is the source. Other machines install from the private GitHub repository
`Giang-Dang/claude-tech-lead` (marketplace name `claude-tech-lead`), a mirror with its own
history, checked out at `F:/repo/claude-tech-lead`: the source's history holds older spec text
with machine paths, so it is never pushed. To publish a released version: commit here, run
`scripts/sync-mirror.sh F:/repo/claude-tech-lead` (copies every tracked file except the mirror's
own `marketplace.json`, removes files the source no longer tracks, stages the result), scan the
mirror for keys and read the staged diff for personal or project details, then commit and push
the mirror. Never force-push it. Other machines then run
`claude plugin marketplace update claude-tech-lead && claude plugin update tech-lead@claude-tech-lead`.

## Evals

`evals/` holds `claude plugin eval` cases for the playbook's judgement (sizing, team and red team
choices), which the unit tests cannot reach. Each run is a real model session and costs money:
run them after changing the playbook or an agent prompt, not on every hook change.
Run all cases with
`claude plugin eval . --ablation none --trust-plugin --allow-tools mcp__tech-lead__phase mcp__tech-lead__roster`
(`allowed_tools` in a case does not grant `mcp__*` tools; `--allow-tools` does). On 2026-12-12
each case passed in its own run (sizing-small 0.10 USD with the tools granted; sizing-large
0.78 USD and verify-redteam 0.14 USD with the phase call denied, which the graders still count).
On 2026-12-12 with 0.2.3, flow-plan passed at 0.16 USD and sizing-large again at 0.91 USD with
the tools granted. Regex graders use JavaScript syntax: no inline `(?i)`.
With 0.2.5, flow-plan passed again at 0.17 USD (judge 2 of 3). verify-ui (built from the
"+ N more" incident) first passed with a leading prompt, and passed on 0.2.4 too, so its prompt
was made neutral (no hint that only the first paint was checked). With 3 runs each on
2026-12-12: 0.2.4 scored 0 of 3, 0.2.6 scored 2 of 3, and 2 of 3 again after the bold Verify
rule was added (about 0.12 USD a run). The case has no git repo, so it measures the playbook text
alone, without the R2.6 hook reminder a real session gets. One failing 0.2.6 run was read: the
lead refused to merge, asked for a designer review of every state at both breakpoints and wrote
the reviewed / not reviewed line, but the rubric also wanted per-interaction QA checks the neutral
prompt never asks for. The rubric was trimmed to what the lead must say; re-run 3 times each,
0.2.4 scored 0 of 3 and 0.2.6 2 of 3. The new failing run was not read.
`--case` keeps only its last value, so run one case per call or none to run all.

## Code rules (the user's, binding)

- No comments of any kind in code. ASCII punctuation only, never en or em dashes, in code.
- TypeScript strict, no `any`. Const maps or literal unions, no enums. Booleans `isX`/`hasX`.
- Methods under 50 lines and under 15 cognitive complexity.
- Pure logic (phrase matching with diacritic folding, enforcement decision, code-file test,
  roster grouping, band text) in `$`-free modules so tests cover them directly.

## Test rules (the user's, binding)

Every assertion compares against an expected value independent of the code under test:
hand-derived from the input, a spec rule, a round-trip property or real data. No tautologies:
no expected value computed by the tested code or a copy of its logic, no test whose only subject
is a test helper, no assertion on what the setup just wrote. For every test, name a plausible bug
that makes it fail; otherwise rewrite or delete it.

## Done-check

`claude plugin validate <mod>`, `tsc -p <mod>` (or the skill's out-of-folder tsconfig before the
first load) and `claude plugin test <mod>` all pass, then a live load in a session shows the band,
`/lead`, the trigger, both tools and the block working.
