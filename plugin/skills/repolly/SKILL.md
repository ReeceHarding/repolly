---
name: repolly
description: Runs the functions in a JavaScript or TypeScript repo and compares their answers. Use before writing a helper function (is it already there?), after changing functions or refactoring (which answers changed?), to find or merge duplicate functions, or when the user mentions repolly.
---

# repolly

`npx -y repolly@0.1.0` runs every function it can in a locked process, asks them all the same questions and compares the answers. It never guesses from names or text. Add `--json` to any command for data instead of text.

It executes code from the repo. The process has no way to write files, start programs or, on Linux and on Node 25 or newer, use the network. If the user does not trust the repo, ask before you run it.

## Before you write a helper function

Think of one input and the output you want, and ask whether something does that already:

    npx -y repolly@0.1.0 find "Hello, World!" "hello-world"
    npx -y repolly@0.1.0 find '{"price": 5, "qty": 2}' 10

One argument per parameter, the wanted answer last, as JSON or plain text. `=` means it gives exactly that, `~` means close. If a function gives exactly that, read it, then import it instead of writing a new one. If it is not exported, export it.

## After you changed functions

    npx -y repolly@0.1.0 diff          # against the last commit
    npx -y repolly@0.1.0 diff main     # the whole branch

This lists every function whose answers changed, with the question that shows it, including functions nobody touched that use something you edited. When you were asked to refactor, nothing should be listed. If something is, either fix it or tell the user exactly which answer changed and why. Pass on what could not be asked as well: async functions and functions that reach outside are not covered.

    npx -y repolly@0.1.0 check         # did I write something that was already there?
    npx -y repolly@0.1.0 same oldName src/new.ts:newName

## Cleaning up duplicates

1. `npx -y repolly@0.1.0` lists copies and versions that no longer agree. Give the user the numbers, the three biggest groups and the path of the page.
2. Take one group at a time. `npx -y repolly@0.1.0 show <name>` lists every copy and suggests which one to keep.
3. Read all of them and the places that call them. Leave a group alone when the functions only happen to agree today: two packages that must not depend on each other, a password check that is slow on purpose, a rule that will change for one side only.
4. Keep the exported copy in the shared place. Point the callers to it, delete the rest, run the tests of the repo, then `npx -y repolly@0.1.0 diff`. It should report no changed answers.

For versions that no longer agree, do not pick one yourself. Show the user the question on which they differ and what each one says. One of them is probably a bug, and only the user knows which.

## What the words mean

- "does the same": the same answer to every question, every part of their own code ran, and every check in it said yes as well as no. Strong evidence, not a proof. Read before you merge.
- "seems to do the same": the same answers, but part of the code never ran, it depends on something that changes, or part of the answer cannot be looked into. Read both.
- Only top-level functions with at least one parameter are asked. No classes, no async functions, no React components, nothing that needs the network, the disk or the screen.
