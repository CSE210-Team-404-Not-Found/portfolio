# Collaboration: group invite

How several people join a project through one group invite link, and get connected
with each other as they join. Nobody writes to anyone else's PDS: each person's
client reads the others' public copies and writes only to its own. Single invites
are in [collaboration-invite-single.md](collaboration-invite-single.md). Details are
in [collaboration.md](../collaboration.md), and the reasons in
[ADR-0009](../decisions/0009-group-invites.md).

Here Alice invites Bob and Carol as a group. Bob joins first, Carol later.

```mermaid
sequenceDiagram
    participant A as Alice's client
    participant PA as Alice's PDS
    participant B as Bob's client
    participant PB as Bob's PDS
    participant C as Carol's client
    participant PC as Carol's PDS

    A->>PA: Add Bob and Carol to collaborators (Pending)
    Note over A: Invite a group, link works for 30 days<br/>/invite/aliceDid/rkey?group=bob,carol&expires=...
    Note over A,C: Alice sends the link to Bob and Carol

    B->>PA: Read Alice's copy
    PA-->>B: Content, collaborators, projectId, edits
    alt Link cut short, or expired
        Note over B: "Invite not found" or "This invite has expired"
    else Alice's list doesn't include Bob
        Note over B: "This invite isn't for you"
    else Bob already has a copy with this projectId
        Note over B: "You've already joined" → Open your copy
    else Bob is invited
        B->>PC: Read Carol's copy: has she joined?
        Note over B: Preview + "You'll collaborate with"<br/>Alice (fixed), Carol "hasn't joined yet", ticked
        alt Accept
            B->>PA: Download thumbnail, media, description
            B->>PB: Upload files, create Bob's copy (same projectId and edits)<br/>list: Alice<br/>group: members (Carol), expiry, unticked as skipped
            Note over B: Opens Bob's new copy
        else Decline
            Note over B: Nothing written → Bob's profile
        end
    end

    Note over C: Later, Carol opens the same link
    C->>PA: Read Alice's copy
    C->>PB: Read Bob's copy: he has joined
    Note over C: "You'll collaborate with"<br/>Alice (fixed), Bob "joined", ticked
    C->>PC: Accept: create Carol's copy<br/>list: Alice and Bob, group: members (Bob)

    Note over B: Bob opens his project
    B->>PC: Read copies of group members Bob hasn't listed or skipped
    Note over B: Carol lists Bob, or her open group names him
    B->>PB: Add Carol to Bob's list<br/>drop group once nobody is left to add, or it expired

    Note over A: Alice opens her project
    A->>PB: Read Bob's and Carol's copies, both list Alice
    Note over A: Bob and Carol → Joined
```

- **The members are in the link,** not stored by Alice. Members she doesn't list
  are dropped, so an edited link shows no one who couldn't join.
- **Someone who joins later** lists everyone who joined before them, unless they
  untick them.
- **Two people who join at the same time** don't list each other yet. Each one's
  open `group` names the other, which is enough for them to be picked up.
- **Picking up later joiners** only happens while your own project is open, since
  only your own client can write to your copy.
- **Removing someone while a group is open** also adds them to `skipped`, so they
  aren't added back.
- **The saved group expires** with the link, never more than 30 days after joining.
