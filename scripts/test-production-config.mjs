import assert from 'node:assert/strict';
import { seedAccounts, accountAllowed, demoAccountsEnabled, createSeedCheck } from '../lib/server/seed-accounts.js';
assert.equal(seedAccounts({}).accounts.length, 3);
assert.throws(() => seedAccounts({APP_ENV:'production'}));
assert.throws(() => seedAccounts({APP_ENV:'production',INITIAL_ADMIN_EMAIL:'owner@example.com',INITIAL_ADMIN_PASSWORD:'Demo@123'}));
const seed = seedAccounts({APP_ENV:'production',INITIAL_ADMIN_EMAIL:'Owner@Example.com',INITIAL_ADMIN_PASSWORD:'test-only-long-password-123'});
assert.deepEqual(seed.accounts, [['admin-production','Quản trị CineStar','owner@example.com','admin']]);
for (const id of ['admin-demo','staff-demo','user-demo']) {
 assert.equal(accountAllowed({APP_ENV:'production'},id),false);
 assert.equal(accountAllowed({APP_ENV:'preview'},id),false);
 assert.equal(accountAllowed({},id),true);
}
assert.equal(accountAllowed({APP_ENV:'production'},'admin-production'),true);
console.log('PASS production requires private admin credentials, seeds only the owner, and denies demo logins/sessions; local demo preserved.');

assert.equal(demoAccountsEnabled({APP_ENV:'preview'}),false);
assert.equal(accountAllowed({APP_ENV:'preview'},'qa-operator'),true);
assert.equal(demoAccountsEnabled({APP_ENV:'production'}),false);
assert.equal(demoAccountsEnabled({}),true);

// Hold a first request open. The next request must be able to initialize its
// own D1 connection even if the first caller disappears without settling.
const database = {};
let calls = 0;
let abandon;
const ensureSeeded = createSeedCheck(async () => {
    calls++;
    if (calls === 1) await new Promise((_,reject) => { abandon = reject; });
    if (calls === 3) throw new Error('Temporary D1 error');
});
const first = assert.rejects(ensureSeeded(database), /cancelled/);
const second = ensureSeeded(database);
assert.equal(calls,2,'A second request must not inherit the pending promise');
await second;
abandon(new Error('cancelled'));
await first;
await ensureSeeded(database);
assert.equal(calls,2,'Abandoned requests must not clear a successful check');
const anotherDatabase = {};
await assert.rejects(ensureSeeded(anotherDatabase),/Temporary D1 error/);
await ensureSeeded(anotherDatabase);
await ensureSeeded(anotherDatabase);
assert.equal(calls,4,'Retry a failed check and cache success per binding');
console.log('PASS preview account policy and independent D1 checks across interrupted requests');
