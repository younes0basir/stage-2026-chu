require('dotenv').config();
const fs = require('fs');
const { Pool } = require('pg');

const pool = new Pool({
  user: process.env.DB_USER || 'basir',
  host: process.env.DB_HOST || 'localhost',
  database: process.env.DB_NAME || 'urgence',
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT || 5432,
});

(async () => {
  try {
    console.log('Running migration 014: Add beds to rooms...');
    const migration014 = fs.readFileSync('./migrations/014_add_beds_to_rooms.sql', 'utf8');
    await pool.query(migration014);
    console.log('✅ Migration 014 completed successfully');

    console.log('🎉 Migration completed successfully!');
  } catch (err) {
    console.error('❌ Migration failed:', err);
  } finally {
    await pool.end();
  }
})();
