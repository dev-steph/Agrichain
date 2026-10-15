require('dotenv').config();
const bcrypt = require('bcryptjs');
const { pool } = require('../src/db');

async function createAdmin() {
  const hash = await bcrypt.hash('Admin1234!', 12);
  const sql = [
    'INSERT INTO users (full_name, email, password_hash, role, department)',
    'VALUES ($1, $2, $3, $4, $5)',
    'ON CONFLICT (email) DO UPDATE SET password_hash = $3, role = $4',
    'RETURNING id, email, role'
  ].join(' ');

  try {
    const res = await pool.query(sql, [
      'FRA Administrator',
      'admin@agrochain.zm',
      hash,
      'FRA_ADMIN',
      'Food Reserve Agency'
    ]);
    console.log('Admin account ready:', JSON.stringify(res.rows[0], null, 2));
  } finally {
    await pool.end();
  }
}

createAdmin().catch(console.error);
