# Skills for this project

Cloud sessions only load skills that are committed to the repository, so the
ones this app uses live here. They are copies of third-party work. Full licence
texts are in `licenses/`.

| Skills | Source | Licence |
|---|---|---|
| brainstorming, writing-plans, executing-plans, test-driven-development, systematic-debugging, subagent-driven-development, using-git-worktrees, finishing-a-development-branch, verification-before-completion, requesting-code-review, receiving-code-review, writing-skills, using-superpowers | https://github.com/obra/superpowers | MIT |
| impeccable, and the agents in `agents/` | https://github.com/pbakaus/impeccable | Apache-2.0 |
| domain-modeling | https://github.com/mattpocock/skills | MIT |
| onboarding, copywriting, launch | https://github.com/coreyhaines31/marketingskills | MIT |
| humanizer | https://github.com/blader/humanizer | MIT |
| design-taste-frontend, taste-copywriting (version 2.6.0, the light build) | https://github.com/Leonxlnx/taste-skill | MIT, bundled fonts under OFL |
| web-design-guidelines | https://github.com/vercel-labs/agent-skills | MIT (stated in its README) |

Change from the originals: impeccable's Windows engine binary
(`scripts/bin/`) is left out. Its launcher downloads the right engine for the
machine on first use.

The taste skill is the author's own light build, made with their `tools/pack.mjs`.
It leaves out 120 MB of sample art and the hook that runs a script after every reply.
