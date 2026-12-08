# Collaboration: implementation notes

How project collaboration (#40) is built, and the details that aren't obvious from
the code. For why it works this way, see
[ADR-0008](decisions/0008-collaboration-without-an-owner.md) (no owner, a copy each)
and [ADR-0007](decisions/0007-diff-library.md) (the `diff` package).

## The idea in one paragraph

Every collaborator keeps their own copy of a project in their own PDS. Copies share a
`projectId`. Nobody writes to anyone else's PDS: the client reads other people's public
records and writes only to the signed-in user's. Each person's `collaborators` list is
their own, and is the set of people they accept changes from. Someone is "joined" and
credited only when two people list each other.

## Where the code is

| Folder | What's in it |
|---|---|
| `client/src/collaboration/` | Logic with no UI: edit counts, status, finding and copying copies, query hooks |
| `client/src/collaboration/review/` | The review page's logic: text diff and the Take/Keep actions. Swappable on its own |
| `client/src/pages/project-page/collaborators/` | Collaborators section, its rows and search, the updates popup |
| `client/src/pages/project-page/ProjectCredit.tsx` | "with @carol, …" under a project's title |
| `client/src/pages/invite-page/` | `/invite/$did/$rkey` |
| `client/src/pages/review-page/` | `/profile/$handle/project/$rkey/review/$did` |

Only `collaboration/review/version-diff.ts` imports `diff`. To change how differences
are shown, replace that file and `pages/review-page/VersionDiffView.tsx`.

## How it fits together

### Routes

| Route | Page | What's shown |
|---|---|---|
| `/profile/$handle/project/$rkey` | `ProjectPage` | Everyone: the project with its credit line. The owner, while not editing: also the Collaborators section and the updates popup |
| `/invite/$did/$rkey` | `InvitePage` | The invited person: preview and accept. `$did/$rkey` is the inviter's copy. A group invite adds `?group=…&expires=…` |
| `/profile/$handle/project/$rkey/review/$did` | `ReviewPage` | The owner of `$rkey`: the diff against `$did`'s copy, plus Take/Keep |

All three are registered in `client/src/router.ts`.

### Where the data comes from

`useProject(did, rkey)` in `projects/useProject.ts` is the only hook that
loads a copy for display. It's where `collaborators`, `projectId` and `edits` enter the
UI, as fields of `ProjectContent`. Components pass those values down. Other people's
copies come from `projectCopyQuery` (see "One shared query" below).

### Call trees

Components, then the hooks they call, then the functions that reach a server.
"Your PDS" means a signed-in write through `signedInClient`. "Their PDS" means a public
read through `new Client(pdsUrl)` after `getPdsUrl`.

Collaborators section (owner, not editing):

```
ProjectPage
├─ CollaboratorsSection ── useSaveCollaborators → saveCollaborators → getRecord + putRecord (your PDS)
│  ├─ CollaboratorRow ── useProfile (AppView)
│  │                  └─ useCollaborationStatus → projectCopyQuery → findProjectCopy → listRecords (their PDS)
│  │                                            → getCollaborationStatus
│  └─ AddCollaborator ── useAccountSearch → searchActorsTypeahead (AppView)
└─ CollaboratorUpdates (sync popup, see below)
```

Credit (everyone):

```
ProjectPage / AcceptInvite
└─ ProjectView
   └─ ProjectCredit ── useJoinedCollaborators → projectCopyQuery (one per listed DID) → findProjectCopy
      └─ ProfileLink ── useProfile (AppView)
```

Sync popup (owner, not editing):

```
ProjectPage
└─ CollaboratorUpdates ── useCollaboratorUpdates → projectCopyQuery (one per listed DID)
   │                                            → getCollaborationStatus (joined only)
   │                                            → compareEditCounts
   └─ UpdateRow ── useProfile, Link to the review route
```

Invite page:

```
InvitePage ── useAuth, useProfile(inviter), useProject(inviter's copy)
│          └─ useProjectCopy(you, projectId) → projectCopyQuery   (already joined?)
└─ AcceptInvite ── useJoinedCollaborators(inviter's list) → projectCopyQuery
   │            └─ useAcceptInvite → copyProject → their PDS: getRecord, getBlob
   │                                             → your PDS: uploadBlob, createRecord
   ├─ ProjectView (preview, with credit)
   └─ CollaboratorCheckbox ── useProfile
```

Review page:

```
ReviewPage ── useProfile(handle), useProject(your copy)
│          ├─ useProjectCopy(them, projectId) → projectCopyQuery   (their rkey, joined?)
│          ├─ useProject(their copy)
│          ├─ compareEditCounts
│          └─ diffVersions → documentToText, diffWords
├─ VersionDiffView
└─ ReviewActions ── useTakeChanges → copyProject({ intoRkey }) → their PDS: getRecord, getBlob
                 │                                            → your PDS: getRecord, uploadBlob, putRecord
                 ├─ useKeepMine → getRecord + putRecord (your PDS), edits only
                 └─ mergeEditCounts (when you both made changes)
```

Saving a project in the editor (`useSaveProject` → `saveProject`) is also part of this:
it calls `incrementEditCount` and `uploadDocument`.

### What each write refreshes

If a page doesn't update after an action, check this list first.

| Action | Hook | Invalidates |
|---|---|---|
| Save project content | `useSaveProject` | `['projects', did]`, `['project', did]` |
| Save collaborator list (also adding group members who joined) | `useSaveCollaborators` | `['project', did, rkey]` |
| Accept an invite | `useAcceptInvite` | `['projects', myDid]`, `['projectCopy', myDid]` |
| Take changes / Keep mine | `useTakeChanges`, `useKeepMine` | `['project', myDid, myRkey]`, `['projects', myDid]` |

Collaborators' `['projectCopy', theirDid, …]` entries are never invalidated by your
writes, since their copies didn't change. They refresh when the 5-minute cache runs
out. The popup disappears after taking changes because `useProject` reloads your
`edits`, and the comparison is worked out again.

## The record fields

All optional on `com.at-folio.project`, so older records stay valid.

- **`projectId`:** `crypto.randomUUID()`. Projects made before collaboration get one
  in two places: the next time they're saved (`saveProject`), or when the first
  collaborator is added (`saveCollaborators`). Change both if this changes.
- **`collaborators`:** `{ did, invitedAt }`, max 50. Objects rather than plain DIDs so
  fields can be added later. Lexicon types can't change once records exist. `invitedAt`
  is only used to highlight invites pending 7+ days.
- **`edits`:** `{ did, count }`, max 100, a version vector. It's higher than the
  collaborator limit because removed people's counts stay. Lexicon has no map type,
  so it's a list.

- **`group`:** `{ members, expiresAt, skipped? }`, only on a copy that joined through
  a group invite, and only while it's open. See "Group invites" below.

Lowering any limit later makes existing records invalid.

## Edit counts: the rules

All in `collaboration/edit-counts.ts`.

- **Only saving content adds to your count** (`incrementEditCount` in `saveProject`).
  Changing your collaborator list does **not** count as an edit. The list is personal,
  not shared content.
- **`compareEditCounts(mine, theirs)`** returns:
  - `up-to-date`: theirs has nothing yours lacks.
  - `behind`: theirs has everything yours has, plus more.
  - `diverged`: you both made changes.
- **Taking changes when `behind`** saves their counts exactly, so both copies then match.
- **Resolving `diverged`**, with Take theirs or Keep mine, saves `mergeEditCounts`: the
  highest count per person. Issue #40 originally said "then add 1 for you". That isn't
  needed, because the merged counts are already ahead of both copies.

## Collaboration status is never stored

`getCollaborationStatus(theirCopy, myDid)`: **joined** if their copy lists you,
otherwise **pending**. Nothing is written when someone joins. The other person finds
out by reading their copy.

There's no "Left" status. Without a copy, "never accepted" and "deleted their copy"
look the same, so both show as Pending.

## One shared query per collaborator's copy

`projectCopyQuery(did, projectId)` in `collaboration/useCollaborators.ts`:

- **Query key:** `['projectCopy', did, projectId]`.
- **Cache:** 5 minutes.
- **Who uses it:** status (via `select`), `useJoinedCollaborators` (credit and the
  invite page), `useCollaboratorUpdates` (sync) and `useProjectCopy`.

So each collaborator's projects are downloaded once, however many features ask.
Invalidate `['projectCopy', did]` after creating a copy for that DID.

`findProjectCopy` lists **all** of someone's projects to find the one with a matching
`projectId`. There's no index. The cost grows with how many projects they have.

## Copying a project (`collaboration/copy-project.ts`)

Used by accepting an invite (creates a new record) and by taking changes
(`intoRkey`: replaces your record).

- **Files are downloaded and uploaded again.** A record can only reference blobs
  stored in its own repo. Blob CIDs come from file content, so a copied file keeps its
  CID.
- **With `intoRkey`, files your copy already has are reused** rather than uploaded,
  matched by CID. A text-only sync uploads only the description.
- **The description is rebuilt, not copied.** The saved JSON and the HTML contain the
  original owner's PDS URLs. The JSON is re-pointed with `hydrateDocument`, and the
  HTML is generated again with `uploadDocument`. Copying the HTML as it is would leave
  every copy pointing at the original owner's PDS, which breaks if they leave.
- **The record starts from theirs** (`...original`), so their unknown fields come
  along too. Then:
  - `collaborators` is always overridden: yours on sync, the confirmed list on invite;
  - `edits` is overridden when given, for conflicts;
  - `group` is never theirs: a new copy gets the group being joined, and a replaced
    one keeps its own.
- **Taking changes replaces your whole content.** It doesn't merge field by field.
  The diff on the review page is only for display.

`uploadDocument` in `projects/media.ts` is shared by saving and
copying. When saving, it runs before the thumbnail upload, so a description that's too
large fails before anything else is uploaded.

## Saved media is recognised by `mediaCid`

`validateMedia` treats a media node as already saved when it has `mediaCid`, whatever
its URL. It used to check for `https://`, which broke loading on the local network,
where the PDS is `http://localhost:2583`. A new `http://` URL without a `mediaCid` is
still rejected.

## Inviting

- **The link points at the inviter's copy:** `/invite/<inviterDid>/<inviterRkey>`. It
  is the same for everyone that person invites.
- **The router percent-encodes the DID** (`did%3Aplc%3A…`). That's fine: it's decoded
  when matched. The link is built with `router.buildLocation` plus
  `window.location.origin`.
- **A `$did` that isn't a DID doesn't match the route** (checked in `router.ts`), so a
  mangled link is a not-found page, and everything past the router gets a `DidString`.
- **The inviter must list you,** or the page says "This invite isn't for you." This is
  what makes forwarded links useless.
- **The accept list:** the inviter is always included and can't be unticked. Of the
  inviter's other collaborators, only **joined** ones are offered, all ticked. Pending
  people are left out.
- **Decline writes nothing.**
- **Known gap:** sign-in always returns to the home page (`redirect_uris` is the site
  root), so someone who signs in from an invite has to open the link again. Fixing it
  needs the auth code to remember a return path.

## Credit

`ProjectCredit` uses `useJoinedCollaborators(ownerList, projectId, ownerDid)`: people
the owner lists who list the owner back. `ProjectView` requires `ownerDid` for this.
That's also why the invite page's preview shows the credit: it reuses `ProjectView`.
Make `ownerDid` optional if that should change.

On the owner's own page, a joined collaborator appears twice: in the credit line and in
the Collaborators section. Tests that look up a collaborator by name use
`collaboratorsSection()` for that reason.

## Sync and review

- **Where it runs:** only on your own project page, while not editing. It isn't on
  your profile page yet. Add it there if the check turns out fast enough.
- **Whose changes are considered:** only **joined** collaborators.
- **The popup** reuses the shared `Dialog` from `client/src/components/ui/`. Closing it
  is component state, so it comes back after a reload.
- **The review page refuses** anyone you don't list, or who doesn't list you back.
- **What the diff compares:** `documentToText` turns a description into plain text,
  one block per paragraph. Media becomes labels like `[Image: Map]`, and captions
  become text, so adding or removing media or editing a caption counts as a change.
  A separate presentation comparison warns about section layout, image width,
  alignment and crop, model display size, and formatting changes, even when the
  words are unchanged. Media URLs, blob references and section IDs are left out,
  since each copy points at its own owner's PDS. See [Project editor](project-editor.md).
- **Thumbnails** are compared by the `cid` in their URL. This depends on the URL format
  in `atproto/blob-url.ts`.
- **Keep mine** writes only the merged `edits`. Your content is unchanged.

## Behaviour that's easy to mistake for a bug

- **Keep mine looks like a normal update to the other person.** After Alice picks Keep
  mine, Bob is offered her version as a normal update, not as a conflict. He still sees
  the diff first.
- **Removed collaborators' edits can arrive indirectly.** If Alice removes Bob but Carol
  still lists him, Bob's edits can reach Alice through Carol. Lists are personal, and
  content isn't filtered by author.
- **A deleted account** makes that collaborator's check fail ("Couldn't check if
  they've joined"). The other collaborators keep working.

## Group invites

Decided in [ADR-0009](decisions/0009-group-invites.md). Everyone who joins through
one link is connected with everyone else who does.

- **The members are in the link:** `/invite/<did>/<rkey>?group=<did>,<did>&expires=<datetime>`,
  made in the "Invite a group" dialog (`InviteGroup.tsx`), which also adds them to
  the creator's list. The creator stores nothing else. `collaboration/group-invite.ts`
  builds and reads the params.
- **Members the creator doesn't list are dropped** from the page and from what's
  saved, so an edited link shows no one who couldn't join.
- **Accepting saves `group` on the new copy:** the other members, the expiry (at
  most 30 days away) and `skipped`, the ones unticked. Only joined members go on the
  list straight away.
- **Later joiners are picked up by `usePickUpGroupMembers`,** run by the
  Collaborators section. While your project is open it reads the copies of members
  you haven't listed or skipped, and adds those that are connecting with you
  (`isConnectingWithMe`): they list you, or their open `group` names you and didn't
  skip you. Someone who joins later lists everyone joined before them, unless they
  unticked them. Two people who join at the same time list neither, so their `group`
  is what connects them. The save is an effect, because it writes to your PDS once
  the reads are back.
- **`group` is removed** in the same save once nobody is left to add, or when it has
  expired. A member whose check failed keeps it open, to be checked next time.
- **Removing someone while `group` is open** also adds them to `skipped`.
- **Joining is getting your copy,** so a person joins at most one group per project.

## Tests

- **Page tests:** each page test file has its own `mockServers` that fakes
  `globalThis.fetch` (AppView, PLC directory, PDS), plus a `fetchHandler` mock for
  signed-in writes through `restoreOAuthSession`. Assertions read what was sent with
  `sentTo('putRecord')` and similar.
- **Dates:** tests that depend on dates fake only `Date`
  (`vi.useFakeTimers({ toFake: ['Date'] })`), so requests still run.
- **Invite links:** invite tests open the encoded form of the link, the way Copy invite
  link produces it.
- **End-to-end coverage:** the `client/e2e/collaboration*.test.ts` files run these
  flows on the local network, with a browser per person and up to five people:
  inviting, declining, conflicts, copied files, removing someone, and a change
  reaching a whole group, and a group link connecting everyone with everyone.
  [e2e-tests.md](e2e-tests.md) lists what each covers.

## Not built yet

- "Alice added Carol" and "Alice removed Bob" suggestions during sync.
- Returning to the invite link after sign-in.
- Checking for updates from the profile page.
- `diff` is in the main bundle, because routes aren't lazy-loaded.
