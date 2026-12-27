// Sets the admin or team password. Usage: node shops/set-password.js admin
// Only a scrambled version of the password is sent to Cloudflare.
import { pbkdf2Sync, randomBytes, createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const PROJECT = 'dhc-of-kansas';
const MIN = 16;
const ITERATIONS = 600_000;
const NAMES = { admin: 'SHOPS_ADMIN_HASH', team: 'SHOPS_TEAM_HASH' };

export function hashPassword(password, salt = randomBytes(16), iterations = ITERATIONS) {
  const proof = pbkdf2Sync(password.normalize('NFKC').trim(), salt, iterations, 32, 'sha256').toString('hex');
  return `v1.${iterations}.${salt.toString('hex')}.${createHash('sha256').update(proof).digest('hex')}`;
}

function askHidden(question) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    process.stdout.write(question);
    rl._writeToOutput = () => {}; // don't show what is typed
    rl.question('', (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer); });
  });
}

async function main() {
  const role = process.argv[2];
  if (!NAMES[role]) { console.error('Say which one: node shops/set-password.js admin   (or: team)'); process.exit(1); }
  console.log(`\nSetting the ${role} password. Nothing shows while you type.\nUse at least ${MIN} characters. Five or more random words works well.\n`);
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
