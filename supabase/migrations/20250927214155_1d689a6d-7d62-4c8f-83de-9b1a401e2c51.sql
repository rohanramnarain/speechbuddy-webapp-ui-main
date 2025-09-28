-- Create assignment_metrics table for storing calculated metrics
CREATE TABLE public.assignment_metrics (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  assignment_id UUID NOT NULL,
  accuracy_percentage DECIMAL(5,2),
  words_per_minute DECIMAL(6,2),
  rubric_scores JSONB,
  goal_tags TEXT[],
  pillar_tags TEXT[],
  raw_metrics JSONB,
  is_finalized BOOLEAN NOT NULL DEFAULT false,
  calculated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  finalized_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.assignment_metrics ENABLE ROW LEVEL SECURITY;

-- Create policies for assignment metrics
CREATE POLICY "SLPs can view metrics for their students' assignments" 
ON public.assignment_metrics 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM assignments a
    JOIN students s ON s.id = a.student_id
    WHERE a.id = assignment_metrics.assignment_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

CREATE POLICY "SLPs can insert metrics for their students' assignments" 
ON public.assignment_metrics 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM assignments a
    JOIN students s ON s.id = a.student_id
    WHERE a.id = assignment_metrics.assignment_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

CREATE POLICY "SLPs can update metrics for their students' assignments" 
ON public.assignment_metrics 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 
    FROM assignments a
    JOIN students s ON s.id = a.student_id
    WHERE a.id = assignment_metrics.assignment_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

-- Add update trigger for timestamps
CREATE TRIGGER update_assignment_metrics_updated_at
BEFORE UPDATE ON public.assignment_metrics
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for performance
CREATE INDEX idx_assignment_metrics_assignment_id ON public.assignment_metrics(assignment_id);
CREATE INDEX idx_assignment_metrics_finalized ON public.assignment_metrics(is_finalized);