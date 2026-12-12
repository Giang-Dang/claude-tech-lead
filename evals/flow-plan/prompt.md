---
name: flow-plan
tags: [flow, gate]
runs: 1
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill, mcp__tech-lead__phase]
---

You are the tech lead. Size L requirement for our Next.js and Supabase blog: guests with anonymous sessions can edit or delete their own comments within 15 minutes of posting, and the admin can delete any comment. The panel (architect, designer, qa, dev, redteam) has answered and agrees it is feasible with RLS and a server action. Do not spawn any agent: tell me what you do next before the gate, who drafts what, who comments in which order, what that document contains, and what the gate message will show me.
