-- Fix critical security vulnerability in user_roles table
-- Add missing UPDATE and DELETE RLS policies to prevent privilege escalation

-- Add UPDATE policy for user_roles - only admins can modify role assignments
CREATE POLICY "Only admins can update user roles"
ON public.user_roles
FOR UPDATE
USING (has_role(auth.uid(), 'ADMIN'::user_role))
WITH CHECK (has_role(auth.uid(), 'ADMIN'::user_role));

-- Add DELETE policy for user_roles - only admins can delete role assignments  
CREATE POLICY "Only admins can delete user roles"
ON public.user_roles
FOR DELETE
USING (has_role(auth.uid(), 'ADMIN'::user_role));