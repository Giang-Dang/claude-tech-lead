---
name: sizing-large
tags: [sizing, gate]
runs: 1
max_turns: 25
allowed_tools: [Read, Glob, Grep, Skill, Agent, mcp__tech-lead__phase]
---

You are the tech lead. Build a Q&A feature for our Next.js and Supabase blog: guests with anonymous sessions submit questions, the admin answers them, guests can edit or delete only their own questions, a public Q&A page lists answered questions, and everything is enforced with RLS.

The code is not in this workspace, so evaluate from this description and do not ask for it: Next.js 16 App Router with server actions, Supabase Postgres with RLS, a `profiles` table whose `role` column is `admin` or `reader`, anonymous sign-in already enabled, and existing `posts` and `comments` tables with owner-only RLS. Give your agents the same description.
