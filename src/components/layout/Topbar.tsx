import { useState } from 'react';
import { ChevronDown, LogOut } from 'lucide-react';
import { UserRole } from '@/types/auth';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';

interface TopbarProps {
  user: {
    name: string;
    email: string;
    role: UserRole;
  };
  currentPage: string;
  onNavigate: (page: string) => void;
  onSignOut: () => void;
}

const navigationItems = [
  { id: 'students', label: 'Students' },
  { id: 'insights', label: 'Insights' },
  { id: 'source-files', label: 'Source Files' },
];

export function Topbar({ user, currentPage, onNavigate, onSignOut }: TopbarProps) {
  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'default';
      case 'SLP':
        return 'secondary';
      case 'STUDENT':
        return 'outline';
      default:
        return 'secondary';
    }
  };

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 shadow-sm">
      {/* Logo */}
      <div className="flex items-center">
        <button
          onClick={() => onNavigate('home')}
          className="text-xl font-bold text-primary hover:text-primary-hover transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-ring rounded-lg px-2 py-1"
        >
          SpeechBuddy
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex items-center space-x-8">
        {navigationItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id)}
            className={`text-sm font-medium transition-colors duration-200 px-3 py-2 rounded-lg ${
              currentPage === item.id
                ? 'text-primary bg-primary-light'
                : 'text-foreground hover:text-primary hover:bg-accent'
            }`}
          >
            {item.label}
          </button>
        ))}
        
        {user.role === 'ADMIN' && (
          <button
            onClick={() => onNavigate('admin')}
            className={`text-sm font-medium transition-colors duration-200 px-3 py-2 rounded-lg ${
              currentPage === 'admin'
                ? 'text-primary bg-primary-light'
                : 'text-foreground hover:text-primary hover:bg-accent'
            }`}
          >
            Admin
          </button>
        )}
      </nav>

      {/* User Menu */}
      <DropdownMenu>
        <DropdownMenuTrigger className="flex items-center space-x-3 hover:bg-accent px-3 py-2 rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-ring">
          <div className="flex items-center space-x-2">
            <div className="text-right">
              <p className="text-sm font-medium text-foreground">{user.name}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
            <Badge variant={getRoleBadgeVariant(user.role)} className="text-xs">
              {user.role}
            </Badge>
          </div>
          <ChevronDown size={16} className="text-muted-foreground" />
        </DropdownMenuTrigger>
        
        <DropdownMenuContent align="end" className="w-56">
          <div className="px-2 py-1.5">
            <p className="text-sm font-medium">{user.name}</p>
            <p className="text-xs text-muted-foreground">{user.email}</p>
            <Badge variant={getRoleBadgeVariant(user.role)} className="text-xs mt-1">
              {user.role}
            </Badge>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={onSignOut} className="text-destructive focus:text-destructive">
            <LogOut className="mr-2 h-4 w-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}