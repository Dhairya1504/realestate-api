require('dotenv').config();
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const dir = path.join(__dirname, '..', 'migrations');
const url = process.env.NODE_ENV === 'test' && process.env.TEST_DATABASE_URL ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL;

function load() {
  return fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort().map((f) => {
    const [up, down = ''] = fs.readFileSync(path.join(dir, f), 'utf8').split(/^-- migrate:down\s*$/m);
    return { name: f, up, down };
  });
}

async function run(command, dbUrl = url) {
  const db = new Client({ connectionString: dbUrl });
  await db.connect();
  try {
    if (command === 'reset') {
      await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
      command = 'up';
    }
    await db.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await db.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const files = load();
    if (command === 'up') {
      for (const m of files.filter((f) => !done.has(f.name))) {
        await db.query('BEGIN');
        try {
          await db.query(m.up);
          await db.query('INSERT INTO schema_migrations(name) VALUES ($1)', [m.name]);
          await db.query('COMMIT');
          console.log('applied  ', m.name);
        } catch (e) { await db.query('ROLLBACK'); throw new Error(`${m.name}: ${e.message}`); }
      }
    } else if (command === 'down') {
      const last = files.filter((f) => done.has(f.name)).pop();
      if (!last) return console.log('nothing to roll back');
      await db.query('BEGIN');
      await db.query(last.down);
      await db.query('DELETE FROM schema_migrations WHERE name = $1', [last.name]);
      await db.query('COMMIT');
      console.log('rolled back', last.name);
    } else throw new Error('Use: up | down | reset');
  } finally { await db.end(); }
}

module.exports = { run };
if (require.main === module) run(process.argv[2] || 'up').then(() => console.log('done')).catch((e) => { console.error(e.message); process.exit(1); });