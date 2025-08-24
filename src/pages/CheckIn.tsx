import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, CheckCircle } from 'lucide-react';

interface Event {
  id: string;
  name: string;
  description?: string;
  start_date: string;
  end_date: string;
  sessions_per_day: number;
}

const CheckIn = () => {
  const [email, setEmail] = useState('');
  const [event, setEvent] = useState<Event | null>(null);
  const [loading, setLoading] = useState(false);
  const [checkedIn, setCheckedIn] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  const { eventId } = useParams();

  useEffect(() => {
    if (eventId) {
      fetchEvent();
    } else {
      toast({
        title: "Invalid Link",
        description: "This check-in link is invalid or missing event information",
        variant: "destructive"
      });
      navigate('/');
    }
  }, [eventId]);

  const fetchEvent = async () => {
    if (!eventId) return;
    
    const { data, error } = await supabase
      .from('events')
      .select('*')
      .eq('id', eventId)
      .single();

    if (error) {
      toast({
        title: "Error",
        description: "Event not found or no longer available",
        variant: "destructive"
      });
      navigate('/');
    } else {
      setEvent(data);
    }
  };

  const handleCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !eventId) return;

    setLoading(true);

    try {
      // Check if participant exists for this event
      const { data: participant, error: participantError } = await supabase
        .from('participants')
        .select('id')
        .eq('event_id', eventId)
        .eq('email', email)
        .single();

      if (participantError || !participant) {
        toast({
          title: "Participant Non Trouvé",
          description: "Vous n'êtes pas inscrits. Veuillez contacter l'équipe",
          variant: "destructive"
        });
        setLoading(false);
        return;
      }

      const participantId = participant.id;

      // Create attendance record
      const today = new Date().toISOString().split('T')[0];
      const { error: attendanceError } = await supabase
        .from('attendance')
        .insert({
          participant_id: participantId,
          event_id: eventId,
          session_date: today,
          session_number: 1
        });

      if (attendanceError) {
        if (attendanceError.code === '23505') {
          toast({
            title: "Pointage déjà fait",
            description: "Vous aviez déjà fait pointage",
            variant: "destructive"
          });
        } else {
          throw attendanceError;
        }
      } else {
        setCheckedIn(true);
        toast({
          title: "Check-in Successful!",
          description: "Pointage effectué avec succès"
        });
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to check in",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  if (checkedIn) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
        <Card className="max-w-md mx-auto">
          <CardHeader className="text-center">
            <div className="mx-auto mb-4 p-3 bg-primary/10 rounded-full w-fit">
              <CheckCircle className="w-12 h-12 text-primary" />
            </div>
            <CardTitle className="text-2xl text-primary">Check-in Successful!</CardTitle>
            <CardDescription>
              Your attendance has been recorded for {event?.name}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button 
              variant="outline" 
              className="w-full"
              onClick={() => {
                setCheckedIn(false);
                setEmail('');
              }}
            >
              Check In Another Person
            </Button>
            <Button 
              variant="ghost" 
              className="w-full"
              onClick={() => navigate('/')}
            >
              Back to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
      <div className="max-w-md mx-auto w-full">
        <Button 
          variant="ghost" 
          className="mb-4"
          onClick={() => navigate('/')}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Button>

        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Check In</CardTitle>
            <CardDescription>
              Enter your email to mark your attendance for {event?.name}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCheckIn} className="space-y-4">
              <div>
                <Label htmlFor="email">Your Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="enter@your-email.com"
                  required
                />
              </div>

              <Button type="submit" className="w-full" disabled={loading || !event}>
                {loading ? 'Checking In...' : 'Check In'}
              </Button>
            </form>

            {!event && (
              <p className="text-center text-muted-foreground mt-4">
                Loading event information...
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default CheckIn;