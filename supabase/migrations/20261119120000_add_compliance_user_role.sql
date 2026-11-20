-- Add the dedicated compliance reviewer role.
-- Approving/rejecting compost certifications is restricted to this role,
-- admins, and super-admins by the backend and the pile-review trigger.

ALTER TYPE public.user_role_type ADD VALUE IF NOT EXISTS 'compliance';
