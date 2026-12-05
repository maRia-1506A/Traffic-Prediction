import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import { auth, firebaseConfigured } from '../firebase.js';
import { verifyDeveloperAccess } from '../api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [developerProfile, setDeveloperProfile] = useState(null);
  const [isAuthorizedDeveloper, setIsAuthorizedDeveloper] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const verifyCurrentUser = useCallback(async (firebaseUser) => {
    if (!firebaseUser) {
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setLoading(false);
      return false;
    }

    try {
      const token = await firebaseUser.getIdToken(true);
      const verification = await verifyDeveloperAccess(token);

      if (verification && verification.authorized) {
        setUser(firebaseUser);
        setDeveloperProfile(verification.developer || { email: firebaseUser.email });
        setIsAuthorizedDeveloper(true);
        setAuthError(null);
        setLoading(false);
        return true;
      }

      // Authenticated in Firebase, but NOT authorized as a developer on the server
      if (auth) await signOut(auth);
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setAuthError('Access denied: this account is not authorized for the Developer Portal.');
      setLoading(false);
      return false;
    } catch (err) {
      if (auth) await signOut(auth).catch(() => {});
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setAuthError(err.message || 'Developer authorization failed.');
      setLoading(false);
      return false;
    }
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      await verifyCurrentUser(firebaseUser);
    });

    return () => unsubscribe();
  }, [verifyCurrentUser]);

  const loginDeveloper = useCallback(async (email, password) => {
    if (!firebaseConfigured || !auth) {
      throw new Error(
        'Firebase Authentication is not yet configured in frontend environment variables (VITE_FIREBASE_*).'
      );
    }

    setAuthError(null);
    const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
    const ok = await verifyCurrentUser(credential.user);
    if (!ok) {
      throw new Error('Access denied: your account is not authorized for the Developer Portal.');
    }
    return credential.user;
  }, [verifyCurrentUser]);

  const logoutDeveloper = useCallback(async () => {
    if (auth) {
      await signOut(auth);
    }
    setUser(null);
    setDeveloperProfile(null);
    setIsAuthorizedDeveloper(false);
    setAuthError(null);
  }, []);

  const value = {
    user,
    developerProfile,
    isAuthorizedDeveloper,
    loading,
    authError,
    firebaseConfigured,
    loginDeveloper,
    logoutDeveloper,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}

