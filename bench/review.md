# Read one by one

`npm run bench:doubt` asks every flock 20,000 more questions. Of the 3,146 flocks in the 30 projects three fell apart: over a point whose height is `NaN`, over [an error with a property called `json`](https://github.com/datonefeed/repolly/issues/11), and over 659706316958623.25, which `toFixed(1)` rounds up and `String` does not. One more, `Math.hypot` against `Math.sqrt`, only differs in the last digits, and one took too long to finish.

That finds a wrong flock only if some question can find it, so it says little about the kinds of question that nobody thought of. Reading does.

So we took projects one after the other and read the code of every flock whose functions are written in more than one way. The others only differ in layout, so there is little to get wrong. The reading was done by Claude, the AI that also wrote most of this code, and not by a person. If you find a wrong one it did not see, [please send it](../CONTRIBUTING.md).

A flock counts as wrong when there is anything its types allow on which two of its functions give different answers, however unlikely it is that somebody passes it.

## Projects nobody had looked at before

What was wrong was fixed before the next group.

| | read | wrong |
|---|--:|--:|
| Twenty, Strapi, Supabase, Cal.com, Immich | 128 | 4 |
| Directus, Medusa, Novu, AFFiNE | 141 | 4 |
| webpack, Playwright, Storybook, Next.js | 96 | 3 |
| Grafana | 52 | 2 |
| Mermaid, Remotion, Vite, Hono, Prettier, Continue, Dub, Outline and three small ones | 182 | 1 |
| Backstage, Sentry, Home Assistant, Signal | 77 | 3 |
| Formbricks, Langfuse, Inbox Zero, Trigger.dev, Better Auth, the MCP SDK, goose, Documenso | 285 | 4 |
| **Together** | **961** | **21** |

That is 1 in 46 of the flocks that are written in more than one way, and 1 in 71 in the last group. Expect about the same in yours. It will never be none, because every project does something the others do not.

The questions went on changing after that, and about 60 new flocks turned up in projects that had been read already. We read those as well. One was wrong.

## What was wrong with them

The two functions gave the same answer, except

- for the order of two words in another language than English (twice)
- for a long row of family emoji, where one cuts through the middle of a family and the other does not
- for a meeting that starts in 10 to 15 minutes
- for an object with a property that its type does not mention, which one keeps and the other drops (twice)
- for an amount in Canadian dollars, `CA$` for one and `$` for the other
- for something JSON cannot write, like a function or an object that contains itself
- for JSON with comments, or with a comma too many
- for `NaN` inside a list of arguments
- for a letter that arrives cut in half, in two chunks of bytes
- for a group that is called `constructor`
- for `Math` and `arguments`, which are plain objects to one and not to the other
- for YAML: the package that writes it was not installed, and repolly had not noticed that it never heard this part
- for two boxes that just touch, because 0.5 - 0.4 is a little less than 0.1 (we would let this one pass today, see below)
- for `..` written as `%2e%2e`, which only one of them saw through
- when somebody changes what came back, because one of them hands out a frozen object
- always, but a file with settings had failed to load, so both of them only ever crashed
- for the signature of a mail program, which one of them takes out. A helper puts that pattern together, so it was nowhere to be read in the code
- for Greek words with a space between them, because in Greek the last letter of a word looks different when it is a small sigma
- for a text of JSON that has one certain name in it
- for a number with more than 32 digits

Every one of these is a question now, and a test in `test/engine.test.mjs`. The next project will have others.

## Projects it was tuned on

Before that, the same was done with VS Code, LobeChat, n8n and Payload while the questions were still being worked out: about 730 flocks read, 28 of them wrong. Those are the tests called "does not fall again for what it once got wrong in …".

## Changing one small thing

`npm run bench:mutants` goes the other way round. It changes one small thing in a function, a `<` into a `<=` or a 5 into a 6, and looks whether repolly still calls it the same as before.

| | changes | noticed | not sure | missed |
|---|--:|--:|--:|--:|
| Cline | 2,299 | 86% | 12% | 3% |
| Excalidraw | 2,042 | 87% | 11% | 2% |

"Not sure" means that it would say "seems to do the same", mostly because part of the code never ran. We read the 108 changes it missed. Most of them change nothing: `list ?? []` and `list || []` are the same, because a list is never false. About fifteen do change something, like `<` instead of `<=` for a model that needs exactly as much memory as there is.

## What we let pass

Some things tell many of these functions apart, and nobody passes them on purpose or cares: functions and lists with extra properties, `NaN` where the type says `number` and the code never mentions it, half of a surrogate pair, 0 and -0, dates before the year 1000 or after 9999, and the last digits of a number that had to be rounded. We do not count those.
