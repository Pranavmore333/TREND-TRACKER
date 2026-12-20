import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updateEmail,
  updatePassword as updateFirebasePassword,
  updateProfile as updateFirebaseProfile,
} from 'firebase/auth';
import { auth, firebaseConfigured } from '../src/firebaseConfig';

const AuthContext = createContext(null);

const mapUser = firebaseUser => ({
  uid: firebaseUser.uid,
  name: firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'User',
  email: firebaseUser.email,
  avatar: firebaseUser.photoURL || '/avatar.png',
  role: 'User',
});

const configurationError = 'Firebase is not configured. Set the VITE_FIREBASE_* values from .env.example.';

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider.');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseConfigured || !auth) {
      setLoading(false);
      return undefined;
    }

    return onAuthStateChanged(
      auth,
      firebaseUser => {
        setUser(firebaseUser ? mapUser(firebaseUser) : null);
        setLoading(false);
      },
      error => {
        console.error('Firebase authentication state could not be loaded:', error);
        setUser(null);
        setLoading(false);
      },
    );
  }, []);

  const login = async (email, password) => {
    if (!auth) return { success: false, error: configurationError };
    try {
      await signInWithEmailAndPassword(auth, email, password);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const signup = async (email, password, name) => {
    if (!auth) return { success: false, error: configurationError };
    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateFirebaseProfile(credential.user, { displayName: name });
      setUser(mapUser(credential.user));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const logout = async () => {
    if (!auth) return { success: false, error: configurationError };
    try {
      await signOut(auth);
      return { success: true };
    } catch (error) {
      console.error('Firebase sign-out failed:', error);
      return { success: false, error: error.message };
    }
  };

  const updateProfile = async ({ name, email }) => {
    const currentUser = auth?.currentUser;
    if (!currentUser) return { success: false, error: 'You must be signed in to update your profile.' };
    try {
      if (name !== currentUser.displayName) {
        await updateFirebaseProfile(currentUser, { displayName: name });
      }
      if (email && email !== currentUser.email) {
        await updateEmail(currentUser, email);
      }
      setUser(mapUser(currentUser));
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    const currentUser = auth?.currentUser;
    if (!currentUser?.email) return { success: false, error: 'You must be signed in to change your password.' };
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      await reauthenticateWithCredential(currentUser, credential);
      await updateFirebasePassword(currentUser, newPassword);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.message };
    }
  };

  const value = { user, loading, login, logout, signup, updateProfile, changePassword };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};
