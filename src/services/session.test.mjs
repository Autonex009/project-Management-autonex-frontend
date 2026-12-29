import test from "node:test";
import assert from "node:assert/strict";
import { createSession } from "./session.js";

const MINUTE = 60 * 1000;

function setup({ signedIn = true, fails = false } = {}) {
  const data = new Map(signedIn ? [["user", "{}"]] : []);
  const s = { calls: 0, time: 1_000 * MINUTE, fails };
  s.session = createSession({
    requestRenewal: async () => {
      s.calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      if (s.fails) throw new Error("401");
    },
    storage: () => ({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }),
    now: () => s.time,
  });
  return s;
}

const page = (s) => Promise.all(Array.from({ length: 15 }, () => s.session.renewIfDue("/leaves")));

test("a page opened with an expired sign-in renews once, before its requests", async () => {
  const s = setup();
  await page(s);
  assert.equal(s.calls, 1);
  s.time += 13 * MINUTE;
  await page(s);
  assert.equal(s.calls, 1);
  s.time += 2 * MINUTE;
  await page(s);
  assert.equal(s.calls, 2);
});

test("signing in counts as a renewal", async () => {
  const s = setup();
  s.session.markRenewed();
  await page(s);
  assert.equal(s.calls, 0);
});

test("nothing is renewed for visitors or for the sign-in calls themselves", async () => {
  const visitor = setup({ signedIn: false });
  await page(visitor);
  assert.equal(visitor.calls, 0);
  const s = setup();
  for (const url of ["/auth/login", "/auth/refresh", "/auth/logout"]) await s.session.renewIfDue(url);
  await s.session.renewIfDue(undefined);
  assert.equal(s.calls, 1);
});

test("a failed renewal lets the requests through and is not repeated for each one", async () => {
  const s = setup({ fails: true });
  await page(s);
  await page(s);
  assert.equal(s.calls, 1);
  await assert.rejects(s.session.renew());
  s.fails = false;
  await s.session.renew();
  s.time += 20 * MINUTE;
  await page(s);
  assert.equal(s.calls, 4);
});

test("a clock that was set back does not leave the sign-in looking fresh", async () => {
  const s = setup();
  s.session.markRenewed();
  s.time -= 60 * MINUTE;
  await page(s);
  assert.equal(s.calls, 1);
});
