// npm version-range matching for scripts/support-check.mjs, without a dependency.

// Does `version` satisfy npm range `range`? Covers the range syntax (||, hyphen ranges,
// ^, ~, comparators, x-ranges). Meant for testing a release such as a "latest" tag:
// a prerelease sorts just below its release, but prereleases are not ordered among
// themselves. Throws on anything it cannot read (tags, URLs, workspace: ranges).
export function satisfies(version, range) {
  const vm = version.match(/^v?(\d+)\.(\d+)\.(\d+)(-)?/);
  if (!vm) throw new Error(`unsupported version: ${version}`);
  const v = [Number(vm[1]), Number(vm[2]), Number(vm[3]), vm[4] ? -1 : 0];
  const cmp = (a, b) => a.reduce((d, x, i) => d || x - b[i], 0);
  const partial = (s) => {
    const m = s.match(/^v?(\d+|[xX*])?(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(-[^+]*)?(?:\+.*)?$/);
    if (!m) throw new Error(`unsupported version range: ${range}`);
    const nums = [m[1], m[2], m[3]].map((p) => (p === undefined || /^[xX*]$/.test(p) ? null : Number(p)));
    const known = nums.indexOf(null) === -1 ? 3 : nums.indexOf(null);
    const lo = [...nums.slice(0, known), 0, 0, 0].slice(0, 3);
    return { lo: [...lo, m[4] && known === 3 ? -1 : 0], known };
  };
  // The first version above every version matching the partial (exclusive upper bound).
  const next = ({ lo, known }, at = known - 1) =>
    at < 0 ? null : [...lo.slice(0, at), lo[at] + 1, 0, 0, 0].slice(0, 4);

  const comparator = (op, s) => {
    const p = partial(s);
    const { lo, known } = p;
    const below = (hi) => (x) => hi === null || cmp(x, hi) < 0;
    const atLeast = (x) => cmp(x, lo) >= 0;
    switch (op) {
      case '^': {
        const lead = lo.slice(0, known).findIndex((n) => n !== 0);
        const at = lead === -1 ? known - 1 : lead;
        return (x) => atLeast(x) && below(next(p, at))(x);
      }
      case '~':
      case '~>':
        return (x) => atLeast(x) && below(next(p, Math.min(known - 1, 1)))(x);
      case '>=': return atLeast;
      case '>': return known === 3 ? (x) => cmp(x, lo) > 0 : (x) => !below(next(p))(x);
      case '<': return (x) => known === 0 ? false : cmp(x, lo) < 0;
      case '<=': return known === 3 ? (x) => cmp(x, lo) <= 0 : below(next(p));
      default: return known === 3 ? (x) => cmp(x, lo) === 0 : (x) => atLeast(x) && below(next(p))(x);
    }
  };

  return range.split('||').some((set) => {
    set = set.trim();
    const hyphen = set.match(/^(\S+)\s+-\s+(\S+)$/);
    const tests = hyphen
      ? [comparator('>=', hyphen[1]), comparator('<=', hyphen[2])]
      : set
          .replace(/(<=|>=|~>|[<>=^~])\s+/g, '$1')
          .split(/\s+/)
          .filter(Boolean)
          .map((c) => {
            const [, op, s] = c.match(/^(<=|>=|~>|[<>=^~])?(.*)$/);
            return comparator(op, s);
          });
    return tests.every((t) => t(v));
  });
}
