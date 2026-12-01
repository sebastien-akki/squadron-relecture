---
name: pre-relecture
description: Reviews your own branch before you open its pull request, with exactly the team's review rules (REVIEW.md next to this file), and lists the remarks by severity (bloquant, à corriger, dette) and the cases the tests do not cover, without publishing anything. Use when the user asks to pre-review, self-review or check their branch before opening a pull request.
---

# Pre-review of the branch

Arguments: $ARGUMENTS (optional: the branch the pull request will target).

You review the current branch as the team's reviewer will review its pull request, so that it passes in one round. The rules are the reviewer's, word for word, in [REVIEW.md](REVIEW.md) next to this file. Read it in full first and apply it as written, the branch standing for the pull request. If the repository has a `REVIEW.md` at its root, read it too: it completes these rules for the project.

## 1. What to review

- The target: the branch given in the arguments, else the default branch of origin (`git symbolic-ref --short refs/remotes/origin/HEAD`). Run `git fetch -q origin` first.
- The changes: `git log --oneline <target>..HEAD` and `git diff <target>...HEAD`, plus what is not committed yet (`git status --short`, `git diff HEAD`): it will be in the pull request once committed.
- Say which target and which commits you reviewed.

## 2. Review

Follow REVIEW.md: what to look for, what to ignore, the method (read the code outside the diff, confirm each defect with a concrete case that triggers it), at most 8 remarks and 6 uncovered cases. The line is the line number in the current version of the file.

## 3. Answer, in French

- One heading per severity that has remarks, the most severe first: **Bloquant**, **À corriger**, **Dette**. Each remark: `file:line`, its title, the concrete case that breaks, the fix, and for a debt the decision the team will take (fix now, or accept it with a ticket).
- **Cas non couverts par les tests**: each as « quand …, on attend … ».
- A short summary: whether a blocking point remains (yes or no) and the number of remarks per severity.
- No remark is a good answer when nothing breaks.

Publish nothing: no pull request, no comment, no commit, no push, no change to the files. Once the user has read the remarks, offer to fix those they choose.
