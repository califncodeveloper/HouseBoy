import { create } from 'zustand';
import { onIdTokenChanged, signOut } from 'firebase/auth';
import { UserRole, type User } from '@house-boy/shared';
import { auth } from '@/lib/firebase';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isInitialized: boolean;
  login: (token: string, user: User) => void;
  setToken: (token: string | null) => void;
  setInitialized: (initialized: boolean) => void;
  logout: () => Promise<void>;
}

const STORAGE_USER_KEY = 'hb_admin_user';

function loadStoredUser(): User | null {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_USER_KEY) : null;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as User;
    return parsed?.role === UserRole.ADMIN ? parsed : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  user: loadStoredUser(),
  token: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,
  login: (token, user) => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(user));
      }
    } catch {
      // Ignore storage failures
    }
    set({
      token,
      user,
      isAuthenticated: user.role === UserRole.ADMIN,
      isInitialized: true,
    });
  },
  setToken: (token) => set({ token }),
  setInitialized: (isInitialized) => set({ isInitialized }),
  logout: async () => {
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STORAGE_USER_KEY);
      }
      await signOut(auth);
    } catch {
      // Ignore Firebase signOut error during cleanup
    }
    set({ token: null, user: null, isAuthenticated: false, isInitialized: true });
  },
}));

// Keep token synchronized with Firebase Auth state
if (typeof window !== 'undefined') {
  onIdTokenChanged(auth, async (firebaseUser) => {
    if (!firebaseUser) {
      useAuthStore.setState({
        token: null,
        isAuthenticated: false,
        isInitialized: true,
      });
      return;
    }

    try {
      const idToken = await firebaseUser.getIdToken();
      const storedUser = useAuthStore.getState().user ?? loadStoredUser();
      useAuthStore.setState({
        token: idToken,
        user: storedUser,
        isAuthenticated: Boolean(storedUser && storedUser.role === UserRole.ADMIN),
        isInitialized: true,
      });
    } catch {
      useAuthStore.setState({ token: null, isAuthenticated: false, isInitialized: true });
    }
  });
}
