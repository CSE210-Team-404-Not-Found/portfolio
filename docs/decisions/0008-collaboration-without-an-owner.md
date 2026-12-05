---
status: proposed
date: 2026-12-04
decision-makers: Maximilian Wei (proposed)
---

# ADR-0008: Collaborate on projects without an owner, each person keeping their own copy

## Context and Problem Statement

Several people should be able to work on one project (Issue #40) and be
credited for it, without strangers adding themselves or adding others
to a project (Issue #5). The client has no backend, and a user's records live
in their own PDS. Where does a shared project live, and who decides who
is on it?

## Considered Options

* A backend holding write access to a delegated owner's PDS
* Each person keeps a copy, and the owner's copy decides (Owner/Editor)
* Each person keeps a copy, and nobody owns the project

## Decision Outcome

Proposed option: **each person keeps a copy, and nobody owns the
project**. This changes the Owner/Editor roles agreed in the team
meeting: with an owner, the owner deleting their account breaks the
project for everyone, which is the same weakness as the backend option.

* Every copy has the same `projectId`. Copies sync by reading each
  other's public records, so nobody writes to anyone else's PDS.
* Each person's `collaborators` list is their own: the people they
  accept changes from.
* Someone shows as joined, and is credited, only when you list each
  other. This is worked out from both records and never stored, so
  neither side can claim it alone.
* You invite someone by adding them to your list and sending them a
  link. The link only works for people you list. Open links that anyone
  can use were put off: they'd need approving each person afterwards.

### Consequences

* Good: anyone can leave or delete their account and the others keep
  working.
* Good: no backend and no write access to anyone else's PDS.
* Neutral: each collaborator's copy is read when a project opens, so
  checks grow with the number of collaborators (at most 50).
* Bad: copies can differ until someone opens the project and syncs.
* Bad: no single list of members. Each person sees their own.

## Pros and Cons of the Options

### A backend holding write access to the owner's PDS

* Good: one copy, always up to date.
* Bad: a server to run, holding long-lived write access. Blob uploads
  aren't limited to our records, so that access is PDS-wide.

### Each person keeps a copy, and the owner's copy decides

* Good: one person settles conflicts and membership.
* Bad: if the owner deletes their account, nobody can sync or add people.

### Each person keeps a copy, and nobody owns the project

* Good: no single point of failure.
* Bad: membership and conflicts are each person's own choice, so copies
  can disagree.
