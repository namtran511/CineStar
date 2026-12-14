import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

// Keep both local API suites independent of the demo employee's existing shifts.
export async function openQaCashier(call, admin, fixture) {
  const email = `cashier-${randomUUID()}@cineverse.test`;
  const password = `Qa@${randomUUID()}`;
  async function post(path, body, cookie, expected = 200) {
    const result = await call(path, { method: "POST", cookie, body });
    assert.equal(result.status, expected, `${path}: ${result.body.error || result.status}`);
    return result;
  }
  const created = await post("/api/admin/users", { name: "QA Cashier", role: "staff", email, password }, admin, 201);
  const target = created.body.user.id;
  fixture.users.push(target);
  const { cookie } = await post("/api/auth/login", { email, password });
  const key = randomUUID();
  const vn = offset => new Date(Date.now() + (420 + offset) * 60000).toISOString().slice(0, 16);
  await post("/api/work", { action: "plan", key, target, start: vn(-5), finish: vn(120), duty: "sales" }, admin);
  await post("/api/work", { action: "drawer", key: randomUUID(), target: key, kind: "opening", amount: 0, reason: "QA opening" }, cookie);
  return cookie;
}

export function cashierCleanup(userIds) {
  return `DELETE FROM attendance WHERE worker IN (${userIds});
    DELETE FROM till WHERE worker IN (${userIds});
    DELETE FROM roster WHERE worker IN (${userIds});`;
}
