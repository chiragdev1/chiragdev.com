---
title: 'bcryptjs capped my API at 17 sign-ins/sec'
description: 'Awaiting bcryptjs still blocks the Node.js event loop. See why its async API rarely yields, how to measure it, and the import that gave me 2.5x the sign-ins.'
pubDate: 2026-12-20
tags: ['node.js', 'bcrypt', 'performance']
results:
  - value: '17 → 42'
    label: 'sign-ins per second'
  - value: '28 s → 0.8 s'
    label: 'typical wait under attack, with rate limits too'
  - value: '1 import'
    label: 'changed in the code'
draft: false
---

Thirty-two bots broke my API.

They weren't sophisticated. They guessed passwords, over and over. But while they did, a typical request from a real user took **28 seconds**.

Luckily, the bots were mine. I was load-testing [CKAuth](https://ckauth.chiragdev.com), the sign-in service I build and run, to see what would break first.

A big part of the blame belonged to one import.

> **The short version**
>
> - **Problem:** sign-in stopped at 17 per second, and everyone else got stuck behind it.
> - **Cause:** `bcryptjs` hashes passwords on Node's main thread, even when you `await` it.
> - **Fix:** switch to `bcrypt`. Sign-ins went from 17 to 42 per second, and no one had to reset a password.

## The problem: 17 sign-ins, then a wall

I gave the API two CPU cores, the same as my server. However hard I pushed, sign-in never got past **17 per second**.

Two things didn't add up:

- The API had two cores, but only ever used **one**.
- Slow sign-ins made **everything** slow, even requests that had nothing to do with passwords.

So this wasn't only a slow endpoint. Something was holding up the whole server.

## The cause: `await` doesn't mean "in the background"

Here's the code. It looks fine:

```ts
import bcrypt from 'bcryptjs';

const isPasswordValid = await bcrypt.compare(password, user.password);
```

It's async and it's awaited, just like the documentation shows. So why does it block?

Picture a shop with one cashier. `await` is a polite customer who says "serve someone else while I wait". That only helps if somebody *else* is doing the work. With `bcryptjs`, the cashier has to do it.

`bcryptjs` is written in plain JavaScript, and Node runs your JavaScript on a single thread, the **event loop**. While that thread hashes a password, nobody else gets served.

Hashing is slow on purpose, because that's what makes stolen passwords hard to crack. One check took about 60 ms. One thread, 60 ms each: that's 16 or 17 a second. **There was my wall.**

### But doesn't `bcryptjs` take breaks?

It does. Its README says the async version splits the work into small chunks, so other code gets a turn. But look at the size of a chunk, in version 3.0.3:

```js
var MAX_EXECUTION_TIME = 100;

// ...inside the hashing loop
if (Date.now() - start > MAX_EXECUTION_TIME) break;
```

It takes a break after **100 ms**. My hashes were done in 60. They never reached the break.

### It gets worse in a queue

When several sign-ins are waiting, they don't take turns with your other requests. Node runs them back to back:

<figure class="lanes">
<div role="img" aria-label="Timeline of 20 password checks. With bcryptjs, the main thread runs all 20 before it serves anyone else. With bcrypt, the main thread serves everyone else the whole time, while two cores finish the 20 checks in under half the time.">
<span class="lane-name">bcryptjs · main thread</span>
<div class="lane"><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="free wide"></i></div>
<span class="lane-name">bcrypt · main thread</span>
<div class="lane"><i class="free"></i></div>
<span class="lane-name">bcrypt · thread pool, on two cores</span>
<div class="lane lane-pool"><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="rest"></i></div>
<div class="lane lane-pool"><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="busy"></i><i class="rest"></i></div>
</div>
<figcaption><span class="key-busy">a password check</span><span class="key-free">everyone else</span><br>20 sign-ins arriving at once, drawn to scale from the measurements below.</figcaption>
</figure>

Twenty sign-ins at 64 ms each, the speed on my laptop, is **1.3 seconds** in which your server answers no one.

## The fix: change one import

```diff
- import bcrypt from 'bcryptjs';
+ import bcrypt from 'bcrypt';
```

The names are almost the same, but `bcrypt` does the hashing in C++ on Node's **thread pool**, a few background threads kept for slow work. Back in the shop, the cashier now hands the job to the back room and calls the next customer.

Swapping the packages takes three commands:

```bash
npm uninstall bcryptjs @types/bcryptjs
npm install bcrypt
npm install -D @types/bcrypt
```

I ran the same load test again:

| | Before | After |
|---|---|---|
| Sign-ins per second | 17 | **42** |
| Sign-ups per second | 16 | **39** |

Two worries you can drop:

- **Existing passwords keep working.** Both packages use the same `$2b$` hash format and can check each other's.
- **Alpine Docker images are fine.** Version 6 ships prebuilt files for Alpine, so I didn't need a compiler.

## See it on your own machine

Don't take my word for it. This script has 20 callers checking passwords for five seconds, and measures how long the event loop is stuck:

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
const stuck = delay.percentile(50) / 1e6; // ns to ms

console.log('checks per second:', (done / seconds).toFixed(1));
console.log('loop stuck for:', stuck.toFixed(1), 'ms');
```

My laptop (Ryzen 5 5500U, Node 24, limited to two cores) gave nearly the same numbers on every run:

| | `bcryptjs` | `bcrypt` |
|---|---|---|
| One check | 64 ms | 49 ms |
| Checks per second | 15.6 | 40.7 |
| Event loop stuck for | **1,272 ms** | **1.1 ms** |

Look at the last row. The speed-up is nice, but this is the real win: the server can answer other people again.

## What the fix doesn't fix

**The wall moved. It didn't disappear.** Hashing still costs CPU, so enough password guesses can still use it all up. I added rate limits the same day. With both changes, the bots that had made real users wait 28 seconds slowed them to about 0.8.

**A smaller thread pool backfired.** I tried `UV_THREADPOOL_SIZE=1` to keep hashing on one core. Typical requests from real users got slower, from 0.73 s to 1.56 s, because reconnecting to the database needs that same pool to look up its address. I went back to the default of 4.

**`bcryptjs` still has its place.** It runs where native code can't, such as in browsers and on some edge platforms. In a small script, you'd never notice the difference.

## The lesson

`await` tells you when your code continues. It doesn't tell you **who does the work**.

So open your project and search for `bcryptjs`. If it sits behind a sign-in form, run the script above. You may have a wall of your own.

---

*CKAuth is open source. You can read [the commit that made this change](https://github.com/chiragdev1/ckauth/commit/312be1c6bcd80155d4c3267f2341021d610a8626), or [try the sign-in it protects](https://ckauth.chiragdev.com).*
