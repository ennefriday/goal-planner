# Setting up GitHub for the releases

For the owner. No coding needed. About 20 minutes. It makes three things true:

- Nobody can read your keys by pushing to some branch.
- No app is signed before **you** have said yes.
- Only code that passed every check gets to `main`.

Do the steps in this order. All of them are in the repository on GitHub, under **Settings**. Never send a key or a password
in chat.

First, turn on a passkey or two-factor sign-in: your picture at the top right, **Settings**, **Password and authentication**.
Whoever has your GitHub login can say yes in your place.

## 1. Move the Cloudflare keys

The two keys are there already, but in a place that every branch can read. Until you finish this step, everything goes on
working as it does now.

GitHub never shows a saved key, so you make a new one at Cloudflare.

1. On GitHub: **Settings**, then **Environments** on the left. Open **production**. GitHub may have made it by itself. If it
   isn't there, choose **New environment**, type `production`, and press **Configure environment**.
2. Under **Deployment branches and tags**, choose **Selected branches and tags**, then **Add deployment branch or tag rule**.
   Leave **Branch**, type `main`, and press **Add rule**.
   **You should see** `main` in the list. Don't tick **Required reviewers** here, or every small change would wait for you.
3. In a second tab, open Cloudflare and make a new token as in [push.md](push.md), part 2, step 2. Name it
   `Goalwren GitHub 2`. Keep that tab open.
4. Back on GitHub, under **Environment secrets**, choose **Add environment secret**, and add these two:

   | Name | Value |
   |---|---|
   | `CLOUDFLARE_API_TOKEN` | the new token |
   | `CLOUDFLARE_ACCOUNT_ID` | the account ID. [push.md](push.md), part 2, step 1, says where it is |

   **You should see** both names under **Environment secrets**.
5. Say in chat that both are there. After the next update of `main`, open **Actions** and the newest run of **Checks**.
   **You should see** a green tick at `worker`, `website` and `landing-page`. If one is red, stop here and say so in chat.
6. Now delete the old ones: **Settings**, **Secrets and variables**, **Actions**. Under **Repository secrets**, press the bin
   beside `CLOUDFLARE_API_TOKEN`, and then beside `CLOUDFLARE_ACCOUNT_ID`.
   **You should see** no repository secrets at all. The two under "Environment secrets" stay.
7. In Cloudflare, delete the old token `Goalwren GitHub`.

## 2. The environment that asks you first

It will hold the keys that sign the apps.

1. **Settings**, **Environments**, **New environment**. Type `release`, and press **Configure environment**.
2. Tick **Required reviewers**, type `ennefriday`, and choose yourself.
3. Leave **Prevent self-review** empty. You are alone, so you have to be able to approve your own release.
4. Take the tick away from **Allow administrators to bypass configured protection rules**.
5. Press **Save protection rules**.
6. Under **Deployment branches and tags**, do the same as in step 1: only `main`.
7. **You should see** your name under Required reviewers, and `main` in the list of branches. After loading the page again,
   both are still there.

The keys come next: [android.md](android.md) and [windows.md](windows.md). Both go into this environment.

## 3. A rule for main

1. **Settings**, then **Rulesets** on the left, and **Rulesets** again if it opens a small menu.
2. **New ruleset**, **New branch ruleset**.
3. **Ruleset name:** `main`. **Enforcement status:** choose **Active**.
4. Leave the **Bypass list** empty.
5. **Target branches:** **Add target**, **Include default branch**.
6. Under the rules, tick only these three. Leave **Require a pull request before merging** empty.
   - **Restrict deletions**
   - **Block force pushes**
   - **Require status checks to pass before merging**
7. Below the last one, press **Add checks**, type `All checks`, and choose it. If there are two, take the one with **GitHub
   Actions**. Leave **Require branches to be up to date before merging** empty.
   It is only offered once a run of the newest **Checks** has finished. If you don't find it, try again an hour later.
8. Press **Create**.
9. **You should see** `main` in the list of rulesets, with **Active**.

## 4. Four switches

| Where | What to choose | Why |
|---|---|---|
| **Settings**, **Actions**, **General**, "Approval for running fork pull request workflows from contributors" | **Require approval for all external contributors**, then **Save** | A stranger's code only runs here after you looked at it |
| The same page, "Workflow permissions" | **Read repository contents and packages permissions**, and no tick at "Allow GitHub Actions to create and approve pull requests". Then **Save** | A job can only write where our files say so |
| **Settings**, **General**, "Releases" | Tick **Enable release immutability** | Nobody can change a version that is out |
| **Settings**, the page about security (its name changes: "Advanced Security" or "Code security"), "Secret Protection" | Both **Secret scanning** and **Push protection** on | GitHub stops a key that was put into the code by mistake |

**You should see** each choice again after you have loaded the page again.

## For whoever builds it

- **How a commit gets to main:** push it to a `claude/…` branch, wait until **All checks** is green on exactly that commit,
  then push the same commit to `main` by fast-forward. GitHub's documentation says that required checks hold for direct pushes
  too, and shows the answer to one that has none: `GH006: Protected branch update failed`. A squash or a merge makes a new
  commit, which has to pass first.
- **A commit with `[skip ci]` has no checks, so it can't be the newest one that goes to `main`.** A change of a document
  runs them too, or goes along with the next change.
- A check counts for seven days. After that, run it again.
- `All checks` is the job `passed` in `ci.yml`. A new job has to be added to its `needs`. `rust-libraries` is left out on
  purpose: a new entry in a public list would close `main`. A release does wait for it.
- **A job that names an environment sees its secrets and those of the repository.** The environment's win when both have the
  name. An environment that doesn't exist is made by the first job that names it, without rules. So nothing breaks before,
  during or after step 1.
- The ruleset can't stop someone who has the owner's login. Neither can the approval. That is what the passkey is for. Tools
  and agents get no rights on environments or deployments.

The menus were checked on 2026-12-30 in the source of GitHub's documentation. GitHub's pages themselves were not opened. Not
confirmed: the words "Add checks" and "Include default branch", the first choice under "Workflow
permissions", and the name of the page about security. If something looks different, say in chat what you see.

Sources: [environments](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[rulesets](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository),
[required checks](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks),
[immutable releases](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/establish-provenance-and-integrity/prevent-release-changes).
