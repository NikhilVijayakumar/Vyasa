import { existsSync } from 'node:fs';
import { dirname, join, sep } from 'node:path';

export interface LaunchSpec {
  command: string;
  args: string[];
  env: Record<string, string>;
}

/**
 * How to start the backend from the launcher of a built CLI folder (`.../Vyasa-CLI/vyasa-cli.cmd`).
 * The bridge spawns without a shell, and a .cmd file cannot be spawned that way, so the folder's own Python is started
 * directly with the same environment the launcher would set. Returns null when the folder is not a usable build.
 */
export function launchSpec(launcher: string | undefined, platform: NodeJS.Platform = process.platform, environ: NodeJS.ProcessEnv = process.env): LaunchSpec | null {
  if (!launcher) return null;
  const build = dirname(launcher);
  const python = join(build, 'runtime', platform === 'win32' ? 'Scripts/python.exe' : 'bin/python');
  const app = join(build, 'app');
  if (!existsSync(python) || !existsSync(app)) return null;
  return {
    command: python,
    args: ['-m', 'vyasa', 'serve', '--persistent'],
    env: {
      PYTHONPATH: app,
      PYTHONIOENCODING: 'utf-8',
      VYASA_CLI_HOME: build + sep,
      VYASA_HOME: environ.VYASA_HOME || join(build, 'data')
    }
  };
}
