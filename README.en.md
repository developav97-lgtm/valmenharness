# ValmenHarness

> 🇪🇸 Versión en español: [README.md](README.md)

**An enterprise agentic harness.** A deterministic engine for state, specifications and
configurable gates that installs **inside** the coding agent you already use (Claude Code,
Codex, opencode, Cursor, DSH) instead of replacing it.

## What it is, and why

Coding agents are good at writing code and bad at remembering how a team works. Prompts and
agent profiles are tied to one runtime, the state of a task lives in a conversation that can be
compacted away, and "the agent reviewed and approved it" is not something you can audit.
ValmenHarness moves that knowledge out of the model and into a contract: tickets with a
validated structure, an append-only history, gates that ask a model for **verifiable facts**
and let code make the decision, and human approvals the agent cannot grant itself. The same
engine sits behind a CLI, an MCP server, a local web app (Mission Control) and a phone bridge,
so every entry point gives the same verdict.

> **Status: under construction.** The MVP is in active development. What works today is listed
> below together with its evidence, and so is what does not.

## Highlights

Measured on real orchestrated runs against SaiOpenCloud, a production multi-tenant SaaS, during
the week of October 26 – November 1, 2026 (source:
[`docs/revision-corridas-saiopencloud-20261026-1101.md`](docs/revision-corridas-saiopencloud-20261026-1101.md),
a read-only review compared with the previous week):

- **Analysis-gate approval went from 13% to 55%** after the fixes of October 23 (52 approvals out
  of 94 evaluations).
- **Questions escalated to the product owner dropped from ~89 to ~34** per week; feature
  orchestrators batched their questions.
- **27 tickets closed in a single orchestrated run**, with end-to-end tests on macOS and on
  Windows/EC2 and the feature marked `complete`.
- **Zero mid-run partitions** (down from 12) and **zero points left in `verified`** (down from 14).
- **Repeated runs on the same `stateHash` fell from 25 to 9.**
- **1,348 tests against 57 real tickets**, no network and no API keys required.

The same review is candid about what went wrong: token spend was far too high (an estimated
~7,600 USD at public API prices in three days), the bottleneck moved to the `plan` gate, and an
interrupted run left work uncommitted. Each finding comes with a proposed fix, ordered by savings.

## Screenshots

Captures of the Mission Control design prototypes (the UI is in Spanish).

![Home: what is waiting for your decision](docs/disenos/mission-control/capturas/inicio.png)
*Home: the items waiting for a human decision (ratify, run your tests, a gate in review), live agents and today's activity.*

![Features: a feature decomposed into tickets](docs/disenos/mission-control/capturas/features.png)
*Features: a feature moving through brief, spec, design, graph, tickets and verification, with its tickets grouped by slice.*

![Agents: live view of parallel agents](docs/disenos/mission-control/capturas/agentes.png)
*Agents: parallel agents placed on the ticket lifecycle, with phase, model and elapsed time, plus a pending question for the human.*

![Models: which model does each job](docs/disenos/mission-control/capturas/modelos.png)
*Models: the active routing profile, per-phase model overrides, and the models behind the gates and reviewers.*

## Start here

| If you want to… | Go to |
|---|---|
| **Use it in your project** with Claude Code | [`docs/15-PUESTA-EN-MARCHA.md`](docs/15-PUESTA-EN-MARCHA.md): twenty minutes, including the text you paste into the agent |
| **Have your agent install it** | The [text to paste](docs/15-PUESTA-EN-MARCHA.md#para-el-agente-el-texto-que-se-le-pega) at the end of that guide |
| **Understand why it exists** | [`docs/00-VISION.md`](docs/00-VISION.md) and [`docs/13-RECORRIDO-COMPLETO.md`](docs/13-RECORRIDO-COMPLETO.md): one ticket from start to finish |
| **Try it** | `git clone && npm install && npm test`: 1,348 tests against 57 real tickets, no network or keys |

> The design documents in [`docs/`](docs/README.md) are written in Spanish.

The short path, if you already have Node 22 and an agent:

```bash
git clone https://github.com/developav97-lgtm/valmenharness.git ~/valmenharness
cd ~/valmenharness && npm install && npm run build
ln -sf ~/valmenharness/packages/cli/dist/main.js ~/.local/bin/valmen

cd ~/your-project
valmen adopt && valmen sync && valmen doctor   # doctor tells you what is missing, with the command to fix it
valmen routing set --preset suscripcion        # Claude Code for all four roles
valmen mcp --install                           # put the harness within your agent's reach
```

**Claude as a provider, without pasting a key.** If you already use Claude Code, the harness
reads its session token (from the Keychain on macOS, from `~/.claude/.credentials.json` on
Linux) and never rewrites it: the `refresh_token` belongs to Claude Code's CLI, and two clients
refreshing at the same time break the session. With an API key instead:
`valmen provider set anthropic --key sk-ant-…`, which **tests the key before saving it** and
writes nothing if the key does not work.

> **Watch out for the larger models.** Measured on 2026-10-05 with an active Max session: through
> this path only `claude-haiku-4-5-20251001` responds. With Sonnet, Opus and Fable the provider
> returns a 429 "Error" that is not a quota issue, even though `claude -p` works with the same
> account. Today the `suscripcion` preset is not runnable as shipped; details and raw outputs are
> in `docs/04-PROVEEDORES.md` (§1.1 and §4.3).

| Provider | How it authenticates | Who it is for |
|---|---|---|
| `claude-code` | subscription, read from its CLI | people already paying for Claude Code |
| `anthropic` | API key | people billed per token |
| `codex` | subscription, read from its CLI | people already paying for ChatGPT |
| `openrouter`, `deepseek`, `moonshot`, `qwen`, `zhipu`, `opencode-go`, `opencode-zen`, `ollama` | API key, or local | everyone else |

Models are chosen **per role**, not in a loose config file: `valmen routing show` tells you where
each role's model comes from, and `valmen routing set` changes it. It is the same file the UI
edits, so the two entry points cannot drift apart.

## The problem

Agentic development works, but the knowledge of _how_ to work gets lost and duplicated:

- **Configuration is tied to one runtime.** Switching agents means migrating prompts, agents and
  skills by hand: the same 12 profiles in two or three formats, silently diverging.
- **State lives in the conversation.** If the model compacts its context, the thread is lost. Two
  machines look at the same repository and see different things.
- **Gates are either human or nonexistent.** "The agent reviewed and approved it" is not
  auditable.
- **There is no way to manage a large feature.** A new module (screens, components, reports,
  configuration) does not fit in a single ticket.
- **Fields that depend on a human filling them in stay empty.** Verified: 1 usage-traceability
  entry across 57 tickets.

## What it does

| Capability                                                                                                   | Status                                        |
| ------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| **Ticket contract parser**: restricted frontmatter, 15 sections, 7 append-only JSON blocks                   | Implemented and verified against 57 real tickets |
| **Validator with literal equivalence**: same rules, same messages, same exit codes                           | 29 tests, including the rejection side        |
| **Schema v2**: `CHORE`/`DOCS` types, `blocked` state, closed enum for evidence                               | Defined                                       |
| **`valmen` CLI**: `validate`, `list`, `show`, `index`, `migrate`, `sync`, `adopt`                            | Implemented and verified                      |
| **Ticket migration to v2**: never touches the append-only history, idempotent                                | Implemented and verified                      |
| **Projection to `AGENTS.md`**: `.valmen/` is the single source of truth                                      | Implemented and verified                      |
| **Adopting an existing project**: profiles it, deletes nothing                                               | Implemented and verified                      |
| **Gates with three evaluators**: `command`, `jev` and `llm-judge` behind one contract                        | Implemented and verified                      |
| **Plan-gate calibration**: 57 real tickets, $0.0074, 25% approval                                            | Verified against the real endpoint            |
| **Gate screen**: runs the gate, shows the frozen receipt and records the human decision                      | Verified against the real endpoint            |
| **Per-agent adapters**: `.codex/`, `.claude/`, `.opencode/` from a single source                             | Implemented and verified                      |
| **Mission Control**: tickets, gates under review, configuration and providers from the app                   | Implemented and verified                      |
| **Per-role routing**: three presets, thirteen roles, and the model actually reaches the real call            | Implemented and verified                      |
| **Configuration chat**: the model proposes, the code validates, the human decides                            | Verified against the real model               |
| **Spec-Driven Development**: features with a spec, RFC 2119 deltas, decomposition into tickets               | Designed                                      |

## The thesis

> **The harness is not the agent. The harness is the contract that makes the agent trustworthy.**

Five non-negotiable invariants:

1. **Authorization before action.** Investigating, explaining, reviewing and auditing are
   _read-only_ operations unless implementation is explicitly requested.
2. **Code rules over the model.** Whatever can be decided in code is decided in code. A model
   only evaluates semantic propositions that code cannot compute.
3. **No bytes through the model.** Copying or archiving artifacts uses shell commands with
   structural verification. A model that summarizes or truncates silently corrupts the audit
   trail.
4. **A single writer.** No file has two concurrent writers without coordination.
5. **Human gates are blocking.** While a required approval is missing, the engine does not
   write, publish or deploy.

## Verification status

The numbers in this repository are not estimates. They come from auditing 57 real tickets from a
production project and the CLI that manages them:

| Claim                                   | How it was verified                                                                                     |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| The parser accepts all 57 real tickets  | Equivalence test over the production fixture                                                            |
| It reproduces the exact volumes         | 1,851 events · 137 points · 166 QA cycles · 177 evidence items · 137 retests · 61 closures              |
| The validator rejects the same things   | 22 rejection tests with exact message and exit code                                                     |
| Migration does not touch the history    | Deep comparison of the 7 JSON blocks before and after, across 57 tickets                                |
| There are five exit codes, not three    | Extracted from the source code: `2` schema, `3` invariant, `4` history, `5` reference, `6` ambiguous    |
| `evidence.kind` drifted to 30 values    | Root cause: it is the **only** field in the contract that is not validated                              |
| 55 of 137 points stayed in `verified`   | `BLOCKING_POINT_STATES` excludes `verified` on purpose; there is no closing rule                        |

## Getting started

```bash
git clone <repo> && cd valmenharness
npm install
npm test
```

The tests run against a fixture of 57 real tickets included in the repository. **They need no
network and no API keys**: the engine is deterministic and is tested without calling any model.

> **About the fixture.** These are 57 tickets from a production project with their structure
> intact (15 sections, 7 JSON blocks, 1,851 events, 137 points) and identifying data replaced:
> tenant subdomains, local paths and client names. The shape is real, which is what makes the
> equivalence suite useful; the sensitive content is not.

```bash
npm run typecheck   # strict tsc
npm run test        # 248 tests
```

## Structure

```
packages/
  core/          Pure domain: contract, parser, validator, migration, fs.
  adapter/       Projection of .valmen/ to AGENTS.md and project adoption.
  gate/          Decision engine and receipts. Pure logic, no network.
  gate-command/  Deterministic command-based evaluator. No cost, no network.
  gate-jev/      Evaluator using TypeSafe Jev: calibrated probabilities.
  gate-llm-judge/ Evaluator using a chat model, as a fallback.
  credentials/   Credential resolution, in one place.
  server/        Mission Control: local server and providers screen.
  mcp/           MCP server: the harness within an agent's reach.
  cli/           Command surface.
tests/
  fixtures/      57 real tickets, for the equivalence and migration suites
  equivalence-*  Accept and reject exactly what the reference CLI does
  migrate        History intact, idempotency, abort without writing
  adapters       Deterministic projection and edit detection
  adopt          Project profile, deleting nothing
docs/            Full design: vision, architecture, engine, gates, roadmap
```

## Usage

```bash
valmen adopt            # profile the project and create .valmen/
valmen sync             # project .valmen/ to AGENTS.md
valmen doctor           # what is missing, with the exact command that fixes it
valmen provider set <id> --key <key>     # test the key and save it only if it works
valmen routing show     # which model runs each role, and where it comes from
valmen validate --all   # validate the registry against the contract
valmen index --check    # detect a stale index (for CI)
valmen gate plan --id BUGFIX-POS-ALGO-20260921    # evaluate the plan and emit a receipt
valmen migrate          # bring the registry to the current schema
valmen serve                                       # Mission Control on 127.0.0.1
valmen mcp --install                               # the harness, within the agent's reach
valmen hermes connect                              # and gate notifications on your phone
valmen hermes brief                                # what is waiting, what stopped, what closed
```

### From the agent, no terminal needed

```bash
valmen mcp --install   # registers the server in opencode.json and in Claude Code's .mcp.json
valmen mcp --global    # and in codex's config.toml; `valmen mcp` prints the one for DSH
```

From then on, the workflow does not start in a console: you describe a problem to the agent, and
the agent creates the ticket, writes the diagnosis, validates it against the contract, evaluates
the gate and moves the state forward. Thirty-eight tools, all calling the same engine as the CLI.
Two implementations could return two verdicts on the same ticket, which is exactly what the
harness exists to prevent.

Where the client does not speak MCP, the path is still open: `valmen` is a CLI, so any agent with
a shell (opencode, codex, Claude Code, DSH) can do the same by typing the command. Both doors are
the same: the MCP server is the CLI over a different transport.

**What is missing is also by design:** there is no tool to approve a gate. Approval belongs to a
person, and an agent able to grant it would turn the control into a formality. An agent can walk
`intake → analyzed → planned` but cannot cross into `approved`. The same applies to anything the
person decides in their own words (an approved QA, a waiver, a standard coming into force): the
agent **quotes** those decisions and never writes them.

### From your phone

The harness does not integrate messaging itself: it delegates to
[Hermes Agent](https://github.com/NousResearch/hermes-agent), which already speaks twenty-one
platforms. What is built here is the bridge.

```bash
valmen hermes connect   # registers the server in ~/.hermes/config.yaml and installs the skill
valmen hermes status    # what is missing, out of the four things that can be missing
valmen hermes test      # a test message: the first thing to run
```

From then on, a gate waiting for a decision reaches your phone:

```bash
valmen hermes notify    # notifies about waiting gates and stopped processes
valmen hermes brief     # the report: what is waiting, what stopped, what closed
```

A notification for a `low` or `normal` risk gate carries a short code, and the decision comes
back through a channel the agent does not control:

```bash
valmen gate-decide --code 5YF9-4NR5 --decision approve --actor juan
```

**The risk ceiling is enforced by the engine, not by configuration.** No token is issued for
`high` or `critical` risk, for a ticket with migration, container or sync impact, or for a
process gate: a deployment step is approved on the machine, with the diff in front of you. There
is no flag to bypass it, and there is a test that asserts it.

And there is no MCP tool to approve, for the same reason there is none for any of this: if
approval traveled as a tool, the harness could not tell a human decision from an agent's
assertion, and a prompt injection in a ticket body would be enough to approve it.

### Providers and models

The harness speaks **four provider dialects**, and the catalog decides which one each model
uses, not the user, who has no reason to know that a codex `gpt-*` goes through `/responses`
while the same `gpt-*` through a gateway goes through `/chat/completions`:

| Dialect | Who speaks it | Structured output |
|---|---|---|
| `openai-chat` | GLM, Kimi, DeepSeek, almost everyone | `json_schema` |
| `openai-responses` | codex and Zen `gpt-*` models | streamed text |
| `anthropic-messages` | **Claude**: its API, the Claude Code subscription and Zen `claude-*` models | forced tool call |
| `opencode-models` | the opencode catalog | — |

A model whose dialect is not implemented **fails before spending the call**, with a message that
says so: sending the request to the wrong route would return a provider error about something
else entirely.

### Mission Control

```bash
valmen serve                # → http://127.0.0.1:4173
```

The server **has no business logic**: every endpoint calls the same engine as the CLI. If a UI
button and a command could diverge, what you see on screen would be a lie.

The first screen is **provider configuration**, and it solves a concrete problem: setting up a key
should not require editing a file or exporting a variable.

- **It is tested before saving.** A badly pasted key fails on the screen, not halfway through a
  gate. If the test fails, nothing is written.
- **The key is never shown again.** The status reports whether it is configured and how long it
  is (to spot a truncated key), but never its value.
- **Subscription providers are not pasted by hand**: the token is read from the CLI that already
  authenticated them, so there is no second source of truth.
- The credentials file is kept with `600` permissions and keeps its comments.

### Automatic gates

The gate does not ask a model whether it approves something: it asks for **verifiable facts** and
code decides with thresholds.

```bash
valmen gate plan --id <TICKET> --dry-run   # evaluate without writing the receipt
```

`approve` exits with 0; `block` and `review` exit with 3. Each evaluation leaves an append-only
receipt in `.valmen/receipts/` with the frozen context, the probabilities, the exact model
version and the measured cost.

**Three evaluators, chosen by what the gate needs:**

| Evaluator   | When                                          | Cost     | Latency |
| ----------- | --------------------------------------------- | -------- | ------- |
| `command`   | every proposition has a command               | **$0**   | ~50 ms  |
| `jev`       | semantic judgment is needed · **default**     | $0.00007 | <1 s    |
| `llm-judge` | when Jev is not available                     | $0.0009  | 1–30 s  |

Selection is automatic and follows the order that saves money: **whatever can be decided in code
is decided in code**. `--evaluator` forces a specific one.

A 7-proposition gate costs **~$0.00006** and takes less than a second.

`adopt` and `sync --check` are the two commands meant to be run first: the first writes nothing
the user cannot review, and the second writes nothing at all.

## Design

The full design (15 documents, in Spanish) lives in [`docs/`](docs/README.md). The most useful
ones for evaluating the project:

| Document                                                                     | Contents                                                          |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| [`docs/00-VISION.md`](docs/00-VISION.md)                                     | What it is, the thesis, the invariants, what it is NOT            |
| [`docs/13-RECORRIDO-COMPLETO.md`](docs/13-RECORRIDO-COMPLETO.md)             | One ticket from start to finish: who decides and what it costs    |
| [`docs/03-GATES.md`](docs/03-GATES.md)                                       | Automatic gates with TypeSafe Jev, verified against the OpenAPI   |
| [`docs/09-MIGRACION-SAICLOUD.md`](docs/09-MIGRACION-SAICLOUD.md)             | The real, verified contract and the migration plan                |
| [`docs/10-ROADMAP.md`](docs/10-ROADMAP.md)                                   | Phases and acceptance criteria                                    |
| [`docs/12-FUNCIONALIDADES-PROXIMAS.md`](docs/12-FUNCIONALIDADES-PROXIMAS.md) | Prioritized catalog of proposed features                          |

## Author

Built by **Juan David Andrade** at **ValMenTech**.

## License

MIT. See [`LICENSE`](LICENSE).
