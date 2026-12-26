# Contributing

The best thing you can send is a wrong flock: two functions repolly calls the same although they are not. Open an issue with both functions and an input that tells them apart. That becomes a test, and the questions get better for everybody.

To change the code:

    npm install
    npm test                         # about a minute
    npm run bench -- excalidraw      # a real repository, compared with the expected result

[AGENTS.md](AGENTS.md) explains how a run goes from file to file, the rules that must hold, and the traps we fell into. It is written for people as much as for coding agents.

If a change makes flocks appear or disappear in the bench, read the code of every one of them before you save the new result with `--accept`. A flock too few is fine. A wrong one is not.
