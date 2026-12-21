import { execFileSync } from 'node:child_process';

// The runtime uses the self-contained mascot.glb and an HTML initials mark.
// Leave the OBJ, its source textures and the old logo in the repository.
export const sourceAsset = /^Assets\/(?:mascot-hq\/|fb\.svg$)/;

// Be conservative: a new or unrecognized path, including a new build script,
// should always deploy. Git reports both sides of renames with --no-renames.
const development = /^(?:[^/]+\.md$|\.github\/|\.claude\/|contracts\/|design-system\/|scripts\/mascot-enhance\/|supabase\/migrations\/)/;
export function canSkip(paths) {
  return paths.length > 0 && paths.every(file => sourceAsset.test(file) || development.test(file));
}

if (process.argv[2] === '--ignore-build') {
  // Vercel interprets exit 1 as "build". Only skip when a diff from the last
  // successful deployment proves that no deployed files changed. Empty commits
  // and manual redeploys can be used to apply environment changes.
  process.exitCode = 1;
  const previous = process.env.VERCEL_GIT_PREVIOUS_SHA;
  if (/^[a-f0-9]{40}$/i.test(previous || '')) {
    try {
      const diff = execFileSync('git', [
        'diff', '--name-only', '--no-renames', '-z', previous, 'HEAD', '--',
      ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
      if (canSkip(diff.split('\0').filter(Boolean))) {
        console.log('Only development files changed, skipping deployment.');
        process.exitCode = 0;
      }
    } catch {
      console.log('Previous deployment unavailable, continuing build.');
    }
  }
}
