const { Client } = require('pg');
const fs = require('fs');

async function main() {
  const client = new Client({
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '9090',
    database: 'evoting1_db'
  });

  try {
    await client.connect();
    console.log('🔗 Connected to Postgres');

    // 1. Activate Election
    await client.query("UPDATE elections SET is_active = true");
    console.log('✅ Election activated in database');

    // 2. Import CSV data
    const csvData = fs.readFileSync('../sample_students_import.csv', 'utf8');
    const lines = csvData.split('\n').filter(line => line.trim() !== '');
    
    // Skip header
    for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',');
        if (parts.length >= 2) {
            const regNum = parts[0].trim();
            const name = parts[1].trim();

            await client.query(`
                INSERT INTO users (reg_number, name, role, status, password_hash)
                VALUES ($1, $2, 'voter', 'active', '$2b$10$69P57NSfD4l5lsCGrOIbIu0zt8q82nY606SCzSIWYkrSL2.Eg0xFS')
                ON CONFLICT DO NOTHING
            `, [regNum, name]);
        }
    }
    console.log(`✅ Imported ${lines.length - 1} dummy voters from CSV (password: voter123)`);

    // 3. Add 3 Dummy Candidates directly with UUIDs
    const posPresResult = await client.query("SELECT id FROM positions WHERE blockchain_id = 1");
    const posVPResult = await client.query("SELECT id FROM positions WHERE blockchain_id = 2");
    const ucaTeamResult = await client.query("SELECT id FROM teams WHERE name = 'UCA'");
    const ssfTeamResult = await client.query("SELECT id FROM teams WHERE name = 'SSF'");
    
    const posPresId = posPresResult.rows[0].id;
    const posVPId = posVPResult.rows[0].id;
    const ucaId = ucaTeamResult.rows[0].id;
    const ssfId = ssfTeamResult.rows[0].id;

    const cands = [
        { reg: 'MUT/01/2021/0001', pos: posPresId, team: ucaId, bId: 1, text: "I will make the university great again!" },
        { reg: 'MUT/01/2021/0002', pos: posPresId, team: ssfId, bId: 2, text: "Students first!" },
        { reg: 'MUT/01/2021/0003', pos: posVPId, team: ucaId, bId: 3, text: "Dedicated to student welfare." }
    ];

    for (let c of cands) {
        const u = await client.query("SELECT id FROM users WHERE reg_number = $1", [c.reg]);
        if (u.rows.length > 0) {
            const userId = u.rows[0].id;
            await client.query(`
                INSERT INTO candidates (user_id, position_id, team_id, manifesto, approval_status, blockchain_id)
                VALUES ($1, $2, $3, $4, 'approved', $5)
                ON CONFLICT DO NOTHING
            `, [userId, c.pos, c.team, c.text, c.bId]);
        }
    }
    console.log('✅ Added 3 dummy candidates mirroring the blockchain');

  } catch (err) {
    console.error('❌ Error during setup:', err);
  } finally {
    await client.end();
  }
}

main();
