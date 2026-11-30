import { sqliteService } from './sqliteService';

const SECURITY_KEY = 'plantrabajo_boss_password';
const DEFAULT_BOSS_PASSWORD = 'jefe'; // easy default for demo and testing

export const AccessSecurity = {
  getPassword(): string {
    return localStorage.getItem(SECURITY_KEY) || DEFAULT_BOSS_PASSWORD;
  },

  setPassword(newPassword: string): void {
    localStorage.setItem(SECURITY_KEY, newPassword.trim());
    sqliteService.saveBossPassword(newPassword.trim());
  },

  verifyPassword(attempt: string): boolean {
    const current = this.getPassword();
    return attempt.trim() === current;
  },

  isDefaultPassword(): boolean {
    return this.getPassword() === DEFAULT_BOSS_PASSWORD;
  }
};
