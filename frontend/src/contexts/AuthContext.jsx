import React, { createContext, useContext, useState } from "react";
import { Api } from "../api/api";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });

  const [token, setToken] = useState(() => localStorage.getItem("token"));

  // --- Patient login ---
  const login = async (phone, password) => {
    const res = await Api.login({ phone, password });
    setUser({ ...res.user, role: "patient" }); // add role
    setToken(res.access);
    localStorage.setItem("user", JSON.stringify({ ...res.user, role: "patient" }));
    localStorage.setItem("token", res.access);
  };

  // --- Doctor login ---
  const loginDoctor = async (phone, password) => {
    const res = await Api.loginDoctor({ phone, password });
    setUser({ ...res.user, role: "doctor" });
    setToken(res.access);
    localStorage.setItem("user", JSON.stringify({ ...res.user, role: "doctor" }));
    localStorage.setItem("token", res.access);
  };

  // --- Doctor signup ---
  const signupDoctor = async ({ first_name, last_name, email, password, phone }) => {
    const res = await Api.signupDoctor({ first_name, last_name, email, password, phone, role: "doctor" });
    setUser({ ...res.user, role: "doctor" });
    setToken(res.access);
    localStorage.setItem("user", JSON.stringify({ ...res.user, role: "doctor" }));
    localStorage.setItem("token", res.access);

    return res;
  
  };

  // --- Patient signup (optional, if not already handled somewhere else) ---
  const signup = async ({first_name, last_name, email, phone, password }) => {
    const res = await Api.signup({first_name, last_name, email, phone, password });
    setUser({ ...res.user, role: "patient" });
    setToken(res.access);
    localStorage.setItem("user", JSON.stringify({ ...res.user, role: "patient" }));
    localStorage.setItem("token", res.access);
  };

  // --- Logout for both roles ---
  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem("user");
    localStorage.removeItem("token");
  };

  const value = {
    user,
    token,
    login,         // patient login
    signup,        // patient signup
    loginDoctor,   // doctor login
    signupDoctor,  // doctor signup
    logout
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
