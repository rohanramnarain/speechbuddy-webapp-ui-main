-- Step 1: Create secure role management system
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role user_role NOT NULL,
  assigned_by UUID REFERENCES auth.users(id),
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, role)
);

-- Enable RLS on user_roles table
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Only admins can manage user roles
CREATE POLICY "Only admins can view user roles" 
ON public.user_roles 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles ur 
    WHERE ur.user_id = auth.uid() AND ur.role = 'ADMIN'
  ) OR user_id = auth.uid()
);

CREATE POLICY "Only admins can assign roles" 
ON public.user_roles 
FOR INSERT 
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles ur 
    WHERE ur.user_id = auth.uid() AND ur.role = 'ADMIN'
  )
);

-- Step 2: Create security definer functions to check roles safely
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role user_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.get_user_role(_user_id uuid)
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.user_roles
  WHERE user_id = _user_id
  LIMIT 1
$$;

-- Step 3: Migrate existing role data from profiles to user_roles
INSERT INTO public.user_roles (user_id, role, assigned_by)
SELECT user_id, role, user_id
FROM public.profiles
ON CONFLICT (user_id, role) DO NOTHING;

-- Step 4: Update students table policies to use security definer functions
DROP POLICY IF EXISTS "SLPs can view their assigned students" ON public.students;
DROP POLICY IF EXISTS "SLPs and Admins can create students" ON public.students;
DROP POLICY IF EXISTS "SLPs can update their assigned students" ON public.students;
DROP POLICY IF EXISTS "Admins can delete students" ON public.students;

CREATE POLICY "SLPs can view their assigned students" 
ON public.students 
FOR SELECT 
USING (
  assigned_slp_id = auth.uid() OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "SLPs and Admins can create students" 
ON public.students 
FOR INSERT 
WITH CHECK (
  public.has_role(auth.uid(), 'SLP') OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "SLPs can update their assigned students" 
ON public.students 
FOR UPDATE 
USING (
  assigned_slp_id = auth.uid() OR 
  public.has_role(auth.uid(), 'ADMIN')
);

CREATE POLICY "Admins can delete students" 
ON public.students 
FOR DELETE 
USING (public.has_role(auth.uid(), 'ADMIN'));

-- Step 5: Update profiles table policies (remove role from updates)
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;

CREATE POLICY "Users can view their own profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own profile" 
ON public.profiles 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own profile" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = user_id);

-- Step 6: Remove role column from profiles table to prevent direct manipulation
ALTER TABLE public.profiles DROP COLUMN IF EXISTS role;

-- Step 7: Update the handle_new_user function to use the new role system
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $function$
DECLARE
  user_role user_role;
BEGIN
  -- Get role from metadata, default to STUDENT
  user_role := COALESCE((NEW.raw_user_meta_data ->> 'role')::user_role, 'STUDENT');
  
  -- Insert profile without role column
  INSERT INTO public.profiles (user_id, email, name)
  VALUES (
    NEW.id, 
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'name', NEW.email)
  );
  
  -- Insert role into secure user_roles table
  INSERT INTO public.user_roles (user_id, role, assigned_by)
  VALUES (NEW.id, user_role, NEW.id);
  
  RETURN NEW;
END;
$function$;