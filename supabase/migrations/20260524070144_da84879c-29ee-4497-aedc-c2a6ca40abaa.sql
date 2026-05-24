-- Prevent anonymous listing of developer-assets bucket while keeping public file URLs working.
-- Public buckets serve files via the CDN without going through RLS, so getPublicUrl()
-- continues to work. Removing the broad SELECT policy stops the storage API from
-- returning a directory listing of all files.
DROP POLICY IF EXISTS "developer-assets public read" ON storage.objects;

-- Allow only admins to list/inspect via the API; public file URLs remain accessible.
CREATE POLICY "developer-assets admin list"
ON storage.objects
FOR SELECT
USING (bucket_id = 'developer-assets' AND has_role(auth.uid(), 'admin'::app_role));