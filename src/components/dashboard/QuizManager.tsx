import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Plus, Edit, Trash2, BookOpen } from 'lucide-react';

interface QuizQuestion {
  id: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: 'A' | 'B' | 'C' | 'D';
  question_order: number;
}

interface QuizManagerProps {
  quizId: string;
  onClose: () => void;
  isOpen: boolean;
}

const QuizManager = ({ quizId, onClose, isOpen }: QuizManagerProps) => {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formData, setFormData] = useState({
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: 'A' as 'A' | 'B' | 'C' | 'D'
  });
  const { toast } = useToast();

  useEffect(() => {
    if (isOpen && quizId) {
      fetchQuestions();
    }
  }, [isOpen, quizId]);

  const fetchQuestions = async () => {
    try {
      const { data, error } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('quiz_id', quizId)
        .order('question_order');

      if (error) throw error;
      setQuestions((data || []) as QuizQuestion[]);
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      question_text: '',
      option_a: '',
      option_b: '',
      option_c: '',
      option_d: '',
      correct_answer: 'A'
    });
    setEditingQuestion(null);
    setShowAddForm(false);
  };

  const handleAddQuestion = () => {
    resetForm();
    setShowAddForm(true);
  };

  const handleEditQuestion = (question: QuizQuestion) => {
    setFormData({
      question_text: question.question_text,
      option_a: question.option_a,
      option_b: question.option_b,
      option_c: question.option_c,
      option_d: question.option_d,
      correct_answer: question.correct_answer
    });
    setEditingQuestion(question);
    setShowAddForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingQuestion) {
        // Update existing question
        const { error } = await supabase
          .from('quiz_questions')
          .update({
            question_text: formData.question_text,
            option_a: formData.option_a,
            option_b: formData.option_b,
            option_c: formData.option_c,
            option_d: formData.option_d,
            correct_answer: formData.correct_answer
          })
          .eq('id', editingQuestion.id);

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Question updated successfully"
        });
      } else {
        // Add new question
        const { error } = await supabase
          .from('quiz_questions')
          .insert({
            quiz_id: quizId,
            question_text: formData.question_text,
            option_a: formData.option_a,
            option_b: formData.option_b,
            option_c: formData.option_c,
            option_d: formData.option_d,
            correct_answer: formData.correct_answer,
            question_order: questions.length + 1
          });

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Question added successfully"
        });
      }

      resetForm();
      fetchQuestions();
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

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm('Are you sure you want to delete this question?')) return;

    try {
      const { error } = await supabase
        .from('quiz_questions')
        .delete()
        .eq('id', questionId);

      if (error) throw error;
      
      toast({
        title: "Success",
        description: "Question deleted successfully"
      });
      
      fetchQuestions();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <BookOpen className="w-5 h-5 mr-2" />
            Quiz Questions Management
          </DialogTitle>
          <DialogDescription>
            Add and manage multiple choice questions for this quiz
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Add Question Button */}
          <div className="flex justify-between items-center">
            <h3 className="text-lg font-semibold">
              Questions ({questions.length})
            </h3>
            <Button onClick={handleAddQuestion}>
              <Plus className="w-4 h-4 mr-2" />
              Add Question
            </Button>
          </div>

          {/* Questions List */}
          {questions.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <BookOpen className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                <p className="text-muted-foreground">
                  No questions added yet. Start by adding your first question.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {questions.map((question, index) => (
                <Card key={question.id}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <CardTitle className="text-base">
                          Question {index + 1}
                        </CardTitle>
                        <CardDescription className="mt-2">
                          {question.question_text}
                        </CardDescription>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditQuestion(question)}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteQuestion(question.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <div className="flex items-center">
                        <Badge 
                          variant={question.correct_answer === 'A' ? 'default' : 'outline'}
                          className="w-6 h-6 rounded-full p-0 mr-2 text-xs"
                        >
                          A
                        </Badge>
                        {question.option_a}
                      </div>
                      <div className="flex items-center">
                        <Badge 
                          variant={question.correct_answer === 'B' ? 'default' : 'outline'}
                          className="w-6 h-6 rounded-full p-0 mr-2 text-xs"
                        >
                          B
                        </Badge>
                        {question.option_b}
                      </div>
                      <div className="flex items-center">
                        <Badge 
                          variant={question.correct_answer === 'C' ? 'default' : 'outline'}
                          className="w-6 h-6 rounded-full p-0 mr-2 text-xs"
                        >
                          C
                        </Badge>
                        {question.option_c}
                      </div>
                      <div className="flex items-center">
                        <Badge 
                          variant={question.correct_answer === 'D' ? 'default' : 'outline'}
                          className="w-6 h-6 rounded-full p-0 mr-2 text-xs"
                        >
                          D
                        </Badge>
                        {question.option_d}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {/* Add/Edit Question Form */}
          {showAddForm && (
            <Card>
              <CardHeader>
                <CardTitle>
                  {editingQuestion ? 'Edit Question' : 'Add New Question'}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="question_text">Question</Label>
                    <Textarea
                      id="question_text"
                      value={formData.question_text}
                      onChange={(e) => setFormData({ ...formData, question_text: e.target.value })}
                      placeholder="Enter your question here..."
                      required
                      rows={3}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="option_a">Option A</Label>
                      <Input
                        id="option_a"
                        value={formData.option_a}
                        onChange={(e) => setFormData({ ...formData, option_a: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="option_b">Option B</Label>
                      <Input
                        id="option_b"
                        value={formData.option_b}
                        onChange={(e) => setFormData({ ...formData, option_b: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="option_c">Option C</Label>
                      <Input
                        id="option_c"
                        value={formData.option_c}
                        onChange={(e) => setFormData({ ...formData, option_c: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="option_d">Option D</Label>
                      <Input
                        id="option_d"
                        value={formData.option_d}
                        onChange={(e) => setFormData({ ...formData, option_d: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="correct_answer">Correct Answer</Label>
                    <Select 
                      value={formData.correct_answer} 
                      onValueChange={(value: 'A' | 'B' | 'C' | 'D') => 
                        setFormData({ ...formData, correct_answer: value })
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={resetForm}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? 'Saving...' : (editingQuestion ? 'Update Question' : 'Add Question')}
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default QuizManager;