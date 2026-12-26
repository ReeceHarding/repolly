# Security

repolly runs code from the repository you point it at. That is the whole idea, so the lock around it matters more than anything else here.

If you find a way for that code to write a file outside the cache folder, start a program, reach the network where it is supposed to be blocked, or stay alive after repolly has ended, please report it in private: go to the Security tab of this repository and choose "Report a vulnerability".

## What the lock does

Every piece of code from the repo runs in a child process of its own. Two locks hold it back, and the second one is there on every system.

**Linux**, where unprivileged user namespaces are allowed: no network at all, the whole disk is read-only, no view of other processes, at most 2.4 GB of memory and 5 minutes of CPU.

**Every system**: `node --permission`. No writing, no starting of programs, no native add-ons, no debugger, and reading only in the cache folder and in repolly itself. Code cannot be made from text (`eval`, `new Function`). From Node 25 on the network is closed as well. On older versions it is only closed from the inside, by taking `fetch`, sockets and `import()` of anything unexpected away, and repolly says so after every run.

If Node was built without that flag, repolly refuses to run anything.

On top of that, everything a function could use to reach outside is replaced while it is being asked: the file system, the network, timers, the clock, the browser, `process.exit`, `process.kill` and so on. A function that touches any of it is skipped.

`node --permission` is a safety net for code you trust, not a wall against an attacker. Do not point repolly at a repository whose tests you would not run.
