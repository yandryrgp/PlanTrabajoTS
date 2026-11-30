import React, { useState } from 'react';
import { 
  User, Lock, Mail, ShieldCheck, Briefcase, Eye, EyeOff, 
  ArrowRight, Check, AlertCircle, Sparkles, Building2 
} from 'lucide-react';
import { UserAccount, UserRole } from '../types';
import { AuthService } from '../services/authService';

interface AuthModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess: (user: UserAccount) => void;
  initialRole?: UserRole;
  isMandatory?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialRole = 'especialista',
  isMandatory = false
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [role, setRole] = useState<UserRole>(initialRole);

  // Login form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register form state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regTitle, setRegTitle] = useState('');
  const [regDepartment, setRegDepartment] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMsg('Por favor complete su correo y contraseña.');
      return;
    }

    const res = await AuthService.login(loginEmail, loginPassword);
    if (res.user) {
      setErrorMsg('');
      onSuccess(res.user);
    } else {
      setErrorMsg(res.error || 'Credenciales incorrectas.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName.trim() || !regEmail.trim() || (role === 'especialista' && !regPassword.trim())) {
      setErrorMsg('Debe completar el nombre, correo y contraseña.');
      return;
    }

    const res = await AuthService.register({
      name: regName,
      email: regEmail,
      password: role === 'jefe' ? 'jefe' : regPassword,
      role,
      title: regTitle || (role === 'especialista' ? 'Especialista' : 'Jefe de Operaciones'),
      department: regDepartment || 'Área Operativa'
    });

    if (res.user) {
      setErrorMsg('');
      onSuccess(res.user);
    } else {
      setErrorMsg(res.error || 'Error al crear la cuenta.');
    }
  };

  const handleDemoFill = (email: string, pass: string, demoRole: UserRole) => {
    setTab('login');
    setRole(demoRole);
    setLoginEmail(email);
    setLoginPassword(pass);
    setErrorMsg('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200 dark:border-slate-800 flex flex-col max-h-[92vh]">
        
        {/* Header Banner */}
        <div className="px-6 py-6 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white relative">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-indigo-300 shadow-md">
              <Briefcase className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">PlanTrabajo</h2>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Acceso al Sistema
                </span>
              </div>
              <p className="text-xs text-slate-300">
                {tab === 'login' ? 'Inicie sesión con su cuenta para continuar' : 'Cree su cuenta de acceso'}
              </p>
            </div>
          </div>

          {!isMandatory && onClose && (
            <button
              onClick={onClose}
              className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800"
            >
              ✕
            </button>
          )}

          {/* Tab Selector: Iniciar Sesión vs Registro */}
          <div className="flex items-center bg-slate-800/80 p-1 rounded-xl border border-slate-700/60 mt-5">
            <button
              type="button"
              onClick={() => { setTab('login'); setErrorMsg(''); }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'login' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              onClick={() => { setTab('register'); setRole(initialRole); setErrorMsg(''); }}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                tab === 'register' ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              Registrarse
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="p-6 overflow-y-auto space-y-5">
          
          {errorMsg && (
            <div className="p-3 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Role selector for Register or Login filter */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Tipo de Perfil de Acceso
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setRole('especialista')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  role === 'especialista'
                    ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 shadow-xs ring-1 ring-indigo-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <User className="w-4 h-4" /> Especialista
              </button>

              <button
                type="button"
                onClick={() => setRole('jefe')}
                className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                  role === 'jefe'
                    ? 'border-violet-600 bg-violet-50/50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 shadow-xs ring-1 ring-violet-500'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <ShieldCheck className="w-4 h-4" /> Jefe / Supervisor
              </button>
            </div>
          </div>

          {/* TAB 1: LOGIN */}
          {tab === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-indigo-500" /> Correo Electrónico o Usuario
                </label>
                <input
                  type="text"
                  required
                  placeholder={role === 'especialista' ? 'carlos@empresa.cu o Ing. Carlos Mendoza' : 'jefe@empresa.cu o jefe'}
                  value={loginEmail}
                  onChange={(e) => { setLoginEmail(e.target.value); setErrorMsg(''); }}
                  className="w-full px-3.5 py-2.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-indigo-500" /> Contraseña
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => { setLoginPassword(e.target.value); setErrorMsg(''); }}
                    className="w-full px-3.5 py-2.5 pr-10 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {role === 'jefe' && <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-3">La cuenta Jefe se creará con la contraseña inicial <strong>jefe</strong> y deberá cambiarla en su primer acceso. Esta opción solo estará disponible si aún no existe un Jefe.</p>}
              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/30"
              >
                <span>Acceder a PlanTrabajo</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Demo Accounts Quick Selection */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <span className="text-[11px] font-semibold text-slate-500 block text-center">
                  Cuentas Demo para Pruebas Rápidas:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleDemoFill('carlos@empresa.cu', '1234', 'especialista')}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] text-left transition-colors"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">Ing. Carlos Mendoza</span>
                    <span className="text-slate-400 text-[10px] block">Especialista (1234)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoFill('ana@empresa.cu', '1234', 'especialista')}
                    className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-[11px] text-left transition-colors"
                  >
                    <span className="font-bold text-slate-800 dark:text-slate-200 block truncate">Lic. Ana Pérez</span>
                    <span className="text-slate-400 text-[10px] block">Especialista (1234)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDemoFill('jefe@empresa.cu', 'jefe', 'jefe')}
                    className="p-2 rounded-xl bg-violet-50 hover:bg-violet-100 dark:bg-violet-950/60 dark:hover:bg-violet-900/60 text-[11px] text-left transition-colors border border-violet-200 dark:border-violet-900"
                  >
                    <span className="font-bold text-violet-800 dark:text-violet-200 block truncate">Ing. Roberto Gómez</span>
                    <span className="text-violet-500 text-[10px] block">Jefe (jefe)</span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 2: REGISTER */}
          {tab === 'register' && (
            <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-indigo-500" /> Nombre Completo y Título
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Ing. Daniel Hernández"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-indigo-500" /> Correo Institucional
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="daniel@empresa.cu"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-indigo-500" /> Contraseña
                  </label>
                  <input
                    type="password"
                    required={role === 'especialista'}
                    minLength={role === 'especialista' ? 8 : undefined}
                    placeholder={role === 'jefe' ? 'Contraseña inicial: jefe' : 'Al menos 8 caracteres'}
                    value={role === 'jefe' ? 'jefe' : regPassword}
                    disabled={role === 'jefe'}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-indigo-500" /> Cargo / Cargo Funcional
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Especialista en Seguridad"
                    value={regTitle}
                    onChange={(e) => setRegTitle(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-indigo-500" /> Departamento
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Desarrollo de Software"
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all shadow-md shadow-indigo-600/30"
              >
                <Check className="w-4 h-4" />
                <span>Crear Cuenta y Comenzar</span>
              </button>
            </form>
          )}

        </div>

      </div>
    </div>
  );
};
