-- Fix security definer functions to have proper search_path
CREATE OR REPLACE FUNCTION public.get_user_role(user_uuid uuid)
RETURNS text
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE user_id = user_uuid;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'role', 'admin')
  );
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.calculate_quiz_grade(quiz_uuid uuid, participant_uuid uuid)
RETURNS INTEGER
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  WITH quiz_stats AS (
    SELECT 
      COUNT(*) as total_questions,
      COUNT(*) FILTER (WHERE qr.is_correct = true) as correct_answers
    FROM public.quiz_questions qq
    LEFT JOIN public.quiz_responses qr ON qq.id = qr.question_id 
      AND qr.quiz_id = quiz_uuid 
      AND qr.participant_id = participant_uuid
    WHERE qq.quiz_id = quiz_uuid
  )
  SELECT 
    CASE 
      WHEN total_questions = 0 THEN 0
      ELSE ROUND((correct_answers::decimal / total_questions::decimal) * 100)::integer
    END
  FROM quiz_stats;
$$;