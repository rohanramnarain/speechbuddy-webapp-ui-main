import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ChevronLeft, 
  ChevronRight, 
  FileText, 
  Type, 
  Copy, 
  Sparkles, 
  Eye, 
  Check,
  Search
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';

const assignmentSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(100, 'Title must be less than 100 characters'),
  sourceText: z.string().trim().min(1, 'Source text is required'),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED']),
  goalEmphasis: z.string().optional(),
  pillarEmphasis: z.string().optional(),
});

interface CreateAssignmentWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (assignmentId: string) => void;
  studentId: string;
  studentName: string;
}

interface SourceFile {
  id: string;
  title: string;
  content: string;
  source_url?: string;
  created_at: string;
  creator_name?: string;
}

interface QuestionSet {
  id: string;
  title: string;
  difficulty: string;
  goal_emphasis?: string;
  pillar_emphasis?: string;
  source_file_id?: string;
  questions: Array<{
    id: string;
    question: string;
    answer: string;
    order_index: number;
  }>;
}

export function CreateAssignmentWizard({ 
  isOpen, 
  onClose, 
  onSuccess, 
  studentId, 
  studentName 
}: CreateAssignmentWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [sourceFiles, setSourceFiles] = useState<SourceFile[]>([]);
  const [existingQuestionSets, setExistingQuestionSets] = useState<QuestionSet[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { profile } = useAuth();
  const { toast } = useToast();
  const notifications = useNotifications();

  const [formData, setFormData] = useState({
    title: `Assignment for ${studentName} - ${format(new Date(), 'MMM d, yyyy')}`,
    sourceType: 'existing' as 'existing' | 'new',
    selectedSourceFileId: '',
    sourceText: '',
    processingMode: 'reuse' as 'reuse' | 'generate',
    selectedQuestionSetId: '',
    difficulty: 'INTERMEDIATE' as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED',
    goalEmphasis: '',
    pillarEmphasis: '',
  });

  const [generatedQuestions, setGeneratedQuestions] = useState<Array<{
    question: string;
    answer: string;
  }>>([]);

  // Load data when dialog opens
  useEffect(() => {
    if (isOpen) {
      loadSourceFiles();
    }
  }, [isOpen]);

  const loadSourceFiles = async () => {
    try {
      // Load source files
      const { data: filesData, error: filesError } = await supabase
        .from('source_files')
        .select('*')
        .order('updated_at', { ascending: false });

      if (filesError) throw filesError;

      // Get creator names
      const filesWithCreators = await Promise.all(
        (filesData || []).map(async (file) => {
          const { data: profileData } = await supabase
            .from('profiles')
            .select('name')
            .eq('user_id', file.created_by)
            .single();

          return {
            ...file,
            creator_name: profileData?.name || 'Unknown',
          };
        })
      );

      setSourceFiles(filesWithCreators);
    } catch (error) {
      toast({
        title: "Error loading source files",
        description: "Could not load source files.",
        variant: "destructive",
      });
    }
  };

  const loadExistingQuestionSets = async (sourceFileId: string) => {
    try {
      const { data, error } = await supabase
        .from('question_sets')
        .select(`
          id,
          title,
          difficulty,
          goal_emphasis,
          pillar_emphasis,
          source_file_id,
          questions:question_answers(id, question, answer, order_index)
        `)
        .eq('source_file_id', sourceFileId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setExistingQuestionSets(data || []);
    } catch (error) {
      toast({
        title: "Error loading question sets",
        description: "Could not load existing question sets.",
        variant: "destructive",
      });
    }
  };

  const validateStep = (step: number) => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.title.trim()) newErrors.title = 'Title is required';
      if (formData.sourceType === 'existing' && !formData.selectedSourceFileId) {
        newErrors.selectedSourceFileId = 'Please select a source file';
      }
      if (formData.sourceType === 'new' && !formData.sourceText.trim()) {
        newErrors.sourceText = 'Source text is required';
      }
    } else if (step === 2) {
      if (formData.processingMode === 'reuse' && !formData.selectedQuestionSetId) {
        newErrors.selectedQuestionSetId = 'Please select a question set to reuse';
      }
      if (formData.processingMode === 'generate' && !formData.difficulty) {
        newErrors.difficulty = 'Please select difficulty level';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = async () => {
    if (!validateStep(currentStep)) return;

    if (currentStep === 1 && formData.sourceType === 'existing' && formData.selectedSourceFileId) {
      await loadExistingQuestionSets(formData.selectedSourceFileId);
    }

    if (currentStep === 2 && formData.processingMode === 'generate') {
      await generateQuestions();
    }

    setCurrentStep(prev => prev + 1);
  };

  const handleBack = () => {
    setCurrentStep(prev => prev - 1);
    setErrors({});
  };

  const generateQuestions = async () => {
    setIsLoading(true);
    try {
      const sourceText = formData.sourceType === 'existing' 
        ? sourceFiles.find(f => f.id === formData.selectedSourceFileId)?.content || ''
        : formData.sourceText;

      const { data, error } = await supabase.functions.invoke('generate_questions', {
        body: {
          sourceText,
          studentId,
          sourceFileId: formData.sourceType === 'existing' ? formData.selectedSourceFileId : null,
          difficulty: formData.difficulty,
          goalEmphasis: formData.goalEmphasis || undefined,
          pillarEmphasis: formData.pillarEmphasis || undefined,
        }
      });

      if (error) throw error;

      setGeneratedQuestions(data.questions || []);
    } catch (error) {
      toast({
        title: "Error generating questions",
        description: "Could not generate questions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async () => {
    setIsLoading(true);
    try {
      let questionSetId: string;

      if (formData.processingMode === 'reuse') {
        // Use existing question set
        questionSetId = formData.selectedQuestionSetId;
      } else {
        // Create new question set with generated questions
        const sourceText = formData.sourceType === 'existing' 
          ? sourceFiles.find(f => f.id === formData.selectedSourceFileId)?.content || ''
          : formData.sourceText;

        // First create the question set
        const { data: questionSetData, error: qsError } = await supabase
          .from('question_sets')
          .insert({
            title: `${formData.title} - Questions`,
            created_by: profile?.user_id || '',
            student_id: studentId,
            source_file_id: formData.sourceType === 'existing' ? formData.selectedSourceFileId : null,
            difficulty: formData.difficulty,
            goal_emphasis: formData.goalEmphasis || null,
            pillar_emphasis: formData.pillarEmphasis || null,
          })
          .select()
          .single();

        if (qsError) throw qsError;
        questionSetId = questionSetData.id;

        // Create source file if using new text
        if (formData.sourceType === 'new') {
          await supabase
            .from('source_files')
            .insert({
              title: `Source for ${formData.title}`,
              content: formData.sourceText,
              created_by: profile?.user_id || '',
            });
        }

        // Insert questions
        const questionsToInsert = generatedQuestions.map((q, index) => ({
          question_set_id: questionSetId,
          question: q.question,
          answer: q.answer,
          order_index: index,
        }));

        const { error: questionsError } = await supabase
          .from('question_answers')
          .insert(questionsToInsert);

        if (questionsError) throw questionsError;
      }

      // Create the assignment
      const { data: assignmentData, error: assignmentError } = await supabase
        .from('assignments')
        .insert({
          title: formData.title,
          student_id: studentId,
          question_set_id: questionSetId,
          created_by: profile?.user_id || '',
          status: 'NOT_VIEWED',
        })
        .select()
        .single();

      if (assignmentError) throw assignmentError;

      toast({
        title: "Assignment created successfully!",
        description: `Assignment "${formData.title}" has been created for ${studentName}.`,
      });

      // Show success notification
      notifications.notifyAssignmentCreated(formData.title, studentName);

      onSuccess(assignmentData.id);
    } catch (error) {
      toast({
        title: "Error creating assignment",
        description: "An unexpected error occurred. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleClose = () => {
    setCurrentStep(1);
    setFormData({
      title: `Assignment for ${studentName} - ${format(new Date(), 'MMM d, yyyy')}`,
      sourceType: 'existing',
      selectedSourceFileId: '',
      sourceText: '',
      processingMode: 'reuse',
      selectedQuestionSetId: '',
      difficulty: 'INTERMEDIATE',
      goalEmphasis: '',
      pillarEmphasis: '',
    });
    setGeneratedQuestions([]);
    setErrors({});
    onClose();
  };

  const filteredSourceFiles = sourceFiles.filter(file =>
    file.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    file.content.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedSourceFile = sourceFiles.find(f => f.id === formData.selectedSourceFileId);
  const selectedQuestionSet = existingQuestionSets.find(qs => qs.id === formData.selectedQuestionSetId);

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <FileText size={16} />
        </div>
        <h3 className="text-lg font-semibold">Source Material</h3>
      </div>

      <div className="space-y-2">
        <Label htmlFor="title">Assignment Title</Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
          placeholder="Enter assignment title"
          className={errors.title ? 'border-destructive' : ''}
        />
        {errors.title && (
          <p className="text-sm text-destructive">{errors.title}</p>
        )}
      </div>

      <Tabs value={formData.sourceType} onValueChange={(value) => 
        setFormData(prev => ({ ...prev, sourceType: value as 'existing' | 'new' }))
      }>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="existing" className="flex items-center space-x-2">
            <FileText className="w-4 h-4" />
            <span>Existing Source File</span>
          </TabsTrigger>
          <TabsTrigger value="new" className="flex items-center space-x-2">
            <Type className="w-4 h-4" />
            <span>New Text</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="existing" className="space-y-4">
          <div className="space-y-2">
            <Label>Search Source Files</Label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by title or content..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Select Source File</Label>
            <div className="max-h-64 overflow-y-auto space-y-2 border rounded-md p-2">
              {filteredSourceFiles.map((file) => (
                <Card 
                  key={file.id} 
                  className={`cursor-pointer transition-colors ${
                    formData.selectedSourceFileId === file.id ? 'ring-2 ring-primary' : ''
                  }`}
                  onClick={() => setFormData(prev => ({ ...prev, selectedSourceFileId: file.id }))}
                >
                  <CardContent className="p-3">
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{file.title}</h4>
                        <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                          {file.content.substring(0, 100)}...
                        </p>
                        <div className="flex items-center justify-between mt-2">
                          <span className="text-xs text-muted-foreground">
                            by {file.creator_name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {format(new Date(file.created_at), 'MMM d, yyyy')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
            {errors.selectedSourceFileId && (
              <p className="text-sm text-destructive">{errors.selectedSourceFileId}</p>
            )}
          </div>
        </TabsContent>

        <TabsContent value="new" className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="sourceText">Source Text</Label>
            <Textarea
              id="sourceText"
              value={formData.sourceText}
              onChange={(e) => setFormData(prev => ({ ...prev, sourceText: e.target.value }))}
              placeholder="Paste or type your source text here..."
              rows={8}
              className={errors.sourceText ? 'border-destructive' : ''}
            />
            {errors.sourceText && (
              <p className="text-sm text-destructive">{errors.sourceText}</p>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <Sparkles size={16} />
        </div>
        <h3 className="text-lg font-semibold">Processing Mode</h3>
      </div>

      <Tabs value={formData.processingMode} onValueChange={(value) => 
        setFormData(prev => ({ ...prev, processingMode: value as 'reuse' | 'generate' }))
      }>
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="reuse" className="flex items-center space-x-2">
            <Copy className="w-4 h-4" />
            <span>Same Assignment with Source File</span>
          </TabsTrigger>
          <TabsTrigger value="generate" className="flex items-center space-x-2">
            <Sparkles className="w-4 h-4" />
            <span>Generate Questions</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="reuse" className="space-y-4">
          {formData.sourceType === 'existing' && existingQuestionSets.length > 0 ? (
            <div className="space-y-2">
              <Label>Select Existing Question Set</Label>
              <div className="max-h-48 overflow-y-auto space-y-2 border rounded-md p-2">
                {existingQuestionSets.map((questionSet) => (
                  <Card 
                    key={questionSet.id}
                    className={`cursor-pointer transition-colors ${
                      formData.selectedQuestionSetId === questionSet.id ? 'ring-2 ring-primary' : ''
                    }`}
                    onClick={() => setFormData(prev => ({ ...prev, selectedQuestionSetId: questionSet.id }))}
                  >
                    <CardContent className="p-3">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-medium text-sm">{questionSet.title}</h4>
                          <div className="flex space-x-2 mt-1">
                            <Badge variant="outline" className="text-xs">
                              {questionSet.difficulty}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {questionSet.questions?.length || 0} questions
                            </span>
                          </div>
                          {(questionSet.goal_emphasis || questionSet.pillar_emphasis) && (
                            <div className="flex space-x-1 mt-2">
                              {questionSet.goal_emphasis && (
                                <Badge variant="secondary" className="text-xs">
                                  Goal: {questionSet.goal_emphasis}
                                </Badge>
                              )}
                              {questionSet.pillar_emphasis && (
                                <Badge variant="secondary" className="text-xs">
                                  Pillar: {questionSet.pillar_emphasis}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
              {errors.selectedQuestionSetId && (
                <p className="text-sm text-destructive">{errors.selectedQuestionSetId}</p>
              )}
            </div>
          ) : (
            <Card className="p-4">
              <p className="text-muted-foreground text-center">
                {formData.sourceType === 'new' 
                  ? 'No existing question sets available for new text. Please use "Generate Questions" mode.'
                  : 'No existing question sets found for this source file.'}
              </p>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="generate" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Difficulty Level</Label>
              <Select 
                value={formData.difficulty} 
                onValueChange={(value) => setFormData(prev => ({ 
                  ...prev, 
                  difficulty: value as 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' 
                }))}
              >
                <SelectTrigger className={errors.difficulty ? 'border-destructive' : ''}>
                  <SelectValue placeholder="Select difficulty" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="BEGINNER">Beginner</SelectItem>
                  <SelectItem value="INTERMEDIATE">Intermediate</SelectItem>
                  <SelectItem value="ADVANCED">Advanced</SelectItem>
                </SelectContent>
              </Select>
              {errors.difficulty && (
                <p className="text-sm text-destructive">{errors.difficulty}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label>Goal Emphasis (Optional)</Label>
              <Input
                value={formData.goalEmphasis}
                onChange={(e) => setFormData(prev => ({ ...prev, goalEmphasis: e.target.value }))}
                placeholder="e.g., Vocabulary, Comprehension"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Pillar Emphasis (Optional)</Label>
            <Input
              value={formData.pillarEmphasis}
              onChange={(e) => setFormData(prev => ({ ...prev, pillarEmphasis: e.target.value }))}
              placeholder="e.g., Reading, Speaking, Listening"
            />
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <Eye size={16} />
        </div>
        <h3 className="text-lg font-semibold">Review Assignment</h3>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Assignment Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label className="text-sm font-medium text-muted-foreground">Title</Label>
            <p className="text-base font-medium">{formData.title}</p>
          </div>

          <div>
            <Label className="text-sm font-medium text-muted-foreground">Student</Label>
            <p className="text-base">{studentName}</p>
          </div>

          <div>
            <Label className="text-sm font-medium text-muted-foreground">Source Material</Label>
            {formData.sourceType === 'existing' && selectedSourceFile ? (
              <div>
                <p className="text-base font-medium">{selectedSourceFile.title}</p>
                <p className="text-sm text-muted-foreground">
                  {selectedSourceFile.content.substring(0, 150)}...
                </p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                Custom text ({formData.sourceText.length} characters)
              </p>
            )}
          </div>

          <div>
            <Label className="text-sm font-medium text-muted-foreground">Processing Mode</Label>
            {formData.processingMode === 'reuse' && selectedQuestionSet ? (
              <div>
                <p className="text-base font-medium">Reusing: {selectedQuestionSet.title}</p>
                <div className="flex space-x-2 mt-1">
                  <Badge variant="outline">{selectedQuestionSet.difficulty}</Badge>
                  <span className="text-sm text-muted-foreground">
                    {selectedQuestionSet.questions?.length || 0} questions
                  </span>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-base font-medium">Generate New Questions</p>
                <div className="flex space-x-2 mt-1">
                  <Badge variant="outline">{formData.difficulty}</Badge>
                  {generatedQuestions.length > 0 && (
                    <span className="text-sm text-muted-foreground">
                      {generatedQuestions.length} questions generated
                    </span>
                  )}
                </div>
                {(formData.goalEmphasis || formData.pillarEmphasis) && (
                  <div className="flex space-x-1 mt-2">
                    {formData.goalEmphasis && (
                      <Badge variant="secondary" className="text-xs">
                        Goal: {formData.goalEmphasis}
                      </Badge>
                    )}
                    {formData.pillarEmphasis && (
                      <Badge variant="secondary" className="text-xs">
                        Pillar: {formData.pillarEmphasis}
                      </Badge>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Show preview of questions */}
          {formData.processingMode === 'generate' && generatedQuestions.length > 0 && (
            <div>
              <Label className="text-sm font-medium text-muted-foreground">Generated Questions Preview</Label>
              <div className="mt-2 space-y-2 max-h-48 overflow-y-auto border rounded-md p-3">
                {generatedQuestions.slice(0, 3).map((q, index) => (
                  <div key={index} className="pb-2 border-b border-muted last:border-b-0 last:pb-0">
                    <p className="text-sm font-medium">Q{index + 1}: {q.question}</p>
                    <p className="text-xs text-muted-foreground mt-1">A: {q.answer}</p>
                  </div>
                ))}
                {generatedQuestions.length > 3 && (
                  <p className="text-xs text-muted-foreground text-center">
                    ... and {generatedQuestions.length - 3} more questions
                  </p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );

  const renderStep4 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <Check size={16} />
        </div>
        <h3 className="text-lg font-semibold">Finalize Assignment</h3>
      </div>

      <Card className="border-green-200 bg-green-50">
        <CardContent className="p-6 text-center">
          <Check className="w-12 h-12 text-green-600 mx-auto mb-4" />
          <h4 className="text-lg font-semibold text-green-800 mb-2">
            Ready to Create Assignment
          </h4>
          <p className="text-green-700 mb-4">
            Click "Create Assignment" to finalize and save this assignment for {studentName}.
          </p>
          <div className="text-sm text-green-600">
            <p>• Assignment will be marked as "NOT_VIEWED"</p>
            <p>• Student can access it from their assignments page</p>
            <p>• You can track progress and add notes later</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[800px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span>Create Assignment</span>
            <span className="text-sm font-normal text-muted-foreground">
              Step {currentStep} of 4
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Progress Indicator */}
        <div className="flex items-center space-x-2 mb-6">
          {[1, 2, 3, 4].map((step) => (
            <div key={step} className="flex items-center">
              <div
                className={`w-3 h-3 rounded-full ${
                  step <= currentStep ? "bg-primary" : "bg-muted"
                }`}
              />
              {step < 4 && (
                <div
                  className={`w-8 h-0.5 mx-1 ${
                    step < currentStep ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>

        {/* Step Content */}
        <div className="min-h-[400px]">
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}
          {currentStep === 4 && renderStep4()}
        </div>

        {/* Navigation */}
        <div className="flex justify-between pt-6">
          <Button
            variant="outline"
            onClick={currentStep === 1 ? handleClose : handleBack}
            disabled={isLoading}
          >
            {currentStep === 1 ? (
              'Cancel'
            ) : (
              <>
                <ChevronLeft className="w-4 h-4 mr-2" />
                Back
              </>
            )}
          </Button>

          <Button
            onClick={currentStep === 4 ? handleSubmit : handleNext}
            disabled={isLoading}
            className="btn-primary"
          >
            {isLoading ? (
              'Processing...'
            ) : currentStep === 4 ? (
              'Create Assignment'
            ) : (
              <>
                Next
                <ChevronRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}