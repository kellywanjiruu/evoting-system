const { Client } = require('pg');
const client = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: '9090', database: 'evoting1_db' });
async function run() {
    await client.connect();
    await client.query("UPDATE users SET status = 'pending' WHERE reg_number = 'MUT/04/2022/0002'");
    console.log("Successfully prepared MUT/04/2022/0002 for activation test.");
    await client.end();
}
run();
