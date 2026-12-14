// Match the environment markers used by @lovable.dev/vite-tanstack-config.
export function isLovableBuild(env) {
  return env.LOVABLE_SANDBOX === '1' || Boolean(env.DEV_SERVER__PROJECT_PATH) || Boolean(env.LOVABLE_NITRO_PRESET);
}

export function buildSteps(env) {
  const steps = [['vite', ['build']]];
  if (!isLovableBuild(env)) steps.push(
    ['node', ['scripts/prepare-php.mjs']],
    ['vite', ['build', '--config', 'vite.php.config.ts']],
    ['node', ['scripts/package-php.mjs']],
  );
  return steps;
}