import { execFile as execFileCb } from 'node:child_process';
import { promisify } from 'node:util';

// Small promisified execFile: enough for the batch, non-interactive CLI
// invocations baluchon needs (basisu, texturepacker). No streaming/inherit
// stdio; we only care about the final stdout/stderr once the process exits.
export const execFile = promisify(execFileCb);
