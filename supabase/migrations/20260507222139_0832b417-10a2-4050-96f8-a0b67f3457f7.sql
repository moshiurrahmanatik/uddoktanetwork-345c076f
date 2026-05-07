CREATE TABLE public.feedback (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID,
  email TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  page_url TEXT,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  admin_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- Anyone (incl. anon) can submit feedback
CREATE POLICY "anyone can submit feedback"
ON public.feedback FOR INSERT
WITH CHECK (
  char_length(subject) BETWEEN 1 AND 200
  AND char_length(message) BETWEEN 1 AND 5000
  AND category IN ('bug','feature','question','general','other')
  AND (user_id IS NULL OR user_id = auth.uid())
);

-- Users see their own feedback; admins see all
CREATE POLICY "users see own feedback"
ON public.feedback FOR SELECT
USING (
  (auth.uid() IS NOT NULL AND user_id = auth.uid())
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- Admins manage feedback
CREATE POLICY "admins update feedback"
ON public.feedback FOR UPDATE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "admins delete feedback"
ON public.feedback FOR DELETE
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER update_feedback_updated_at
BEFORE UPDATE ON public.feedback
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX idx_feedback_user_id ON public.feedback(user_id);
CREATE INDEX idx_feedback_status ON public.feedback(status);