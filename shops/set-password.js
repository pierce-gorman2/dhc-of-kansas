// Sets the admin or team password. Usage: node shops/set-password.js admin
// Only a scrambled version of the password is sent to Cloudflare.
import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROJECT = 'dhc-of-kansas';
const MIN = 8;
const ITERATIONS = 600_000;
const NAMES = { admin: 'SHOPS_ADMIN_HASH', team: 'SHOPS_TEAM_HASH' };

export function hashPassword(password, salt = randomBytes(16), iterations = ITERATIONS) {
  const proof = pbkdf2Sync(password.normalize('NFKC').trim(), salt, iterations, 32, 'sha256').toString('hex');
  return `v1.${iterations}.${salt.toString('hex')}.${createHash('sha256').update(proof).digest('hex')}`;
}

/** Asks for a password, showing a dot for each character typed. */
function askHidden(question) {
  const { stdin, stdout } = process;
  if (!stdin.isTTY) throw new Error('Run this in a Terminal window.');
  return new Promise((resolve) => {
    let typed = [];
    stdout.write(question);
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');
    stdin.resume();
    const onData = (chunk) => {
      // Skip arrow keys and other special keys.
      for (const ch of chunk.replace(/\x1b(\[[0-9;]*[A-Za-z~]|O.)?/g, '')) {
        if (ch === '\x03') { stdin.setRawMode(false); stdout.write('\nStopped. Nothing was changed.\n'); process.exit(1); }
        if (ch === '\r' || ch === '\n') {
          stdin.off('data', onData);
          stdin.setRawMode(false);
          stdin.pause();
          stdout.write('\n');
          resolve(typed.join(''));
          return;
        }
        if (ch === '\x7f' || ch === '\b') { if (typed.length) { typed.pop(); stdout.write('\b \b'); } }
        else if (ch === '\x15') { stdout.write('\b \b'.repeat(typed.length)); typed = []; }
        else if (ch >= ' ') { typed.push(ch); stdout.write('•'); }
      }
    };
    stdin.on('data', onData);
  });
}

async function main() {
  const role = process.argv[2];
  if (!NAMES[role]) { console.error('Say which one: node shops/set-password.js admin   (or: team)'); process.exit(1); }
  console.log(`\nSetting the ${role} password. Type it below and press Return.\nYou will see a dot for each character. Use at least ${MIN} characters.\nLonger is safer: a few random words is easy to remember.\n`);
  const password = (await askHidden('New password: ')).trim();
  if (password.length < MIN) { console.error(`Too short: ${password.length} characters. Nothing was changed.`); process.exit(1); }
  if ((await askHidden('Type it again: ')).trim() !== password) { console.error('Those did not match. Nothing was changed.'); process.exit(1); }
  const value = hashPassword(password);
  for (const env of ['preview', 'production']) {
    console.log(`Saving to Cloudflare (${env})...`);
    const run = spawnSync('npx', ['--yes', 'wrangler@4', 'pages', 'secret', 'put', NAMES[role], '--project-name', PROJECT, '--env', env],
      { input: `${value}\n`, stdio: ['pipe', 'inherit', 'inherit'], cwd: fileURLToPath(new URL('..', import.meta.url)) });
    if (run.status !== 0) { console.error(`\nThat did not save for ${env}. See the message above.`); process.exit(1); }
  }
  console.log(`\nDone. The new ${role} password starts working after the site's next deploy.\nTo do that now: Cloudflare > Workers & Pages > ${PROJECT} > Deployments > newest one > "..." > Retry deployment.\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
