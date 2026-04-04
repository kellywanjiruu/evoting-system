// js/auth.js - Authentication Module

const Auth = {
  getToken() {
    return localStorage.getItem(CONFIG.storage.tokenKey);
  },

  getUser() {
    const userStr = localStorage.getItem(CONFIG.storage.userKey);
    return userStr ? JSON.parse(userStr) : null;
  },

  isLoggedIn() {
    return !!this.getToken();
  },

  setSession(token, user) {
    localStorage.setItem(CONFIG.storage.tokenKey, token);
    localStorage.setItem(CONFIG.storage.userKey, JSON.stringify(user));
  },

  clearSession() {
    localStorage.removeItem(CONFIG.storage.tokenKey);
    localStorage.removeItem(CONFIG.storage.userKey);
    localStorage.removeItem(CONFIG.storage.walletKey);
  },

  async login(reg_number, password) {
    try {
      console.log("Logging in with:", reg_number);
      const response = await fetch(`${CONFIG.api.baseURL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reg_number, password }),
      });

      const data = await response.json();
      console.log("Login response:", data);

      if (data.success) {
        this.setSession(data.token, data.user);
        return { success: true, user: data.user };
      }

      return { success: false, message: data.message };
    } catch (error) {
      console.error("Login error:", error);
      return { success: false, message: "Network error" };
    }
  },

  logout() {
    this.clearSession();
    // Go back to login — handle both /frontend/ served and file:// paths
    const base = window.location.pathname.includes("/admin/") ? "../index.html" : "index.html";
    window.location.href = base;
  },

  requireAuth() {
    if (!this.isLoggedIn()) {
      const base = window.location.pathname.includes("/admin/") ? "../index.html" : "index.html";
      window.location.href = base;
      return false;
    }
    return true;
  },

  requireAdmin() {
    if (!this.isLoggedIn()) {
      const base = window.location.pathname.includes("/admin/") ? "../index.html" : "index.html";
      window.location.href = base;
      return false;
    }
    const user = this.getUser();
    if (user.role !== "admin") {
      window.location.href = window.location.pathname.includes("/admin/") ? "../dashboard.html" : "dashboard.html";
      return false;
    }
    return true;
  },

  isAdmin() {
    const user = this.getUser();
    return user && user.role === "admin";
  },
};
