import { useState } from 'react';
import { LoginForm } from '@/components/auth/LoginForm';
import { SignUpForm } from '@/components/auth/SignUpForm';
import { useAuth } from '@/hooks/useAuth';

export default function Login() {
  const [isSignUp, setIsSignUp] = useState(false);
  const { signIn, signUp } = useAuth();
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="card-elevated p-8 space-y-8">
          {/* Logo and Header */}
          <div className="text-center space-y-2">
            <h1 className="text-3xl font-bold text-primary">SpeechBuddy</h1>
            <p className="text-muted-foreground">
              Sign in to your speech therapy dashboard
            </p>
          </div>

          {/* Auth Forms */}
          {isSignUp ? (
            <SignUpForm 
              onSignUp={signUp} 
              onBackToLogin={() => setIsSignUp(false)} 
            />
          ) : (
            <LoginForm 
              onLogin={signIn} 
              onShowSignUp={() => setIsSignUp(true)} 
            />
          )}
        </div>

        {/* Footer */}
        <div className="text-center mt-6">
          <p className="text-xs text-muted-foreground">
            © 2025 SpeechBuddy. Professional speech therapy management.
          </p>
        </div>
      </div>
    </div>
  );
}