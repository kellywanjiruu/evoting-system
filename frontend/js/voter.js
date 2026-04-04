// js/voter.js - Updated for MetaMask integration with numeric IDs

const Voter = {
  selectedCandidate: null,
  selectedPositionNumeric: null, // store numeric position ID

  // Map UUIDs to numeric IDs (positions are fixed)
  positionNumericMap: {
    "a1111111-1111-1111-1111-111111111111": 1,
    "a2222222-2222-2222-2222-222222222222": 2,
    "a3333333-3333-3333-3333-333333333333": 3,
    "a4444444-4444-4444-4444-444444444444": 4,
    "a5555555-5555-5555-5555-555555555555": 5,
    "a6666666-6666-6666-6666-666666666666": 6,
    "a7777777-7777-7777-7777-777777777777": 7,
  },

  async initDashboard() {
    if (!Auth.requireAuth()) {
      window.location.href = "index.html";
      return;
    }

    const user = Auth.getUser();
    if (user.role !== "voter") {
      window.location.href = "admin/index.html";
      return;
    }

    this.displayUserInfo(user);
    this.setupWalletButton();
    this.checkWalletConnection();
    // Load these in parallel
    await Promise.all([
      this.loadVotingProgress(),
      this.loadElectionStatus(),
    ]);
  },

  setupWalletButton() {
    const walletBtn = document.getElementById("connectWalletBtn");
    if (walletBtn) {
      const newBtn = walletBtn.cloneNode(true);
      walletBtn.parentNode.replaceChild(newBtn, walletBtn);
      newBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        await this.connectWallet();
      });
    }
  },

  displayUserInfo(user) {
    const nameEl = document.getElementById("userName");
    const schoolEl = document.getElementById("userSchool");
    const deptEl = document.getElementById("userDept");

    if (nameEl) nameEl.textContent = user.name || user.reg_number;
    if (schoolEl) schoolEl.textContent = user.school || "—";
    if (deptEl) deptEl.textContent = user.department || "—";

    // Also fetch updated user info from API (has correct school/department)
    const token = Auth.getToken();
    if (token) {
      fetch(`${CONFIG.api.baseURL}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.user) {
            if (nameEl) nameEl.textContent = data.user.name || data.user.reg_number;
            if (schoolEl) schoolEl.textContent = data.user.school || "—";
            if (deptEl) deptEl.textContent = data.user.department || "—";
          }
        })
        .catch(() => {});
    }
  },

  checkWalletConnection() {
    const walletAddress = localStorage.getItem(CONFIG.storage.walletKey);
    const badge = document.getElementById("walletBadge");
    const text = document.getElementById("walletText");
    const btn = document.getElementById("connectWalletBtn");

    if (
      walletAddress &&
      walletAddress !== "null" &&
      walletAddress !== "undefined"
    ) {
      if (badge) badge.style.background = "#10b981";
      if (text)
        text.textContent =
          walletAddress.slice(0, 6) + "..." + walletAddress.slice(-4);
      if (btn) {
        btn.textContent = "✓ Wallet Connected";
        btn.disabled = true;
        btn.style.opacity = "0.7";
      }
      return true;
    } else {
      if (badge) badge.style.background = "#ef4444";
      if (text) text.textContent = "Not Connected";
      if (btn) {
        btn.textContent = "Connect MetaMask";
        btn.disabled = false;
        btn.style.opacity = "1";
      }
      return false;
    }
  },

  async connectWallet() {
    if (typeof window.ethereum === "undefined") {
      alert(
        "MetaMask is not installed. Please install MetaMask extension to vote.",
      );
      window.open("https://metamask.io/download/", "_blank");
      return null;
    }

    try {
      await Voting.init();
      const address = await Voting.getAccount();
      localStorage.setItem(CONFIG.storage.walletKey, address);
      this.checkWalletConnection();
      Utils.showNotification("Wallet connected successfully!", "success");
      await this.loadVotingProgress();
      return address;
    } catch (error) {
      console.error("MetaMask connection error:", error);
      alert("Failed to connect wallet. Please make sure MetaMask is unlocked.");
      return null;
    }
  },

  async loadVotingProgress() {
    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/users/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success && data.user && data.user.voting_status) {
        const voted = data.user.voting_status.votes_cast || 0;
        const total = data.user.voting_status.total_positions || 7;
        const percent = total > 0 ? Math.round((voted / total) * 100) : 0;

        const votedEl = document.getElementById("votedCount");
        const percentEl = document.getElementById("progressPercent");
        const fillEl = document.getElementById("progressFill");
        const textEl = document.getElementById("progressText");
        const totalEl = document.getElementById("totalPositions");

        if (votedEl) votedEl.textContent = voted;
        if (percentEl) percentEl.textContent = percent + "%";
        if (fillEl) fillEl.style.width = percent + "%";
        if (textEl) textEl.textContent = `${voted} of ${total} positions`;
        if (totalEl) totalEl.textContent = total;
      }
    } catch (error) {
      console.error("Error loading progress:", error);
    }
  },

  async loadElectionStatus() {
    try {
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/elections/current`,
      );
      const data = await response.json();
      if (data.success && data.election) {
        const statusEl = document.getElementById("electionStatusText");
        if (statusEl) {
          statusEl.textContent = data.election.is_open ? "OPEN" : "CLOSED";
          statusEl.style.color = data.election.is_open ? "#10b981" : "#ef4444";
        }

        // Also disable "Start Voting" button if election is closed
        const startVotingBtn = document.querySelector('a[href="positions.html"]');
        if (startVotingBtn && !data.election.is_open) {
          startVotingBtn.style.opacity = "0.5";
          startVotingBtn.style.pointerEvents = "none";
          startVotingBtn.title = "Election is currently closed";
          startVotingBtn.textContent = "🔒 Election Closed";
        }
      }
    } catch (error) {
      console.error("Error loading election status:", error);
    }
  },

  async loadPositions() {
    const container = document.getElementById("positionsGrid");
    if (!container) return;

    container.innerHTML =
      '<div class="loading"><div class="spinner"></div></div>';

    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/positions`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success && data.positions && data.positions.length > 0) {
        let html = '<div class="ballot-paper">';
        const colors = [
          "#1a6b3c",
          "#2d8f54",
          "#3c9a64",
          "#ffc72c",
          "#ffd966",
          "#1a6b3c",
          "#2d8f54",
        ];

        data.positions.forEach((pos, index) => {
          const color = colors[index % colors.length];
          html += `
            <div class="ballot-section" style="border-left: 4px solid ${color};">
              <div class="ballot-header">
                <div class="ballot-position">${pos.name.toUpperCase()}</div>
                <div class="ballot-description">${pos.description || "Student leadership position"}</div>
              </div>
              <div class="ballot-candidates">
                <div class="ballot-candidate">
                  <div class="ballot-candidate-info">
                    <div class="ballot-candidate-name">
                      <span class="ballot-candidate-number">✓</span>
                      Click to view candidates for ${pos.name}
                    </div>
                  </div>
                  <a href="candidates.html?position=${pos.id}" class="btn-vote">VIEW CANDIDATES →</a>
                </div>
              </div>
            </div>
          `;
        });
        html += "</div>";
        container.innerHTML = html;
      } else {
        this.loadStaticPositions();
      }
    } catch (error) {
      console.error("Error loading positions:", error);
      this.loadStaticPositions();
    }
  },

  loadStaticPositions() {
    const container = document.getElementById("positionsGrid");
    if (!container) return;

    const positions = [
      {
        id: "a1111111-1111-1111-1111-111111111111",
        name: "PRESIDENT",
        desc: "Chief Executive",
        color: "#1a6b3c",
      },
      {
        id: "a2222222-2222-2222-2222-222222222222",
        name: "VICE PRESIDENT",
        desc: "Deputy",
        color: "#2d8f54",
      },
      {
        id: "a3333333-3333-3333-3333-333333333333",
        name: "SECRETARY GENERAL",
        desc: "Records",
        color: "#3c9a64",
      },
      {
        id: "a4444444-4444-4444-4444-444444444444",
        name: "TREASURER",
        desc: "Finance",
        color: "#ffc72c",
      },
      {
        id: "a5555555-5555-5555-5555-555555555555",
        name: "ACADEMIC REPRESENTATIVE",
        desc: "Academic",
        color: "#ffd966",
      },
      {
        id: "a6666666-6666-6666-6666-666666666666",
        name: "ACCOMMODATION & WELFARE",
        desc: "Welfare",
        color: "#1a6b3c",
      },
      {
        id: "a7777777-7777-7777-7777-777777777777",
        name: "SPORTS & ENTERTAINMENT",
        desc: "Sports",
        color: "#2d8f54",
      },
    ];

    let html = '<div class="ballot-paper">';
    positions.forEach((pos) => {
      html += `
        <div class="ballot-section" style="border-left: 4px solid ${pos.color};">
          <div class="ballot-header">
            <div class="ballot-position">${pos.name}</div>
            <div class="ballot-description">${pos.desc}</div>
          </div>
          <div class="ballot-candidates">
            <div class="ballot-candidate">
              <div class="ballot-candidate-info">
                <div class="ballot-candidate-name">
                  <span class="ballot-candidate-number">✓</span>
                  Click to view candidates for ${pos.name}
                </div>
              </div>
              <a href="candidates.html?position=${pos.id}" class="btn-vote">VIEW CANDIDATES →</a>
            </div>
          </div>
        </div>
      `;
    });
    html += "</div>";
    container.innerHTML = html;
  },

  async loadCandidates() {
    const urlParams = new URLSearchParams(window.location.search);
    const positionUuid = urlParams.get("position");

    if (!positionUuid) {
      window.location.href = "positions.html";
      return;
    }

    // Store numeric position ID for later use
    this.selectedPositionNumeric = this.positionNumericMap[positionUuid];
    if (!this.selectedPositionNumeric) {
      console.error("Unknown position UUID:", positionUuid);
      Utils.showNotification("Invalid position", "error");
      return;
    }

    const container = document.getElementById("candidatesContainer");
    if (!container) return;

    container.innerHTML =
      '<div class="loading"><div class="spinner"></div></div>';

    // Check election status and show a banner
    let electionIsOpen = true;
    try {
      const elResp = await fetch(`${CONFIG.api.baseURL}/api/elections/current`);
      const elData = await elResp.json();
      if (elData.success && elData.election) {
        electionIsOpen = elData.election.is_open === true;
      }
    } catch (e) { /* ignore */ }

    // Show election-closed banner if needed
    let bannerHtml = "";
    if (!electionIsOpen) {
      bannerHtml = `
        <div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:0.75rem;padding:1rem 1.5rem;margin-bottom:1.5rem;color:#991b1b;font-weight:600;text-align:center;">
          🔒 The election is currently CLOSED. You cannot vote at this time.
        </div>
      `;
    }

    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/candidates/position/${positionUuid}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await response.json();

      const posResponse = await fetch(
        `${CONFIG.api.baseURL}/api/positions/${positionUuid}`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const posData = await posResponse.json();

      const titleEl = document.getElementById("positionTitle");
      if (titleEl && posData.success && posData.position) {
        titleEl.textContent = posData.position.name.toUpperCase();
      } else if (titleEl) {
        titleEl.textContent = "POSITION";
      }

      if (data.success && data.candidates && data.candidates.length > 0) {
        let html = bannerHtml + '<div class="candidates-grid">';

        data.candidates.forEach((cand) => {
          let partyName = "Independent";
          let partyColor = "#78716c";

          if (cand.team_id === "11111111-1111-1111-1111-111111111111") {
            partyName = "UCA";
            partyColor = "#1a6b3c";
          } else if (cand.team_id === "22222222-2222-2222-2222-222222222222") {
            partyName = "SSF";
            partyColor = "#ffc72c";
          } else if (cand.team_name) {
            partyName = cand.team_name;
            partyColor = cand.team_color || "#78716c";
          }

          const displayName = cand.name || cand.reg_number || "Candidate";
          const schoolDisplay = cand.school || "N/A";
          const deptDisplay = cand.department || "N/A";
          const blockchainId = cand.blockchain_id; // numeric ID from contract

          if (!blockchainId) {
            console.warn("Candidate missing blockchain_id:", cand.reg_number);
          }

          const voteBtn = electionIsOpen && blockchainId
            ? `<button class="btn btn-primary btn-block" onclick="Voter.openVoteModal('${blockchainId}', '${displayName.replace(/'/g, "\\'")}')">
                VOTE FOR THIS CANDIDATE
               </button>`
            : `<button class="btn btn-secondary btn-block" disabled style="opacity:0.5;cursor:not-allowed;">
                ${!electionIsOpen ? "Election Closed" : "Not on Blockchain"}
               </button>`;

          html += `
            <div class="candidate-card">
              <div class="candidate-header" style="background: linear-gradient(135deg, #1a6b3c 0%, ${partyColor} 100%);">
                <div class="candidate-avatar">${displayName.charAt(0).toUpperCase()}</div>
                <div class="candidate-header-info">
                  <div class="candidate-name">${displayName}</div>
                  <div class="candidate-reg">${cand.reg_number || ""}</div>
                  <div class="candidate-party">${partyName}</div>
                </div>
              </div>
              <div class="candidate-body">
                <div class="candidate-details">
                  <div class="detail-item"><span class="detail-label">School</span><span class="detail-value">${schoolDisplay}</span></div>
                  <div class="detail-item"><span class="detail-label">Department</span><span class="detail-value">${deptDisplay}</span></div>
                  <div class="detail-item"><span class="detail-label">Party</span><span class="detail-value" style="color: ${partyColor}; font-weight: 600;">${partyName}</span></div>
                </div>
                <div class="manifesto">
                  <div class="manifesto-title">MANIFESTO</div>
                  <div class="manifesto-text">${cand.manifesto || "No manifesto provided"}</div>
                </div>
                ${voteBtn}
              </div>
            </div>
          `;
        });

        html += "</div>";
        container.innerHTML = html;
      } else {
        container.innerHTML = bannerHtml + '<p class="text-center">No candidates found for this position.</p>';
      }
    } catch (error) {
      console.error("Error loading candidates:", error);
      this.loadStaticCandidates(positionUuid);
    }
  },

  loadStaticCandidates(positionUuid) {
    // Static fallback candidates with numeric IDs (these are the same IDs used in contract)
    const staticCandidates = {
      "a1111111-1111-1111-1111-111111111111": [
        {
          blockchain_id: 1,
          name: "James Kamau Mwangi",
          reg: "MUT/01/2020/0100",
          party: "UCA",
          school: "Computing & IT",
          dept: "Computer Science",
          manifesto: "I will improve student welfare...",
        },
        {
          blockchain_id: 2,
          name: "Faith Wanjiru Kariuki",
          reg: "MUT/01/2020/0101",
          party: "SSF",
          school: "Business & Economics",
          dept: "Business Admin",
          manifesto: "Student-centered leadership...",
        },
      ],
      // Add other positions similarly
    };
    const candidates = staticCandidates[positionUuid] || [];
    if (candidates.length === 0) {
      document.getElementById("candidatesContainer").innerHTML =
        '<p class="text-center">No candidates found</p>';
      return;
    }
    let html = '<div class="candidates-grid">';
    candidates.forEach((cand) => {
      const partyColor = cand.party === "UCA" ? "#1a6b3c" : "#ffc72c";
      html += `
        <div class="candidate-card">
          <div class="candidate-header" style="background: linear-gradient(135deg, #1a6b3c 0%, ${partyColor} 100%);">
            <div class="candidate-avatar">${cand.name.charAt(0)}</div>
            <div class="candidate-header-info">
              <div class="candidate-name">${cand.name}</div>
              <div class="candidate-reg">${cand.reg}</div>
              <div class="candidate-party">${cand.party}</div>
            </div>
          </div>
          <div class="candidate-body">
            <div class="candidate-details">
              <div class="detail-item"><span class="detail-label">School</span><span class="detail-value">${cand.school}</span></div>
              <div class="detail-item"><span class="detail-label">Department</span><span class="detail-value">${cand.dept}</span></div>
              <div class="detail-item"><span class="detail-label">Party</span><span class="detail-value" style="color: ${partyColor};">${cand.party}</span></div>
            </div>
            <div class="manifesto">
              <div class="manifesto-title">MANIFESTO</div>
              <div class="manifesto-text">${cand.manifesto}</div>
            </div>
            <button class="btn btn-primary btn-block" onclick="Voter.openVoteModal('${cand.blockchain_id}', '${cand.name}')">
              VOTE FOR THIS CANDIDATE
            </button>
          </div>
        </div>
      `;
    });
    html += "</div>";
    document.getElementById("candidatesContainer").innerHTML = html;
  },

  openVoteModal(candidateId, candidateName) {
    if (!candidateId || isNaN(parseInt(candidateId))) {
      Utils.showNotification(
        "Invalid candidate ID. Please refresh and try again.",
        "error",
      );
      return;
    }

    // Check election is open before proceeding
    fetch(`${CONFIG.api.baseURL}/api/elections/current`)
      .then((r) => r.json())
      .then((data) => {
        if (data.success && data.election && !data.election.is_open) {
          Utils.showNotification(
            "The election is currently closed. Voting is not allowed.",
            "error",
          );
          return;
        }
        // Election is open — show modal
        this.selectedCandidate = {
          id: parseInt(candidateId),
          name: candidateName,
        };
        const modal = document.getElementById("voteModal");
        if (modal) {
          document.getElementById("modalCandidateName").textContent =
            candidateName;
          modal.style.display = "flex";
        }
      })
      .catch(() => {
        // If we can't check, allow the flow and let the blockchain be the authority
        this.selectedCandidate = {
          id: parseInt(candidateId),
          name: candidateName,
        };
        const modal = document.getElementById("voteModal");
        if (modal) {
          document.getElementById("modalCandidateName").textContent =
            candidateName;
          modal.style.display = "flex";
        }
      });
  },

  closeVoteModal() {
    const modal = document.getElementById("voteModal");
    if (modal) modal.style.display = "none";
  },

  async castVote() {
    if (!this.selectedCandidate) {
      Utils.showNotification("Please select a candidate first", "error");
      return;
    }

    const candidateId = this.selectedCandidate.id;
    const candidateName = this.selectedCandidate.name;
    const positionId = this.selectedPositionNumeric; // numeric ID stored earlier

    if (!positionId) {
      Utils.showNotification(
        "Invalid position. Please go back and try again.",
        "error",
      );
      return;
    }

    // Close modal
    const modal = document.getElementById("voteModal");
    if (modal) modal.style.display = "none";

    Utils.showLoading("Please confirm transaction in MetaMask...");

    try {
      // Ensure contract is initialized and wallet is connected
      const walletAddress = localStorage.getItem(CONFIG.storage.walletKey);
      if (!walletAddress) {
        Utils.hideLoading();
        Utils.showNotification("Please connect your wallet first", "error");
        return;
      }

      await Voting.init();

      // Check election is open on blockchain too
      let electionOpen = true;
      try {
        const elResp = await fetch(`${CONFIG.api.baseURL}/api/elections/current`);
        const elData = await elResp.json();
        if (elData.success && elData.election && !elData.election.is_open) {
          electionOpen = false;
        }
      } catch (e) { /* ignore — blockchain will catch it */ }

      if (!electionOpen) {
        Utils.hideLoading();
        Utils.showNotification(
          "The election is currently closed. Voting is not allowed.",
          "error",
        );
        return;
      }

      // Check if already voted for this position on blockchain
      const hasVoted = await Voting.hasVotedForPosition(
        walletAddress,
        positionId,
      );
      if (hasVoted) {
        Utils.hideLoading();
        Utils.showNotification(
          "You have already voted for this position",
          "error",
        );
        return;
      }

      // Cast vote with numeric IDs on the blockchain
      const result = await Voting.castVote(positionId, candidateId);
      Utils.hideLoading();

      // NOW mirror the vote to the DB so voter progress & admin results work
      try {
        const token = Auth.getToken();
        await fetch(`${CONFIG.api.baseURL}/api/votes/record`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            candidate_id: candidateId,
            position_id: positionId,
            tx_hash: result.transactionHash,
          }),
        });
      } catch (recordErr) {
        console.warn("Could not mirror vote to DB:", recordErr);
        // Non-fatal — the blockchain vote is the source of truth
      }

      Utils.showNotification("✓ Vote recorded on blockchain!", "success");

      // Refresh voting progress immediately
      await this.loadVotingProgress();

      // Redirect to confirmation page with transaction details
      window.location.href = `confirmation.html?position=${positionId}&candidate=${encodeURIComponent(candidateName)}&tx=${result.transactionHash}&block=${result.blockNumber}`;
    } catch (error) {
      Utils.hideLoading();
      console.error("Vote error:", error);
      Utils.showNotification(
        error.message || "Transaction failed. Please try again.",
        "error",
      );
    }
  },

  loadConfirmation() {
    const urlParams = new URLSearchParams(window.location.search);
    const positionId = urlParams.get("position");
    const candidateName = urlParams.get("candidate") || "Candidate";
    const txHash = urlParams.get("tx") || "";
    const blockNumber = urlParams.get("block") || "";

    const positionEl = document.getElementById("confirmPosition");
    const candidateEl = document.getElementById("confirmCandidate");
    const txEl = document.getElementById("txHash");
    const blockEl = document.getElementById("blockNumber");

    if (positionEl) {
      // Find position name by numeric ID
      const pos = CONFIG.election.positions.find((p) => p.id == positionId);
      positionEl.textContent = pos ? pos.name : `Position ${positionId}`;
    }
    if (candidateEl) candidateEl.textContent = candidateName;
    if (txEl) txEl.textContent = txHash || "Transaction pending...";
    if (blockEl) blockEl.textContent = blockNumber || "Will be confirmed";
  },
};
