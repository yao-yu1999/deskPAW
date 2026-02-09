import React, { useState } from 'react';
import { User, ShieldCheck, ArrowRight, Ghost, Lock, Mail, ChevronLeft } from 'lucide-react';

interface AuthScreenProps {
  onLogin: (email: string) => void;
  onRegister: (email: string) => void;
  onGuestAccess: () => void;
}

const AuthScreen: React.FC<AuthScreenProps> = ({ onLogin, onRegister, onGuestAccess }) => {
  const [viewState, setViewState] = useState<'SELECT' | 'LOGIN' | 'REGISTER'>('SELECT');
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');

  const handleOwnerClick = () => {
    setViewState('LOGIN');
    setError('');
  };

  const handleBack = () => {
    setViewState('SELECT');
    setError('');
    setFormData({ email: '', password: '' });
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.email || !formData.password) {
      setError('Please enter both account and password.');
      return;
    }
    // Simulate authentication delay
    setTimeout(() => {
        if (viewState === 'LOGIN') {
            onLogin(formData.email);
        } else {
            onRegister(formData.email);
        }
    }, 500);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute inset-0 z-0 bg-gradient-to-br from-indigo-50 via-purple-50 to-pink-50"></div>
      
      <div className="relative z-10 glass-panel p-8 rounded-3xl max-w-md w-full shadow-2xl flex flex-col items-center text-center transition-all duration-300">
        
        {/* Header Icon */}
        <div className="bg-indigo-100 p-4 rounded-full mb-6">
          <ShieldCheck size={48} className="text-indigo-600" />
        </div>
        
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Desktop Pet Companion</h1>
        
        {viewState === 'SELECT' ? (
          <>
            <p className="text-gray-500 mb-8">Your digital friend awaiting on your desktop.</p>

            <div className="w-full space-y-4">
              {/* Owner Login Entry */}
              <button 
                onClick={handleOwnerClick}
                className="w-full group flex items-center justify-between bg-indigo-600 text-white p-4 rounded-xl hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-200"
              >
                <div className="flex items-center gap-3">
                  <User className="w-5 h-5" />
                  <div className="text-left">
                    <div className="font-bold text-sm">Pet Owner Login</div>
                    <div className="text-xs text-indigo-200">Login to access your pet</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>

              <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-gray-200"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white/50 text-gray-500">or</span>
                </div>
              </div>

              {/* Guest Access */}
              <button 
                onClick={onGuestAccess}
                className="w-full group flex items-center justify-between bg-white text-gray-700 border border-gray-200 p-4 rounded-xl hover:bg-gray-50 transition-all"
              >
                 <div className="flex items-center gap-3">
                  <Ghost className="w-5 h-5 text-gray-400" />
                  <div className="text-left">
                    <div className="font-bold text-sm">Visitor Mode</div>
                    <div className="text-xs text-gray-400">No login required</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 opacity-0 group-hover:opacity-100 transition-opacity" />
              </button>
            </div>
          </>
        ) : (
          /* Login / Register Form */
          <div className="w-full animate-in fade-in slide-in-from-bottom-4 duration-300">
            <div className="flex items-center justify-start w-full mb-4">
                <button onClick={handleBack} className="text-gray-400 hover:text-gray-600 flex items-center text-sm">
                    <ChevronLeft size={16} /> Back
                </button>
            </div>

            <h2 className="text-xl font-semibold text-gray-700 mb-6">
                {viewState === 'LOGIN' ? 'Welcome Back!' : 'Create Account'}
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
                <div className="relative">
                    <Mail className="absolute left-3 top-3 text-gray-400" size={18} />
                    <input 
                        type="text"
                        name="email"
                        placeholder="Account / Email"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="w-full pl-10 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none transition-all"
                    />
                </div>
                <div className="relative">
                    <Lock className="absolute left-3 top-3 text-gray-400" size={18} />
                    <input 
                        type="password"
                        name="password"
                        placeholder="Password"
                        value={formData.password}
                        onChange={handleInputChange}
                        className="w-full pl-10 p-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-indigo-400 outline-none transition-all"
                    />
                </div>

                {error && <p className="text-red-500 text-xs text-left">{error}</p>}

                <button 
                    type="submit"
                    className="w-full bg-indigo-600 text-white p-3 rounded-xl font-bold shadow-lg hover:bg-indigo-700 transition-all mt-2"
                >
                    {viewState === 'LOGIN' ? 'Sign In' : 'Sign Up'}
                </button>
            </form>

            <div className="mt-6 text-sm text-gray-500">
                {viewState === 'LOGIN' ? "Don't have an account? " : "Already have an account? "}
                <button 
                    type="button"
                    onClick={() => {
                        setViewState(viewState === 'LOGIN' ? 'REGISTER' : 'LOGIN');
                        setError('');
                    }}
                    className="text-indigo-600 font-bold hover:underline"
                >
                    {viewState === 'LOGIN' ? 'Sign Up' : 'Sign In'}
                </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthScreen;