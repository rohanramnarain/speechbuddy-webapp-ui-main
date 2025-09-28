-- Create question_sets table
CREATE TABLE public.question_sets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  created_by UUID NOT NULL,
  student_id UUID,
  source_file_id UUID REFERENCES public.source_files(id) ON DELETE SET NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  goal_emphasis TEXT,
  pillar_emphasis TEXT,
  background_summary TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create question_answers table
CREATE TABLE public.question_answers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  question_set_id UUID NOT NULL REFERENCES public.question_sets(id) ON DELETE CASCADE,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  order_index INTEGER NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create assignments table
CREATE TABLE public.assignments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  student_id UUID NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  question_set_id UUID NOT NULL REFERENCES public.question_sets(id) ON DELETE CASCADE,
  created_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'NOT_VIEWED' CHECK (status IN ('NOT_VIEWED', 'OPENED', 'COMPLETED')),
  notes TEXT,
  is_finalized BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  opened_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE
);

-- Enable RLS on all tables
ALTER TABLE public.question_sets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;

-- Policies for question_sets
CREATE POLICY "Users can view question sets based on role"
ON public.question_sets
FOR SELECT
USING (
  created_by = auth.uid() OR 
  has_role(auth.uid(), 'SLP'::user_role) OR 
  has_role(auth.uid(), 'ADMIN'::user_role)
);

CREATE POLICY "SLPs and Admins can create question sets"
ON public.question_sets
FOR INSERT
WITH CHECK (
  has_role(auth.uid(), 'SLP'::user_role) OR 
  has_role(auth.uid(), 'ADMIN'::user_role)
);

CREATE POLICY "Users can update their own question sets or SLPs/Admins can update any"
ON public.question_sets
FOR UPDATE
USING (
  created_by = auth.uid() OR 
  has_role(auth.uid(), 'SLP'::user_role) OR 
  has_role(auth.uid(), 'ADMIN'::user_role)
);

CREATE POLICY "Users can delete their own question sets or Admins can delete any"
ON public.question_sets
FOR DELETE
USING (
  created_by = auth.uid() OR 
  has_role(auth.uid(), 'ADMIN'::user_role)
);

-- Policies for question_answers
CREATE POLICY "Users can view question answers based on question set access"
ON public.question_answers
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.question_sets qs 
    WHERE qs.id = question_set_id AND (
      qs.created_by = auth.uid() OR 
      has_role(auth.uid(), 'SLP'::user_role) OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "Users can insert question answers for their question sets"
ON public.question_answers
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.question_sets qs 
    WHERE qs.id = question_set_id AND (
      qs.created_by = auth.uid() OR 
      has_role(auth.uid(), 'SLP'::user_role) OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "Users can update question answers for their question sets"
ON public.question_answers
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.question_sets qs 
    WHERE qs.id = question_set_id AND (
      qs.created_by = auth.uid() OR 
      has_role(auth.uid(), 'SLP'::user_role) OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "Users can delete question answers for their question sets"
ON public.question_answers
FOR DELETE
USING (
  EXISTS (
    SELECT 1 FROM public.question_sets qs 
    WHERE qs.id = question_set_id AND (
      qs.created_by = auth.uid() OR 
      has_role(auth.uid(), 'SLP'::user_role) OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

-- Policies for assignments
CREATE POLICY "SLPs can view assignments for their students"
ON public.assignments
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.students s 
    WHERE s.id = student_id AND (
      s.assigned_slp_id = auth.uid() OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "SLPs can create assignments for their students"
ON public.assignments
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.students s 
    WHERE s.id = student_id AND (
      s.assigned_slp_id = auth.uid() OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "SLPs can update assignments for their students"
ON public.assignments
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.students s 
    WHERE s.id = student_id AND (
      s.assigned_slp_id = auth.uid() OR 
      has_role(auth.uid(), 'ADMIN'::user_role)
    )
  )
);

CREATE POLICY "Admins can delete assignments"
ON public.assignments
FOR DELETE
USING (has_role(auth.uid(), 'ADMIN'::user_role));

-- Add update triggers for timestamps
CREATE TRIGGER update_question_sets_updated_at
BEFORE UPDATE ON public.question_sets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_assignments_updated_at
BEFORE UPDATE ON public.assignments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add indexes for better performance
CREATE INDEX idx_question_sets_student_id ON public.question_sets(student_id);
CREATE INDEX idx_question_sets_created_by ON public.question_sets(created_by);
CREATE INDEX idx_question_answers_question_set_id ON public.question_answers(question_set_id);
CREATE INDEX idx_assignments_student_id ON public.assignments(student_id);
CREATE INDEX idx_assignments_status ON public.assignments(status);