---
title: 'bcryptjs capped my API at 17 sign-ins/sec'
description: 'Awaiting bcryptjs still blocks the Node.js event loop. See why its async API rarely yields, how to measure it, and the import that gave me 2.5x the sign-ins.'
pubDate: 2026-12-20
tags: ['node.js', 'bcrypt', 'performance']
draft: false
---

In October I load-tested [CKAuth](https://ckauth.chiragdev.com), the authentication service I build and run. It's an Express 5 API, and I gave it two CPU cores, the same as my server.

Sign-in topped out at **17 per second**. The API only ever used one of its two cores.

The cause was this line:

```ts
import bcrypt from 'bcryptjs';
```

## But I was using `await`

My code looked like the documentation:

```ts
const isPasswordValid = await bcrypt.compare(password, user.password);
```

`await` makes this look as if it runs in the background. It doesn't. `bcryptjs` is bcrypt written in plain JavaScript, and Node runs your JavaScript on one thread, the **event loop**. While that thread is hashing a password, it can't do anything else: not another sign-in, not a profile page, not a health check.

Bcrypt is slow on purpose, because that's what makes stolen hashes hard to crack. At cost 10, one check took about 60 ms. A thread that does nothing else can fit roughly 16 or 17 of those into a second, which is exactly where my API stopped.

## Why the async version doesn't help

The `bcryptjs` README says its async functions split the work into small chunks, so other code gets a turn in between. That's true, but look at how big a chunk is. This is from version 3.0.3:

```js
var MAX_EXECUTION_TIME = 100;

// ...inside the hashing loop
if (Date.now() - start > MAX_EXECUTION_TIME) break;
```

It pauses only after **100 ms** of work. My hashes took about 60 ms, so each one finished before it ever reached a pause.

A higher cost doesn't fix it. A slower hash does pause, but only after holding the thread for 100 ms at a time.

## Measure it yourself

You don't need a full load test to see this. The script below has 20 callers checking passwords for five seconds, and records how long the event loop is stuck.

```js
// npm install bcryptjs bcrypt
// node bench.mjs bcryptjs
// node bench.mjs bcrypt
import { monitorEventLoopDelay } from 'node:perf_hooks';

const { default: bcrypt } = await import(process.argv[2]);
const hash = await bcrypt.hash('correct horse', 10);

const delay = monitorEventLoopDelay({ resolution: 1 });
delay.enable();

let done = 0;
const start = performance.now();

await Promise.all(
  Array.from({ length: 20 }, async () => {
    while (performance.now() - start < 5000) {
      await bcrypt.compare('correct horse', hash);
      done++;
    }
  }),
);

const seconds = (performance.now() - start) / 1000;
delay.disable();

console.log('compares per second:', (done / seconds).toFixed(1));
console.log('event loop delay, p50:', (delay.percentile(50) / 1e6).toFixed(1), 'ms');
```

On my laptop (Ryzen 5 5500U, Node 24, limited to two cores), three runs of each gave nearly the same numbers:

| | `bcryptjs` | `bcrypt` |
|---|---|---|
| One compare | 64 ms | 49 ms |
| Compares per second | 15.6 | 40.7 |
| Typical event loop delay | **1,272 ms** | **1.1 ms** |

The last row matters most. With `bcryptjs`, anything else the server had to do waited more than a second.

Why 1,272 ms and not 64? `bcryptjs` queues its work with `setImmediate`, and Node runs every callback already in that queue before it moves on. Twenty waiting sign-ins become one solid block: 20 × 64 ms.

## The fix

Swap the package:

```bash
npm uninstall bcryptjs @types/bcryptjs
npm install bcrypt
npm install -D @types/bcrypt
```

And change the import:

```ts
import bcrypt from 'bcrypt';
```

The `bcrypt` package does the hashing in C++ on libuv's **thread pool**, a small set of background threads that Node also uses for file access and DNS lookups. The event loop hands over the password and carries on serving everyone else.

The calls I used, `hash` and `compare`, stayed the same. So did the hashes: both packages write the standard `$2b$` format and can check each other's, so nobody has to reset a password.

Native packages can be awkward in an Alpine Docker image, but version 6 ships prebuilt files for common platforms, Alpine included. I didn't need a compiler.

On the same two-core load test, with the real API:

| | Before | After |
|---|---|---|
| Sign-ins per second | 17 | 42 |
| Sign-ups per second | 16 | 39 |

Most of that gain comes from finally using the second core. With only one, my benchmark manages about 20 a second: a smaller win, but the event loop still stays free.

## What it doesn't fix

**Hashing still costs CPU.** The limit moved from 17 to about 42, but it's still there. Someone guessing passwords can use up that capacity, so sign-in needs rate limits too. I added those the same day.

**Don't shrink the thread pool.** I tried `UV_THREADPOOL_SIZE=1` to keep hashing on one core. It made things worse: in that load test, the typical request from a real user took 1.56 s instead of 0.73 s. Reconnecting to the database looks up its hostname on that same pool, so it has to queue behind password hashes. I went back to the default of 4.

**Sometimes `bcryptjs` is the right choice.** It runs in places that can't load native code, such as browsers and some edge platforms. For a script or a small internal tool, you may never notice the difference.

## What I took from it

- **`await` doesn't mean "in the background".** It only means "continue when this is done". Ask which thread does the work.
- **Measure event loop delay, not only errors.** In the same round of tests, 2,000 simulated users got no errors at all, yet the slowest 5% of requests took 12 seconds or more.
- **Check how many cores you're really using.** Mine had two and used one.

If you run a Node API, search your project for `bcryptjs`. If it's behind a sign-in form, run the script above and look at the delay.

CKAuth is open source, so you can read [the commit that made this change](https://github.com/chiragdev1/ckauth/commit/312be1c6bcd80155d4c3267f2341021d610a8626), or [try the sign-in it protects](https://ckauth.chiragdev.com).
