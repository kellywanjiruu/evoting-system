const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function setup() {
  // 1. Connect to the default 'postgres' database to drop and recreate the app database
  const defaultClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '9090',
    database: 'postgres'
  });

  try {
    await defaultClient.connect();
    console.log('🔗 Connected to PostgreSQL base instance.');

    // Terminate existing connections so we can drop the DB safely
    await defaultClient.query(`
      SELECT pg_terminate_backend(pg_stat_activity.pid)
      FROM pg_stat_activity
      WHERE pg_stat_activity.datname = 'evoting_db'
        AND pid <> pg_backend_pid();
    `);
    
    await defaultClient.query('DROP DATABASE IF EXISTS evoting_db;');
    console.log('✅ Dropped existing database (if any).');
    
    await defaultClient.query('CREATE DATABASE evoting_db;');
    console.log('✨ Created fresh evoting_db database.');
  } catch (error) {
    console.error('❌ Error handling database drop/create:', error.message);
    process.exit(1);
  } finally {
    await defaultClient.end();
  }

  // 2. Connect to the new database to run the schema definitions
  const dbClient = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '9090',
    database: 'evoting_db'
  });

  try {
    await dbClient.connect();
    console.log('🔗 Connected to evoting_db.');

    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf8');

    await dbClient.query(schemaSql);
    console.log('✅ Schema successfully applied and initial data seeded!');
    
  } catch (error) {
    console.error('❌ Error applying schema:', error.message);
    process.exit(1);
  } finally {
    await dbClient.end();
  }
}

setup();
