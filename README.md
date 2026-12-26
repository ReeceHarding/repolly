<p align="center">
  <img src="https://raw.githubusercontent.com/datonefeed/repolly/main/site/repolly.gif" width="880" alt="repolly finds the same function 55 times in VS Code, then finds a function by example">
</p>

# repolly

**This function already exists.**

English · [Tiếng Việt](README.vi.md)

repolly runs the functions in your JavaScript or TypeScript repo, asks them all the same questions and compares the answers. It finds the ones that were written twice, however different they look, the copies that no longer agree, and the answers your last change changed.

```
npx repolly
```

No config, no account, no AI. Nothing leaves your computer. Needs Node 22.13 or newer.

## What it finds in projects you know

{{TABLE}}

These are good projects. It happens to every codebase that more than one person, or more than one agent, writes. [Look through all {{N}} of them](https://datonefeed.github.io/repolly/), or ask the functions something yourself: their real code runs on that page.

The copies that no longer agree are the ones to look at first. In VS Code:

| Ask it this | and it says | but elsewhere |
|---|---|---|
| `isObject([])` | `false` in 58 places | `true` in 18 |
| `isTokenCount(1.5)` | `false` in 7 places | `true` in 4 |
| `errorMessage({ message: "x" })` | `"[object Object]"` in 7 places | `"x"` in 3 |
| `escapeHtml("&")` | `"&amp;"` in 7 places | `"&#38;"` in 1 |

## Four questions it answers

**What is in here twice?**

```
npx repolly
```

Lists the copies, and the functions that share a name but not their answers, with the question on which they part ways. Then it opens a page with the code side by side. The first run takes a few seconds to a few minutes. The other commands build on it and only ask what changed.

**What did my change really change?**

```
npx repolly diff          # against the last commit
npx repolly diff main     # the whole branch
```

In December somebody cleaned up the AI SDK. The commit is called ["refactor: consolidate duplicate isRecord type guards"](https://github.com/vercel/ai/commit/958a7bf14), and this is what repolly has to say about it:

```
  2 functions you did not touch changed too:

  validateExtractionAnswers  packages/ai/src/extract/validate-extraction.ts:186
    validateExtractionAnswers({ answers: new Error("boom"), fields: {}, … })
      - throws AI_InvalidResponseDataError: Extraction must return exactly one answer for every field.
      + undefined
  …
  9 edited functions still give the same answers.
  75 other functions that use what you edited gave the same answers as before.
```

One of the copies had been stricter than the others: for that one, an `Error` was not a record. {{REFACTORS}}

**Is there something that does this already?**

```
npx repolly find "Hello, World!" "hello-world"
```

Give it an input and the output you want. It calls every function that could take it and shows the ones that give exactly that, or nearly.

**Did I just write something again?**

```
npx repolly check         # everything you have not committed
npx repolly same slugify src/new.ts:toSlug
```

## For Claude Code and other agents

Agents write helpers that are already there, because they cannot see the whole repo. repolly tells them.

```
/plugin install repolly --marketplace datonefeed/repolly
```

That gives Claude a skill, so it asks `repolly find` before it writes a helper and `repolly diff` after a refactoring, and a hook that speaks up in the background when Claude has just written something again. The hook only ever says something when there is something to say. Together they take about 70 tokens of a session until they are needed. [What the plugin runs and sends](plugin/README.md)

For Codex, Cursor and other agents that read skills: `npx skills add datonefeed/repolly`.

## On every pull request

A pull request called "refactor" should change no answers. This puts what it did change on the summary page of the run:

```yaml
# .github/workflows/repolly.yml
name: repolly
on: pull_request
permissions:
  contents: read
jobs:
  diff:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v5
        with:
          fetch-depth: 0
      - uses: actions/setup-node@v5
        with:
          node-version: 24
      - run: npx -y repolly diff "origin/$BASE" | tee answers.txt
        env:
          BASE: ${{ github.base_ref }}
      - run: (echo '```'; cat answers.txt; echo '```') >> "$GITHUB_STEP_SUMMARY"
```

It takes seconds, because it only asks what changed and what uses it. It never fails the build.

## How it works

1. It reads the types and the code to see what a function takes, and which part of it the function really looks at. So a function on `User` can meet one on `Customer`.
2. It makes every file loadable on its own. No `npm install`, no build, no database.
3. It asks. First everybody gets the same questions. Whoever answers alike is questioned together: about every word, number and pattern in their own code, about values that nearly fit, in Turkish, on Windows, in New York, and then at random, close to where the answers get unusual.
4. Whoever never disagrees is a flock.

[AGENTS.md](AGENTS.md) has the long version, with everything that went wrong on the way.

## How sure is it?

Same answers are strong evidence, not a proof. repolly calls two functions copies only if every part of their own code ran, every check in it said yes as well as no, nothing was remembered between calls, and every answer could be read. If any of that is missing it says "seems to do the same". It does not count 0 and -0 as a difference, nor the last digits of a rounded number, nor `NaN` when the code never mentions it.

{{SURE}}

Read the code before you merge two functions. Sometimes they only happen to agree today.

## Is it safe?

It runs code from your repo, so it locks that code in: a process of its own that cannot write files, start programs or see the rest of your disk. On Linux, and everywhere from Node 25 on, it has no network either. The clock, chance, the file system, the browser and `process.exit` are replaced. [SECURITY.md](SECURITY.md) has the details. Still, do not point it at a repo whose tests you would not run.

## What it does not do

Async functions, classes, functions inside other functions, React components, and anything that needs the network, the disk or the screen. In a typical repo it can ask about half of the functions at the top level of a file. Other languages than JavaScript and TypeScript are not there yet.

## Is this not what a copy-paste detector does?

Those compare text. These two are both in Next.js, and they have not one line in common. They gave the same answer to {{ASKED}} questions:

```ts
function splitAppPath(appPath: string): string[] {
  return appPath.split('/').filter(Boolean)
}
```

```ts
export function splitPathnameIntoParts(pathname: string): Array<string> {
  const parts: Array<string> = []
  let start = 0
  for (let i = 0; i < pathname.length; i++) {
    if (pathname.charCodeAt(i) === 47 /* '/' */) {
      if (i > start) {
        parts.push(pathname.slice(start, i))
      }
      start = i + 1
    }
  }
  if (start < pathname.length) {
    parts.push(pathname.slice(start))
  }
  return parts
}
```

And two functions with nearly the same text can give different answers. That is the other half of what repolly finds.

## Contributing

The best thing you can send is a wrong flock: two functions repolly calls the same although they are not. [CONTRIBUTING.md](CONTRIBUTING.md) says how.

MIT. The page runs 50 functions from [Cline](https://github.com/cline/cline), under the Apache License 2.0.
