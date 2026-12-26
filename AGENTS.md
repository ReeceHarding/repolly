# repolly: read this before you change anything

repolly runs the functions of a JavaScript or TypeScript repo, asks them all the same questions and compares the answers. It does not guess from names or text.

## Commands

    npm install
    npm test                          # about two minutes, on test/fixture
    npm run test:luck                 # the engine tests again and again, each time with other random questions
    npm run bench -- excalidraw       # measure a real repo again and compare with bench/expected
    npm run bench                     # all of them, about an hour on two cores
    npm run bench:doubt               # 20,000 more questions for every flock, to prove it wrong
    npm run bench:refactors           # commits that call themselves a refactoring, and whether an answer changed
    npm run bench:mutants -- cline    # change one small thing in every function, and see whether repolly notices
    npm run film                      # the film for the README, from the measurement of VS Code
    npm run pictures                  # and the pictures in it
    npm run site                      # the website in docs/, from the measurements
    npm run format
    REPOLLY_DEBUG=1 node bin/repolly.mjs <folder>   # says what was dropped and why

## How a run goes

1. `lib/scan.mjs` picks top-level functions with parameters and turns their types into shapes (`lib/types.mjs`). `lib/reads.mjs` cuts every shape down to the parts the function really reads, so that functions on different types can be compared. Nothing runs yet.
2. `lib/needs.mjs` works out which top-level statements those functions need. `lib/prepare.mjs` rewrites them by editing the text: a safety net around everything that happens while a file loads, a counter in every loop, a mark wherever the code can take another turn. Then `lib/bundle.mjs` lets esbuild make every file loadable without `npm install`. Packages that are missing become a stand-in (`engine/stub.cjs`).
3. First round, `lib/survey.mjs`: everybody who takes the same things gets the same questions (`engine/shapes.mjs`, `engine/simple.mjs`). The answers become a fingerprint.
4. Second round, `lib/cross.mjs`: functions with the same fingerprint are questioned together. First about what is in their own code: words, numbers and patterns (`lib/mine.mjs`, `lib/patterns.mjs`, `lib/spell.mjs`), and what a type check hopes to find (`lib/expects.mjs`). `lib/probes.mjs` turns that into questions. Then comes an exam of random ones (`engine/random.mjs`), and more of them close to questions with rare answers. The clock is in New York, and every other question is asked in Turkish on Windows.
5. `lib/apart.mjs` finds versions that agree on most questions but not on all.
6. `lib/index.mjs` puts it all in the cache folder. `lib/report.mjs` makes the page from `report/page.html`, and `report/sky.js` is the sky over it: plain WebGL 2, one bird for each function. The website, the film and the pictures use the same two files.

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

- **An await for nothing is not nothing.** It lets whatever an earlier call left behind run right there. One function of Cline starts something once and remembers that it did; with an `await` after every question it was forgotten again in between, and every question reached outside. So only a promise is waited for (`once` in `child.mjs`).
- **Real work comes back when it likes.** `crypto.subtle`, `scrypt` or a `CompressionStream` may be done after one turn or after a hundred, so whoever touches them is outside.
- **Work is counted, not timed.** A loop is cut after 200,000 rounds and a question after five million steps, and a function that needs 60 million of them for its first questions is dropped. Every mark in the code is a step, and so is every part of an answer (`budget` in `jail.mjs`). There used to be a stopwatch, and Mermaid ran seven functions less because a film was being drawn on the same computer. It is still there, for work that nobody counts, but far behind: 20 seconds for a function, 3 seconds of silence for a question. Nothing should ever run into it.
- **Some children die of something else.** One segmentation fault in ten runs, and a flock was gone. Whatever was being asked at that moment gets a second chance in a fresh child (`pool` in `lock.mjs`).
- **Some children run out of memory without having used much.** Every `Response` has a `WeakRef` in it, and what those point at is kept until Node gets to do something else. We never let it, and 38 functions that make a `Response` brought down their child 38 times, once for each of them (`breath` in `jail.mjs`). A stand-in that passes for a key crashes Node as well.
- **JSON in JSON in JSON.** The random texts had JSON in them, with random texts in it, and so on. Each time all the backslashes double. One question took a gigabyte, and the group it was for was gone (`wraps` in `random.mjs`).
- **Nobody has to see 600 million dashes.** Whoever works harder the larger a number gets is only asked about numbers up to 200,000, and about the ones in its own code (`modest` in `child.mjs`). If those are too much for one of two functions and not for the other, they are a maybe.
- **Node 22 changes its mind.** `URL.canParse('http://é/')` says yes, and no after three thousand calls, once it has been optimized. The jail has its own (`jail.mjs`). Node 24 is fine, see [nodejs/node#67012](https://github.com/nodejs/node/issues/67012).
- **V8 loses count.** Its coverage forgets functions it has optimized, and in a large project one look takes a second. That is why the marks are in the code.
- **How many functions share a child must not depend on the computer.** Some of them remember who was asked before them, so eight cores used to give another result than two (`jobSize` in `survey.mjs`). And nobody else may be remembered: one flag that was only looked at now and then threw out the first question of whoever came next. A test asks everybody again in the opposite order.
- **Chance and the process are the same everywhere.** `node:crypto` rolls the same dice as `Math.random`, and the environment, the process number and the path of Node are made up (`jail.mjs`).
- **Every group starts its dice anew,** and a function that is too slow is dropped as a whole, never halfway.

About answers

- **Answers written as JSON look alike when they are not.** Error, RegExp and URLSearchParams all become `{}`, and keys with `undefined` vanish. Always use `engine/ser.mjs`.
- **To look at an answer is to run code as well.** A getter can throw, never end or reach outside, and so can an iterator or a `toJSON`. So that happens under the same conditions as the question.
- **The JavaScript engine words its own errors by how the code was written.** We only compare their names. An error the code makes itself is compared with its message (`byHand` in `jail.mjs`).
- **A missing value may only be asked of functions that allow one.** Otherwise three functions agree because the one question that splits two of them was left out for the third. See `accepts`.
- **With an option, the same. Without it, not.** See `agreeWithLess` in `survey.mjs`. So an optional parameter is also asked about with nothing in it, even when it is the only one.
- **A question that does not count must not count anywhere.** When a function touches a package that is not installed, nobody is judged on that question. But the marks it had left behind still said that the branch had run, and so two functions that only differ in what they tell `js-yaml` were called certain (`throwOut` in `jail.mjs`).
- **A function that never says the same thing twice** has dice of its own or counts something. What sets two of those apart is not the question (`moody` in `child.mjs`).
- **A function can belong to two flocks,** one for each number of arguments it can be called with. Two flocks only become one when everybody in them can be called in the same way (`joined` in `cross.mjs`).
- **Not every difference is one.** 0 and -0, `(a + b) / 3` and `a / 3 + b / 3`, `a - gap < b` and `a < b + gap`: people call that the same. So answers are compared without the last digits (`ser.mjs`), questions with many numbers in them are made of halves and quarters, which computers can add without rounding, and NaN is only asked about when the code mentions it (`random.mjs`).
- **Two sides of an edge.** Rounding to twelve digits does not help when one number is just below the edge and the other just above: `Math.hypot` says 9999.00005 and `Math.sqrt` 9999.00005001. The engine calls them different, so such a flock may be missed. But nobody is told that they no longer agree (`onlyRounding` in `print.mjs`).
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
- **Patterns are often put together from pieces.** `spell.mjs` reads what it can: joined lists, `String.raw`, `fromCharCode`. A piece that comes in as a parameter is asked about together with that parameter. What cannot be read is looked up: a `new RegExp(…)` says what it became when it is used (`__repollyPattern` in `jail.mjs`).
- **Capitals are not that simple.** In Greek the last sigma of a word looks different, so it matters whether the spaces go before or after `toLowerCase`. `toUpperCase` and `toLocaleUpperCase` only differ in Turkish, paths only differ on Windows, and some dates only agree on UTC. Hence the trip to New York and every other question from abroad.
- **What is made while a file loads is made at home.** `const money = new Intl.NumberFormat()` at the top of a file speaks the language of whoever is there, and it has to come along to Turkey (`travelling` in `jail.mjs`).
- **In a crowd of fifty nobody gets a word in.** The question pool of a large group is so wide that the words of one function hardly come up. So everybody is asked alone with its own words first, and whoever says something unusual leaves the crowd (`crowd` in `child.mjs`).
- **`object` is more than `{}`.** Lists, dates and errors are objects as well, and `isObject` functions part ways on exactly those.
- **The same thing twice.** `===` and a comparison of contents only differ when the same content comes in two pieces, and `indexOf` and a `Set` only when something is in the list twice.
- **Real values bring more than the type says.** A property too many, an empty key, JSON that starts with a BOM, a key called `constructor` that every object already has, a letter that arrives cut in half in two chunks of bytes. All of them have split a flock that looked fine.
- **What a helper hands back is another place to look.** `const payload = recordIn(event.data, 'payload')` is `event.data.payload`, and nobody asked about a blank text in there until the hopes went through the helper and came back out (`through` in `expects.mjs`).
- **Two ways to round.** `Math.round` goes up in the middle and `toFixed` goes away from zero, so -0.0625 sets them apart and 0.0625 does not (`MIDDLES` in `values.mjs`).
- **A text has to be right in two ways at once.** `"ai.tools":` fits the pattern but is not JSON, and a hundred x are longer than 32 but not a number. So what fits a pattern is made into JSON as well, and long texts also come in zeros (`material` in `probes.mjs`).
- **Dates are asked about from the year 1000 to the year 9999.** Before and after there are too many ways to write one, and two functions that part over the year 75 are the same to everybody (`isOurTime` in `values.mjs`).
- **One answer is no answer.** Two functions that said the same thing to every question they got may only have been asked the wrong ones. `same` and `diff` say so (`quiet` in `child.mjs`).
- **The strict ones get no questions.** One function takes anything, the other wants all thirty properties. What is made up for the first is hardly ever allowed for the second, and then ten questions decide. So everybody makes up questions within the types of their own (`meet` in `shapes.mjs`).
- **Some functions say nothing to almost everything.** `null` for every text, unless it is the address of a repository on GitHub. Servers and protocols in the code become addresses (`isHost`).
- **Dates have to be close to each other.** Two random moments are never on the same day, so nobody ever says "today".
- **Order depends on the language.** `sort()`, `localeCompare` and `Intl.Collator` agree on English words.
- **Types that share parts explode when they are written out.** One took more than 500 MB. Shapes are numbered and measured part by part (`number` and `size` in `shapes.mjs`). And `A & B` of two unions with hundreds of members each multiplies them, which kept Payload busy for four minutes (`MAX_PAIRS` in `types.mjs`).

About the page

- **Whatever touches the text of the page in every picture makes it stutter.** Writing the counter and moving forty name tags sixty times a second cost 10 to 17 ms of style and layout each time. Now only what changed is written, and that is 0.3 ms.
- **The clouds were the slow part.** They are painted 640 pixels wide and stretched. Where a bird is gets worked out once for the bird and not once for each of its corners (`FLY` in `sky.js`). The birds themselves are cheap.
- **Transform feedback may not write into a buffer that is bound anywhere else.** WebGL refuses, and the birds stay where they were.
- **A hidden tab stops the clock.** The page counts the time that was drawn, not the time that went by.

About loading

- **Some files blow up when they load,** say because `DATABASE_URL` is not set, or because a class extends one from a missing package. Hence the net around every statement.
- **One bad line used to cost the whole file.** `const { a } = missing` throws, and everything below it was gone. A module that fails halfway leaves empty exports behind, and two functions that both find nothing look the same. So every right-hand side has a net of its own (`__repollySome` in `prepare.mjs`), and what a stand-in says is no answer (`STAND_IN` in `ser.mjs`).
- **All missing packages are the same stand-in,** so nobody may leave a trace on it. One file froze it, and 2,000 functions of Trigger.dev that came after could not load. Two files put their functions on it, and one of them answered with the functions of the other (`stub.cjs`, `__repollyHand` in `jail.mjs`).
- **Scripts wait for things while they load.** `await main()` at the bottom of a file is held by a net as well, and what has not come after a hundred turns never will (`__repollyTryLater`).
- **esbuild promises variables that it has left out,** when a file passes types on as if they were values (`repair` in `bundle.mjs`).
- **CommonJS in ES modules.** `__dirname` and `__filename` are there in one file and not in the next. The bundle defines them.
- **Some files only load when nothing else was loaded before them.** Those are asked again alone.
- **Asking esbuild's resolver from a plugin is slow.** Inside a package, hand back `undefined` and let it find its own way.
- **One file esbuild cannot read stops the whole bundle.** The files are then split in halves until the bad one is alone.
- **esbuild keeps what it has read.** With 17,000 files it ran out of memory, and then every half failed too. Files go in by 2,500, and esbuild starts anew after each part (`bundle.mjs`).
- **Two runs on the same repo at once** wrote over each other's bundles, and the result was nonsense that looked fine. Every run has a folder of its own now (`ix.slot`).
- **Generated files are full of copies on purpose.** `scan.mjs` skips them by the note at the top.

## What is missing

Async generators, classes, functions inside other functions, types that come from packages. Python and other languages.

The page under `docs/` shows code from the projects we measure, and runs 50 functions from Cline. `site/build.mjs` only copies code that is under MIT or Apache 2.0, and puts the licences next to it. Keep it that way.
