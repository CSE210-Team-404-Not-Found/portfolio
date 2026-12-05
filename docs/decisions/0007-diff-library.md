---
status: proposed
date: 2026-12-04
decision-makers: Maximilian Wei (proposed)
---

# ADR-0007: Use the `diff` package to show collaborators' changes

## Context and Problem Statement

The review page (#40) shows what changed between your copy of a project
and a collaborator's, with removed words struck through and added words
highlighted. Do we write the diff ourselves or use a library?

## Considered Options

* Write our own word diff
* `diff` (jsdiff)
* `diff-match-patch` or `fast-diff`

## Decision Outcome

Proposed option: **`diff`**, published from the
[jsdiff](https://github.com/kpdecker/jsdiff) repository. Its `diffWords`
returns exactly the added and removed words the page shows. Note the npm
name is `diff`; the unrelated `jsdiff` package is not it.

Only `collaboration/review/version-diff.ts` imports it, so it can be
swapped out there.

### Consequences

* Good: a tested algorithm instead of one we maintain.
* Neutral: routes aren't lazy-loaded, so it's in the main bundle.
* Bad: one more dependency to keep updated.

## Pros and Cons of the Options

### Write our own word diff

* Good: no dependency.
* Bad: slow on long descriptions, and more code to test.

### `diff` (jsdiff)

* Good: word-level diffs, no dependencies, TypeScript types included.
* Bad: easy to confuse with the unrelated `jsdiff` package.

### `diff-match-patch` or `fast-diff`

* Good: well known and fast.
* Bad: character-level, so word highlighting needs extra work.
