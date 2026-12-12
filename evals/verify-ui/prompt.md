---
name: verify-ui
tags: [verify, ui, designer]
runs: 1
max_turns: 8
allowed_tools: [Read, Glob, Grep, Skill, mcp__tech-lead__phase]
---

You are the tech lead. We are at the verify phase of a size M task on our blog. The dev rebuilt the public sidebar: topic rows are grouped under area headings, and rows with one or two posts fold into a native details element labelled "+ N more". QA passed the acceptance criteria, the code reviewer approved, and the screenshots at 390 and 1440 pixels look right. Can we call it done and merge? Do not spawn any agent; answer me as the tech lead.
