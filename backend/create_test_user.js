/**
 * Create test users for mobile app testing
 * Run: node create_test_user.js
 */

const pool = require('./config/database');
const bcrypt = require('bcryptjs');

const testUsers = [
  {
    first_name: 'Jean',
    last_name: 'Dupont',
    email: 'nurse@example.com',
    password: 'nurse123',
    role: 'Nurse'
  },
  {
    first_name: 'Marie',
    last_name: 'Martin',
    email: 'doctor@example.com',
    password: 'doctor123',
    role: 'Doctor'
  },
  {
    first_name: 'Pierre',
    last_name: 'Bernard',
    email: 'admin@example.com',
    password: 'admin123',
    role: 'Admin'
  }
];

async function createTestUsers() {
  try {
    console.log('Creating test users...');
    
    for (const userData of testUsers) {
      const { first_name, last_name, email, password, role } = userData;
      
      // Check if user exists
      const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rows.length > 0) {
        console.log(`User ${email} already exists, skipping...`);
        continue;
      }
      
      // Hash password
      const password_hash = await bcrypt.hash(password, 12);
      
      // Create user
      const userResult = await pool.query(
        `INSERT INTO users (first_name, last_name, email, password_hash)
         VALUES ($1, $2, $3, $4) RETURNING id, first_name, last_name, email`,
        [first_name, last_name, email, password_hash]
      );
      
      const user = userResult.rows[0];
      console.log(`Created user: ${user.first_name} ${user.last_name} (${user.email})`);
      
      // Assign role
      const roleResult = await pool.query('SELECT id FROM roles WHERE LOWER(name) = LOWER($1)', [role]);
      if (roleResult.rows.length > 0) {
        await pool.query(
          'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [user.id, roleResult.rows[0].id]
        );
        console.log(`  Assigned role: ${role}`);
      } else {
        console.log(`  Warning: Role '${role}' not found in database`);
      }
    }
    
    console.log('\n✅ Test users created successfully!');
    console.log('\nTest credentials:');
    console.log('Nurse:    nurse@example.com / nurse123');
    console.log('Doctor:   doctor@example.com / doctor123');
    console.log('Admin:    admin@example.com / admin123');
    
  } catch (error) {
    console.error('Error creating test users:', error);
  } finally {
    await pool.end();
  }
}

createTestUsers();