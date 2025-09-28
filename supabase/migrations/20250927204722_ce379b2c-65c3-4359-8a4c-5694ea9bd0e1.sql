-- Create students table
CREATE TABLE public.students (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  date_of_birth DATE NOT NULL,
  grade TEXT NOT NULL,
  assigned_slp_id UUID NOT NULL REFERENCES public.profiles(user_id) ON DELETE RESTRICT,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;

-- Create policies for students
CREATE POLICY "SLPs can view their assigned students" 
ON public.students 
FOR SELECT 
USING (
  assigned_slp_id = auth.uid() OR 
  (SELECT role FROM public.profiles WHERE user_id = auth.uid()) = 'ADMIN'
);

CREATE POLICY "SLPs and Admins can create students" 
ON public.students 
FOR INSERT 
WITH CHECK (
  (SELECT role FROM public.profiles WHERE user_id = auth.uid()) IN ('SLP', 'ADMIN')
);

CREATE POLICY "SLPs can update their assigned students" 
ON public.students 
FOR UPDATE 
USING (
  assigned_slp_id = auth.uid() OR 
  (SELECT role FROM public.profiles WHERE user_id = auth.uid()) = 'ADMIN'
);

CREATE POLICY "Admins can delete students" 
ON public.students 
FOR DELETE 
USING ((SELECT role FROM public.profiles WHERE user_id = auth.uid()) = 'ADMIN');

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_students_updated_at
BEFORE UPDATE ON public.students
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();