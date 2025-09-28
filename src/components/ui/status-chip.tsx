import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const statusChipVariants = cva(
  'inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border transition-colors focus:outline-none focus:ring-2 focus:ring-[#E30B5C] focus:ring-offset-2 focus:ring-offset-background',
  {
    variants: {
      status: {
        'NOT_VIEWED': 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100',
        'OPENED': 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100',
        'COMPLETED': 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100',
        'FINALIZED': 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100',
        'PENDING': 'bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-100',
        'APPROVED': 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100',
        'REJECTED': 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100',
        'DRAFT': 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100',
      }
    },
    defaultVariants: {
      status: 'NOT_VIEWED'
    }
  }
);

export interface StatusChipProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof statusChipVariants> {
  status: 'NOT_VIEWED' | 'OPENED' | 'COMPLETED' | 'FINALIZED' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'DRAFT';
  children?: React.ReactNode;
}

const StatusChip = React.forwardRef<HTMLDivElement, StatusChipProps>(
  ({ className, status, children, ...props }, ref) => {
    const displayText = children || status.replace('_', ' ');
    
    return (
      <div
        className={cn(statusChipVariants({ status }), className)}
        ref={ref}
        role="status"
        aria-label={`Status: ${displayText}`}
        tabIndex={0}
        {...props}
      >
        {displayText}
      </div>
    );
  }
);

StatusChip.displayName = 'StatusChip';

export { StatusChip, statusChipVariants };