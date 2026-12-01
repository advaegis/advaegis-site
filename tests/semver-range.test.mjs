// Checks the version-range matcher that scripts/support-check.mjs uses to name
// the packages holding back an upgrade. Expected results follow npm's semver rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { satisfies } from '../scripts/semver-range.mjs';

const cases = [
  // [version, range, expected]
  ['6.0.3', '^5.0.0 || ^6.0.0', true],
  ['7.0.2', '^5.0.0 || ^6.0.0', false],
  ['6.9.9', '<7', true],
  ['7.0.0', '<7', false],
  ['7.0.0', '<=7', true],
  ['7.1.0', '<=7.0', false],
  ['7.0.5', '<=7.0', true],
  ['2.4.31', '~2.4.28', true],
  ['2.5.0', '~2.4.28', false],
  ['2.4.27', '~2.4.28', false],
  ['1.9.0', '~1', true],
  ['2.0.0', '~1', false],
  ['1.2.3', '^1.2.3', true],
  ['1.99.0', '^1.2.3', true],
  ['2.0.0', '^1.2.3', false],
  ['1.2.2', '^1.2.3', false],
  ['0.2.9', '^0.2.3', true],
  ['0.3.0', '^0.2.3', false],
  ['0.0.3', '^0.0.3', true],
  ['0.0.4', '^0.0.3', false],
  ['0.9.0', '^0.x', true],
  ['1.0.0', '^0.x', false],
  ['0.0.9', '^0.0.x', true],
  ['0.1.0', '^0.0.x', false],
  ['1.5.0', '1.x', true],
  ['2.0.0', '1.x', false],
  ['1.2.9', '1.2', true],
  ['1.3.0', '1.2', false],
  ['1.2.3', '=1.2.3', true],
  ['1.2.4', '1.2.3', false],
  ['1.3.0', '>1.2', true],
  ['1.2.9', '>1.2', false],
  ['1.2.4', '>1.2.3', true],
  ['1.2.3', '>1.2.3', false],
  ['5.0.0', '>= 4.0.0 < 6', true],
  ['6.0.0', '>=4.0.0 <6', false],
  ['2.3.9', '1.2 - 2.3', true],
  ['2.4.0', '1.2 - 2.3', false],
  ['1.1.9', '1.2 - 2.3', false],
  ['9.9.9', '*', true],
  ['9.9.9', '', true],
  ['9.9.9', 'x', true],
  ['1.2.3', 'v1.2.3', true],
  ['1.0.0', '>=1.0.0-beta.1', true],
  ['1.0.0-rc.1', '>=1.0.0', false],
];

test('version ranges match the way npm matches them', () => {
  for (const [version, range, expected] of cases) {
    assert.equal(satisfies(version, range), expected, `${version} in "${range}"`);
  }
});

test('unreadable ranges throw instead of guessing', () => {
  for (const range of ['latest', 'workspace:^1.0.0', 'github:user/repo', 'file:../x']) {
    assert.throws(() => satisfies('1.0.0', range), undefined, range);
  }
});

test('every peer range in the lockfile can be read', () => {
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));
  for (const [path, entry] of Object.entries(lock.packages)) {
    for (const [name, range] of Object.entries(entry.peerDependencies ?? {})) {
      assert.doesNotThrow(() => satisfies('1.0.0', range), `${path}: peer ${name}@"${range}"`);
    }
  }
});
