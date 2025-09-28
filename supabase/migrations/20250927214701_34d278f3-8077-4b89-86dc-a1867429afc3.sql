-- Create insights table for storing generated insights
CREATE TABLE public.insights (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  student_id UUID NOT NULL,
  generation_mode TEXT NOT NULL CHECK (generation_mode IN ('last_5_assignments', 'date_range')),
  date_range_start TIMESTAMP WITH TIME ZONE,
  date_range_end TIMESTAMP WITH TIME ZONE,
  goal_pillar_filter TEXT,
  summary_text TEXT NOT NULL,
  strengths JSONB NOT NULL,
  progress_notes TEXT NOT NULL,
  improvement_areas JSONB NOT NULL,
  source_assignment_ids UUID[] NOT NULL,
  generated_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.insights ENABLE ROW LEVEL SECURITY;

-- Create policies for insights
CREATE POLICY "SLPs can view insights for their students" 
ON public.insights 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 
    FROM students s
    WHERE s.id = insights.student_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

CREATE POLICY "SLPs can create insights for their students" 
ON public.insights 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 
    FROM students s
    WHERE s.id = insights.student_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  ) AND generated_by = auth.uid()
);

CREATE POLICY "SLPs can update insights for their students" 
ON public.insights 
FOR UPDATE 
USING (
  EXISTS (
    SELECT 1 
    FROM students s
    WHERE s.id = insights.student_id 
    AND (s.assigned_slp_id = auth.uid() OR has_role(auth.uid(), 'ADMIN'::user_role))
  )
);

-- Add update trigger for timestamps
CREATE TRIGGER update_insights_updated_at
BEFORE UPDATE ON public.insights
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_insights_student_id ON public.insights(student_id);
CREATE INDEX idx_insights_generation_mode ON public.insights(generation_mode);
CREATE INDEX idx_insights_date_range ON public.insights(date_range_start, date_range_end);