import React, { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Sparkles, RefreshCw, Save, UserPlus, Edit2, Check, X, Info } from 'lucide-react';
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

interface Student {
  id: string;
  first_name: string;
  last_name: string;
  grade: string;
  date_of_birth: string;
}

interface SourceFile {
  id: string;
  title: string;
  content: string;
}

interface QuestionAnswer {
  question: string;
  answer: string;
}

interface QuestionGeneratorProps {
  isOpen: boolean;
  onClose: () => void;
  preselectedStudent?: Student;
  preselectedSourceFile?: SourceFile;
}

interface BackgroundInfo {
  diagnosis?: string;
  iep_goals?: string;
  current_goals?: string;
  target_sounds?: string;
  baseline_data?: string;
}

export function QuestionGenerator({ isOpen, onClose, preselectedStudent, preselectedSourceFile }: QuestionGeneratorProps) {
  const { toast } = useToast();
  const [students, setStudents] = useState<Student[]>([]);
  const [sourceFiles, setSourceFiles] = useState<SourceFile[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(preselectedStudent || null);
  const [selectedSourceFile, setSelectedSourceFile] = useState<SourceFile | null>(preselectedSourceFile || null);
  const [rawText, setRawText] = useState('');
  const [useRawText, setUseRawText] = useState(false);
  const [numQuestions, setNumQuestions] = useState([10]);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [goalEmphasis, setGoalEmphasis] = useState('');
  const [pillarEmphasis, setPillarEmphasis] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [questions, setQuestions] = useState<QuestionAnswer[]>([]);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editingQuestion, setEditingQuestion] = useState('');
  const [editingAnswer, setEditingAnswer] = useState('');
  const [backgroundInfo, setBackgroundInfo] = useState<BackgroundInfo>({});

  useEffect(() => {
    if (isOpen) {
      loadStudents();
      loadSourceFiles();
      if (preselectedStudent) {
        loadStudentBackground(preselectedStudent.id);
      }
    }
  }, [isOpen, preselectedStudent]);

  useEffect(() => {
    if (selectedStudent) {
      loadStudentBackground(selectedStudent.id);
    }
  }, [selectedStudent]);

  const loadStudents = async () => {
    const { data, error } = await supabase
      .from('students')
      .select('*')
      .order('first_name');
    
    if (data && !error) {
      setStudents(data);
    }
  };

  const loadSourceFiles = async () => {
    const { data, error } = await supabase
      .from('source_files')
      .select('id, title, content')
      .order('title');
    
    if (data && !error) {
      setSourceFiles(data);
    }
  };

  const loadStudentBackground = async (studentId: string) => {
    // This would load from a student_background table or similar
    // For now, we'll use placeholder logic
    setBackgroundInfo({
      diagnosis: 'Articulation Disorder',
      iep_goals: 'Improve /r/ sound production',
      current_goals: 'Sentence-level /r/ accuracy',
      target_sounds: '/r/, /l/',
      baseline_data: '65% accuracy at word level'
    });
  };

  const generateBackgroundSummary = () => {
    if (!selectedStudent) return '';
    
    const dobParts = selectedStudent.date_of_birth.split('-');
    const dobFormatted = `${dobParts[1]}/${dobParts[0].slice(-2)}`;
    
    const parts = [];
    parts.push(`Grade: ${selectedStudent.grade}`);
    parts.push(`DOB: ${dobFormatted}`);
    if (backgroundInfo.diagnosis) parts.push(`Diagnosis: ${backgroundInfo.diagnosis}`);
    if (backgroundInfo.iep_goals) parts.push(`IEP Goal: ${backgroundInfo.iep_goals}`);
    
    return parts.join(', ');
  };

  const handleGenerate = async () => {
    if (!selectedStudent || (!selectedSourceFile && !rawText.trim())) {
      toast({
        title: "Missing Information",
        description: "Please select a student and either a source file or enter raw text.",
        variant: "destructive"
      });
      return;
    }

    setIsGenerating(true);
    
    try {
      const { data, error } = await supabase.functions.invoke('generate_questions', {
        body: {
          studentId: selectedStudent.id,
          sourceFileId: useRawText ? null : selectedSourceFile?.id,
          rawText: useRawText ? rawText : null,
          numQuestions: numQuestions[0],
          difficulty,
          goal: goalEmphasis || undefined,
          pillar: pillarEmphasis || undefined,
          backgroundSummary: generateBackgroundSummary()
        }
      });

      if (error) {
        throw error;
      }

      setQuestions(data.items || []);
      toast({
        title: "Questions Generated",
        description: `Successfully generated ${data.items?.length || 0} questions.`,
      });
    } catch (error: any) {
      console.error('Error generating questions:', error);
      toast({
        title: "Generation Failed",
        description: error.message || "Failed to generate questions. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRegenerateItem = async (index: number) => {
    if (!selectedStudent) return;

    try {
      const { data, error } = await supabase.functions.invoke('generate_questions', {
        body: {
          studentId: selectedStudent.id,
          sourceFileId: useRawText ? null : selectedSourceFile?.id,
          rawText: useRawText ? rawText : null,
          numQuestions: 1,
          difficulty,
          goal: goalEmphasis || undefined,
          pillar: pillarEmphasis || undefined,
          backgroundSummary: generateBackgroundSummary()
        }
      });

      if (error) throw error;

      if (data.items && data.items.length > 0) {
        const newQuestions = [...questions];
        newQuestions[index] = data.items[0];
        setQuestions(newQuestions);
        
        toast({
          title: "Item Regenerated",
          description: "Successfully regenerated the question.",
        });
      }
    } catch (error: any) {
      toast({
        title: "Regeneration Failed",
        description: error.message || "Failed to regenerate item.",
        variant: "destructive"
      });
    }
  };

  const startEditing = (index: number) => {
    setEditingIndex(index);
    setEditingQuestion(questions[index].question);
    setEditingAnswer(questions[index].answer);
  };

  const saveEdit = () => {
    if (editingIndex !== null) {
      const newQuestions = [...questions];
      newQuestions[editingIndex] = {
        question: editingQuestion,
        answer: editingAnswer
      };
      setQuestions(newQuestions);
      setEditingIndex(null);
    }
  };

  const cancelEdit = () => {
    setEditingIndex(null);
    setEditingQuestion('');
    setEditingAnswer('');
  };

  const handleSaveQuestionSet = async () => {
    if (!selectedStudent || questions.length === 0) {
      toast({
        title: "Cannot save question set",
        description: "Please generate questions before saving.",
        variant: "destructive"
      });
      return;
    }

    try {
      // Create question set
      const { data: questionSetData, error: qsError } = await supabase
        .from('question_sets')
        .insert({
          title: `Questions for ${selectedStudent.first_name} ${selectedStudent.last_name} - ${format(new Date(), 'MMM d, yyyy')}`,
          created_by: (await supabase.auth.getUser()).data.user?.id,
          student_id: selectedStudent.id,
          source_file_id: useRawText ? null : selectedSourceFile?.id,
          difficulty,
          goal_emphasis: goalEmphasis || null,
          pillar_emphasis: pillarEmphasis || null,
          background_summary: generateBackgroundSummary()
        })
        .select()
        .single();

      if (qsError) throw qsError;

      // Create question answers
      const questionAnswers = questions.map((qa, index) => ({
        question_set_id: questionSetData.id,
        question: qa.question,
        answer: qa.answer,
        order_index: index
      }));

      const { error: qaError } = await supabase
        .from('question_answers')
        .insert(questionAnswers);

      if (qaError) throw qaError;

      toast({
        title: "Question Set Saved",
        description: `Successfully saved question set with ${questions.length} questions.`,
      });
    } catch (error: any) {
      console.error('Error saving question set:', error);
      toast({
        title: "Error saving question set",
        description: error.message || "Failed to save question set.",
        variant: "destructive"
      });
    }
  };

  const handleAssignToStudent = async () => {
    if (!selectedStudent || questions.length === 0) {
      toast({
        title: "Cannot create assignment",
        description: "Please generate questions before creating an assignment.",
        variant: "destructive"
      });
      return;
    }

    try {
      // First save the question set
      const { data: questionSetData, error: qsError } = await supabase
        .from('question_sets')
        .insert({
          title: `Questions for ${selectedStudent.first_name} ${selectedStudent.last_name} - ${format(new Date(), 'MMM d, yyyy')}`,
          created_by: (await supabase.auth.getUser()).data.user?.id,
          student_id: selectedStudent.id,
          source_file_id: useRawText ? null : selectedSourceFile?.id,
          difficulty,
          goal_emphasis: goalEmphasis || null,
          pillar_emphasis: pillarEmphasis || null,
          background_summary: generateBackgroundSummary()
        })
        .select()
        .single();

      if (qsError) throw qsError;

      // Create question answers
      const questionAnswers = questions.map((qa, index) => ({
        question_set_id: questionSetData.id,
        question: qa.question,
        answer: qa.answer,
        order_index: index
      }));

      const { error: qaError } = await supabase
        .from('question_answers')
        .insert(questionAnswers);

      if (qaError) throw qaError;

      // Create assignment
      const { error: assignmentError } = await supabase
        .from('assignments')
        .insert({
          title: questionSetData.title,
          student_id: selectedStudent.id,
          question_set_id: questionSetData.id,
          created_by: (await supabase.auth.getUser()).data.user?.id
        });

      if (assignmentError) throw assignmentError;

      toast({
        title: "Assignment Created",
        description: `Successfully created assignment for ${selectedStudent.first_name} ${selectedStudent.last_name}.`,
      });

      onClose();
    } catch (error: any) {
      console.error('Error creating assignment:', error);
      toast({
        title: "Error creating assignment",
        description: error.message || "Failed to create assignment.",
        variant: "destructive"
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5" />
            Question Generator
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Student Selection */}
          <div className="space-y-2">
            <Label>Student</Label>
            <Select
              value={selectedStudent?.id || ''}
              onValueChange={(value) => {
                const student = students.find(s => s.id === value);
                setSelectedStudent(student || null);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a student" />
              </SelectTrigger>
              <SelectContent>
                {students.map((student) => (
                  <SelectItem key={student.id} value={student.id}>
                    {student.first_name} {student.last_name} (Grade {student.grade})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Context Preview */}
          {selectedStudent && (
            <Alert>
              <Info className="h-4 w-4" />
              <AlertDescription>
                <strong>Auto Context:</strong> {generateBackgroundSummary()}
              </AlertDescription>
            </Alert>
          )}

          {/* Source Selection */}
          <div className="space-y-4">
            <Label>Source Material</Label>
            <div className="flex items-center space-x-4">
              <Button
                variant={!useRawText ? "default" : "outline"}
                size="sm"
                onClick={() => setUseRawText(false)}
              >
                Select File
              </Button>
              <Button
                variant={useRawText ? "default" : "outline"}
                size="sm"
                onClick={() => setUseRawText(true)}
              >
                Paste Text
              </Button>
            </div>

            {!useRawText ? (
              <Select
                value={selectedSourceFile?.id || ''}
                onValueChange={(value) => {
                  const file = sourceFiles.find(f => f.id === value);
                  setSelectedSourceFile(file || null);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a source file" />
                </SelectTrigger>
                <SelectContent>
                  {sourceFiles.map((file) => (
                    <SelectItem key={file.id} value={file.id}>
                      {file.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : (
              <Textarea
                placeholder="Paste your text here..."
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                rows={4}
              />
            )}
          </div>

          {/* Controls */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label>Number of Questions: {numQuestions[0]}</Label>
              <Slider
                value={numQuestions}
                onValueChange={setNumQuestions}
                min={1}
                max={20}
                step={1}
                className="w-full"
              />
            </div>

            <div className="space-y-2">
              <Label>Difficulty</Label>
              <Select value={difficulty} onValueChange={(value: any) => setDifficulty(value)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="easy">Easy</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="hard">Hard</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Goal Emphasis (optional)</Label>
              <Input
                placeholder="e.g., Articulation, Fluency"
                value={goalEmphasis}
                onChange={(e) => setGoalEmphasis(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label>Pillar Emphasis (optional)</Label>
              <Input
                placeholder="e.g., Comprehension, Vocabulary"
                value={pillarEmphasis}
                onChange={(e) => setPillarEmphasis(e.target.value)}
              />
            </div>
          </div>

          {/* Generate Button */}
          <Button
            onClick={handleGenerate}
            disabled={isGenerating || !selectedStudent || (!selectedSourceFile && !rawText.trim())}
            className="w-full"
            size="lg"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Generating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 mr-2" />
                Generate Questions
              </>
            )}
          </Button>

          {/* Generated Questions */}
          {questions.length > 0 && (
            <div className="space-y-4">
              <Separator />
              <h3 className="text-lg font-semibold">Generated Questions</h3>
              
              <div className="space-y-3">
                {questions.map((qa, index) => (
                  <Card key={index}>
                    <CardContent className="pt-4">
                      {editingIndex === index ? (
                        <div className="space-y-3">
                          <div>
                            <Label>Question</Label>
                            <Textarea
                              value={editingQuestion}
                              onChange={(e) => setEditingQuestion(e.target.value)}
                              rows={2}
                            />
                          </div>
                          <div>
                            <Label>Answer</Label>
                            <Textarea
                              value={editingAnswer}
                              onChange={(e) => setEditingAnswer(e.target.value)}
                              rows={2}
                            />
                          </div>
                          <div className="flex gap-2">
                            <Button size="sm" onClick={saveEdit}>
                              <Check className="w-4 h-4 mr-1" />
                              Save
                            </Button>
                            <Button size="sm" variant="outline" onClick={cancelEdit}>
                              <X className="w-4 h-4 mr-1" />
                              Cancel
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <p className="font-medium">Q{index + 1}: {qa.question}</p>
                              <p className="text-muted-foreground mt-1">A: {qa.answer}</p>
                            </div>
                            <div className="flex gap-1 ml-4">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => startEditing(index)}
                              >
                                <Edit2 className="w-4 h-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleRegenerateItem(index)}
                              >
                                <RefreshCw className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Footer Actions */}
              <div className="flex gap-3 pt-4">
                <Button onClick={handleSaveQuestionSet} variant="outline">
                  <Save className="w-4 h-4 mr-2" />
                  Save Question Set
                </Button>
                <Button onClick={handleAssignToStudent}>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Assign to Student
                </Button>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}