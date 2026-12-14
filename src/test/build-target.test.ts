import { describe, expect, it } from 'vitest';
import { buildSteps, isLovableBuild } from '../../scripts/build-target.mjs';

describe('Dual deployment', () => {
  it('preserves the full PHP package in dist for a local update', () => {
    expect(buildSteps({})).toEqual([
      ['vite', ['build']],
      ['node', ['scripts/prepare-php.mjs']],
      ['vite', ['build', '--config', 'vite.php.config.ts']],
      ['node', ['scripts/package-php.mjs']],
    ]);
  });
  it.each([
    { LOVABLE_SANDBOX: '1' },
    { DEV_SERVER__PROJECT_PATH: '/project' },
    { LOVABLE_NITRO_PRESET: 'lovable-fetch-bundle' },
  ])('does not overwrite Lovable server functions with static PHP: %o', (env) => {
    expect(isLovableBuild(env)).toBe(true);
    expect(buildSteps(env)).toEqual([['vite', ['build']]]);
  });
});