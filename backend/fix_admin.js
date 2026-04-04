const { Client } = require('pg');

async function fix() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '9090',
    database: 'evoting1_db'
  });

  try {
    await client.connect();
    // Update the password hash for the ADMIN001 user
    await client.query(`
      UPDATE users 
      SET password_hash = '$2b$10$q1ZlnVNIM7PQmDAjJFjCUuHKd/yCKfGoeWjw032Rw0Uvz5Xy54HOu'
      WHERE reg_number = 'ADMIN001'
    `);
    console.log('✅ Admin password hash successfully updated in the database!');
  } catch (err) {
    console.error('Error applying update: ', err);
  } finally {
    await client.end();
  }
}

fix();
