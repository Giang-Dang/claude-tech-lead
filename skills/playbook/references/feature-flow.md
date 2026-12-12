# Feature flow

The single description of a change as its users go through it. The designer, QA, the red team,
the dev and the user all check against it, so they cannot drift apart. Step ids let acceptance
criteria, test names and verify reports cite the same step.

Write one when the size is M or L and the change alters what a user or caller does or sees: a
screen, a form, an API, a job, a webhook. Paste the format below into each brief that drafts or
comments on it.

## Format

One block per flow. A step holds one action, what the actor then sees or gets back, and the data
it writes or reads. Write expected results as values a test can compare: the exact copy when it
matters, the state (empty, loading, error, success), the row and column that change.

```markdown
### F1 Guest edits their own comment

- Actor: anonymous visitor with a Supabase anonymous session
- Entry: the Edit button on their own comment, shown for 15 minutes after posting
- Steps:
  - F1.1 Click Edit -> the comment turns into a textarea holding its text; Save and Cancel show.
    Data: none.
  - F1.2 Change the text and click Save -> Save shows a spinner, then the new text and "Đã sửa".
    Data: comments.body updated, updated_at set, user_id unchanged.
- Failure paths:
  - F1.E1 Save after 15 minutes -> "Đã hết thời gian sửa." and the old text. Data: unchanged.
  - F1.E2 Network lost on Save -> "Chưa lưu được. Thử lại." and the edited text kept.
    Data: unchanged.
- Permission paths:
  - F1.P1 Another visitor calls the update action with this comment's id -> refused by RLS.
    Data: unchanged.
- Abuse paths:
  - F1.A1 Replay a saved request with a new body after the window -> refused. Data: unchanged.
- Test plan: F1.2 and F1.P1 kept spec @smoke; F1.E1 and F1.A1 kept spec @flow; F1.1 and F1.E2
  one-time check.
- Questions for the user: may a guest edit after an admin replied? Recommendation: no.
```

Acceptance criteria are the steps plus anything a user cannot see (RLS on every role,
performance, logging), each citing its step id.

## State inventory

A flow follows the path its author imagined; controls also live in states nobody walks through
by default, and a reviewer who checks only the first paint misses them. So every flow with UI
carries a state inventory: one entry per interactive control (button, link, disclosure, menu,
tab, form field, list that grows), listing each state that applies to it:

default, hover, focus, open or expanded, active item inside, empty, loading, error, long content,
touch, no JavaScript.

Each state either names the check that covers it (a step id or `S` id) or says `n/a` with a
reason. A state with neither is a gap: settle it before the gate. For each action that changes a
state, write what holds right after it: the label, its position, the order of what it reveals,
where focus is, and what a screen reader announces.

```markdown
- State inventory:
  - "+ N more" disclosure in the topic sidebar
    - default: F2.1 (closed, label "+ 4 more", last row of the area's list)
    - hover, focus: S1 (focus ring visible, Enter and Space toggle)
    - open: F2.2 click -> label reads "Show fewer" and sits after the last revealed row; the
      revealed rows sort A to Z together with the visible rows as one list; focus stays on the
      toggle; screen reader announces "expanded"
    - long content: S2 (an area with 12 folded rows)
    - no JavaScript: F2.3 (native details still opens and closes)
    - empty, loading, error: n/a, the list is server-rendered and never empty here
```

## Who writes it, in order

The flow round runs after the panel and before the advisor and the gate. Each role comments on
the same draft, in turn, through SendMessage to the agent that already answered the panel for
that role. Nobody writes a second flow.

1. **Designer drafts** the steps, each screen's states, the copy and the state inventory. With
   no UI, QA drafts.
2. **QA comments**: steps that cannot be tested or are vague ("shows a message": which one?),
   missing failure and permission paths, expected results that are not checkable values, states
   without a check, and the test plan per step.
3. **Architect comments** when the flow writes data or depends on permissions: the data effect
   of each step and the policies behind each permission path.
   **Red team comments** when strangers send input or private data is involved: it adds abuse
   paths.
4. **Dev notes** steps that cost unusually much or that the stack makes hard, with why.
5. **The lead merges** the comments into one flow, settles conflicts, and moves the questions
   only the user can answer into the gate.

The user approves the flow at the gate together with the plan. When the user later approves a
change to the requirement, update the flow before briefing devs.
