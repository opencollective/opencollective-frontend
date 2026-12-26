# Contributing

## To fork or not to fork

If you want to change a simple thing, for example, fix a typo or update copy, feel free to use the GitHub web interface, that's perfect. Under the hood, it will do complex things but you don't need to think about it!

## Style

For formatting and code style, we use [Prettier](https://prettier.io/) and [ESLint](https://eslint.org/). Before committing, please run:

- `npm run prettier:write`
- `npm run lint:fix`

For the long run, we suggest to integrate these tools in your favorite code editor:

- check [Prettier Editor Integration](https://prettier.io/docs/en/editors.html)
- check [ESLint Editor Integrations](https://eslint.org/docs/user-guide/integrations)

## Commit convention

Your commit messages should follow [Conventional Commits](https://www.conventionalcommits.org/): `feat`, `fix`, `chore`… with a short title, e.g. `fix(expenses): crash with an empty payee`.

## Git guidelines

We do aim having a clean Git history! When submitting a Pull Request, make sure:

- each commit make sense and have a self-explaining message
- there is no unnecessary commits (such as "typo", "fix", "fix again", "eslint", "eslint again" or merge commits)

Some tips to keep a clean Git history while working on your feature branch:

- always update from main with `git pull --rebase origin main` or similar
- you might have to `git push origin --force`, that's all right if you're the only one working on the feature branch
- `git commit --amend` to modify your last commit with "fix", "typo", "prettier" or "eslint" modifications
- `git rebase --interactive` to rewrite the history

We understand Git is not always easy for everyone and want to be inclusive. If it's difficult for you to submit a Pull request with a clean Git history, that's all right, we can always [squash and merge](https://help.github.com/articles/about-pull-request-merges/#squash-and-merge-your-pull-request-commits) it.
