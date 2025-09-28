-- Create source_files table
CREATE TABLE public.source_files (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT,
  created_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.source_files ENABLE ROW LEVEL SECURITY;

-- Create policies for source files
CREATE POLICY "Users can view source files based on role" 
ON public.source_files 
FOR SELECT 
USING (
  created_by = auth.uid() OR 
  public.has_role(auth.uid(), 'SLP') OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "SLPs and Admins can create source files" 
ON public.source_files 
FOR INSERT 
WITH CHECK (
  public.has_role(auth.uid(), 'SLP') OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "Users can update their own source files or SLPs/Admins can update any" 
ON public.source_files 
FOR UPDATE 
USING (
  created_by = auth.uid() OR 
  public.has_role(auth.uid(), 'SLP') OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "Users can delete their own source files or Admins can delete any" 
ON public.source_files 
FOR DELETE 
USING (
  created_by = auth.uid() OR 
  public.has_role(auth.uid(), 'ADMIN')
);

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_source_files_updated_at
BEFORE UPDATE ON public.source_files
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();