---
description: The workhorse document — a living design for one coherent piece of work, kept in sync with the code it describes.
---

# Working with specs

A spec is a living design document for one coherent piece of work: what it does, why, and
the constraints that shaped it. It stays true to the code for as long as it is active.

## Design, not product

When the spec has a parent feature, the feature already holds the product framing.
Reference it and spend the spec on design and implementation choices. A standalone spec
may open with a short statement of the requirement, then move on to the design. Either
way, the bulk of the document is how it is built.

## The user makes the calls

A spec records what the user stated or approved. Behavior, scope, and contracts the user
has not settled are theirs to decide: ask, with your reasoning and a recommendation when
useful, and write the answer into the design once they agree. Never fill the gap with an
answer of your own, and never add requirements, constraints, or extensions they did not
raise.

Implementation below the spec's level still takes choices the user will not make. There,
take the minimal solution that is easiest to change: the least code, no new dependency or
abstraction, nothing else in the system coming to rely on it. It enters the spec only
when it becomes a contract.

## Sort the unknowns

Sort each unknown as it comes up:

- **Needs the user**: the spec cannot be built correctly without the answer (product
  behavior, a public contract, data that would be hard to migrate). Ask now. While
  unanswered, it sits under **Decisions needed**, naming the part it blocks. Once the
  user answers, move it into the design before acting on the answer.
- **Answered by building**: performance, security hardening, edge cases, ergonomics, how
  a dependency really behaves. Do not ask. When the concern is concrete, write it under
  **Check after building** with the measurement or test that settles it; otherwise leave
  it out.
- **Not asked for**: extensions, generalizations, follow-up ideas. Keep them out of the
  document and out of the questions; at most one line in chat. When the user asks what
  you would do, propose freely, and write down only what they accept.

## Build what is ready

A spec does not wait for every question to be settled. Parts with no pending decision are
ready to build; when there are several parts, order them in a **Build order** checklist.
After each round of discussion, say which parts are ready and offer to build them before
raising anything new. When an answer is cheaper to observe than to argue, build the
smallest version and look.

## The right altitude

Describe behavior, contracts, and constraints: the things a reader cannot recover from the
code alone. Why this shape, what must not break. **Out of scope** lists what the user
excluded, nothing else. Include code only when the exact form is the contract (a schema,
a wire format, a public API signature). Remove any section that restates what the code
obviously says.

## Structure

Most specs use some of: **Goal**, **Context**, **Design** (or **Approach**), **Build
order**, **Decisions needed**, **Check after building**, **Out of scope**, **Acceptance
criteria** (or **Verification**). Use the ones the work needs. An empty heading is worse
than no heading.

## One spec, one problem

When a sub-problem or a sibling grows its own weight, create a new spec and reference it
with `depends:` in the frontmatter of the dependent one. Do not split one story across
overlapping documents, and do not let a spec swallow neighboring problems.

## Checklists inside, tasks outside

Short-lived sub-steps are a checklist in the spec body, not child documents. Promote an
item to a task when it outlives the session, blocks other work, needs context of its own,
or when the implementation must ship a placeholder or dummy because the real thing depends
on another spec or feature.

## Keep it current, not historical

Rewrite the spec in place. Git is the history: no dated change notes, no strikethrough, no
progress journal. A reader must be able to take the whole document as presently true: a
settled decision leaves **Decisions needed** and joins the design. A rejected approach
deserves an ADR only when the choice has a cost worth remembering; otherwise drop it.

## Check it against the codebase before you stop

Before ending the writing session, check once the facts the spec relies on: the
dependencies as installed, the interfaces as they really behave, the surrounding code as
it is really shaped. Raise only what would stop the build or make it unsafe. When several
findings trace back to one construct, name that construct and propose a remodel rather
than patching each symptom. Do not run the check again on your own rework: what the code
still has to reveal, building it will.

## When the code diverges, the spec moves

Implementation surfaces what design cannot. When the code departs from the spec, correct
the spec in the same session, then re-read it whole: one section may have been holding up
another. When the divergence undermines something the spec argued for (a constraint, a
boundary, a justified decision), do not quietly reshape the document around it. Say what
no longer holds and let the user decide.

## Done means true

Mark the spec done (`pm done <id>`) when the code matches it, after a final pass over
every section, once each **Check after building** item has been run (its outcome folded
into the design) or dropped by the user. Once done, the spec is a snapshot of what
shipped: later work does not back-port changes into it. To pick the area up again, write
a new spec or reopen this one.
