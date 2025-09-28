import { useState } from 'react';
import { DashboardCard } from '@/components/dashboard/DashboardCard';
import { RecentStudents } from '@/components/dashboard/RecentStudents';
import { RecentAssignments } from '@/components/dashboard/RecentAssignments';
import { CreateStudentWizard } from '@/components/student/CreateStudentWizard';
import { useAuth } from '@/hooks/useAuth';
import { UserPlus, Users, FileText, BarChart3 } from 'lucide-react';

interface DashboardProps {
  onNavigate: (page: string) => void;
}

// Mock data - in real app this would come from API/database
const mockStudents = [
  { id: '1', name: 'Emma Thompson', lastActivity: '2 hours ago' },
  { id: '2', name: 'James Wilson', lastActivity: '1 day ago' },
  { id: '3', name: 'Sofia Rodriguez', lastActivity: '3 days ago' },
];

const mockAssignments = [
  {
    id: '1',
    title: 'Articulation Practice - /r/ sounds',
    studentName: 'Emma Thompson',
    status: 'COMPLETED' as const,
    dueDate: 'Today',
    submittedAt: '1 hour ago',
  },
  {
    id: '2',
    title: 'Vocabulary Building Exercise',
    studentName: 'James Wilson',
    status: 'OPENED' as const,
    dueDate: 'Tomorrow',
  },
  {
    id: '3',
    title: 'Fluency Assessment',
    studentName: 'Sofia Rodriguez',
    status: 'NOT_VIEWED' as const,
    dueDate: 'Dec 30',
  },
];

export default function Dashboard({ onNavigate }: DashboardProps) {
  const [isCreateStudentOpen, setIsCreateStudentOpen] = useState(false);
  const { userRole } = useAuth();

  const handleCreateStudent = () => {
    if (userRole?.role === 'SLP' || userRole?.role === 'ADMIN') {
      setIsCreateStudentOpen(true);
    }
  };

  const handleStudentCreated = (studentId: string) => {
    setIsCreateStudentOpen(false);
    // Navigate to the student profile
    window.location.href = `/student/${studentId}`;
  };

  const handleOpenStudent = (studentId: string) => {
    // Navigate to student profile
    console.log('Opening student:', studentId);
    onNavigate('student-profile');
  };

  const handleViewAssignment = (assignmentId: string) => {
    // Navigate to assignment view
    console.log('Viewing assignment:', assignmentId);
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground">Welcome back!</h1>
          <p className="text-lg text-muted-foreground">
            Here's what's happening with your students today.
          </p>
        </div>

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <DashboardCard
            icon={UserPlus}
            title="Create Student Profile"
            description="Add a new student to your caseload"
            onClick={handleCreateStudent}
            disabled={userRole?.role === 'STUDENT'}
          />
          <DashboardCard
            icon={Users}
            title="View Students"
            description="Manage your current students"
            onClick={() => onNavigate('students')}
          />
          <DashboardCard
            icon={FileText}
            title="Source Files"
            description="Access therapy materials and resources"
            onClick={() => onNavigate('source-files')}
          />
          <DashboardCard
            icon={BarChart3}
            title="Insights"
            description="View progress reports and analytics"
            onClick={() => onNavigate('insights')}
          />
        </div>

        {/* Recent Activity Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RecentStudents 
            students={mockStudents}
            onOpenStudent={handleOpenStudent}
          />
          
          <RecentAssignments 
            assignments={mockAssignments}
            onViewAssignment={handleViewAssignment}
          />
        </div>
      </div>

      <CreateStudentWizard
        isOpen={isCreateStudentOpen}
        onClose={() => setIsCreateStudentOpen(false)}
        onSuccess={handleStudentCreated}
      />
    </div>
  );
}