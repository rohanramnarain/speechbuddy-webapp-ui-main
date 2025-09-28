import { useState } from 'react';
import { format } from 'date-fns';
import { Calendar, CalendarIcon, ChevronLeft, ChevronRight, User, Users, Check } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import { z } from 'zod';

const studentSchema = z.object({
  firstName: z.string().trim().min(1, 'First name is required').max(50, 'First name must be less than 50 characters'),
  lastName: z.string().trim().min(1, 'Last name is required').max(50, 'Last name must be less than 50 characters'),
  dateOfBirth: z.date(),
  grade: z.string().min(1, 'Grade is required'),
  assignedSlpId: z.string().min(1, 'SLP assignment is required'),
});

interface CreateStudentWizardProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (studentId: string) => void;
}

interface SLP {
  user_id: string;
  name: string;
  email: string;
}

const grades = [
  'Pre-K', 'Kindergarten', '1st Grade', '2nd Grade', '3rd Grade', '4th Grade', 
  '5th Grade', '6th Grade', '7th Grade', '8th Grade', '9th Grade', '10th Grade', 
  '11th Grade', '12th Grade'
];

export function CreateStudentWizard({ isOpen, onClose, onSuccess }: CreateStudentWizardProps) {
  const [currentStep, setCurrentStep] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [availableSlps, setAvailableSlps] = useState<SLP[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { profile, userRole } = useAuth();
  const { toast } = useToast();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: undefined as Date | undefined,
    grade: '',
    assignedSlpId: profile?.user_id || '',
  });

  // Load available SLPs when dialog opens
  const loadSlps = async () => {
    // First get all SLP user IDs
    const { data: slpRoles, error: rolesError } = await supabase
      .from('user_roles')
      .select('user_id')
      .eq('role', 'SLP');

    if (rolesError || !slpRoles) {
      return;
    }

    const slpUserIds = slpRoles.map(role => role.user_id);

    // Then get profile data for those users
    const { data: profiles, error: profilesError } = await supabase
      .from('profiles')
      .select('user_id, name, email')
      .in('user_id', slpUserIds);

    if (profilesError) {
      return;
    }

    setAvailableSlps(profiles || []);
    
    // Preselect current user if they're an SLP
    if (userRole?.role === 'SLP' && profile?.user_id) {
      setFormData(prev => ({ ...prev, assignedSlpId: profile.user_id }));
    }
  };

  const validateStep = (step: number) => {
    const newErrors: Record<string, string> = {};

    if (step === 1) {
      if (!formData.firstName.trim()) newErrors.firstName = 'First name is required';
      if (!formData.lastName.trim()) newErrors.lastName = 'Last name is required';
      if (!formData.dateOfBirth) newErrors.dateOfBirth = 'Date of birth is required';
      if (!formData.grade) newErrors.grade = 'Grade is required';
    } else if (step === 2) {
      if (!formData.assignedSlpId) newErrors.assignedSlpId = 'SLP assignment is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      if (currentStep === 1) {
        loadSlps();
      }
      setCurrentStep(prev => prev + 1);
    }
  };

  const handleBack = () => {
    setCurrentStep(prev => prev - 1);
    setErrors({});
  };

  const handleSubmit = async () => {
    if (!validateStep(2)) return;

    try {
      studentSchema.parse(formData);
    } catch (error) {
      if (error instanceof z.ZodError) {
        const newErrors: Record<string, string> = {};
        error.issues.forEach((issue) => {
          if (issue.path[0]) {
            newErrors[issue.path[0] as string] = issue.message;
          }
        });
        setErrors(newErrors);
        return;
      }
    }

    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('students')
        .insert({
          first_name: formData.firstName.trim(),
          last_name: formData.lastName.trim(),
          date_of_birth: formData.dateOfBirth!.toISOString().split('T')[0],
          grade: formData.grade,
          assigned_slp_id: formData.assignedSlpId,
          created_by: profile?.user_id || '',
        })
        .select()
        .single();

      if (error) {
        toast({
          title: "Error creating student",
          description: error.message,
          variant: "destructive",
        });
        return;
      }

      toast({
        title: "Student created successfully!",
        description: `${formData.firstName} ${formData.lastName} has been added to your students.`,
      });

      onSuccess(data.id);
    } catch (error) {
      toast({
        title: "Error creating student",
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
      firstName: '',
      lastName: '',
      dateOfBirth: undefined,
      grade: '',
      assignedSlpId: profile?.user_id || '',
    });
    setErrors({});
    onClose();
  };

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <User size={16} />
        </div>
        <h3 className="text-lg font-semibold">Student Information</h3>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName">First Name</Label>
          <Input
            id="firstName"
            value={formData.firstName}
            onChange={(e) => setFormData(prev => ({ ...prev, firstName: e.target.value }))}
            placeholder="Enter first name"
            className={errors.firstName ? 'border-destructive' : ''}
          />
          {errors.firstName && (
            <p className="text-sm text-destructive">{errors.firstName}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">Last Name</Label>
          <Input
            id="lastName"
            value={formData.lastName}
            onChange={(e) => setFormData(prev => ({ ...prev, lastName: e.target.value }))}
            placeholder="Enter last name"
            className={errors.lastName ? 'border-destructive' : ''}
          />
          {errors.lastName && (
            <p className="text-sm text-destructive">{errors.lastName}</p>
          )}
        </div>
      </div>

      <div className="space-y-2">
        <Label>Date of Birth</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-full justify-start text-left font-normal",
                !formData.dateOfBirth && "text-muted-foreground",
                errors.dateOfBirth && "border-destructive"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {formData.dateOfBirth ? (
                format(formData.dateOfBirth, "MM/dd/yyyy")
              ) : (
                <span>Select date of birth</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <CalendarComponent
              mode="single"
              selected={formData.dateOfBirth}
              onSelect={(date) => setFormData(prev => ({ ...prev, dateOfBirth: date }))}
              disabled={(date) => date > new Date() || date < new Date("1900-01-01")}
              initialFocus
              className="p-3 pointer-events-auto"
            />
          </PopoverContent>
        </Popover>
        {errors.dateOfBirth && (
          <p className="text-sm text-destructive">{errors.dateOfBirth}</p>
        )}
      </div>

      <div className="space-y-2">
        <Label>Grade</Label>
        <Select value={formData.grade} onValueChange={(value) => setFormData(prev => ({ ...prev, grade: value }))}>
          <SelectTrigger className={errors.grade ? 'border-destructive' : ''}>
            <SelectValue placeholder="Select grade level" />
          </SelectTrigger>
          <SelectContent>
            {grades.map((grade) => (
              <SelectItem key={grade} value={grade}>
                {grade}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.grade && (
          <p className="text-sm text-destructive">{errors.grade}</p>
        )}
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="flex items-center space-x-2 mb-6">
        <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
          <Users size={16} />
        </div>
        <h3 className="text-lg font-semibold">Assign Speech-Language Pathologist</h3>
      </div>

      <div className="space-y-2">
        <Label>Assigned SLP</Label>
        <Select 
          value={formData.assignedSlpId} 
          onValueChange={(value) => setFormData(prev => ({ ...prev, assignedSlpId: value }))}
          disabled={userRole?.role === 'SLP'}
        >
          <SelectTrigger className={errors.assignedSlpId ? 'border-destructive' : ''}>
            <SelectValue placeholder="Select an SLP" />
          </SelectTrigger>
          <SelectContent>
            {availableSlps.map((slp) => (
              <SelectItem key={slp.user_id} value={slp.user_id}>
                <div className="flex flex-col">
                  <span className="font-medium">{slp.name}</span>
                  <span className="text-sm text-muted-foreground">{slp.email}</span>
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.assignedSlpId && (
          <p className="text-sm text-destructive">{errors.assignedSlpId}</p>
        )}
        
        {userRole?.role === 'SLP' && (
          <p className="text-sm text-muted-foreground">
            As an SLP, you will be automatically assigned to this student.
          </p>
        )}
      </div>
    </div>
  );

  const renderStep3 = () => {
    const assignedSlp = availableSlps.find(slp => slp.user_id === formData.assignedSlpId);
    
    return (
      <div className="space-y-6">
        <div className="flex items-center space-x-2 mb-6">
          <div className="w-8 h-8 bg-primary text-primary-foreground rounded-full flex items-center justify-center text-sm font-medium">
            <Check size={16} />
          </div>
          <h3 className="text-lg font-semibold">Review & Create</h3>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Student Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Name</Label>
                <p className="text-base font-medium">{formData.firstName} {formData.lastName}</p>
              </div>
              <div>
                <Label className="text-sm font-medium text-muted-foreground">Grade</Label>
                <p className="text-base">{formData.grade}</p>
              </div>
            </div>
            
            <div>
              <Label className="text-sm font-medium text-muted-foreground">Date of Birth</Label>
              <p className="text-base">
                {formData.dateOfBirth ? format(formData.dateOfBirth, "MMMM d, yyyy") : ''}
              </p>
            </div>
            
            <div>
              <Label className="text-sm font-medium text-muted-foreground">Assigned SLP</Label>
              <p className="text-base font-medium">{assignedSlp?.name}</p>
              <p className="text-sm text-muted-foreground">{assignedSlp?.email}</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-2">
            <span>Create Student Profile</span>
            <span className="text-sm font-normal text-muted-foreground">
              Step {currentStep} of 3
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Progress Indicator */}
        <div className="flex items-center space-x-2 mb-6">
          {[1, 2, 3].map((step) => (
            <div key={step} className="flex items-center">
              <div
                className={cn(
                  "w-3 h-3 rounded-full",
                  step <= currentStep ? "bg-primary" : "bg-muted"
                )}
              />
              {step < 3 && (
                <div
                  className={cn(
                    "w-8 h-0.5 mx-1",
                    step < currentStep ? "bg-primary" : "bg-muted"
                  )}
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
            onClick={currentStep === 3 ? handleSubmit : handleNext}
            disabled={isLoading}
            className="btn-primary"
          >
            {isLoading ? (
              'Creating...'
            ) : currentStep === 3 ? (
              'Create Student'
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