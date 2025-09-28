import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Lock, CheckCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { AssignmentQuestions } from "./AssignmentQuestions";
import { NotesEditor } from "./NotesEditor";

interface Assignment {
  id: string;
  title: string;
  status: string;
  notes: string | null;
  notes_last_saved: string | null;
  is_finalized: boolean;
  question_set: {
    title: string;
    questions: Array<{
      id: string;
      question: string;
      answer: string;
      order_index: number;
    }>;
  };
  student: {
    first_name: string;
    last_name: string;
  };
}

interface NotesViewProps {
  assignment: Assignment;
  onBack: () => void;
  onAssignmentUpdate: (updatedAssignment: Assignment) => void;
}

export function NotesView({ assignment, onBack, onAssignmentUpdate }: NotesViewProps) {
  const [currentAssignment, setCurrentAssignment] = useState(assignment);
  const [isFinalizingAssignment, setIsFinalizingAssignment] = useState(false);
  const { toast } = useToast();

  const canFinalize = currentAssignment.status === 'COMPLETED' && !currentAssignment.is_finalized;

  const handleFinalizeAssignment = async () => {
    setIsFinalizingAssignment(true);
    try {
      const { error } = await supabase
        .from('assignments')
        .update({ is_finalized: true })
        .eq('id', currentAssignment.id);

      if (error) throw error;

      const updatedAssignment = { ...currentAssignment, is_finalized: true };
      setCurrentAssignment(updatedAssignment);
      onAssignmentUpdate(updatedAssignment);

      toast({
        title: "Assignment Finalized",
        description: "Assignment has been finalized for data tracking and insights.",
      });
    } catch (error) {
      console.error('Error finalizing assignment:', error);
      toast({
        title: "Error",
        description: "Failed to finalize assignment. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsFinalizingAssignment(false);
    }
  };

  const handleNotesUpdate = (notes: string, lastSaved: string) => {
    const updatedAssignment = {
      ...currentAssignment,
      notes,
      notes_last_saved: lastSaved
    };
    setCurrentAssignment(updatedAssignment);
    onAssignmentUpdate(updatedAssignment);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={onBack}>
            ← Back to Assignments
          </Button>
          <div>
            <h2 className="text-xl font-semibold">{currentAssignment.title}</h2>
            <p className="text-sm text-muted-foreground">
              {currentAssignment.student.first_name} {currentAssignment.student.last_name}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={currentAssignment.status === 'COMPLETED' ? 'default' : 'secondary'}>
            {currentAssignment.status}
          </Badge>
          {currentAssignment.is_finalized && (
            <Badge variant="secondary" className="flex items-center gap-1">
              <Lock className="h-3 w-3" />
              Finalized
            </Badge>
          )}
          {canFinalize && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button className="flex items-center gap-2">
                  <CheckCircle className="h-4 w-4" />
                  Finalize Assignment for Data Tracking and Insights
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Finalize Assignment</AlertDialogTitle>
                  <AlertDialogDescription>
                    You will no longer be able to edit this assignment's notes once finalized. 
                    This will enable data tracking and insights for this assignment. 
                    Are you sure you want to proceed?
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction 
                    onClick={handleFinalizeAssignment}
                    disabled={isFinalizingAssignment}
                  >
                    {isFinalizingAssignment ? "Finalizing..." : "Finalize Assignment"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>
      </div>

      {/* Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 h-[calc(100vh-12rem)]">
        {/* Left Panel - Questions & Responses */}
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Assignment Details</CardTitle>
          </CardHeader>
          <CardContent className="overflow-y-auto">
            <AssignmentQuestions 
              assignmentId={currentAssignment.id}
              questions={currentAssignment.question_set.questions}
            />
          </CardContent>
        </Card>

        {/* Right Panel - Notes Editor */}
        <NotesEditor
          assignmentId={currentAssignment.id}
          notes={currentAssignment.notes}
          notesLastSaved={currentAssignment.notes_last_saved}
          isFinalized={currentAssignment.is_finalized}
          onNotesUpdate={handleNotesUpdate}
        />
      </div>
    </div>
  );
}