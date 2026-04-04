// js/admin.js - Admin Module with Working Candidate Management

const Admin = {
  electionTimerInterval: null,

  async init() {
    if (!Auth.requireAdmin()) return;
    await this.loadStats();
    await this.loadElectionStatus();
    await this.loadCandidates();
    this.addActivity("Admin dashboard loaded");
  },

  addActivity(message, type = "info") {
    const container = document.getElementById("activityList");
    if (!container) return;

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });

    const activity = document.createElement("div");
    activity.className = "activity-item";
    activity.innerHTML = `
      <div class="activity-dot" style="background: ${type === "success" ? "#10b981" : "#1a6b3c"}"></div>
      <div class="activity-content">
        <strong>${message}</strong>
        <small>${timeStr}</small>
      </div>
    `;

    container.insertBefore(activity, container.firstChild);

    while (container.children.length > 10) {
      container.removeChild(container.lastChild);
    }
  },

  async loadStats() {
    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/analytics`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await response.json();

      if (data.success && data.analytics) {
        document.getElementById("totalVoters").textContent =
          data.analytics.total_voters || 0;
        document.getElementById("totalVotes").textContent =
          data.analytics.total_votes_cast || 0;
        const turnout = data.analytics.turnout_percentage || 0;
        document.getElementById("turnoutRate").textContent = turnout + "%";
      } else {
        document.getElementById("totalVoters").textContent = "0";
        document.getElementById("totalVotes").textContent = "0";
        document.getElementById("turnoutRate").textContent = "0%";
      }
    } catch (error) {
      console.error("Error loading stats:", error);
      document.getElementById("totalVoters").textContent = "0";
      document.getElementById("totalVotes").textContent = "0";
      document.getElementById("turnoutRate").textContent = "0%";
    }
  },

  async loadElectionStatus() {
    try {
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/elections/current`,
      );
      const data = await response.json();

      if (data.success && data.election) {
        const badge = document.getElementById("electionStatusBadge");
        const startEl = document.getElementById("electionStartDate");
        const endEl = document.getElementById("electionEndDate");
        const timerEl = document.getElementById("electionTimer");

        if (badge) {
          if (data.election.is_open) {
            badge.textContent = "● OPEN";
            badge.className = "status-badge status-badge-open";
          } else {
            badge.textContent = "● CLOSED";
            badge.className = "status-badge status-badge-closed";
          }
        }

        if (startEl) {
          startEl.textContent = data.election.start_date
            ? new Date(data.election.start_date).toLocaleString()
            : "Not started";
        }

        if (endEl) {
          endEl.textContent = data.election.end_date
            ? new Date(data.election.end_date).toLocaleString()
            : "Not started";
        }

        if (timerEl) {
          timerEl.textContent = data.election.remaining || "Not started";
        }
      }
    } catch (error) {
      console.error("Error loading election status:", error);
    }
  },

  async openElection() {
    if (
      confirm(
        "Are you sure you want to OPEN the election? This will start a 24-hour voting period.",
      )
    ) {
      Utils.showLoading("Opening election...");

      try {
        const token = Auth.getToken();
        const response = await fetch(
          `${CONFIG.api.baseURL}/api/elections/open`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await response.json();
        Utils.hideLoading();

        if (data.success) {
          Utils.showNotification(
            "Election opened successfully! Voting will close in 24 hours.",
            "success",
          );
          this.addActivity(
            "Election opened - 24-hour voting period started",
            "success",
          );
          await this.loadElectionStatus();
          this.refreshData();
        } else {
          Utils.showNotification(
            data.message || "Failed to open election",
            "error",
          );
        }
      } catch (error) {
        Utils.hideLoading();
        console.error("Error opening election:", error);
        Utils.showNotification("Network error. Please try again.", "error");
      }
    }
  },

  async closeElection() {
    if (
      confirm(
        "WARNING: Closing the election will prevent all further voting. Continue?",
      )
    ) {
      Utils.showLoading("Closing election...");

      try {
        const token = Auth.getToken();
        const response = await fetch(
          `${CONFIG.api.baseURL}/api/elections/close`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          },
        );

        const data = await response.json();
        Utils.hideLoading();

        if (data.success) {
          Utils.showNotification("Election closed successfully", "warning");
          this.addActivity("Election closed by admin", "warning");
          await this.loadElectionStatus();
          this.refreshData();
        } else {
          Utils.showNotification(
            data.message || "Failed to close election",
            "error",
          );
        }
      } catch (error) {
        Utils.hideLoading();
        console.error("Error closing election:", error);
        Utils.showNotification("Network error. Please try again.", "error");
      }
    }
  },

  async loadResults() {
    const container = document.getElementById("resultsContainer");
    if (!container) return;

    container.innerHTML =
      '<div class="loading"><div class="spinner"></div></div>';

    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/admin/results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success && data.results && data.results.length > 0) {
        let html = "";

        data.results.forEach((pos) => {
          const totalVotes = pos.total_votes || 0;
          html += `
            <div class="result-section">
              <div class="result-header">
                <h4>${pos.position_name}</h4>
                <span class="badge">Total: ${totalVotes} vote${totalVotes !== 1 ? "s" : ""}</span>
              </div>
              <div class="result-candidates">
          `;

          if (pos.candidates && pos.candidates.length > 0) {
            pos.candidates.forEach((cand, idx) => {
              const votes = cand.vote_count || 0;
              const winner = idx === 0 && votes > 0 ? "🏆 " : "";
              const displayName = cand.candidate_name || cand.candidate_reg_number || "Candidate";
              const pct = totalVotes > 0 ? Math.round((votes / totalVotes) * 100) : 0;
              html += `
                <div class="result-candidate">
                  <div class="result-candidate-info">
                    <span class="result-candidate-name">${winner}${displayName} <small style="color:#78716c;font-weight:400;">(${cand.candidate_reg_number || ""})</small></span>
                    <span class="result-candidate-votes">${votes} vote${votes !== 1 ? "s" : ""} (${pct}%)</span>
                  </div>
                  <div class="result-bar">
                    <div class="result-bar-fill" style="width: ${pct}%; background: var(--mut-green);"></div>
                  </div>
                </div>
              `;
            });
          } else {
            html +=
              '<p class="text-center">No candidates for this position</p>';
          }

          html += `</div></div>`;
        });
        container.innerHTML = html;
      } else {
        container.innerHTML =
          '<p class="text-center">No results available yet. Cast some votes first!</p>';
      }
    } catch (error) {
      console.error("Error loading results:", error);
      container.innerHTML =
        '<p class="text-center error-text">Failed to load results</p>';
    }
  },

  async loadCandidates() {
    const container = document.getElementById("candidatesList");
    if (!container) return;

    container.innerHTML =
      '<div class="loading"><div class="spinner"></div></div>';

    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/candidates`,
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );
      const data = await response.json();

      if (data.success && data.candidates && data.candidates.length > 0) {
        let html = `
          <div class="table-container">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Reg Number</th>
                  <th>Name</th>
                  <th>Position</th>
                  <th>School</th>
                  <th>Party</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
        `;

        data.candidates.forEach((cand, index) => {
          const statusClass =
            cand.approval_status === "approved"
              ? "badge-success"
              : cand.approval_status === "rejected"
                ? "badge-error"
                : "badge-warning";
          const statusText =
            cand.approval_status === "approved"
              ? "Approved"
              : cand.approval_status === "rejected"
                ? "Rejected"
                : "Pending";

          html += `
            <tr>
              <td>${index + 1}</td>
              <td><strong>${cand.reg_number || "N/A"}</strong></td>
              <td>${cand.name || "N/A"}</td>
              <td>${cand.position_name || "Unknown"}</td>
              <td>${cand.school || "N/A"}</td>
              <td><span style="color: ${cand.team_color || "#1a6b3c"}; font-weight: 600;">${cand.team_name || "Independent"}</span></td>
              <td><span class="badge ${statusClass}">${statusText}</span></td>
              <td>
                ${
                  cand.approval_status === "pending"
                    ? `<button class="btn-approve btn-sm" data-id="${cand.id}">✓ Approve</button>
                   <button class="btn-reject btn-sm" data-id="${cand.id}">✗ Reject</button>`
                    : `<button class="btn-delete btn-sm btn-danger" data-id="${cand.id}">🗑 Remove</button>`
                }
              </td>
            </tr>
          `;
        });

        html += `</tbody></table></div>`;
        container.innerHTML = html;

        // Attach event listeners to buttons
        document.querySelectorAll(".btn-approve").forEach((btn) => {
          btn.addEventListener("click", () =>
            this.approveCandidate(btn.dataset.id),
          );
        });
        document.querySelectorAll(".btn-reject").forEach((btn) => {
          btn.addEventListener("click", () =>
            this.rejectCandidate(btn.dataset.id),
          );
        });
        document.querySelectorAll(".btn-delete").forEach((btn) => {
          btn.addEventListener("click", () =>
            this.deleteCandidate(btn.dataset.id),
          );
        });
      } else {
        container.innerHTML =
          '<p class="text-center">No candidates found. Add a candidate above.</p>';
      }
    } catch (error) {
      console.error("Error loading candidates:", error);
      container.innerHTML =
        '<p class="text-center error-text">Failed to load candidates</p>';
    }
  },

  async approveCandidate(candidateId) {
    if (
      !confirm("Approve this candidate? They will appear on the voting page.")
    )
      return;

    Utils.showLoading("Approving candidate...");

    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/candidates/${candidateId}/approve`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();
      Utils.hideLoading();

      if (response.ok) {
        Utils.showNotification("Candidate approved successfully!", "success");
        this.addActivity("Candidate approved", "success");
        this.loadCandidates(); // Refresh list
        this.loadStats(); // Refresh stats
      } else {
        Utils.showNotification(
          data.message || "Failed to approve candidate",
          "error",
        );
      }
    } catch (error) {
      Utils.hideLoading();
      console.error("Error approving candidate:", error);
      Utils.showNotification("Network error. Please try again.", "error");
    }
  },

  async rejectCandidate(candidateId) {
    if (!confirm("Reject this candidate?")) return;

    Utils.showLoading("Rejecting candidate...");

    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/candidates/${candidateId}/reject`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();
      Utils.hideLoading();

      if (response.ok) {
        Utils.showNotification("Candidate rejected", "warning");
        this.addActivity("Candidate rejected", "warning");
        this.loadCandidates(); // Refresh list
      } else {
        Utils.showNotification(
          data.message || "Failed to reject candidate",
          "error",
        );
      }
    } catch (error) {
      Utils.hideLoading();
      console.error("Error rejecting candidate:", error);
      Utils.showNotification("Network error. Please try again.", "error");
    }
  },

  async deleteCandidate(candidateId) {
    if (
      !confirm(
        "WARNING: This will permanently delete this candidate. This action cannot be undone. Continue?",
      )
    )
      return;

    Utils.showLoading("Deleting candidate...");

    try {
      const token = Auth.getToken();
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/candidates/${candidateId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        },
      );

      const data = await response.json();
      Utils.hideLoading();

      if (response.ok) {
        Utils.showNotification("Candidate removed successfully!", "success");
        this.addActivity("Candidate removed", "warning");
        this.loadCandidates(); // Refresh list
        this.loadStats(); // Refresh stats
        // Also refresh frontend candidates page if open
        if (typeof Voter !== "undefined" && Voter.loadCandidates) {
          Voter.loadCandidates();
        }
      } else {
        Utils.showNotification(
          data.message || "Failed to remove candidate",
          "error",
        );
      }
    } catch (error) {
      Utils.hideLoading();
      console.error("Error deleting candidate:", error);
      Utils.showNotification("Network error. Please try again.", "error");
    }
  },

  async addCandidate() {
    const reg = document.getElementById("candReg")?.value?.trim();
    const name = document.getElementById("candName")?.value?.trim();
    const position = document.getElementById("candPosition")?.value;
    const school = document.getElementById("candSchool")?.value?.trim();
    const dept = document.getElementById("candDept")?.value?.trim();
    const party = document.getElementById("candParty")?.value;
    const manifesto = document.getElementById("candManifesto")?.value?.trim();

    if (!reg || !name) {
      Utils.showNotification("Admission number and name are required", "error");
      return;
    }

    Utils.showLoading("Adding candidate...");

    try {
      const token = Auth.getToken();

      // Send everything to the backend — it handles user creation, school/dept lookup, etc.
      const response = await fetch(
        `${CONFIG.api.baseURL}/api/admin/candidates`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            reg_number: reg,
            name: name,
            position_id: position,
            school: school,
            department: dept,
            manifesto: manifesto,
            party: party,
          }),
        },
      );

      const data = await response.json();
      Utils.hideLoading();

      if (response.ok && data.success) {
        Utils.showNotification(
          `Candidate ${name} added successfully!`,
          "success",
        );
        this.addActivity(`Added candidate: ${name} (${reg})`, "success");
        document.getElementById("addCandidateForm")?.reset();
        this.loadCandidates(); // Refresh list
        this.loadStats(); // Refresh stats
      } else {
        Utils.showNotification(
          data.message || "Failed to add candidate",
          "error",
        );
      }
    } catch (error) {
      Utils.hideLoading();
      console.error("Error adding candidate:", error);
      Utils.showNotification("Network error. Please try again.", "error");
    }
  },

  async exportCSV() {
    Utils.showLoading("Generating CSV...");
    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/admin/results`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      
      if (data.success && data.results) {
        let csvContent = "data:text/csv;charset=utf-8,Position,Candidate Name,Registration Number,Votes\n";
        data.results.forEach(pos => {
          if (pos.candidates && pos.candidates.length > 0) {
            pos.candidates.forEach(cand => {
               const name = cand.candidate_name ? cand.candidate_name.replace(/,/g, "") : "Candidate";
               const reg = cand.candidate_reg_number || "";
               csvContent += `${pos.position_name.replace(/,/g, " ")},${name},${reg},${cand.vote_count || 0}\n`;
            });
          }
        });
        
        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", `MUT-Election-Results-${Date.now()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      } else {
        Utils.showNotification("No results found to export", "warning");
      }
      Utils.hideLoading();
    } catch (error) {
      Utils.hideLoading();
      console.error(error);
      Utils.showNotification("Failed to generate CSV. Network Error.", "error");
    }
  },

  async exportPDF() {
    Utils.showLoading("Generating PDF report...");

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(24);
    doc.setTextColor(26, 107, 60);
    doc.text("MUT E-Voting System", 105, 25, { align: "center" });

    doc.setFontSize(12);
    doc.setTextColor(0, 0, 0);
    doc.text("Election Results Report", 105, 35, { align: "center" });
    doc.text(`Generated: ${new Date().toLocaleString()}`, 105, 42, {
      align: "center",
    });

    let yPos = 55;

    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/admin/results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (data.success && data.results && data.results.length > 0) {
        data.results.forEach((pos) => {
          if (yPos > 270) {
            doc.addPage();
            yPos = 20;
          }
          doc.setFontSize(14);
          doc.setTextColor(26, 107, 60);
          doc.text(pos.position_name, 20, yPos);
          yPos += 8;
          doc.setFontSize(10);
          doc.setTextColor(0, 0, 0);

          if (pos.candidates && pos.candidates.length > 0) {
            pos.candidates.forEach((cand) => {
              doc.text(
                `${cand.candidate_name || cand.candidate_reg_number || "Candidate"}: ${cand.vote_count || 0} votes`,
                25,
                yPos,
              );
              yPos += 6;
            });
          }
          yPos += 6;
        });
      }

      doc.save(`MUT-Election-Results-${Date.now()}.pdf`);
      Utils.hideLoading();
      Utils.showNotification("PDF report downloaded!", "success");
      this.addActivity("Exported PDF report", "info");
    } catch (error) {
      Utils.hideLoading();
      console.error("PDF generation error:", error);
      Utils.showNotification("Failed to generate PDF", "error");
    }
  },

  async exportCSV() {
    try {
      const token = Auth.getToken();
      const response = await fetch(`${CONFIG.api.baseURL}/api/admin/results`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      let csv = "Position,Candidate,Votes\n";

      if (data.success && data.results) {
        data.results.forEach((pos) => {
          if (pos.candidates && pos.candidates.length > 0) {
            pos.candidates.forEach((cand) => {
              csv += `"${pos.position_name}","${cand.candidate_reg_number || "Candidate"}",${cand.vote_count || 0}\n`;
            });
          } else {
            csv += `"${pos.position_name}","No votes",0\n`;
          }
        });
      }

      const blob = new Blob([csv], { type: "text/csv" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `election-results-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);

      Utils.showNotification("CSV exported!", "success");
      this.addActivity("Exported CSV report", "info");
    } catch (error) {
      console.error("CSV export error:", error);
      Utils.showNotification("Failed to export CSV", "error");
    }
  },

  refreshData() {
    this.loadStats();
    this.loadResults();
    this.loadElectionStatus();
    this.loadCandidates();
    this.addActivity("Dashboard refreshed", "info");
    Utils.showNotification("Data refreshed", "success");
  },
};
