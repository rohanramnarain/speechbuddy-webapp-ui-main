import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Calendar, User, GraduationCap, Plus, FileText, BarChart3, Activity } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useNotifications } from "@/hooks/useNotifications";
import { format } from "date-fns";
import { CreateStudentWizard } from "@/components/student/CreateStudentWizard";
import { CreateAssignmentWizard } from "@/components/student/CreateAssignmentWizard";
import { AssignmentDetail } from "@/components/student/AssignmentDetail";
import { NotesView } from "@/components/notes/NotesView";
import { DataTrackingTable } from "@/components/tracking/DataTrackingTable";
import { InsightsOverview } from "@/components/insights/InsightsOverview";
import { ActivityTimeline } from "@/components/student/ActivityTimeline";
import { StatusChip } from "@/components/ui/status-chip";

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  grade: string;
  date_of_birth: string;
  created_at: string;
}

interface Assignment {
  id: string;
  title: string;
  student_id: string;
  question_set_id: string;
  created_by: string;
  status: 'NOT_VIEWED' | 'OPENED' | 'COMPLETED';
  notes: string | null;
  notes_last_saved: string | null;
  is_finalized: boolean;
  created_at: string;
  updated_at: string;
  opened_at?: string;
  completed_at?: string;
  question_set?: {
    title: string;
    questions: Array<{
      id: string;
      question: string;
      answer: string;
      order_index: number;
    }>;
  };
  student?: {
    first_name: string;
    last_name: string;
  };
}

export default function StudentProfile() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const notifications = useNotifications();
  
  const [student, setStudent] = useState<Student | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateAssignment, setShowCreateAssignment] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<Assignment | null>(null);
  const [notesView, setNotesView] = useState<Assignment | null>(null);

  useEffect(() => {
    if (id) {
      loadStudent();
      loadAssignments();
    }
  }, [id]);

  const loadStudent = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      toast({
        title: "Error",
        description: "Failed to load student",
        variant: "destructive",
      });
      navigate('/dashboard');
      return;
    }

    setStudent(data);
    setLoading(false);
  };

  const loadAssignments = async () => {
    const { data, error } = await supabase
      .from('assignments')
      .select(`
        *,
        question_set:question_sets(
          title, 
          difficulty,
          questions:question_answers(id, question, answer, order_index)
        ),
        student:students(first_name, last_name)
      `)
      .eq('student_id', id)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading assignments:', error);
      return;
    }

    const typedAssignments = (data || []).map(assignment => ({
      ...assignment,
      status: assignment.status as 'NOT_VIEWED' | 'OPENED' | 'COMPLETED'
    })) as Assignment[];

    setAssignments(typedAssignments);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h2 className="text-2xl font-bold mb-2">Student Not Found</h2>
          <Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
        </div>
      </div>
    );
  }

  if (selectedAssignment) {
    return (
      <AssignmentDetail 
        isOpen={true}
        onClose={() => setSelectedAssignment(null)}
        assignment={selectedAssignment}
        onAssignmentUpdate={() => {
          loadAssignments();
          setSelectedAssignment(null);
        }}
      />
    );
  }

  if (notesView && notesView.question_set && notesView.student) {
    const notesViewAssignment = notesView as any; // Type assertion to resolve conflicts
    return (
      <NotesView 
        assignment={notesViewAssignment}
        onBack={() => setNotesView(null)}
        onAssignmentUpdate={() => {
          loadAssignments();
        }}
      />
    );
  }

  const calculateAge = (dateOfBirth: string) => {
    const today = new Date();
    const birthDate = new Date(dateOfBirth);
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    
    return age;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/dashboard')}>
            ← Back to Dashboard
          </Button>
          <div className="space-y-1">
            <h1 className="text-2xl font-bold">
              {student.first_name} {student.last_name}
            </h1>
            <div className="flex items-center gap-4 text-sm text-muted-foreground">
              <div className="flex items-center gap-1">
                <User className="h-4 w-4" />
                Age {calculateAge(student.date_of_birth)}
              </div>
              <div className="flex items-center gap-1">
                <GraduationCap className="h-4 w-4" />
                {student.grade}
              </div>
              <div className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                Enrolled {format(new Date(student.created_at), "MMM d, yyyy")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="space-y-6">
        <CreateAssignmentWizard 
          isOpen={showCreateAssignment}
          onClose={() => setShowCreateAssignment(false)}
          onSuccess={(assignmentId) => {
            setShowCreateAssignment(false);
            loadAssignments();
            // Show success notification
            if (student) {
              notifications.notifyAssignmentCreated('New Assignment', `${student.first_name} ${student.last_name}`);
            }
          }}
          studentId={student.id}
          studentName={`${student.first_name} ${student.last_name}`}
        />

        <div className="w-full">
          <Tabs defaultValue="assignments" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="assignments" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Assignments
              </TabsTrigger>
              <TabsTrigger value="activity" className="flex items-center gap-2">
                <Activity className="h-4 w-4" />
                Activity
              </TabsTrigger>
              <TabsTrigger value="notes" className="flex items-center gap-2">
                <FileText className="h-4 w-4" />
                Notes
              </TabsTrigger>
              <TabsTrigger value="progress" className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Data Tracking
              </TabsTrigger>
              <TabsTrigger value="insights" className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4" />
                Insights
              </TabsTrigger>
            </TabsList>

            <TabsContent value="assignments" className="mt-6">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>Assignments</CardTitle>
                    <Button onClick={() => setShowCreateAssignment(true)}>
                      <Plus className="h-4 w-4 mr-2" />
                      Create Assignment
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {assignments.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">
                      No assignments yet. Create the first assignment to get started.
                    </p>
                  ) : (
                    <div className="grid gap-4">
                      {assignments.map((assignment) => (
                        <Card key={assignment.id} className="cursor-pointer hover:bg-muted/50 transition-colors">
                          <CardContent className="p-4" onClick={() => setSelectedAssignment(assignment)}>
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <h4 className="font-medium">{assignment.title}</h4>
                                <p className="text-sm text-muted-foreground">
                                  {assignment.question_set?.title} • Created {format(new Date(assignment.created_at), "MMM d, yyyy")}
                                </p>
                              </div>
                              <StatusChip status={assignment.status} />
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="activity" className="mt-6">
              <ActivityTimeline studentId={student.id} />
            </TabsContent>

            <TabsContent value="notes">
              <Card>
                <CardHeader>
                  <CardTitle>Session Notes</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {assignments.length === 0 ? (
                    <p className="text-muted-foreground">No assignments available for notes.</p>
                  ) : (
                    <div className="grid gap-3">
                      {assignments.filter(a => a.question_set && a.student).map((assignment) => (
                        <Card key={assignment.id} className="cursor-pointer hover:bg-muted/50 transition-colors">
                          <CardContent className="p-4" onClick={() => assignment.question_set && assignment.student && setNotesView(assignment)}>
                            <div className="flex items-center justify-between">
                              <div className="space-y-1">
                                <h4 className="font-medium">{assignment.title}</h4>
                                <p className="text-sm text-muted-foreground">
                                  {assignment.question_set?.title} • {format(new Date(assignment.created_at), "MMM d, yyyy")}
                                </p>
                              </div>
                               <div className="flex items-center gap-2">
                                 <StatusChip status={assignment.status} />
                                 {assignment.is_finalized && (
                                   <StatusChip status="FINALIZED" />
                                 )}
                                 {assignment.notes && (
                                   <Badge variant="secondary" className="text-xs">Has Notes</Badge>
                                 )}
                               </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="progress">
              <DataTrackingTable studentId={student.id} />
            </TabsContent>

            <TabsContent value="insights">
              <InsightsOverview studentId={student.id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}