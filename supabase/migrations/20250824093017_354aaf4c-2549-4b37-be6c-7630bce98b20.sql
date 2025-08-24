-- Create quizzes table
CREATE TABLE public.quizzes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT 'Event Quiz',
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create quiz questions table
CREATE TABLE public.quiz_questions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID NOT NULL,
  question_text TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_answer CHAR(1) NOT NULL CHECK (correct_answer IN ('A', 'B', 'C', 'D')),
  question_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create quiz responses table
CREATE TABLE public.quiz_responses (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  quiz_id UUID NOT NULL,
  participant_id UUID NOT NULL,
  question_id UUID NOT NULL,
  selected_answer CHAR(1) NOT NULL CHECK (selected_answer IN ('A', 'B', 'C', 'D')),
  is_correct BOOLEAN NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(quiz_id, participant_id, question_id)
);

-- Enable Row Level Security
ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quiz_responses ENABLE ROW LEVEL SECURITY;

-- Create policies for quizzes
CREATE POLICY "Anyone can view active quizzes" 
ON public.quizzes 
FOR SELECT 
USING (is_active = true);

CREATE POLICY "Admins can manage quizzes" 
ON public.quizzes 
FOR ALL 
USING (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'superadmin'::text]));

-- Create policies for quiz_questions
CREATE POLICY "Anyone can view quiz questions for active quizzes" 
ON public.quiz_questions 
FOR SELECT 
USING (
  quiz_id IN (
    SELECT id FROM public.quizzes WHERE is_active = true
  )
);

CREATE POLICY "Admins can manage quiz questions" 
ON public.quiz_questions 
FOR ALL 
USING (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'superadmin'::text]));

-- Create policies for quiz_responses
CREATE POLICY "Anyone can insert quiz responses" 
ON public.quiz_responses 
FOR INSERT 
WITH CHECK (true);

CREATE POLICY "Admins can view all quiz responses" 
ON public.quiz_responses 
FOR SELECT 
USING (get_user_role(auth.uid()) = ANY (ARRAY['admin'::text, 'superadmin'::text]));

-- Create trigger for automatic timestamp updates on quizzes
CREATE TRIGGER update_quizzes_updated_at
  BEFORE UPDATE ON public.quizzes
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Create function to calculate quiz grade
CREATE OR REPLACE FUNCTION public.calculate_quiz_grade(quiz_uuid uuid, participant_uuid uuid)
RETURNS INTEGER
LANGUAGE sql
STABLE SECURITY DEFINER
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