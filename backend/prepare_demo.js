const { Client } = require('pg');
const client = new Client({ host: 'localhost', port: 5432, user: 'postgres', password: '9090', database: 'evoting1_db' });
async function run() {
  await client.connect();
  const res = await client.query(`
    SELECT reg_number, name FROM users 
    WHERE role = 'voter' 
    AND id NOT IN (SELECT user_id FROM candidates) 
    LIMIT 3
  `);
  
  const users = res.rows;
  if(users.length >= 3) {
    const act1 = users[0].reg_number;
    const act2 = users[1].reg_number;
    const cand = users[2].reg_number;
    
    await client.query("UPDATE users SET status = 'pending' WHERE reg_number IN ($1, $2)", [act1, act2]);
    
    console.log('Activation 1:', act1, users[0].name);
    console.log('Activation 2:', act2, users[1].name);
    console.log('Demo Candidate:', cand, users[2].name);
  }
  await client.end();
}
run();
