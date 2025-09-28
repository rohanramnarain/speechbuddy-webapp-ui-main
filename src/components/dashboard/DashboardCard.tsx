import { LucideIcon } from 'lucide-react';

interface DashboardCardProps {
  title: string;
  description: string;
  icon: LucideIcon;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
}

export function DashboardCard({ 
  title, 
  description, 
  icon: Icon, 
  onClick, 
  className = "",
  disabled = false
}: DashboardCardProps) {
  return (
    <button
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      className={`card-elevated p-6 text-left transition-all duration-200 hover:scale-[1.02] focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 group ${
        disabled ? 'opacity-60 cursor-not-allowed' : 'hover:scale-[1.02]'
      } ${className}`}
    >
      <div className="flex items-start space-x-4">
        <div className="flex-shrink-0">
          <div className={`w-12 h-12 bg-primary-light rounded-xl flex items-center justify-center transition-colors duration-200 ${
            disabled ? '' : 'group-hover:bg-primary group-hover:text-primary-foreground'
          }`}>
            <Icon size={24} className={`text-primary transition-colors duration-200 ${
              disabled ? '' : 'group-hover:text-primary-foreground'
            }`} />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className={`text-lg font-semibold text-foreground mb-2 transition-colors duration-200 ${
            disabled ? '' : 'group-hover:text-primary'
          }`}>
            {title}
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            {description}
          </p>
        </div>
      </div>
    </button>
  );
}