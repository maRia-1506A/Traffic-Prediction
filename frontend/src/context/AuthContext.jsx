import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  setPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import { auth, githubProvider, firebaseConfigured } from '../firebase.js';
import { verifyDeveloperAccess } from '../api.js';

const AuthContext = createContext(null);

function isGithubSessionUser(firebaseUser) {
  if (!firebaseUser) return false;
  const providers = firebaseUser.providerData || [];
  return providers.some((p) => p?.providerId === 'github.com');
}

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
      return { ok: false, message: null };
    }

    // Enforce GitHub-only sign-in on client before even calling backend
    if (!isGithubSessionUser(firebaseUser)) {
      if (auth) await signOut(auth).catch(() => {});
      const message = 'GitHub authentication is required. Non-GitHub sessions are not permitted.';
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setAuthError(message);
      setLoading(false);
      return { ok: false, message };
    }

    try {
      const token = await firebaseUser.getIdToken(true);
      const verification = await verifyDeveloperAccess(token);

      if (verification && verification.authorized) {
        setUser(firebaseUser);
        setDeveloperProfile(
          verification.developer || {
            email: firebaseUser.email,
            name: firebaseUser.displayName,
          }
        );
        setIsAuthorizedDeveloper(true);
        setAuthError(null);
        setLoading(false);
        return { ok: true, message: null };
      }

      // Authenticated with GitHub in Firebase, but NOT an authorized developer on the server
      if (auth) await signOut(auth);
      const message = 'Access denied: this GitHub account is not authorized for the Developer Portal.';
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setAuthError(message);
      setLoading(false);
      return { ok: false, message };
    } catch (err) {
      if (auth) await signOut(auth).catch(() => {});
      const message = err.message || 'Developer authorization failed.';
      setUser(null);
      setDeveloperProfile(null);
      setIsAuthorizedDeveloper(false);
      setAuthError(message);
      setLoading(false);
      return { ok: false, message };
    }
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setLoading(false);
      return;
    }

    // Surface any redirect login error if popup fell back to redirect
    getRedirectResult(auth).catch((err) => {
      if (err?.code && err.code !== 'auth/null-user') {
        setAuthError(err.message || 'GitHub sign-in failed.');
      }
    });

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setLoading(true);
      await verifyCurrentUser(firebaseUser);
    });

    return () => unsubscribe();
  }, [verifyCurrentUser]);

  const loginWithGithub = useCallback(async () => {
    if (!firebaseConfigured || !auth || !githubProvider) {
      throw new Error(
        'Firebase Authentication is not yet configured in frontend environment variables (VITE_FIREBASE_*).'
      );
    }

    setAuthError(null);
    try {
      await setPersistence(auth, browserSessionPersistence);
      const credential = await signInWithPopup(auth, githubProvider);
      const result = await verifyCurrentUser(credential.user);
      if (!result.ok) {
        throw new Error(result.message || 'Access denied: your GitHub account is not authorized for the Developer Portal.');
      }
      return credential.user;
    } catch (err) {
      if (err?.code === 'auth/popup-blocked') {
        await signInWithRedirect(auth, githubProvider);
        return null;
      }
      throw err;
    }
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
    loginWithGithub,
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

