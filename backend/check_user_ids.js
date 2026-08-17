const { Pool } = require('pg');
const pool = new Pool({
  user: process.env.DB_USER || 'basir',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'urgence',
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

(async () => {
  const res = await pool.query('SELECT id, first_name, last_name, email FROM users ORDER BY id');
  console.log('User IDs:');
  res.rows.forEach(u => console.log(`  ${u.id}: ${u.first_name} ${u.last_name} (${u.email})`));
  await pool.end();
})().catch(console.error);
