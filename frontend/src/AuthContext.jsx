import { createContext, useContext, useState } from "react";
import { setToken } from "./api/api";
import { can as canDo } from "./roles.js";   // NEW

const AuthContext = createContext(null);
const STORAGE_KEY = "retriever_user";

function readStoredUser() {
  try {
    const saved = sessionStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUserState] = useState(readStoredUser);

  function setUser(newUser) {
    setUserState(newUser);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
    } catch {
      // Private browsing or blocked storage - login still works,
      // it just won't survive a refresh.
    }
  }

  function logout() {
    setUserState(null);
    setToken(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  // NEW: derived role and permission check
  const role = user?.role?.toLowerCase() ?? null;
  const can = (perm) => canDo[perm]?.(role) ?? false;

  return (
    <AuthContext.Provider value={{ user, role, can, setUser, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}