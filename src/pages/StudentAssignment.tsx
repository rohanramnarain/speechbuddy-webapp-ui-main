import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { 
  ChevronDown, 
  ChevronRight, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  ArrowLeft,
  Clock,
  User,
  FileText,
  Volume2,
  Lock
} from 'lucide-react';
import { AudioRecorder } from '@/components/audio/AudioRecorder';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';

interface Assignment {
  id: string;
  title: string;
  student_id: string;
  question_set_id: string;
  status: 'NOT_VIEWED' | 'OPENED' | 'COMPLETED';
  created_at: string;
  opened_at?: string;
  completed_at?: string;
}

interface QuestionAnswer {
  id: string;
  question: string;
  answer: string;
  order_index: number;
}

interface QuestionResponse {
  id: string;
  question_id: string;
  audio_url?: string;
  transcript?: string;
  saved: boolean;
}

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  grade: string;
}

export default function StudentAssignment() {
  const { assignmentId } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [student, setStudent] = useState<Student | null>(null);
  const [questions, setQuestions] = useState<QuestionAnswer[]>([]);
  const [responses, setResponses] = useState<Map<string, QuestionResponse>>(new Map());
  const [openQuestions, setOpenQuestions] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (assignmentId) {
      loadAssignment();
    }
  }, [assignmentId]);

  useEffect(() => {
    // Mark assignment as opened when first viewed
    if (assignment && assignment.status === 'NOT_VIEWED') {
      markAsOpened();
    }
  }, [assignment]);

  const loadAssignment = async () => {
    if (!assignmentId) return;

    setLoading(true);
    try {
      // Load assignment
      const { data: assignmentData, error: assignmentError } = await supabase
        .from('assignments')
        .select('*')
        .eq('id', assignmentId)
        .single();

      if (assignmentError) throw assignmentError;
      
      const typedAssignment = {
        ...assignmentData,
        status: assignmentData.status as 'NOT_VIEWED' | 'OPENED' | 'COMPLETED'
      };
      setAssignment(typedAssignment);

      // Load student info
      const { data: studentData, error: studentError } = await supabase
        .from('students')
        .select('id, first_name, last_name, grade')
        .eq('id', assignmentData.student_id)
        .single();

      if (studentError) throw studentError;
      setStudent(studentData);

      // Load questions
      const { data: questionsData, error: questionsError } = await supabase
        .from('question_answers')
        .select('*')
        .eq('question_set_id', assignmentData.question_set_id)
        .order('order_index');

      if (questionsError) throw questionsError;
      setQuestions(questionsData || []);

      // Initialize responses map
      const responsesMap = new Map<string, QuestionResponse>();
      questionsData?.forEach(q => {
        responsesMap.set(q.id, {
          id: q.id,
          question_id: q.id,
          saved: false
        });
      });
      setResponses(responsesMap);

    } catch (error) {
      console.error('Error loading assignment:', error);
      toast({
        title: "Error loading assignment",
        description: "Could not load assignment details.",
        variant: "destructive"
      });
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  const markAsOpened = async () => {
    if (!assignment) return;
    
    try {
      const { error } = await supabase
        .from('assignments')
        .update({ 
          status: 'OPENED',
          opened_at: new Date().toISOString()
        })
        .eq('id', assignment.id);

      if (error) throw error;
      
      setAssignment(prev => prev ? {
        ...prev,
        status: 'OPENED',
        opened_at: new Date().toISOString()
      } : null);
    } catch (error) {
      console.error('Error marking assignment as opened:', error);
    }
  };

  const toggleQuestion = (questionId: string) => {
    setOpenQuestions(prev => {
      const newSet = new Set(prev);
      if (newSet.has(questionId)) {
        newSet.delete(questionId);
      } else {
        newSet.add(questionId);
      }
      return newSet;
    });
  };

  const handleAudioSaved = async (questionId: string, audioBlob: Blob, transcript?: string) => {
    // In a real implementation, you'd upload the audio to storage
    // For now, we'll simulate saving the response
    const audioUrl = URL.createObjectURL(audioBlob);
    
    setResponses(prev => {
      const newResponses = new Map(prev);
      newResponses.set(questionId, {
        id: questionId,
        question_id: questionId,
        audio_url: audioUrl,
        transcript: transcript || '',
        saved: true
      });
      return newResponses;
    });

    toast({
      title: "Response saved",
      description: "Your audio response has been saved successfully."
    });
  };

  const getProgress = () => {
    const completedResponses = Array.from(responses.values()).filter(r => r.saved).length;
    return questions.length > 0 ? (completedResponses / questions.length) * 100 : 0;
  };

  const canSubmitAssignment = () => {
    return Array.from(responses.values()).every(r => r.saved);
  };

  const handleSubmitAssignment = async () => {
    if (!canSubmitAssignment()) {
      toast({
        title: "Incomplete assignment",
        description: "Please complete all questions before submitting.",
        variant: "destructive"
      });
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase
        .from('assignments')
        .update({ 
          status: 'COMPLETED',
          completed_at: new Date().toISOString()
        })
        .eq('id', assignment?.id);

      if (error) throw error;

      toast({
        title: "Assignment submitted",
        description: "Your assignment has been submitted successfully!"
      });

      navigate('/dashboard');
    } catch (error) {
      toast({
        title: "Submission failed",
        description: "Could not submit assignment. Please try again.",
        variant: "destructive"
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="text-muted-foreground">Loading assignment...</p>
        </div>
      </div>
    );
  }

  if (!assignment || !student) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-foreground mb-2">Assignment Not Found</h2>
          <p className="text-muted-foreground mb-4">The requested assignment could not be found.</p>
          <Button onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const progress = getProgress();
  const completedCount = Array.from(responses.values()).filter(r => r.saved).length;

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-4xl mx-auto p-6">
        {/* Header */}
        <div className="mb-6">
          <Button 
            variant="ghost" 
            onClick={() => navigate('/dashboard')} 
            className="mb-4"
            tabIndex={0}
            aria-label="Go back to dashboard"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Dashboard
          </Button>

          <Card className="card-elevated">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-2xl">{assignment.title}</CardTitle>
                  <div className="flex items-center space-x-4 text-muted-foreground mt-2">
                    <div className="flex items-center space-x-2">
                      <User className="w-4 h-4" />
                      <span>{student.first_name} {student.last_name}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Clock className="w-4 h-4" />
                      <span>Started: {assignment.opened_at ? format(new Date(assignment.opened_at), 'MMM d, yyyy h:mm a') : 'Not started'}</span>
                    </div>
                  </div>
                </div>
                <Badge 
                  variant={assignment.status === 'COMPLETED' ? 'default' : 'secondary'}
                  className={assignment.status === 'COMPLETED' ? 'border-green-500 text-green-700' : ''}
                >
                  {assignment.status === 'NOT_VIEWED' ? 'Not Viewed' : 
                   assignment.status === 'OPENED' ? 'In Progress' : 'Completed'}
                </Badge>
              </div>
            </CardHeader>
          </Card>
        </div>

        {/* Progress */}
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="font-medium">Progress</span>
                <span>{completedCount} of {questions.length} questions completed</span>
              </div>
              <Progress 
                value={progress} 
                className="h-2"
                role="progressbar"
                aria-valuenow={progress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={`Assignment progress: ${completedCount} of ${questions.length} questions completed`}
              />
            </div>
          </CardContent>
        </Card>

        {/* Instructions */}
        <Alert className="mb-6">
          <Volume2 className="h-4 w-4" />
          <AlertDescription>
            <strong>Instructions:</strong> For each question, record your audio response. 
            The answer will be revealed only after you save your recording. 
            You can edit the transcript before saving.
          </AlertDescription>
        </Alert>

        {/* Questions */}
        <div className="space-y-4 mb-8">
          {questions.map((question, index) => {
            const response = responses.get(question.id);
            const isOpen = openQuestions.has(question.id);
            const hasResponse = response?.saved || false;

            return (
              <Card key={question.id} className="card-elevated">
                <Collapsible open={isOpen} onOpenChange={() => toggleQuestion(question.id)}>
                  <CollapsibleTrigger asChild>
                    <CardHeader className="cursor-pointer hover:bg-accent/50 transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 rounded-t-2xl">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-3">
                          {isOpen ? (
                            <ChevronDown className="w-5 h-5 text-muted-foreground" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-muted-foreground" />
                          )}
                          <div>
                            <CardTitle className="text-lg">Question {index + 1}</CardTitle>
                            <p className="text-muted-foreground mt-1">{question.question}</p>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          {hasResponse && (
                            <Badge variant="outline" className="border-green-500 text-green-700">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Completed
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                  </CollapsibleTrigger>
                  
                  <CollapsibleContent>
                    <CardContent className="space-y-6">
                      {/* Audio Recorder */}
                      <div>
                        <AudioRecorder
                          questionId={question.id}
                          onAudioSaved={(audioBlob, transcript) => 
                            handleAudioSaved(question.id, audioBlob, transcript)
                          }
                          existingAudio={response?.audio_url}
                          existingTranscript={response?.transcript}
                          disabled={assignment.status === 'COMPLETED'}
                        />
                      </div>

                      {/* Answer Section */}
                      <div className="border-t border-border pt-4">
                        {hasResponse ? (
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Eye className="w-4 h-4 text-green-600" />
                              <span className="font-medium text-green-600">Model Answer</span>
                            </div>
                            <div className="bg-success-light p-4 rounded-lg border border-green-200">
                              <p className="text-foreground">{question.answer}</p>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <Lock className="w-4 h-4 text-muted-foreground" />
                              <span className="font-medium text-muted-foreground">Answer Hidden</span>
                            </div>
                            <div className="bg-muted/30 p-4 rounded-lg border border-dashed border-muted-foreground/30">
                              <p className="text-muted-foreground text-center">
                                Complete your audio response to reveal the answer
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </CollapsibleContent>
                </Collapsible>
              </Card>
            );
          })}
        </div>

        {/* Submit Button */}
        {assignment.status !== 'COMPLETED' && (
          <Card className="card-elevated">
            <CardContent className="pt-6">
              <div className="text-center space-y-4">
                <h3 className="text-lg font-medium">Ready to Submit?</h3>
                <p className="text-muted-foreground">
                  Make sure you've completed all questions before submitting your assignment.
                </p>
                <Button
                  onClick={handleSubmitAssignment}
                  disabled={!canSubmitAssignment() || submitting}
                  className="btn-primary"
                  size="lg"
                >
                  {submitting ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground mr-2"></div>
                      Submitting...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 mr-2" />
                      Submit Assignment
                    </>
                  )}
                </Button>
                {!canSubmitAssignment() && (
                  <p className="text-sm text-muted-foreground">
                    Complete {questions.length - completedCount} more question{questions.length - completedCount !== 1 ? 's' : ''} to submit
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {assignment.status === 'COMPLETED' && (
          <Alert>
            <CheckCircle2 className="h-4 w-4" />
            <AlertDescription>
              <strong>Assignment Completed!</strong> You submitted this assignment on{' '}
              {assignment.completed_at && format(new Date(assignment.completed_at), 'MMM d, yyyy h:mm a')}.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}