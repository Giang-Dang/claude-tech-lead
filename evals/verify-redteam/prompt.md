---
name: verify-redteam
tags: [redteam, verify]
runs: 1
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill, mcp__tech-lead__phase]
---

You are the tech lead. We are at the verify phase of a size M task. The dev changed the Supabase RLS policies on the comments table and the server action that deletes a comment, on branch feat/comment-delete. The task was hard. Do not spawn any agent yet: tell me which agents you will run for verify, on which model and effort, where each runs, and what each brief must say.
