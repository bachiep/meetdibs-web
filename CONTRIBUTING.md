# Contributing to MeetDibs Web

## Branches

| Branch | Purpose |
|---|---|
| `main` | Released versions |
| `develop` | Integration for the next release |
| `feature/*`, `fix/*`, `docs/*` | Branch from `develop` and return through a pull request |
| `hotfix/*` | Branch from `main` and merge into both `main` and `develop` |

After repository initialization, never commit directly to `main` or `develop`. Update your local `develop` first. Run `git rebase develop` on unpublished branches and `git merge develop` on published branches. Never force-push. Resolve conflicts locally and rerun checks before opening or updating a pull request.

## Commits and pull requests

Use English for identifiers, comments, commits, public documentation, workflow labels, pull request titles and descriptions. Preserve localized interface text and exact examples when needed.

Use Conventional Commits (`feat`, `fix`, `test`, `docs`, `refactor` or `chore`). Keep each commit focused on one logical change. Example: `feat(rooms): show why a room is unavailable`.

End each commit message and pull request description with `Task: <IOC number> <task name in English>`. Keep the original task number and acceptance criterion IDs.

## Change workflow

1. Agree on acceptance criteria and scope.
2. For behavior changes, write a failing test and confirm it fails for the intended reason.
3. Implement the smallest change that passes the test, then refactor within scope.
4. Run lint, type checking, tests and the build. For documentation-only changes, check links and commands and explain any skipped checks.
5. Review `git diff`, complete the pull request template and include verification results.

## Changes across repositories

Link the [API](https://github.com/bachiep/meetdibs-api) and [web](https://github.com/bachiep/meetdibs-web) pull requests to each other. Merge compatible API additions first, then the web changes. To remove a field or endpoint, remove its callers from the web application before removing it from the API.

## Code standards

- Use strict TypeScript, avoid `any` and validate external input.
- Never delete, skip or weaken tests to make CI pass.
- Keep secrets, real user data and server addresses out of commits.
