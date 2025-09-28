import { Clock } from 'lucide-react';

type AssignmentStatus = 'NOT_VIEWED' | 'OPENED' | 'COMPLETED';

interface Assignment {
  id: string;
  title: string;
  studentName: string;
  status: AssignmentStatus;
  dueDate: string;
  submittedAt?: string;
}

interface RecentAssignmentsProps {
  assignments: Assignment[];
  onViewAssignment: (assignmentId: string) => void;
}

const getStatusChip = (status: AssignmentStatus) => {
  const baseClasses = "status-chip";
  
  switch (status) {
    case 'NOT_VIEWED':
      return `${baseClasses} status-not-viewed`;
    case 'OPENED':
      return `${baseClasses} status-opened`;
    case 'COMPLETED':
      return `${baseClasses} status-completed`;
    default:
      return `${baseClasses} status-not-viewed`;
  }
};

const getStatusText = (status: AssignmentStatus) => {
  switch (status) {
    case 'NOT_VIEWED':
      return 'Not Viewed';
    case 'OPENED':
      return 'Opened';
    case 'COMPLETED':
      return 'Completed';
    default:
      return 'Not Viewed';
  }
};

export function RecentAssignments({ assignments, onViewAssignment }: RecentAssignmentsProps) {
  if (assignments.length === 0) {
    return (
      <div className="card-elevated p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Recent Assignments</h2>
        <div className="text-center py-8">
          <p className="text-muted-foreground text-sm">
            No assignments yet. Create student profiles and start assigning activities!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card-elevated p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">Recent Assignments</h2>
      <div className="space-y-4">
        {assignments.map((assignment) => (
          <div
            key={assignment.id}
            className="border-l-4 border-primary-light pl-4 py-3 hover:bg-accent rounded-r-lg transition-colors duration-200 cursor-pointer group"
            onClick={() => onViewAssignment(assignment.id)}
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors duration-200">
                  {assignment.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Student: {assignment.studentName}
                </p>
                <div className="flex items-center space-x-1 text-xs text-muted-foreground mt-2">
                  <Clock size={12} />
                  <span>Due: {assignment.dueDate}</span>
                  {assignment.submittedAt && (
                    <span className="ml-2">• Submitted: {assignment.submittedAt}</span>
                  )}
                </div>
              </div>
              <div className="ml-4">
                <span className={getStatusChip(assignment.status)}>
                  {getStatusText(assignment.status)}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}