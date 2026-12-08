# Collaboration: single invite

How one person joins a project through a single invite link. Nobody writes to
anyone else's PDS: each person's client reads the others' public copies and writes
only to its own. Group invites are in [collaboration-invite-group.md](collaboration-invite-group.md).
Details are in [collaboration.md](../collaboration.md), and the reasons in
[ADR-0008](../decisions/0008-collaboration-without-an-owner.md).

Here Carol already collaborates with Alice, and Alice invites Bob.

```mermaid
sequenceDiagram
    participant A as Alice's client
    participant PA as Alice's PDS
    participant B as Bob's client
    participant PB as Bob's PDS
    participant PC as Carol's PDS

    A->>PA: Add Bob to collaborators (Pending)
    Note over A: Copy invite link<br/>/invite/aliceDid/rkey
    Note over A,B: Alice sends Bob the link

    opt Bob isn't signed in
        Note over B: "Sign in, then open this invite link again"
    end
    B->>PA: Read Alice's copy
    PA-->>B: Content, collaborators, projectId, edits

    alt Alice's list doesn't include Bob
        Note over B: "This invite isn't for you"
    else Bob already has a copy with this projectId
        Note over B: "You've already joined" → Open your copy
    else Bob is invited
        B->>PC: Read the copies of Alice's other collaborators:<br/>do they list Alice back (joined)?
        Note over B: Preview + "You'll collaborate with"<br/>Alice (fixed), plus her joined collaborators, all ticked
        alt Accept
            B->>PA: Download thumbnail, media, description
            B->>PB: Upload files, create Bob's copy (same projectId and edits)<br/>list: Alice + the ticked collaborators
            Note over B: Opens Bob's new copy
        else Decline
            Note over B: Nothing written → Bob's profile<br/>Alice still sees him as Pending
        end
    end

    Note over A: Alice opens her project
    A->>PB: Read Bob's copy, it lists Alice
    Note over A: Bob → Joined, both project pages credit each other
```

- **Joined is never stored.** Someone is joined when their copy lists you back, so
  each client works it out by reading the other person's copy.
- **A forwarded link is no use** to anyone Alice doesn't list.
- **Pending people are left out** of the "You'll collaborate with" list. Only
  collaborators who have joined are offered.
- **Pending for over a week** is highlighted in the inviter's Collaborators section.
