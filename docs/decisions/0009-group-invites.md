---
status: proposed
date: 2026-12-07
decision-makers: Maximilian Wei (proposed)
---

# ADR-0009: Group invites that connect everyone who joins through them

## Context and Problem Statement

[ADR-0008](0008-collaboration-without-an-owner.md) gives every collaborator
their own copy and their own list of collaborators. Invites are one to one:
Alice lists Bob and sends him a link. When five people start a project
together, each person who accepts is connected to Alice and to whoever had
joined before them, but the people who joined earlier never get the
newcomers on their lists. For five people to all see each other, they have
to add each other by hand: 20 list entries.

How can a group start a project together and all be connected, without
anyone writing to anyone else's PDS, without an owner, and without letting
someone push strangers onto other people's lists (Issue #5)?

## Considered Options

* Members add later people by hand (today)
* The project's creator is trusted: everyone they list is connected to everyone
* A group invite, with the members stored in a new `groupInvite` record
* A group invite, with the members stored in a field on the creator's copy
* A group invite, with the members in the link

## Decision Outcome

Proposed option: **a group invite, with the members in the link**. Anyone
can make one from their own copy, naming the people in it. Everyone who
joins through it is connected with everyone else who joins through it. The
invite only matters while people are joining. After that, everything is
personal, exactly as in ADR-0008.

The rules:

1. **Anyone can create a group invite** from their copy of a project. They
   name its members. **A link's list can't change.** Adding someone later
   means a new link.
2. **Only people the creator lists can use the link,** as with one-to-one
   invites. Anyone else sees "This invite isn't for you". A forwarded or
   leaked link adds nobody.
3. **Joining connects you with the group.** You see every member and who
   has joined. You can untick anyone you don't want changes from. Accepting
   connects you with every member who joins, except those you unticked.
4. **It only affects the invite stage.** Once everyone named has joined, or
   30 days have passed, the group has no further effect.
5. **After that, everything is personal.** Removing someone changes only
   your own list. The group doesn't add them back.

### Consequences

* Good: a group of any size ends up connected with one link and no
  manual adds.
* Good: no owner. Any member can start a group, and anyone leaving or
  deleting their account leaves everyone else's connections in place.
* Good: nobody can add people to your list. You chose to join a group whose
  members you saw, and you work from your own saved copy of that list.
* Good: nothing new is stored for the creator, and they can make as many
  group links as they like.
* Neutral: a group's member list is in its link, so anyone who has the link
  can see it. Collaborator lists are already public.
* Bad: people who joined earlier pick up later members the next time they
  open the project, not straight away, because nobody writes to anyone
  else's PDS.
* Bad: links are long, about 32 characters per member.
* Bad: while a group is open, opening the project does a few more reads.

## Pros and Cons of the Options

### Members add later people by hand

* Good: nothing to build.
* Bad: 20 manual adds for five people. In practice groups end up
  partly connected, and changes only reach everyone through whoever
  everyone is connected to.

### The creator is trusted

* Good: simple to explain.
* Bad: reintroduces a special person, which ADR-0008 avoided.
* Bad: if the creator can keep adding people, everyone trusts them with
  every future addition.

### A new `groupInvite` record

* Good: short links, and as many invites as the creator wants.
* Bad: a new record type for a list that is only read once, when someone
  accepts.
* Bad: it doesn't make the list fixed. The creator owns the record and can
  edit it, like anything in their PDS.

### A field on the creator's copy

* Good: short links, and no new record type.
* Bad: one open group invite per person per project. A new one replaces
  the old, and the old link stops working for anyone who hadn't joined.
* Bad: the creator's app has to clear the field once the group is done.

### The members in the link

* Good: nothing stored for the creator, and no limit on invites.
* Bad: long links.
* Bad: anyone can edit the link. That's harmless: the person opening it sees
  exactly who is listed before accepting, and only people the creator lists
  are shown (see below).

In every option, what makes the list fixed is the joiner's saved copy of it,
not where the creator keeps it. So the creator's side can be the simplest one.

## Implementation

### The link

```
/invite/<creatorDid>/<rkey>?group=<did>,<did>,…&expires=<datetime>
```

The same route as one-to-one invites, with two optional search params,
checked by the route's `validateSearch`:

* `group`: the members' DIDs, comma separated, at most 49. Each must be a
  DID. The creator isn't in it; they're in the path.
* `expires`: when the invite stops working, 30 days after it was made.

Without `group`, the page is the one-to-one invite it is today.

### Records

One new optional field on `com.at-folio.project`, **`group`**: the joiner's
own saved copy of the group, while it's open.

```
group: { members: did[], expiresAt: datetime, skipped: did[] }
```

* `members`: the other members, as they were in the link when this person
  accepted, leaving out anyone the creator doesn't list. At most 50. The
  creator isn't in it: they're on the list from the start.
* `expiresAt`: from the link, but never more than 30 days after accepting.
* `skipped`: members this person doesn't want connecting: unticked when
  joining, or removed while the group was open. Picking up new members never
  adds anyone in it. Without it, someone you removed would be added back the
  next time you opened the project.

The field is optional, so existing records stay valid. Lexicon types can't
change once records exist, so this shape needs agreeing before the first
record is written.

The creator stores nothing new.

### Creating a group invite

In the Collaborators section of your own project, next to "Add a
collaborator":

1. **"Invite a group"** opens a dialog using the same account search, where
   you pick several people.
2. Creating it adds every member to your own `collaborators` list
   (`saveCollaborators`), so they show as Pending, as with one-to-one
   invites, and so the link works for them.
3. The dialog shows the link with a copy button.

The creator's copy gets no `group` field. They already list every member,
so there's nobody for them to pick up.

### Joining: the invite page

With `group` in the link, the page reads the creator's copy and the members'
copies (with the existing `projectCopyQuery`), then:

| Situation | Shown |
|---|---|
| The creator's copy is gone | "Invite not found" |
| Past `expires` | "This invite has expired" |
| The creator doesn't list you | "This invite isn't for you" |
| You already have a copy with this `projectId` | "You've already joined this project" |
| Otherwise | The project preview, then the creator and every member, each with Joined or Not yet and ticked, plus Accept and Decline |

Members the creator doesn't list are left out of the page and out of what is
saved. They could never join through this link, so this stops an edited link
from showing people who aren't really invited.

A member counts as joined if they have a copy of this `projectId` that lists
the creator.

**Accept** calls `copyProject`, as one-to-one invites do, with:

* `collaborators`: the creator, plus every member who has already joined
  and is still ticked;
* `group`: `{ members, expiresAt, skipped: the unticked members }`.

People who haven't joined yet aren't added now. They're picked up later, as
described below.

**Decline** writes nothing, as now. Nobody else finds out you declined, and
the group ends at the latest when it expires.

**Joining is getting your copy,** so each person joins a project through at
most one group. If a group link names someone who already has a copy, they
see "You've already joined this project", and they aren't picked up by, or
don't pick up, that group's members. They can add them by hand.

### Picking up members who join later

While a project page is open for its owner, if their copy has a `group`
that hasn't expired:

1. for each member who isn't on your list and isn't in `skipped`: check
   whether their copy of this `projectId` lists you, or has an open `group`
   that names you without you in its `skipped`;
2. add the ones that do to your `collaborators` list;
3. if every member is now on your list or in `skipped`, also remove `group`.

All in one save. If the group has expired, the save just removes `group`.
After that, opening the project does no extra reads for it.

Someone who joins later lists everyone who had already joined, unless they
unticked them. Two people who join at about the same time don't list each
other, since neither saw the other had joined, which is why their `group`
counts too: each adds the other, then lists them. If someone unticked you,
neither check passes, so you never add them, and both sides stay consistent.

The decisions are pure functions, so they can be unit tested on their own:

```
groupMembersToAdd(group, collaborators) → did[]
isConnectingWithMe(theirCopy, myDid, now) → boolean
```

and a hook, `usePickUpGroupMembers`, that checks those members' copies and
saves the result. The
existing status, credit and sync code is unchanged: it keeps working from
personal lists, which now fill in by themselves.

**Removing someone while a group is open** also adds them to `skipped`, so
they aren't picked up again.

### What doesn't change

* One-to-one invites: the same route, without `group`.
* Status, credit, sync and review: they only use `collaborators`.
* Nobody writes to anyone else's PDS. Every write above goes to the
  signed-in person's own PDS.

### Tests

* **Unit:** `groupMembersToAdd` leaves out skipped and already listed
  members; reading the `group` and `expires` params; the saved expiry is
  never more than 30 days away.
* **Page tests (project page):** members who list you are added; `group` is
  cleared when everyone is on the list or skipped, and when it has expired.
* **Page tests (mocked servers):** creating a group invite; the invite page
  when expired or cut short; members the creator doesn't list left out;
  accepting with some members unticked; removal adding to `skipped`; taking
  someone's changes doesn't copy their `group`.
* **End to end:** `collaboration-group-link.test.ts`. Five people join
  through one group link, and then all five are joined with each other,
  every page credits the other four, and a change from Eve reaches the
  others straight from her copy, not through one person. Also: a member
  unticks someone when joining, and is never connected to them; two people
  join at the same time and still connect; someone removed while the group
  is open isn't added back; and the others keep syncing after the creator
  deletes their copy.
  `collaboration-five.test.ts` stays as it is, for one-to-one invites.

### Docs

* [Collaboration](../collaboration.md): a "Group invites" section, the
  invite page's call tree, and what each write refreshes.
* [E2E tests](../e2e-tests.md): the updated five-person test.
