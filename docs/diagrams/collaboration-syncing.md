# Collaboration: syncing

How changes move between collaborators' copies. Each copy keeps `edits`, a count of
how many edits from each person it includes. Saving the project's content adds 1 to
your own count. Changing your collaborator list doesn't. Comparing two copies' counts
tells "they're ahead" apart from "we both edited", which a timestamp or a single
counter can't. Details are in [collaboration.md](../collaboration.md).

```mermaid
sequenceDiagram
    participant A as Alice's client
    participant PA as Alice's PDS
    participant PC as Carol's PDS

    Note over A: Alice opens her own project (not editing)
    A->>PA: Read her copy (content, collaborators, edits)
    loop each collaborator on Alice's list
        A->>PC: List their projects, find the one with the same projectId
        PC-->>A: Carol's copy (cached 5 minutes)
    end
    Note over A: Only joined collaborators count: Carol lists Alice back<br/>Compare edit counts

    alt Carol has every edit Alice has, plus more (behind)
        Note over A: Popup "Collaborators made changes" → Review
        Note over A: Review page: word diff, removed struck and added highlighted<br/>plus warnings for layout and formatting changes
        alt Take their changes
            A->>PC: Download files Alice's copy doesn't have yet
            A->>PA: Upload them, save Carol's content with Carol's edit counts<br/>(Alice's list and group kept)
            Note over A,PC: Copies match
        else Not now
            Note over A: Nothing written
        end
    else each has edits the other is missing (diverged)
        Note over A: Popup row "You both made changes" → Review
        alt Take theirs
            A->>PC: Download files Alice's copy doesn't have yet
            A->>PA: Save Carol's content, highest count per person
        else Keep mine
            A->>PA: Save only the highest count per person
        else Not now
            Note over A: Nothing written
        end
        Note over A,PC: After Take theirs or Keep mine, Alice's copy is ahead of both,<br/>so Carol is offered it as a normal update
    else Alice has everything Carol has (up to date)
        Note over A: Nothing shown
    end
```

- **Checks run only on your own project page**, while you're not editing it. Each
  collaborator's copy is read once and shared by the status, credit and sync checks.
- **Taking changes replaces your copy's content** with theirs. It doesn't merge field
  by field. Your collaborator list and group stay yours.
- **Files are uploaded again to your PDS**, because a record can only use files in its
  own repo. Files your copy already has are reused, so a text-only change uploads only
  the description.
- **The review page refuses** anyone you don't list, or who doesn't list you back.
