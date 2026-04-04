const { Client } = require('pg');
const client = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: '9090', database: 'evoting1_db' });
async function run() {
    await client.connect();
    // Add the missing column
    await client.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS activated_at TIMESTAMP");
    console.log("Successfully added activated_at to users table.");
    await client.end();
}
run();
