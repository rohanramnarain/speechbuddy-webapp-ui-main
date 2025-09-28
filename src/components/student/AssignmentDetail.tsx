import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { 
  ExternalLink, 
  Lock, 
  Eye, 
  Save, 
  FileText, 
  User, 
  Calendar,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Assignment {
  id: string;
  title: string;
  student_id: string;
  question_set_id: string;
  created_by: string;
  status: 'NOT_VIEWED' | 'OPENED' | 'COMPLETED';
  notes?: string;
  is_finalized: boolean;
  created_at: string;
  updated_at: string;
  opened_at?: string;
  completed_at?: string;
}

interface QuestionSet {
  id: string;
  title: string;
  source_file_id?: string;
  difficulty: string;
  goal_emphasis?: string;
  pillar_emphasis?: string;
  background_summary?: string;
  created_at: string;
}

interface QuestionAnswer {
  id: string;
  question: string;
  answer: string;
  order_index: number;
}

interface SourceFile {
  id: string;
  title: string;
  source_url?: string;
}

interface AssignmentDetailProps {
  isOpen: boolean;
  onClose: () => void;
  assignment: Assignment | null;
  onAssignmentUpdate: () => void;
}

export function AssignmentDetail({ isOpen, onClose, assignment, onAssignmentUpdate }: AssignmentDetailProps) {
  const { toast } = useToast();
  const [questionSet, setQuestionSet] = useState<QuestionSet | null>(null);
  const [questions, setQuestions] = useState<QuestionAnswer[]>([]);
  const [sourceFile, setSourceFile] = useState<SourceFile | null>(null);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    if (isOpen && assignment) {
      loadAssignmentDetails();
      setNotes(assignment.notes || '');
    }
  }, [isOpen, assignment]);

  const loadAssignmentDetails = async () => {
    if (!assignment) return;
    
    setLoading(true);
    try {
      // Load question set
      const { data: questionSetData, error: qsError } = await supabase
        .from('question_sets')
        .select('*')
        .eq('id', assignment.question_set_id)
        .single();

      if (qsError) throw qsError;
      setQuestionSet(questionSetData);

      // Load questions
      const { data: questionsData, error: questionsError } = await supabase
        .from('question_answers')
        .select('*')
        .eq('question_set_id', assignment.question_set_id)
        .order('order_index');

      if (questionsError) throw questionsError;
      setQuestions(questionsData || []);

      // Load source file if exists
      if (questionSetData.source_file_id) {
        const { data: sourceFileData, error: sourceFileError } = await supabase
          .from('source_files')
          .select('id, title, source_url')
          .eq('id', questionSetData.source_file_id)
          .single();

        if (!sourceFileError && sourceFileData) {
          setSourceFile(sourceFileData);
        }
      }
    } catch (error) {
      console.error('Error loading assignment details:', error);
      toast({
        title: "Error loading assignment",
        description: "Could not load assignment details.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!assignment) return;

    setSavingNotes(true);
    try {
      const { error } = await supabase
        .from('assignments')
        .update({ notes })
        .eq('id', assignment.id);

      if (error) throw error;

      toast({
        title: "Notes saved",
        description: "Assignment notes have been saved successfully."
      });

      onAssignmentUpdate();
    } catch (error) {
      toast({
        title: "Error saving notes",
        description: "Could not save assignment notes.",
        variant: "destructive"
      });
    } finally {
      setSavingNotes(false);
    }
  };

  const handleFinalizeAssignment = async () => {
    if (!assignment || !notes.trim()) {
      toast({
        title: "Notes required",
        description: "Please add notes before finalizing the assignment.",
        variant: "destructive"
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('assignments')
        .update({ 
          is_finalized: true,
          notes: notes.trim()
        })
        .eq('id', assignment.id);

      if (error) throw error;

      toast({
        title: "Assignment finalized",
        description: "Assignment has been finalized. Notes & data tracking are now available."
      });

      onAssignmentUpdate();
      onClose();
    } catch (error) {
      toast({
        title: "Error finalizing assignment",
        description: "Could not finalize the assignment.",
        variant: "destructive"
      });
    }
  };

  const handlePreviewAsStudent = () => {
    if (assignment) {
      window.open(`/assignment/${assignment.id}`, '_blank');
    }
  };

  const getStatusBadge = (status: Assignment['status']) => {
    switch (status) {
      case 'NOT_VIEWED':
        return <Badge variant="secondary">Not Viewed</Badge>;
      case 'OPENED':
        return <Badge variant="outline" className="border-amber-500 text-amber-700">Opened</Badge>;
      case 'COMPLETED':
        return <Badge variant="outline" className="border-green-500 text-green-700">Completed</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  if (!assignment) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <span>{assignment.title}</span>
            {getStatusBadge(assignment.status)}
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header Information */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg">{questionSet?.title}</CardTitle>
                    {sourceFile && (
                      <div className="flex items-center space-x-2 text-sm text-muted-foreground">
                        <FileText className="w-4 h-4" />
                        <span>Source: {sourceFile.title}</span>
                        {sourceFile.source_url && (
                          <a
                            href={sourceFile.source_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline flex items-center space-x-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                            <span>View Source</span>
                          </a>
                        )}
                      </div>
                    )}
                  </div>
                  <Button variant="outline" onClick={handlePreviewAsStudent}>
                    <Eye className="w-4 h-4 mr-2" />
                    Preview as Student
                  </Button>
                </div>
              </CardHeader>
            </Card>

            {/* Question Set Summary */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2">
                    <span>Question Set ({questions.length} questions)</span>
                    {assignment.is_finalized && (
                      <Badge variant="outline" className="text-xs">
                        <Lock className="w-3 h-3 mr-1" />
                        Locked
                      </Badge>
                    )}
                  </CardTitle>
                  <div className="text-sm text-muted-foreground">
                    <div className="flex items-center space-x-4">
                      <span>Difficulty: <Badge variant="secondary">{questionSet?.difficulty}</Badge></span>
                      {questionSet?.goal_emphasis && (
                        <span>Goal: {questionSet.goal_emphasis}</span>
                      )}
                      {questionSet?.pillar_emphasis && (
                        <span>Pillar: {questionSet.pillar_emphasis}</span>
                      )}
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 max-h-60 overflow-y-auto">
                  {questions.map((qa, index) => (
                    <div key={qa.id} className="border-l-2 border-muted pl-4 py-2">
                      <p className="font-medium text-sm">Q{index + 1}: {qa.question}</p>
                      <p className="text-muted-foreground text-sm mt-1">A: {qa.answer}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Assignment Notes */}
            <Card>
              <CardHeader>
                <CardTitle>Assignment Notes</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="notes">Notes for this assignment</Label>
                  <Textarea
                    id="notes"
                    placeholder="Add notes about this assignment, student progress, observations, etc."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    disabled={assignment.is_finalized}
                    rows={4}
                    className="mt-1"
                  />
                </div>

                {assignment.is_finalized ? (
                  <Alert>
                    <CheckCircle2 className="h-4 w-4" />
                    <AlertDescription>
                      This assignment has been finalized. Notes and data tracking are locked.
                    </AlertDescription>
                  </Alert>
                ) : (
                  <div className="flex items-center justify-between">
                    <Button
                      onClick={handleSaveNotes}
                      disabled={savingNotes}
                      variant="outline"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {savingNotes ? 'Saving...' : 'Save Notes'}
                    </Button>

                    <Button
                      onClick={handleFinalizeAssignment}
                      disabled={!notes.trim() || savingNotes}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Finalize Notes & Data Tracking
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Assignment Metadata */}
            <Card>
              <CardHeader>
                <CardTitle>Assignment Timeline</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <div className="flex items-center space-x-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <span className="font-medium">Created:</span>
                    <span>{format(new Date(assignment.created_at), 'MMM d, yyyy')}</span>
                  </div>
                  {assignment.opened_at && (
                    <div className="flex items-center space-x-2">
                      <Eye className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium">Opened:</span>
                      <span>{format(new Date(assignment.opened_at), 'MMM d, yyyy')}</span>
                    </div>
                  )}
                  {assignment.completed_at && (
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-4 h-4 text-muted-foreground" />
                      <span className="font-medium">Completed:</span>
                      <span>{format(new Date(assignment.completed_at), 'MMM d, yyyy')}</span>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}