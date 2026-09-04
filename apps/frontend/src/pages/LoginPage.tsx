// apps/frontend/src/pages/LoginPage.tsx
import React, { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';
import { useToast } from '../context/ToastContext.js';
import { Button } from '../components/common/Button.js';
import { ShieldCheck, Zap, Clock, Sparkles } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { user, loginWithGoogle, loginWithDemo, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const toast = useToast();

  useEffect(() => {
    if (user) {
      navigate('/scheduled', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const errorParam = searchParams.get('error');
    if (errorParam) {
      if (errorParam === 'GOOGLE_OAUTH_NOT_CONFIGURED') {
        toast.info('Google Cloud OAuth credentials not configured in .env. You can use the instant Demo Login.');
      } else {
        toast.error(`Authentication error: ${errorParam}`);
      }
    }
  }, [searchParams, toast]);

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col justify-center items-center p-4">
      {/* Login Card */}
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-gray-200/50 border border-gray-100 p-8 space-y-6">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-xl bg-brand-600 mx-auto flex items-center justify-center text-white font-bold text-2xl shadow-md shadow-brand-500/20">
            O
          </div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            Outbox Email Scheduler
          </h1>
          <p className="text-xs text-gray-500 max-w-xs mx-auto">
            Distributed email job scheduling platform powered by BullMQ, Redis, and Ethereal SMTP.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          {/* Real Google OAuth 2.0 Button */}
          <button
            onClick={loginWithGoogle}
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 bg-white border border-gray-300 hover:bg-gray-50 rounded-xl text-sm font-semibold text-gray-700 shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-gray-300 disabled:opacity-50"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>

          {/* Quick Demo Sign-in for Interview Evaluation */}
          <Button
            onClick={loginWithDemo}
            isLoading={isLoading}
            variant="secondary"
            className="w-full text-xs font-semibold py-2.5 rounded-xl border border-gray-200"
            leftIcon={<Sparkles className="w-3.5 h-3.5 text-brand-600" />}
          >
            Quick Demo Login (Oliver Brown)
          </Button>
        </div>

        {/* Feature Highlights */}
        <div className="pt-4 border-t border-gray-100 grid grid-cols-3 gap-2 text-center">
          <div className="p-2">
            <Clock className="w-4 h-4 mx-auto text-brand-600 mb-1" />
            <span className="text-[10px] font-medium text-gray-500 block">BullMQ Delayed</span>
          </div>
          <div className="p-2">
            <Zap className="w-4 h-4 mx-auto text-brand-600 mb-1" />
            <span className="text-[10px] font-medium text-gray-500 block">Atomic Limits</span>
          </div>
          <div className="p-2">
            <ShieldCheck className="w-4 h-4 mx-auto text-brand-600 mb-1" />
            <span className="text-[10px] font-medium text-gray-500 block">Postgres Source</span>
          </div>
        </div>
      </div>
    </div>
  );
};
