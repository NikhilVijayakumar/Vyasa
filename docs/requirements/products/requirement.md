# Products in Vyasa (draft, not grilled)

Decided with the owner on 2026-12-15. Vyasa moves from workspaces to products. Delivery flow: [delivery-workflow](../delivery-workflow/requirement.md). Company and division data live in Dhi; employees, roles and workflows live in Samanvaya (Riddhi studio).

## Company

Vyasa and every internal tool and product belong to **Software Solution** (Dhi company `CO002`, its `apps` list). Entertainment is the other company. **Dhi's Operations team is shared by both companies.** It is not a Vyasa team; Vyasa reads it from Dhi, read-only.

## Product and workspace

| | Product | Workspace repository |
|---|---|---|
| What | An internal tool or product of the company (the "client project") | A proof of concept or other code with no client |
| Owner | Its own **dedicated product owner** | The general product owner |
| Focus | Primary: the landing page of Vyasa | Supporting: workspaces stay as the way to develop more |

Both are supported. A product starts directly from Vyasa: select the repository, start the product.

## First start needs human approval

The first time a repository is started as a product, the person approves:
1. the **repository** (path, remote);
2. the **framework and stacks**, detected from `package.json` and `pyproject.toml` (existing detection, see `team.py` and `stacks.json`);
3. the **employees assigned**, chosen from the stacks.

Later starts reuse the approval; a changed framework or stack asks again.

## Dedicated product owner (in Samanvaya)

One AI employee per product, in the product's own division, created in Samanvaya (seed script in Chakra, as for Dhi, edited afterwards in Samanvaya). Not the entertainment product owner: different company, different work (development). The product owner:
- talks to Dhi and the Operations team on everything, AI to AI;
- reports through **Yojana**, the same way Riddhi does: per task the **model used, tokens burned and time**, plus what is completed, pending and tested. Hours alone say nothing about AI work;
- receives work from Dhi with definite budgets (later; until then work is started directly);
- **proposes features** (see below).

The general product owner covers workspace repositories.

## Workflows (one per kind, each with its own list of environments and reason)

Design improvement, product development, performance improvement, security improvement, code improvement, prototype. Each is a Samanvaya workflow with its own stages, roles and **environments** (where it runs and what it may touch, for example prototype: HTML in a scratch folder, no production code), and the reason it exists. The exact steps and environments per workflow are to be agreed before they are seeded.

## Operations team in the work

Dhi's Operations team is **AI employees**. There are no hold or escalate buttons in Vyasa: holding, escalating and flagging blockers happen between the AI employees (Dhi and the product owner), recorded on the Yojana task. Vyasa shows the result, read-only.

## Feature proposals (two gates before the human)

AI work is tracked in Riddhi's Yojana; human work in Dharma's Yojana. A proposal crosses from one to the other.

1. The product owner studies the app and drafts a proposal. **The product owner decides whether to pass it to the Operations team.**
2. It travels as a task in **Riddhi's Yojana** to the AI Operations team. AI employees discuss it: functional, technical and design as needed.
3. It moves into the **Dhi workflow**. A human-facing proposal lives in Dhi's common operations project (the "human proposal" project) in **Dharma's Yojana**.
4. **The AI director decides whether to share it with the human user.** Declined proposals never reach the user.
5. The user approves or declines. Only then does development start.

A proposal is a task of kind `proposal` in the product's Yojana project (Riddhi). States: `todo`/`doing` in discussion, `blocked` held (reason in `blocker_reason`), `waiting_on_human` shared with the user, `done` decided (`output_ref` is `approved` or `declined`). The AI employees create and move it through Chakra's studio; Vyasa lists it and records the user's decision.

Vyasa only writes its request to its own app's Yojana in Riddhi and reads the answer there. **Dhi reads the request, writes the human proposal into Dharma's Yojana, and writes the approval or decline back onto the Riddhi task.** Vyasa never reads or writes Dharma (see Data boundary).

## Proposal task contract (for Dhi and the AI employees)

Create and move proposals with Chakra's studio ops, in the product's Yojana project (the one linked to the product's repository):

| Step | Op | Record |
|---|---|---|
| Product owner drafts and passes it on | `studio.taskAdd` | `title`, `description` (up to 2000 characters), `kind: "proposal"`, `assignee_id` = the Operations employee |
| Operations and the teams discuss | `studio.taskUpdate` | `status: "doing"`; discussion notes go in the task's comments or `output_ref` is left empty |
| Held by an AI employee | `studio.taskUpdate` | `status: "blocked"`, `blocker_kind: "other"`, `blocker_reason` (shown to the person) |
| AI director shares it with the person | `studio.taskUpdate` | `status: "waiting_on_human"`; Dhi also writes the human proposal into Dharma's Yojana |
| The person decides (Vyasa) | `studio.taskUpdate` | `status: "done"`, `output_ref: "approved"` or `"declined"` |

Only a task in `waiting_on_human` shows Approve and Decline in Vyasa. Dhi reads `output_ref` to learn the decision and then closes its Dharma task. A decided proposal gets no artifact review.

## Data boundary

Vyasa builds the apps with virtual employees (it replaces Claude with OpenSpec and OKF). It reads and writes only the Software Solution studio data: the Riddhi rows of app `vyasa`, plus Dhi's company, division and Operations data (read-only). It never reads Dharma human data, Karma, or the entertainment Riddhi data (kathasutra, chitrakathasutra, naradasutra, vani). All development employees stay under app `vyasa`; the other tools get no studio of their own.

## Not yet decided

- Steps and environments of each workflow.
- How each app gets its own product owner inside app `vyasa`: one role per app in the shared engineering division (needs `repo_work` in Chakra to pick the app's owner), or a division per app.
