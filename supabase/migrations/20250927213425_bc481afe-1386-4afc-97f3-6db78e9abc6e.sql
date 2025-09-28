-- Create student_responses table for storing audio responses and transcripts
CREATE TABLE public.student_responses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id UUID NOT NULL,
  question_id UUID NOT NULL,
  audio_url TEXT,
  transcript TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.student_responses ENABLE ROW LEVEL SECURITY;

-- Create policies for student responses
CREATE POLICY "SLPs can view responses for their students' assignments" 
ON public.student_responses 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM assignments a
    JOIN students s ON s.id = a.student_id
    WHERE a.id = student_responses.assignment_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

CREATE POLICY "Students can insert their own responses" 
ON public.student_responses 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM assignments a
    WHERE a.id = student_responses.assignment_id 
    AND a.student_id = auth.uid()
  )
);

CREATE POLICY "Students can update their own responses" 
ON public.student_responses 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 
    FROM assignments a
    WHERE a.id = student_responses.assignment_id 
    AND a.student_id = auth.uid()
  )
);

-- Add update trigger for timestamps
CREATE TRIGGER update_student_responses_updated_at
BEFORE UPDATE ON public.student_responses
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add notes_last_saved timestamp to assignments table
ALTER TABLE public.assignments ADD COLUMN notes_last_saved TIMESTAMP WITH TIME ZONE;