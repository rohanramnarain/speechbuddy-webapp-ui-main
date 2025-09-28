import { useState } from 'react';
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider, useAuth } from '@/hooks/useAuth';
import { Topbar } from '@/components/layout/Topbar';
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import StudentProfile from "./pages/StudentProfile";
import SourceFiles from "./pages/SourceFiles";
import StudentAssignment from "./pages/StudentAssignment";
import Admin from "./pages/Admin";

const queryClient = new QueryClient();

function AppContent() {
  const { user, profile, userRole, isLoading, signOut } = useAuth();
  const [currentPage, setCurrentPage] = useState('home');

  const handleNavigate = (page: string) => {
    if (page === 'home') {
      window.location.href = '/dashboard';
    } else {
      window.location.href = `/${page}`;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Topbar 
        user={{
          email: profile.email,
          name: profile.name,
          role: userRole?.role || 'STUDENT',
        }}
        currentPage={currentPage}
        onNavigate={handleNavigate}
        onSignOut={signOut}
      />
      
      <Routes>
        <Route path="/" element={<Dashboard onNavigate={handleNavigate} />} />
        <Route path="/dashboard" element={<Dashboard onNavigate={handleNavigate} />} />
        <Route path="/student/:studentId" element={<StudentProfile />} />
        <Route path="/students" element={
          <div className="p-6">
            <div className="card-elevated p-8 text-center">
              <h2 className="text-2xl font-bold text-foreground mb-4">Students</h2>
              <p className="text-muted-foreground">Student management coming soon!</p>
            </div>
          </div>
        } />
        <Route path="/insights" element={
          <div className="p-6">
            <div className="card-elevated p-8 text-center">
              <h2 className="text-2xl font-bold text-foreground mb-4">Insights</h2>
              <p className="text-muted-foreground">Analytics dashboard coming soon!</p>
            </div>
          </div>
        } />
        <Route path="/source-files" element={<SourceFiles />} />
        <Route path="/assignment/:assignmentId" element={<StudentAssignment />} />
        {userRole?.role === 'ADMIN' && (
          <Route path="/admin" element={<Admin />} />
        )}
      </Routes>
    </div>
  );
}

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </QueryClientProvider>
  );
};

export default App;
