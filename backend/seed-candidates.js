const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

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

    // Clean up
    await client.query("DELETE FROM candidates");
    await client.query("DELETE FROM votes");
    await client.query("DELETE FROM users WHERE role != 'admin'");
    await client.query("DELETE FROM departments");
    await client.query("DELETE FROM schools");

    console.log('🧹 Cleaned up old data.');

    // 1. Insert Schools
    const schoolsData = [
      { code: '01', name: 'School of Computing' },
      { code: '02', name: 'School of Business' },
      { code: '03', name: 'School of Engineering' },
      { code: '04', name: 'School of Education' }
    ];

    const schoolMap = {}; // code -> uuid
    for (const s of schoolsData) {
      const res = await client.query(
        "INSERT INTO schools (name) VALUES ($1) RETURNING id",
        [s.name]
      );
      schoolMap[s.code] = res.rows[0].id;
    }

    // 2. Parse CSV
    const csvData = fs.readFileSync('../sample_students_import.csv', 'utf8');
    const lines = csvData.split('\n').filter(line => line.trim() !== '');
    
    const deptMap = {}; // name -> uuid
    const usersCreated = [];

    // Skip header
    for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(',');
        if (parts.length >= 7) {
            const regNum = parts[0].trim();
            const name = parts[1].trim();
            const email = parts[2].trim();
            const schoolCode = parts[3].trim();
            const deptName = parts[4].trim();

            const schoolId = schoolMap[schoolCode];

            // Create department if doesn't exist
            if (!deptMap[deptName]) {
                const res = await client.query(
                    "INSERT INTO departments (name, school_id) VALUES ($1, $2) RETURNING id",
                    [deptName, schoolId]
                );
                deptMap[deptName] = res.rows[0].id;
            }
            const deptId = deptMap[deptName];

            const userRes = await client.query(`
                INSERT INTO users (reg_number, name, school_id, department_id, role, status, password_hash)
                VALUES ($1, $2, $3, $4, 'voter', 'active', '$2b$10$69P57NSfD4l5lsCGrOIbIu0zt8q82nY606SCzSIWYkrSL2.Eg0xFS')
                RETURNING id
            `, [regNum, name, schoolId, deptId]);

            usersCreated.push({
                uuid: userRes.rows[0].id,
                reg: regNum,
                name: name,
                schoolCode: schoolCode
            });
        }
    }
    console.log(`✅ Imported ${usersCreated.length} students with proper School and Department IDs.`);

    // 3. Define the 14 Candidates requirement.
    // Positions: 1-7
    // Pick 2 candidates per position from strictly DIFFERENT schools.
    
    const selection = [
        { posId: 1, s1: '01', s2: '02' }, // President
        { posId: 2, s1: '03', s2: '04' }, // Vice President
        { posId: 3, s1: '01', s2: '03' }, // Secretary General
        { posId: 4, s1: '02', s2: '04' }, // Treasurer
        { posId: 5, s1: '01', s2: '04' }, // Academic Rep
        { posId: 6, s1: '02', s2: '03' }, // Accommodation
        { posId: 7, s1: '01', s2: '02' }  // Sports
    ];

    // Map position numeric ID to UUID
    const posQuery = await client.query("SELECT id, blockchain_id FROM positions");
    const posUuidMap = {};
    for (let r of posQuery.rows) {
        posUuidMap[r.blockchain_id] = r.id;
    }

    const ucaTeamResult = await client.query("SELECT id FROM teams WHERE name = 'UCA'");
    const ssfTeamResult = await client.query("SELECT id FROM teams WHERE name = 'SSF'");
    const ucaId = ucaTeamResult.rows[0].id;
    const ssfId = ssfTeamResult.rows[0].id;

    let candidateBlochainIdCounter = 1;
    let usedRegs = new Set();
    
    // Extract candidates configuration for Hardhat
    const candidatesForBlockchain = [];

    for (const p of selection) {
        // Find a student from s1 not used yet
        const cand1User = usersCreated.find(u => u.schoolCode === p.s1 && !usedRegs.has(u.reg));
        usedRegs.add(cand1User.reg);
        
        // Find a student from s2 not used yet
        const cand2User = usersCreated.find(u => u.schoolCode === p.s2 && !usedRegs.has(u.reg));
        usedRegs.add(cand2User.reg);

        const candsToInsert = [
            { user: cand1User, team: ucaId },
            { user: cand2User, team: ssfId }
        ];

        for (const c of candsToInsert) {
            const bId = candidateBlochainIdCounter++;
            await client.query(`
                INSERT INTO candidates (user_id, position_id, team_id, manifesto, approval_status, blockchain_id)
                VALUES ($1, $2, $3, $4, 'approved', $5)
            `, [c.user.uuid, posUuidMap[p.posId], c.team, `Manifesto for ${c.user.name}`, bId]);

            candidatesForBlockchain.push({
                positionId: p.posId,
                regNumber: c.user.reg
            });
        }
    }

    console.log(`✅ Selected and inserted 14 distinct candidates from mixed schools.`);

    // Write candidates configuration for Hardhat to pick up
    fs.writeFileSync('../candidates-config.json', JSON.stringify(candidatesForBlockchain, null, 2));
    console.log('✅ Exported candidates configuration for Blockchain script.');

  } catch (err) {
    console.error('❌ Error during setup:', err);
  } finally {
    await client.end();
  }
}

main();
