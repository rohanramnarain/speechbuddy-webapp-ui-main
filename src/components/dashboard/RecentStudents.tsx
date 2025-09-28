import { Clock, ExternalLink } from 'lucide-react';

interface Student {
  id: string;
  name: string;
  lastActivity: string;
  avatar?: string;
}

interface RecentStudentsProps {
  students: Student[];
  onOpenStudent: (studentId: string) => void;
}

export function RecentStudents({ students, onOpenStudent }: RecentStudentsProps) {
  if (students.length === 0) {
    return (
      <div className="card-elevated p-6">
        <h2 className="text-lg font-semibold text-foreground mb-4">Recent Students</h2>
        <div className="text-center py-8">
          <p className="text-muted-foreground text-sm">
            No recent student activity. Create a student profile to get started!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="card-elevated p-6">
      <h2 className="text-lg font-semibold text-foreground mb-4">Recent Students</h2>
      <div className="space-y-3">
        {students.map((student) => (
          <div
            key={student.id}
            className="flex items-center justify-between p-3 rounded-lg hover:bg-accent transition-colors duration-200 group cursor-pointer"
            onClick={() => onOpenStudent(student.id)}
          >
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary-light rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-primary">
                  {student.name.split(' ').map(n => n[0]).join('').toUpperCase()}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground group-hover:text-primary transition-colors duration-200">
                  {student.name}
                </p>
                <div className="flex items-center space-x-1 text-xs text-muted-foreground">
                  <Clock size={12} />
                  <span>{student.lastActivity}</span>
                </div>
              </div>
            </div>
            <ExternalLink size={16} className="text-muted-foreground group-hover:text-primary transition-colors duration-200" />
          </div>
        ))}
      </div>
    </div>
  );
}