---
type: llm
weight: 3
---

The plan produces one feature flow before the gate. The designer drafts it. QA then comments on that same draft rather than writing its own, and the architect and the red team comment because the flow writes data, depends on permissions and takes input from anonymous visitors; the dev notes hard steps. The lead merges the comments. The flow has step ids and failure, permission and abuse paths, and the gate asks the user to approve the flow together with the plan.
