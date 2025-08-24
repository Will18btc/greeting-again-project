import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Progress } from '@/components/ui/progress';
import { BookOpen, User, Trophy } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

interface QuizQuestion {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  question_order: number;
}

interface Quiz {
  id: string;
  title: string;
  description?: string;
  event_id: string;
}

interface Event {
  id: string;
  name: string;
}

interface Participant {
  id: string;
  email: string;
  full_name: string;
}

const Quiz = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [participant, setParticipant] = useState<Participant | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [event, setEvent] = useState<Event | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [finalGrade, setFinalGrade] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [step, setStep] = useState<'login' | 'quiz' | 'completed'>('login');

  useEffect(() => {
    if (eventId) {
      fetchQuizData();
    }
  }, [eventId]);

  const fetchQuizData = async () => {
    if (!eventId) return;

    try {
      // Fetch event details
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('id, name')
        .eq('id', eventId)
        .single();

      if (eventError) throw eventError;
      setEvent(eventData);

      // Fetch quiz for this event
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .select('*')
        .eq('event_id', eventId)
        .eq('is_active', true)
        .single();

      if (quizError) {
        if (quizError.code === 'PGRST116') {
          toast({
            title: "No Quiz Available",
            description: "This event does not have an active quiz yet.",
            variant: "destructive"
          });
          return;
        }
        throw quizError;
      }
      setQuiz(quizData);

      // Fetch quiz questions
      const { data: questionsData, error: questionsError } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quizData.id)
        .order('question_order');

      if (questionsError) throw questionsError;
      setQuestions(questionsData || []);

      if ((questionsData || []).length === 0) {
        toast({
          title: "Quiz Not Ready",
          description: "This quiz doesn't have any questions yet.",
          variant: "destructive"
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !eventId) return;

    setLoading(true);
    try {
      // Find participant by email and event
      const { data: participantData, error: participantError } = await supabase
        .from('participants')
        .select('*')
        .eq('email', email)
        .eq('event_id', eventId)
        .single();

      if (participantError) {
        if (participantError.code === 'PGRST116') {
          toast({
            title: "Participant Not Found",
            description: "No participant found with this email for this event.",
            variant: "destructive"
          });
          return;
        }
        throw participantError;
      }

      setParticipant(participantData);

      // Check if participant already took the quiz
      if (quiz) {
        const { data: existingResponses, error: responsesError } = await supabase
          .from('quiz_responses')
          .select('id')
          .eq('quiz_id', quiz.id)
          .eq('participant_id', participantData.id)
          .limit(1);

        if (responsesError) throw responsesError;

        if (existingResponses && existingResponses.length > 0) {
          toast({
            title: "Quiz Already Completed",
            description: "You have already taken this quiz.",
            variant: "destructive"
          });
          return;
        }
      }

      setStep('quiz');
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleAnswerChange = (questionId: string, answer: string) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const handleNext = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
    }
  };

  const handleSubmitQuiz = async () => {
    if (!quiz || !participant || Object.keys(answers).length !== questions.length) {
      toast({
        title: "Incomplete Quiz",
        description: "Please answer all questions before submitting.",
        variant: "destructive"
      });
      return;
    }

    setLoading(true);
    try {
      // Prepare responses
      const responses = questions.map(question => ({
        quiz_id: quiz.id,
        participant_id: participant.id,
        question_id: question.id,
        selected_answer: answers[question.id],
        is_correct: answers[question.id] === question.correct_answer
      }));

      // Insert responses
      const { error: responsesError } = await supabase
        .from('quiz_responses')
        .insert(responses);

      if (responsesError) throw responsesError;

      // Calculate and update grade
      const correctAnswers = responses.filter(r => r.is_correct).length;
      const grade = Math.round((correctAnswers / questions.length) * 100);
      
      const { error: updateError } = await supabase
        .from('participants')
        .update({ grade })
        .eq('id', participant.id);

      if (updateError) throw updateError;

      setFinalGrade(grade);
      setQuizCompleted(true);
      setStep('completed');

      toast({
        title: "Quiz Submitted",
        description: `Your grade: ${grade}%`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const currentQuestion = questions[currentQuestionIndex];
  const progress = ((currentQuestionIndex + 1) / questions.length) * 100;

  if (step === 'login') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <BookOpen className="w-6 h-6 text-primary" />
            </div>
            <CardTitle>{event?.name} Quiz</CardTitle>
            <CardDescription>
              Enter your email address to start the quiz
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading}>
                {loading ? 'Verifying...' : 'Start Quiz'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (step === 'completed') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Trophy className="w-8 h-8 text-primary" />
            </div>
            <CardTitle>Quiz Completed!</CardTitle>
            <CardDescription>
              Thank you for taking the quiz, {participant?.full_name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-center">
              <div className="text-3xl font-bold text-primary">{finalGrade}%</div>
              <p className="text-muted-foreground">Your final grade</p>
            </div>
            <div className="text-sm text-muted-foreground">
              <p>Correct answers: {questions.filter(q => answers[q.id] === q.correct_answer).length} / {questions.length}</p>
            </div>
            <Button onClick={() => window.close()} className="w-full">
              Close
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardHeader>
            <CardTitle>Quiz Not Available</CardTitle>
            <CardDescription>
              This quiz is not ready yet. Please check back later.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => window.close()} className="w-full">
              Close
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 p-4">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <Card className="mb-6">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                  <User className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h1 className="font-semibold">{participant?.full_name}</h1>
                  <p className="text-sm text-muted-foreground">{event?.name} Quiz</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">
                  Question {currentQuestionIndex + 1} of {questions.length}
                </p>
                <Progress value={progress} className="w-32" />
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Question */}
        {currentQuestion && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">
                {currentQuestion.question_text}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <RadioGroup
                value={answers[currentQuestion.id] || ''}
                onValueChange={(value) => handleAnswerChange(currentQuestion.id, value)}
              >
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="A" id="option-a" />
                  <Label htmlFor="option-a" className="flex-1 cursor-pointer">
                    A) {currentQuestion.option_a}
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="B" id="option-b" />
                  <Label htmlFor="option-b" className="flex-1 cursor-pointer">
                    B) {currentQuestion.option_b}
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="C" id="option-c" />
                  <Label htmlFor="option-c" className="flex-1 cursor-pointer">
                    C) {currentQuestion.option_c}
                  </Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="D" id="option-d" />
                  <Label htmlFor="option-d" className="flex-1 cursor-pointer">
                    D) {currentQuestion.option_d}
                  </Label>
                </div>
              </RadioGroup>

              <div className="flex justify-between pt-4">
                <Button 
                  variant="outline" 
                  onClick={handlePrevious}
                  disabled={currentQuestionIndex === 0}
                >
                  Previous
                </Button>
                
                {currentQuestionIndex === questions.length - 1 ? (
                  <Button 
                    onClick={handleSubmitQuiz}
                    disabled={loading || !answers[currentQuestion.id]}
                  >
                    {loading ? 'Submitting...' : 'Submit Quiz'}
                  </Button>
                ) : (
                  <Button 
                    onClick={handleNext}
                    disabled={!answers[currentQuestion.id]}
                  >
                    Next
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

export default Quiz;