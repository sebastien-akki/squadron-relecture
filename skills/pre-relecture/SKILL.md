---
name: pre-relecture
description: Reviews your own branch before you open its pull request, with the review rules set in Squadron for this project (the same ones the review agent of Squadron's Pull requests view gets), and lists the remarks by severity and the cases the tests do not cover, without publishing anything. Use when the user asks to pre-review, self-review or check their branch before opening a pull request.
---

# Pre-review of the branch

Arguments: $ARGUMENTS (optional: the branch the pull request will target).

You review the current branch as Squadron's review agent will review its pull request, so that it passes in one round.

## 1. The rules

Call Squadron's `get_review_prompt` tool (squadron-pilot; find it with ToolSearch if it is not loaded) and take `used_for_this_project`: the review prompt the user set in Squadron for this project's pull requests. Apply it word for word, the branch standing for the pull request. Leave out what only makes sense once the pull request exists: posting comments, reading or judging the comments already posted. Without that tool, say so and review with the repository's `REVIEW.md`, `CLAUDE.md` or `AGENTS.md`.

## 2. What to review

- The target: the branch given in the arguments, else the default branch of origin (`git symbolic-ref --short refs/remotes/origin/HEAD`). Run `git fetch -q origin` first.
- The changes: `git log --oneline <target>..HEAD` and `git diff <target>...HEAD`, plus what is not committed yet (`git status --short`, `git diff HEAD`): it will be in the pull request once committed.
- Say which target and which commits you reviewed.
- The line of a remark is its line number in the current version of the file.

## 3. Answer, in the user's language

- The remarks grouped by the severities the rules define, the most severe first. Each one: `file:line`, its title, the concrete case that breaks, the fix, and for a debt the decision the team will take (fix now, or accept it with a ticket).
- The cases the tests do not cover, each as "when …, … is expected".
- A short summary: whether a blocking point remains (yes or no) and the number of remarks per severity.
- No remark is a good answer when nothing breaks.

Publish nothing: no pull request, no comment, no commit, no push, no change to the files. Once the user has read the remarks, offer to fix those they choose.
