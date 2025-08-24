import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowLeft, Users, Calendar, Link, Copy, BookOpen, Plus, Edit } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import QuizManager from '@/components/dashboard/QuizManager';

interface Event {
  id: string;
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  sessions_per_day: number;
  created_at: string;
}

interface Participant {
  id: string;
  full_name: string;
  email: string;
  grade?: number;
  created_at: string;
  attendance: Array<{
    id: string;
    session_date: string;
    session_number: number;
    checked_in_at: string;
  }>;
}

interface Quiz {
  id: string;
  title: string;
  description?: string;
  is_active: boolean;
  question_count: number;
  created_at: string;
}

const Event = () => {
  const { eventId } = useParams<{ eventId: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const { toast } = useToast();
  
  const [event, setEvent] = useState<Event | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingAttendance, setUpdatingAttendance] = useState<string | null>(null);
  const [showQuizManager, setShowQuizManager] = useState(false);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !profile || (profile.role !== 'admin' && profile.role !== 'superadmin')) {
      navigate('/auth');
      return;
    }
    
    if (eventId) {
      fetchEventData();
    }
  }, [eventId, user, profile, navigate]);

  const fetchEventData = async () => {
    if (!eventId) return;
    
    try {
      // Fetch event details
      const { data: eventData, error: eventError } = await supabase
        .from('events')
        .select('*')
        .eq('id', eventId)
        .single();

      if (eventError) throw eventError;
      setEvent(eventData);

      // Fetch participants with attendance
      const { data: participantsData, error: participantsError } = await supabase
        .from('participants')
        .select(`
          *,
          attendance(*)
        `)
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });

      if (participantsError) throw participantsError;
      setParticipants(participantsData || []);

      // Fetch quizzes for this event
      const { data: quizData, error: quizError } = await supabase
        .from('quizzes')
        .select(`
          *,
          quiz_questions(id)
        `)
        .eq('event_id', eventId)
        .order('created_at', { ascending: false });

      if (quizError) throw quizError;
      
      if (quizData) {
        const quizzesWithCount = quizData.map(quiz => ({
          ...quiz,
          question_count: quiz.quiz_questions?.length || 0
        }));
        setQuizzes(quizzesWithCount);
      }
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

  const generateDateRange = (startDate: string, endDate: string) => {
    const dates = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      dates.push(new Date(d).toISOString().split('T')[0]);
    }
    return dates;
  };

  const generateCheckInLink = () => {
    if (!eventId) return;
    
    const baseUrl = window.location.origin;
    const checkInUrl = `${baseUrl}/checkin/${eventId}`;
    
    navigator.clipboard.writeText(checkInUrl).then(() => {
      toast({
        title: "Link Copied!",
        description: "Check-in link has been copied to clipboard"
      });
    }).catch(() => {
      toast({
        title: "Check-in Link",
        description: checkInUrl,
        variant: "default"
      });
    });
  };

  const generateQuizLink = (quizId: string) => {
    if (!eventId) return;
    
    const baseUrl = window.location.origin;
    const quizUrl = `${baseUrl}/quiz/${eventId}`;
    
    navigator.clipboard.writeText(quizUrl).then(() => {
      toast({
        title: "Quiz Link Copied!",
        description: "Quiz link has been copied to clipboard"
      });
    }).catch(() => {
      toast({
        title: "Quiz Link",
        description: quizUrl,
        variant: "default"
      });
    });
  };

  const createQuiz = async () => {
    if (!eventId) return;
    
    try {
      const { error } = await supabase
        .from('quizzes')
        .insert({
          event_id: eventId,
          title: `${event?.name} Quiz ${quizzes.length + 1}`,
          description: 'Event quiz for participants'
        });

      if (error) throw error;
      
      // Refresh the entire quiz list
      fetchEventData();

      toast({
        title: "Success",
        description: "Quiz created successfully"
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    }
  };

  const toggleAttendance = async (participantId: string, date: string, sessionNumber: number) => {
    if (!eventId) return;
    
    setUpdatingAttendance(`${participantId}-${date}-${sessionNumber}`);
    
    try {
      // Check if attendance record exists
      const existingAttendance = participants
        .find(p => p.id === participantId)
        ?.attendance
        .find(a => a.session_date === date && a.session_number === sessionNumber);

      if (existingAttendance) {
        // Remove attendance record
        const { error } = await supabase
          .from('attendance')
          .delete()
          .eq('id', existingAttendance.id);

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Attendance removed"
        });
      } else {
        // Add attendance record
        const { error } = await supabase
          .from('attendance')
          .insert({
            participant_id: participantId,
            event_id: eventId,
            session_date: date,
            session_number: sessionNumber
          });

        if (error) throw error;
        
        toast({
          title: "Success",
          description: "Attendance marked"
        });
      }

      // Refresh data
      fetchEventData();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } finally {
      setUpdatingAttendance(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading event...</p>
        </div>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <p className="text-muted-foreground">Event not found</p>
          <Button onClick={() => navigate('/dashboard')} className="mt-4">
            Back to Dashboard
          </Button>
        </div>
      </div>
    );
  }

  const eventDates = generateDateRange(event.start_date, event.end_date);
  const totalSessions = eventDates.length * event.sessions_per_day;
  const totalAttendanceRecords = participants.reduce((acc, p) => acc + p.attendance.length, 0);
  const averageAttendance = participants.length > 0 ? 
    ((totalAttendanceRecords / (participants.length * totalSessions)) * 100).toFixed(1) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10">
      <header className="border-b bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <Button variant="ghost" onClick={() => navigate('/dashboard')}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to Dashboard
              </Button>
              <div>
                <h1 className="text-2xl font-bold">{event.name}</h1>
                <p className="text-muted-foreground">
                  {new Date(event.start_date).toLocaleDateString()} - {new Date(event.end_date).toLocaleDateString()}
                </p>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button onClick={generateCheckInLink}>
                <Link className="w-4 h-4 mr-2" />
                Copy Check-in Link
              </Button>
              <Button onClick={createQuiz} variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Create Quiz
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        {/* Event Statistics */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Users className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{participants.length}</p>
                  <p className="text-sm text-muted-foreground">Total Participants</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{eventDates.length}</p>
                  <p className="text-sm text-muted-foreground">Days</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Calendar className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{totalSessions}</p>
                  <p className="text-sm text-muted-foreground">Total Sessions</p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-6">
              <div className="flex items-center space-x-2">
                <Users className="w-5 h-5 text-primary" />
                <div>
                  <p className="text-2xl font-bold">{averageAttendance}%</p>
                  <p className="text-sm text-muted-foreground">Average Attendance</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quiz Management Section */}
        {quizzes.length > 0 && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center">
                <BookOpen className="w-5 h-5 mr-2" />
                Event Quizzes ({quizzes.length})
              </CardTitle>
              <CardDescription>
                All quizzes created for this event
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <div className="flex items-center space-x-4">
                        <div>
                          <h4 className="font-medium">{quiz.title}</h4>
                          <p className="text-sm text-muted-foreground">
                            {quiz.question_count} questions • Created {new Date(quiz.created_at).toLocaleDateString()}
                          </p>
                        </div>
                        <Badge variant={quiz.is_active ? "default" : "secondary"}>
                          {quiz.is_active ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Button 
                        onClick={() => generateQuizLink(quiz.id)} 
                        variant="outline"
                        size="sm"
                      >
                        <Copy className="w-4 h-4 mr-2" />
                        Copy Link
                      </Button>
                      <Button 
                        onClick={() => {
                          setSelectedQuizId(quiz.id);
                          setShowQuizManager(true);
                        }} 
                        variant="outline"
                        size="sm"
                      >
                        <Edit className="w-4 h-4 mr-2" />
                        Manage
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
        
        {/* Quiz Manager Dialog */}
        {selectedQuizId && (
          <QuizManager
            quizId={selectedQuizId}
            isOpen={showQuizManager}
            onClose={() => {
              setShowQuizManager(false);
              setSelectedQuizId(null);
            }}
          />
        )}

        {/* Participants Attendance Table */}
        <Card>
          <CardHeader>
            <CardTitle>Participants & Attendance</CardTitle>
            <CardDescription>
              Check or uncheck attendance for each participant by day and session
            </CardDescription>
          </CardHeader>
          <CardContent>
            {participants.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">No participants yet</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="min-w-[200px]">Participant</TableHead>
                      {eventDates.map((date) => (
                        <TableHead key={date} className="text-center min-w-[120px]">
                          <div className="text-xs">
                            {new Date(date).toLocaleDateString('en-US', { 
                              month: 'short', 
                              day: 'numeric' 
                            })}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {Array.from({ length: event.sessions_per_day }, (_, i) => `S${i + 1}`).join(' ')}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {participants.map((participant) => (
                      <TableRow key={participant.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{participant.full_name}</div>
                            <div className="text-sm text-muted-foreground">{participant.email}</div>
                            {participant.grade && (
                              <Badge variant="outline" className="text-xs">Grade {participant.grade}</Badge>
                            )}
                          </div>
                        </TableCell>
                        {eventDates.map((date) => (
                          <TableCell key={date} className="text-center">
                            <div className="flex justify-center space-x-1">
                              {Array.from({ length: event.sessions_per_day }, (_, sessionIndex) => {
                                const sessionNumber = sessionIndex + 1;
                                const isChecked = participant.attendance.some(
                                  a => a.session_date === date && a.session_number === sessionNumber
                                );
                                const isUpdating = updatingAttendance === `${participant.id}-${date}-${sessionNumber}`;
                                
                                return (
                                  <Checkbox
                                    key={sessionNumber}
                                    checked={isChecked}
                                    disabled={isUpdating}
                                    onCheckedChange={() => toggleAttendance(participant.id, date, sessionNumber)}
                                    className="h-4 w-4"
                                  />
                                );
                              })}
                            </div>
                          </TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Event;