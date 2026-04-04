# Startup Guide: MUT E-Voting System

Welcome to the **Murang'a University of Technology (MUT) E-Voting System**!

This project is a hybrid application featuring a PostgreSQL & Express/Node.js backend, a Vanilla HTML/JS frontend, and an Ethereum-based Hardhat smart contract running on a local blockchain testnet.

Here is the step-by-step guide to starting up all components.

---

### Prerequisites
- [Node.js](https://nodejs.org/) installed (v16+ recommended).
- [PostgreSQL](https://www.postgresql.org/) database installed and running.
- [MetaMask](https://metamask.io/) browser extension installed.

---

## 🏗️ Step 1: Database Setup
The backend currently points to a database named `evoting_db`. You need to create it and populate it with initial data.

1. Open your terminal and access your PostgreSQL console:
   ```bash
   psql -U postgres
   ```
2. Create the database:
   ```sql
   CREATE DATABASE evoting_db;
   \c evoting_db
   ```
3. Run the schema file to create tables and default seeded values (Admin user, positions, teams):
   ```bash
   psql -U postgres -d evoting_db -f backend/schema.sql
   ```
*(If you have a password on your `postgres` user, add `-W` to prompts or adjust your `backend/.env` file).*

---

## 🔗 Step 2: Start the Blockchain Network
You need a local blockchain node where your smart contracts will live and to which MetaMask can connect.

1. Open a **new terminal** and navigate to the `blockchain` directory.
   ```bash
   cd blockchain
   npm install
   ```
2. Start the Hardhat local node:
   ```bash
   npx hardhat node
   ```
   > **Keep this terminal running!** It gives you local test accounts loaded with fake ETH.

---

## 📜 Step 3: Deploy the Smart Contract
Now deploy the voting rules (smart contract) onto your running local blockchain.

1. Open a **second terminal**, and go to the `blockchain` directory.
   ```bash
   cd blockchain
   ```
2. Run the deployment script targeting your local network:
   ```bash
   npx hardhat run scripts/deploy-voting-system.js --network localhost
   ```
3. The script output will give you a **Contract Address** (e.g., `0x5FbDB...`). Copy this!
   > *Note: The deployment script will automatically update `blockchain/deployments/VotingSystem.json` and ABI files.*

---

## ⚙️ Step 4: Configure & Start the Backend Engine
The backend serves API requests and synchronizes vote data between the blockchain and database for easy reporting.

1. In a **third terminal**, access the `backend` folder:
   ```bash
   cd backend
   npm install
   ```
2. Open `backend/.env` and ensure configuration matches your setup:
   - `DB_PASSWORD=9090` (Change this to your actual PostgreSQL password)
   - `CONTRACT_ADDRESS=0x...` (Paste the Contract Address you got in Step 3!)
3. Start the server:
   ```bash
   npm run dev
   ```
   *You should see "✅ All routes and middleware loaded successfully" and "🚀 Server running on port 5000".*

---

## 🖥️ Step 5: Start the Frontend & MetaMask Setup
The frontend communicates directly with the Node API and the Blockchain via MetaMask.

1. Open `frontend/js/config.js` and paste your newly deployed **Contract Address** under `CONFIG.blockchain.contractAddress`.
2. Serve the frontend. You can use any lightweight server like `live-server` or `http-server` from the `frontend` folder:
   ```bash
   cd frontend
   npx http-server -p 8080
   ```
3. Open your browser to `http://localhost:8080` (or `http://127.0.0.1:8080`).

#### Setting up MetaMask for voting:
1. Open MetaMask, go to **Settings > Networks**, and add/select **Localhost 8545**. Ensure chain ID is `1337` (or `31337` as hardhat uses, but check `config.js` which defaults to 1337).
2. Import one of the private keys from your Terminal 1 (Hardhat Node) into MetaMask so you have fake ETH to pay for transaction "gas".

---

## 🚀 Step 6: Log In and Manage Elections
Your system is now online! You can test the platform using the built-in credentials.

**Admin Panel Access**
> **URL:** Go to `http://localhost:8080` and log in.
> **Username:** `ADMIN001`
> **Password:** `admin123`

*What to do as Admin:*
- Navigate to the **Controls** tab and click **🔓 OPEN ELECTION**.
- Go to the **Candidates** tab and add new candidates using dummy data or importing.

**Voter Access**
1. You can add a voter via the Admin panel (it automatically sets password to `voter123`).
2. Log out and sign in using the newly created student's Admission number and password `voter123`.
3. Connect MetaMask and cast votes via the blockchain!

---

🎉 *You are now ready to run, manage, and audit elections safely on the MUT E-Voting System!*
