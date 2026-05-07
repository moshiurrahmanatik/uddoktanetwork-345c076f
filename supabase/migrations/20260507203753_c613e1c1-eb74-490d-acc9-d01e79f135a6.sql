-- Create trigger on auth.users to call handle_new_user
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill existing main admin
INSERT INTO public.profiles (user_id, email, full_name, status, reviewed_at)
SELECT id, email, 'Main Admin', 'approved', now()
FROM auth.users WHERE lower(email) = 'moshiuratik@gmail.com'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin'::app_role FROM auth.users WHERE lower(email) = 'moshiuratik@gmail.com'
ON CONFLICT DO NOTHING;

INSERT INTO public.user_roles (user_id, role)
SELECT id, 'user'::app_role FROM auth.users WHERE lower(email) = 'moshiuratik@gmail.com'
ON CONFLICT DO NOTHING;