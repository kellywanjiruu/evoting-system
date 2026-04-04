CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Users (both voters and admins)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    reg_number VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    school_id UUID,
    department_id UUID,
    role VARCHAR(20) DEFAULT 'voter', -- 'voter' or 'admin'
    status VARCHAR(20) DEFAULT 'active',
    password_hash VARCHAR(255) NOT NULL,
    activated_at TIMESTAMP,
    blockchain_address VARCHAR(255),
    course VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Schools
CREATE TABLE IF NOT EXISTS schools (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Departments
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    school_id UUID REFERENCES schools(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Elections
CREATE TABLE IF NOT EXISTS elections (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    start_date TIMESTAMP,
    end_date TIMESTAMP,
    is_active BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Positions
CREATE TABLE IF NOT EXISTS positions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    blockchain_id INTEGER UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Teams/Parties
CREATE TABLE IF NOT EXISTS teams (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    color VARCHAR(20),
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Candidates
CREATE TABLE IF NOT EXISTS candidates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    position_id UUID REFERENCES positions(id) ON DELETE CASCADE,
    team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    manifesto TEXT,
    approval_status VARCHAR(20) DEFAULT 'pending',
    blockchain_id INTEGER UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP
);

-- Votes
CREATE TABLE IF NOT EXISTS votes (
    vote_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    voter_id UUID REFERENCES users(id) ON DELETE CASCADE,
    candidate_id UUID REFERENCES candidates(id) ON DELETE CASCADE,
    position_id UUID REFERENCES positions(id) ON DELETE CASCADE,
    vote_hash VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(voter_id, position_id) -- One vote per position per user
);

-- Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(50) NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    details JSONB,
    ip_address VARCHAR(45),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- INITIAL DATA SEEDING --

-- Insert Default Admin (Password: admin123)
-- Password uses bcrypt hash for 'admin123'
INSERT INTO users (id, reg_number, name, role, status, password_hash)
VALUES (
    uuid_generate_v4(),
    'ADMIN001',
    'System Administrator',
    'admin',
    'active',
    '$2b$10$q1ZlnVNIM7PQmDAjJFjCUuHKd/yCKfGoeWjw032Rw0Uvz5Xy54HOu'
) ON CONFLICT (reg_number) DO NOTHING;

-- Insert Positions (Hardcoded matching UUIDs for syncing logic)
INSERT INTO positions (id, name, description, blockchain_id) VALUES
    ('a1111111-1111-1111-1111-111111111111', 'President', 'President of the Students Association', 1),
    ('a2222222-2222-2222-2222-222222222222', 'Vice President', 'Vice President of the Students Association', 2),
    ('a3333333-3333-3333-3333-333333333333', 'Secretary General', 'Secretary General', 3),
    ('a4444444-4444-4444-4444-444444444444', 'Treasurer', 'Finance lead', 4),
    ('a5555555-5555-5555-5555-555555555555', 'Academic Representative', 'Academics representative', 5),
    ('a6666666-6666-6666-6666-666666666666', 'Accommodation & Welfare', 'Accommodation representative', 6),
    ('a7777777-7777-7777-7777-777777777777', 'Sports & Entertainment', 'Sports representative', 7)
ON CONFLICT (id) DO NOTHING;

-- Insert default Teams
INSERT INTO teams (id, name, color, description) VALUES
    ('11111111-1111-1111-1111-111111111111', 'UCA', '#1a6b3c', 'United Comrades Alliance'),
    ('22222222-2222-2222-2222-222222222222', 'SSF', '#ffc72c', 'Student Solidarity Front')
ON CONFLICT (id) DO NOTHING;

-- Default dummy election (closed by default, admin will open it)
INSERT INTO elections (id, name, academic_year, start_date, end_date, is_active)
VALUES (
    uuid_generate_v4(),
    'MUT Student Elections 2026',
    '2025/2026',
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP + INTERVAL '30 days',
    false
);
