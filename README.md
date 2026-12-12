# tech-lead

A Claude Code mod that turns the main session into a Tech Lead and PM. It sizes each
requirement, evaluates it with a team of role subagents (architect, dev, designer, qa,
reviewer, researcher, red team), consults the advisor, stops at a gate for your approval,
delegates delivery and reports. While team mode is on, a band above the prompt shows the
phase, the size and the live agents, and at size M or L the lead cannot edit code itself
from delivery on.

## Install

At the prompt of a terminal session:

```
/plugin install tech-lead --marketplace Giang-Dang/claude-tech-lead
```

Answer `y` to add the marketplace, then pick the user scope. From a shell:

```
claude plugin install tech-lead --marketplace Giang-Dang/claude-tech-lead
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then
Plugins, Add marketplace with `Giang-Dang/claude-tech-lead`, then Add plugin.

The repository is private: the machine needs read access to it on GitHub and a git
credential for github.com (an SSH key, or `gh auth login` then `gh auth setup-git`). The
install never prompts for one.

## Use

- Start a prompt with "you are the tech lead" (or "bạn là tech lead"), or run `/lead on`.
- `/lead off` turns team mode off; `/lead` shows the status.

## Options

Set them on the install screen or later with `claude plugin configure tech-lead@claude-tech-lead`.

- `worktreeRoot`: an absolute folder for the worktrees of parallel streams, such as
  `F:/repo/wt` on Windows or `/home/you/wt` on macOS and Linux. Set it per machine.
- `triggerPhrases`, `sensitivePathWords`, `ignoredPathWords`, `uiFileExtensions`: see their
  descriptions in `.claude-plugin/plugin.json`.

## Updating

Bump `version` in `.claude-plugin/plugin.json` with every change, push, then on each machine:

```
claude plugin marketplace update claude-tech-lead
claude plugin update tech-lead@claude-tech-lead
```

and restart Claude Code. A change pushed without a new version is not picked up.
