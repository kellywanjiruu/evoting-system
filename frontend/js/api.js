// js/api.js - API Calls

const API = {
  // Generic request
  async request(endpoint, options = {}) {
    const token = Auth.getToken();
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (token && !options.public) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(`${CONFIG.api.baseURL}${endpoint}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Request failed");
    }

    return data;
  },

  // Auth
  async login(reg_number, password) {
    return this.request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ reg_number, password }),
      public: true,
    });
  },

  async getCurrentUser() {
    return this.request("/api/users/me");
  },

  // Positions & Candidates
  async getPositions() {
    return this.request("/api/positions");
  },

  async getCandidatesByPosition(positionId) {
    return this.request(`/api/candidates/position/${positionId}`);
  },

  // Voting
  async castVote(candidateId, positionId) {
    return this.request("/api/votes", {
      method: "POST",
      body: JSON.stringify({
        candidate_id: candidateId,
        position_id: positionId,
      }),
    });
  },

  // Admin
  async getAnalytics() {
    return this.request("/api/admin/analytics");
  },

  async getResults() {
    return this.request("/api/admin/results");
  },

  async addCandidate(data) {
    return this.request("/api/admin/candidates", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async toggleElection(id) {
    return this.request(`/api/elections/${id}/toggle`, {
      method: "PATCH",
    });
  },
};
