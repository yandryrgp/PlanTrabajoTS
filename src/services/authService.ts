import { UserAccount, UserRole } from '../types';
import { apiFetch, getAuthToken, saveAuthToken } from './apiClient';

const USERS_STORAGE_KEY = 'plantrabajo_users';
const CURRENT_USER_KEY = 'plantrabajo_current_user';

const INITIAL_USERS: UserAccount[] = [];

export const AuthService = {
  getUsers(): UserAccount[] {
    try {
      const raw = localStorage.getItem(USERS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : INITIAL_USERS;
    } catch {
      return INITIAL_USERS;
    }
  },

  saveUsers(users: UserAccount[]): void {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  },

  getCurrentUser(): UserAccount | null {
    if (!getAuthToken()) return null;
    try {
      const raw = localStorage.getItem(CURRENT_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  setCurrentUser(user: UserAccount | null): void {
    if (user) localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    else {
      localStorage.removeItem(CURRENT_USER_KEY);
      saveAuthToken(null);
    }
  },

  async login(identifier: string, password: string): Promise<{ user?: UserAccount; error?: string }> {
    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const data = await response.json();
      if (!response.ok) return { error: data.error || 'No fue posible iniciar sesión.' };
      const user: UserAccount = { ...data.user, mustChangePassword: Boolean(data.mustChangePassword ?? data.user.mustChangePassword), password: '' };
      saveAuthToken(data.token);
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      return { user };
    } catch {
      return { error: 'No se pudo conectar con el servidor. Compruebe que PlanTrabajo esté iniciado.' };
    }
  },

  async register(data: {
    name: string; username: string; password: string; role: UserRole;
    title?: string; department?: string;
  }): Promise<{ user?: UserAccount; error?: string }> {
    try {
      const response = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: data.name, username: data.username, password: data.password,
          title: data.title, department: data.department, role: data.role,
        }),
      });
      const result = await response.json();
      if (!response.ok) return { error: result.error || 'No fue posible crear la cuenta.' };
      const user: UserAccount = { ...result.user, mustChangePassword: Boolean(result.mustChangePassword ?? result.user.mustChangePassword), password: '' };
      saveAuthToken(result.token);
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      return { user };
    } catch {
      return { error: 'No se pudo conectar con el servidor.' };
    }
  },

  async changePassword(password: string): Promise<{ error?: string }> {
    try {
      const response = await apiFetch('/api/auth/change-password', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) return { error: result.error || 'No se pudo cambiar la contraseña.' };
      return {};
    } catch {
      return { error: 'No se pudo conectar con el servidor.' };
    }
  },

  async updateProfileName(name: string): Promise<{ user?: UserAccount; error?: string }> {
    try {
      const response = await apiFetch('/api/auth/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim() }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.user) {
        return { error: result.error || 'No se pudo actualizar el nombre completo.' };
      }
      const user: UserAccount = {
        ...result.user,
        mustChangePassword: Boolean(result.user.mustChangePassword),
        password: '',
      };
      if (result.token) saveAuthToken(result.token);
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('plantrabajo:user-updated', { detail: user }));
      }
      return { user };
    } catch {
      return { error: 'No se pudo conectar con el servidor.' };
    }
  },

  logout(): void {
    this.setCurrentUser(null);
  }
};
