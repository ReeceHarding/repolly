# repolly: read this before you change anything

repolly runs the functions of a JavaScript or TypeScript repo, asks them all the same questions and compares the answers. It does not guess from names or text.

## Commands

    npm install
    npm test                          # about a minute, on test/fixture
    npm run test:luck                 # the engine tests again and again, each time with other random questions
    npm run bench -- excalidraw       # measure a real repo again and compare with bench/expected
    npm run bench                     # all of them, about an hour on two cores
    npm run bench:doubt               # 20,000 more questions for every flock, to prove it wrong
    npm run bench:refactors           # commits that call themselves a refactoring, and whether an answer changed
    npm run format
    REPOLLY_DEBUG=1 node bin/repolly.mjs <folder>   # says what was dropped and why

## How a run goes

1. `lib/scan.mjs` picks top-level functions with parameters and turns their types into shapes (`lib/types.mjs`). `lib/reads.mjs` cuts every shape down to the parts the function really reads, so that functions on different types can be compared. Nothing runs yet.
2. `lib/needs.mjs` works out which top-level statements those functions need. `lib/prepare.mjs` rewrites them by editing the text: a safety net around everything that happens while a file loads, a counter in every loop, a mark wherever the code can take another turn. Then `lib/bundle.mjs` lets esbuild make every file loadable without `npm install`. Packages that are missing become a stand-in (`engine/stub.cjs`).
3. First round, `lib/survey.mjs`: everybody who takes the same things gets the same questions (`engine/shapes.mjs`, `engine/simple.mjs`). The answers become a fingerprint.
4. Second round, `lib/cross.mjs`: functions with the same fingerprint are questioned together. First about what is in their own code: words, numbers and patterns (`lib/mine.mjs`, `lib/patterns.mjs`, `lib/spell.mjs`), and what a type check hopes to find (`lib/expects.mjs`). `lib/probes.mjs` turns that into questions. Then comes an exam of random ones (`engine/random.mjs`), and more of them close to questions with rare answers. The clock is in New York, and every other question is asked in Turkish on Windows.
5. `lib/apart.mjs` finds versions that agree on most questions but not on all.
6. `lib/index.mjs` puts it all in the cache folder. `lib/report.mjs` makes the page from `report/page.html`.

`plugin/` is the plugin for Claude Code: one skill, one hook, nothing else. It pins one exact version of the package, because the plugin directory asks for that. `npm version` moves all of them (`tools/version.mjs`). Check it with `claude plugin validate plugin --profile directory --strict`.

`engine/child.mjs` is the only file that ever runs code from the repo. It always runs in a process locked by `lib/lock.mjs`, and `engine/jail.mjs` is the room inside: it replaces the clock, chance, the network, the browser and the process.

`lib/diff.mjs` does the same with the files as they were at a commit (`lib/changes.mjs`) and as they are now. `lib/graph.mjs` finds what a change can reach.

## Rules

1. **A wrong flock is worse than a missed one.** Never loosen a condition to get more flocks.
2. **Certain takes five things:** every part of the functions' own code ran, every check in it said yes as well as no, nothing is remembered between calls, every answer could be looked into, and nothing in the parameters was impossible to make up. One of them missing makes it a maybe. The one exception is code that is letter for letter the same, down to the same helpers.
3. **Code from the repo only runs through `locked()` in `lib/lock.mjs`.** Never import it into the main process, not even in a test.
4. **No network, no AI, no telemetry.**
5. **Every number we publish comes from `npm run bench`, `bench:doubt` or `bench:refactors`.** `bench/review.md` says how often we were wrong when we read flocks by hand.
6. **Same repo, same result.** On every run and on every machine. Nothing may depend on how fast the computer is.
7. After a change to `engine/` or to anything in `lib/` that decides what is asked, run `npm run test:luck` and the bench on at least `excalidraw` and `cline`, and read the code of every flock that came or went.
8. **Every wrong flock becomes a test.** Put the pair in `test/fixture/src/close-calls.ts` and say in `test/engine.test.mjs` what tells them apart.

## Traps we fell into

About the lock

- **`process.kill(-1)` ends every process.** One repo has a function that takes a process number and ends it, and -1 is among the questions. The computer went down three times. The jail replaces `kill`, and tests only ever use signal 0.
- **`import('node:' + 'fs')` gets past the stand-ins.** `import()` of something that is not written down becomes a trip (`__repollyImport`), and `--permission` or the Linux jail stops the rest. `viaImport` and `viaImportToo` in the fixture watch over that.
- **`--allow-net` came with Node 25.** Before that, outside the Linux jail, the network is only closed from the inside. repolly says so after every run.
- **A child in an endless loop outlives its parent.** It kept a core busy for 44 minutes. Whatever ends us now ends the children first.
- **Paths have to be real ones.** Node compares them letter by letter, esbuild hands back real paths, and the temp folder on a Mac is behind a symlink.

About the same result every time

- **Loops are cut after 200,000 rounds, not after a second.** Otherwise the speed of the computer decides what a function says. There are two stopwatches on top of that, 1.2 seconds of silence for a question and 15 for work of our own, and nothing should ever run into them.
- **Node 22 changes its mind.** `URL.canParse('http://é/')` says yes, and no after three thousand calls, once it has been optimized. The jail has its own (`jail.mjs`). Node 24 is fine, see [nodejs/node#67012](https://github.com/nodejs/node/issues/67012).
- **V8 loses count.** Its coverage forgets functions it has optimized, and in a large project one look takes a second. That is why the marks are in the code.
- **Every group starts its dice anew,** and a function that is too slow is dropped as a whole, never halfway.

About answers

- **Answers written as JSON look alike when they are not.** Error, RegExp and URLSearchParams all become `{}`, and keys with `undefined` vanish. Always use `engine/ser.mjs`.
- **The JavaScript engine words its own errors by how the code was written.** We only compare their names. An error the code makes itself is compared with its message (`byHand` in `jail.mjs`).
- **A missing value may only be asked of functions that allow one.** Otherwise three functions agree because the one question that splits two of them was left out for the third. See `accepts`.
- **With an option, the same. Without it, not.** See `agreeWithLess` in `survey.mjs`. So an optional parameter is also asked about with nothing in it, even when it is the only one.
- **A question that does not count must not count anywhere.** When a function touches a package that is not installed, nobody is judged on that question. But the marks it had left behind still said that the branch had run, and so two functions that only differ in what they tell `js-yaml` were called certain (`throwOut` in `jail.mjs`).
- **A function that never says the same thing twice** has dice of its own or counts something. What sets two of those apart is not the question (`moody` in `child.mjs`).
- **A function can belong to two flocks,** one for each number of arguments it can be called with. Two flocks only become one when everybody in them can be called in the same way (`joined` in `cross.mjs`).
- **Not every difference is one.** 0 and -0, `(a + b) / 3` and `a / 3 + b / 3`, `a - gap < b` and `a < b + gap`: people call that the same. So answers are compared without the last digits (`ser.mjs`), questions with many numbers in them are made of halves and quarters, which computers can add without rounding, and NaN is only asked about when the code mentions it (`random.mjs`).
- **The thing itself or a copy of it.** `{ ...x }` and `x` look the same as JSON. A flock is split by that, but it is never reported as versions that drifted apart (`nature` in `child.mjs`).
- **A table is a check too.** `NAMES[x] ?? x` has a yes and a no, and so has a table that the function builds itself (`tablesOf` in `prepare.mjs`).

About questions

- **Luck is not enough.** A pair that is told apart by one random question in a few thousand is told apart today and not tomorrow. `npm run test:luck` shows which ones. Then the question that does it has to be made on purpose, or at least far more often.
- **A check that always says the same is a question we did not find.** `name === current` in front of `/^[1-9]\d*$/.test(…)` looks like plain `name === current` until somebody asks about `app.1.log`. When the answer that never came is the easy one, the types leave no choice, and it does not count (`easy` in `prepare.mjs`).
- **Limits hide far out.** Lists of at most 16 and at most 8 are the same for every short list, and so are safe integers and integers below 2 ** 53. Every number in the code is asked about: as a number, as the length of a text and as the length of a list.
- **Types cut short hide values.** `isLinear` and `isArrow` were the same as long as `"line"` was too deep to be read.
- **Two enums that happen to use the same numbers are not the same.** Numbers from an enum carry the names of that enum.
- **A type check only opens to a value with everything in its place.** Random objects never get that far. `expects.mjs` builds one from the code, and then breaks it one part at a time.
- **`(['"])(.*)\1` wants the same quote again.** Which one it was is only known when the whole text is there (`settle` in `patterns.mjs`).
- **15 minutes are not written anywhere.** There is only `CUTOFF + 5`, so sums of plain numbers are worked out (`total` in `mine.mjs`).
- **Patterns are often put together from pieces.** `spell.mjs` reads what it can: joined lists, `String.raw`, `fromCharCode`. A piece that comes in as a parameter is asked about together with that parameter.
- **`toUpperCase` and `toLocaleUpperCase` only differ in Turkish,** paths only differ on Windows, and some dates only agree on UTC. Hence the trip to New York and every other question from abroad.
- **In a crowd of fifty nobody gets a word in.** The question pool of a large group is so wide that the words of one function hardly come up. So everybody is asked alone with its own words first, and whoever says something unusual leaves the crowd (`crowd` in `child.mjs`).
- **`object` is more than `{}`.** Lists, dates and errors are objects as well, and `isObject` functions part ways on exactly those.
- **The same thing twice.** `===` and a comparison of contents only differ when the same content comes in two pieces, and `indexOf` and a `Set` only when something is in the list twice.
- **Real values bring more than the type says.** A property too many, an empty key, JSON that starts with a BOM, a key called `constructor` that every object already has, a letter that arrives cut in half in two chunks of bytes. All of them have split a flock that looked fine.
- **The strict ones get no questions.** One function takes anything, the other wants all thirty properties. What is made up for the first is hardly ever allowed for the second, and then ten questions decide. So everybody makes up questions within the types of their own (`meet` in `shapes.mjs`).
- **Some functions say nothing to almost everything.** `null` for every text, unless it is the address of a repository on GitHub. Servers and protocols in the code become addresses (`isHost`).
- **Dates have to be close to each other.** Two random moments are never on the same day, so nobody ever says "today".
- **Order depends on the language.** `sort()`, `localeCompare` and `Intl.Collator` agree on English words.
- **Types that share parts explode when they are written out.** One took more than 500 MB. Shapes are numbered and measured part by part (`number` and `size` in `shapes.mjs`). And `A & B` of two unions with hundreds of members each multiplies them, which kept Payload busy for four minutes (`MAX_PAIRS` in `types.mjs`).

About loading

- **Some files blow up when they load,** say because `DATABASE_URL` is not set, or because a class extends one from a missing package. Hence the net around every statement.
- **One bad line used to cost the whole file.** `const { a } = missing` throws, and everything below it was gone. A module that fails halfway leaves empty exports behind, and two functions that both find nothing look the same. So every right-hand side has a net of its own (`__repollySome` in `prepare.mjs`), and what a stand-in says is no answer (`STAND_IN` in `ser.mjs`).
- **CommonJS in ES modules.** `__dirname` and `__filename` are there in one file and not in the next. The bundle defines them.
- **Some files only load when nothing else was loaded before them.** Those are asked again alone.
- **Asking esbuild's resolver from a plugin is slow.** Inside a package, hand back `undefined` and let it find its own way.
- **One file esbuild cannot read stops the whole bundle.** The files are then split in halves until the bad one is alone.
- **esbuild keeps what it has read.** With 17,000 files it ran out of memory, and then every half failed too. Files go in by 2,500, and esbuild starts anew after each part (`bundle.mjs`).
- **Two runs on the same repo at once** wrote over each other's bundles, and the result was nonsense that looked fine. Every run has a folder of its own now (`ix.slot`).
- **Generated files are full of copies on purpose.** `scan.mjs` skips them by the note at the top.

## What is missing

Async functions, classes, functions inside other functions, types that come from packages. Python and other languages.

The page under `docs/` shows code from the projects we measure, and runs 50 functions from Cline. `site/build.mjs` only copies code that is under MIT or Apache 2.0, and puts the licences next to it. Keep it that way.
