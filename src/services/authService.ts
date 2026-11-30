import { UserAccount, UserRole } from '../types';
import { AccessSecurity } from './accessSecurity';
import { sqliteService } from './sqliteService';

const USERS_STORAGE_KEY = 'plantrabajo_users';
const CURRENT_USER_KEY = 'plantrabajo_current_user';

const INITIAL_USERS: UserAccount[] = [
  {
    id: 'u_carlos',
    name: 'Ing. Carlos Mendoza',
    email: 'carlos@empresa.cu',
    password: '1234',
    role: 'especialista',
    title: 'Especialista Principal en Desarrollo',
    department: 'Departamento de Tecnología e Innovación',
    createdAt: '2026-01-10T08:00:00.000Z'
  },
  {
    id: 'u_ana',
    name: 'Lic. Ana Pérez',
    email: 'ana@empresa.cu',
    password: '1234',
    role: 'especialista',
    title: 'Especialista en Gestión de Procesos',
    department: 'Departamento de Calidad y Procesos',
    createdAt: '2026-01-15T09:00:00.000Z'
  },
  {
    id: 'u_jefe',
    name: 'Ing. Roberto Gómez',
    email: 'jefe@empresa.cu',
    password: 'jefe',
    role: 'jefe',
    title: 'Jefe de Operaciones y Planificación',
    department: 'Dirección General de Operaciones',
    createdAt: '2026-01-01T08:00:00.000Z'
  }
];

export const AuthService = {
  getUsers(): UserAccount[] {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(INITIAL_USERS));
      return INITIAL_USERS;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return INITIAL_USERS;
    }
  },

  saveUsers(users: UserAccount[]): void {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  },

  getCurrentUser(): UserAccount | null {
    const raw = localStorage.getItem(CURRENT_USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  setCurrentUser(user: UserAccount | null): void {
    if (user) {
      localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(CURRENT_USER_KEY);
    }
  },

  login(identifier: string, pass: string): { user?: UserAccount; error?: string } {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();
    const users = this.getUsers();

    // Check boss password override from AccessSecurity if role is jefe
    const bossPass = AccessSecurity.getPassword();

    const matched = users.find(
      u => u.email.toLowerCase() === cleanId || u.name.toLowerCase() === cleanId
    );

    if (!matched) {
      // Special case: direct boss login with password 'jefe' or current AccessSecurity password
      if ((cleanId === 'jefe' || cleanId === 'jefe@empresa.cu') && cleanPass === bossPass) {
        const defaultBoss = users.find(u => u.role === 'jefe') || INITIAL_USERS[2];
        this.setCurrentUser(defaultBoss);
        return { user: defaultBoss };
      }
      return { error: 'No se encontró una cuenta con ese correo o usuario.' };
    }

    // Verify password (also allow current AccessSecurity password for Boss)
    const isValidPass = matched.password === cleanPass || 
      (matched.role === 'jefe' && cleanPass === bossPass);

    if (!isValidPass) {
      return { error: 'Contraseña incorrecta.' };
    }

    this.setCurrentUser(matched);
    return { user: matched };
  },

  register(data: {
    name: string;
    email: string;
    password: string;
    role: UserRole;
    title?: string;
    department?: string;
  }): { user?: UserAccount; error?: string } {
    const cleanName = data.name.trim();
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanPass = data.password.trim();

    if (!cleanName || !cleanEmail || !cleanPass) {
      return { error: 'Todos los campos obligatorios deben completarse.' };
    }

    if (cleanPass.length < 3) {
      return { error: 'La contraseña debe tener al menos 3 caracteres.' };
    }

    const users = this.getUsers();
    if (users.some(u => u.email.toLowerCase() === cleanEmail)) {
      return { error: 'Ya existe una cuenta registrada con este correo electrónico.' };
    }

    const newUser: UserAccount = {
      id: 'u_' + Date.now(),
      name: cleanName,
      email: cleanEmail,
      password: cleanPass,
      role: data.role,
      title: data.title?.trim() || (data.role === 'especialista' ? 'Especialista' : 'Jefatura'),
      department: data.department?.trim() || 'Operaciones',
      createdAt: new Date().toISOString()
    };

    const updated = [...users, newUser];
    this.saveUsers(updated);
    this.setCurrentUser(newUser);

    // If new boss registered, also sync password to AccessSecurity
    if (data.role === 'jefe') {
      AccessSecurity.setPassword(cleanPass);
    }

    return { user: newUser };
  },

  logout(): void {
    this.setCurrentUser(null);
  }
};
