import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Download, Users, Calendar, TrendingUp, Clock } from 'lucide-react';

interface Event {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}

interface AttendanceData {
  session_date: string;
  total_participants: number;
  present_count: number;
  attendance_rate: number;
}

interface OverallStats {
  total_events: number;
  total_participants: number;
  total_attendance_records: number;
  overall_attendance_rate: number;
}

const AttendanceStats = () => {
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [attendanceData, setAttendanceData] = useState<AttendanceData[]>([]);
  const [overallStats, setOverallStats] = useState<OverallStats>({
    total_events: 0,
    total_participants: 0,
    total_attendance_records: 0,
    overall_attendance_rate: 0
  });
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchEvents();
    fetchOverallStats();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      fetchAttendanceData();
    }
  }, [selectedEventId]);

  const fetchEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('id, name, start_date, end_date')
      .order('start_date', { ascending: false });

    if (!error) {
      setEvents(data || []);
    }
  };

  const fetchOverallStats = async () => {
    console.log('Fetching overall stats...');
    try {
      // Get total events
      const { count: eventsCount, error: eventsError } = await supabase
        .from('events')
        .select('*', { count: 'exact', head: true });

      if (eventsError) {
        console.error('Events count error:', eventsError);
        return;
      }

      // Get total participants
      const { count: participantsCount, error: participantsError } = await supabase
        .from('participants')
        .select('*', { count: 'exact', head: true });

      if (participantsError) {
        console.error('Participants count error:', participantsError);
        return;
      }

      // Get total attendance records
      const { count: attendanceCount, error: attendanceError } = await supabase
        .from('attendance')
        .select('*', { count: 'exact', head: true });

      if (attendanceError) {
        console.error('Attendance count error:', attendanceError);
        return;
      }

      // Calculate overall attendance rate with timeout protection
      const participantEventsPromise = supabase
        .from('participants')
        .select('event_id');

      const attendanceRecordsPromise = supabase
        .from('attendance')
        .select('participant_id');

      const [participantEventsResult, attendanceRecordsResult] = await Promise.race([
        Promise.all([participantEventsPromise, attendanceRecordsPromise]),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Timeout')), 10000))
      ]) as any;

      const { data: participantEvents } = participantEventsResult;
      const { data: attendanceRecords } = attendanceRecordsResult;

      const uniqueParticipants = new Set(participantEvents?.map(p => p.event_id)).size;
      const uniqueAttendees = new Set(attendanceRecords?.map(a => a.participant_id)).size;
      
      const overallRate = uniqueParticipants > 0 ? (uniqueAttendees / uniqueParticipants) * 100 : 0;

      console.log('Overall stats calculated:', {
        eventsCount,
        participantsCount, 
        attendanceCount,
        overallRate
      });

      setOverallStats({
        total_events: eventsCount || 0,
        total_participants: participantsCount || 0,
        total_attendance_records: attendanceCount || 0,
        overall_attendance_rate: Math.round(overallRate)
      });
    } catch (error) {
      console.error('Error fetching overall stats:', error);
      toast({
        title: "Error",
        description: "Failed to fetch statistics",
        variant: "destructive"
      });
    }
  };

  const fetchAttendanceData = async () => {
    if (!selectedEventId) return;

    console.log('Fetching attendance data for event:', selectedEventId);
    setLoading(true);

    try {
      // Get all dates between event start and end
      const event = events.find(e => e.id === selectedEventId);
      if (!event) {
        console.error('Event not found:', selectedEventId);
        setLoading(false);
        return;
      }

      const startDate = new Date(event.start_date);
      const endDate = new Date(event.end_date);
      const dates = [];
      
      for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
        dates.push(new Date(d).toISOString().split('T')[0]);
      }

      console.log('Date range:', dates);

      // Get participant count for this event with timeout
      const participantCountPromise = supabase
        .from('participants')
        .select('*', { count: 'exact', head: true })
        .eq('event_id', selectedEventId);

      const { count: totalParticipants, error: participantError } = await Promise.race([
        participantCountPromise,
        new Promise((_, reject) => setTimeout(() => reject(new Error('Participant count timeout')), 5000))
      ]) as any;

      if (participantError) {
        console.error('Participant count error:', participantError);
        throw participantError;
      }

      console.log('Total participants:', totalParticipants);

      // Get attendance data for each date with timeout protection
      const attendancePromises = dates.map(async (date) => {
        const { count: presentCount, error } = await supabase
          .from('attendance')
          .select('*', { count: 'exact', head: true })
          .eq('event_id', selectedEventId)
          .eq('session_date', date);

        if (error) {
          console.error('Attendance count error for date', date, ':', error);
          return {
            session_date: date,
            total_participants: totalParticipants || 0,
            present_count: 0,
            attendance_rate: 0
          };
        }

        return {
          session_date: date,
          total_participants: totalParticipants || 0,
          present_count: presentCount || 0,
          attendance_rate: totalParticipants ? Math.round(((presentCount || 0) / totalParticipants) * 100) : 0
        };
      });

      const data = await Promise.race([
        Promise.all(attendancePromises),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Attendance data timeout')), 10000))
      ]) as AttendanceData[];

      console.log('Attendance data fetched:', data);
      setAttendanceData(data);
    } catch (error) {
      console.error('Error in fetchAttendanceData:', error);
      toast({
        title: "Error",
        description: "Failed to fetch attendance data. Please try again.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const exportAttendanceReport = () => {
    if (!selectedEventId || attendanceData.length === 0) return;

    try {
      const event = events.find(e => e.id === selectedEventId);
      const headers = ['Date', 'Total Participants', 'Present', 'Attendance Rate (%)'];
      const csvContent = [
        headers.join(','),
        ...attendanceData.map(row => [
          row.session_date,
          row.total_participants,
          row.present_count,
          row.attendance_rate
        ].join(','))
      ].join('\n');

      // Use a more CSP-friendly approach
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const fileName = `attendance-report-${event?.name?.replace(/[^a-z0-9]/gi, '_') || 'event'}.csv`;
      
      // Create download link
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      
      // Use setTimeout to avoid CSP issues
      setTimeout(() => {
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 0);

      toast({
        title: "Success",
        description: "Attendance report exported successfully",
      });
    } catch (error) {
      console.error('Export error:', error);
      toast({
        title: "Error",
        description: "Failed to export report",
        variant: "destructive"
      });
    }
  };

  const averageAttendance = attendanceData.length > 0 
    ? Math.round(attendanceData.reduce((sum, day) => sum + day.attendance_rate, 0) / attendanceData.length)
    : 0;

  return (
    <div className="space-y-6">
      {/* Overall Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Events</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.total_events}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Participants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.total_participants}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Check-ins</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.total_attendance_records}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overall Rate</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{overallStats.overall_attendance_rate}%</div>
            <Progress value={overallStats.overall_attendance_rate} className="mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Event-specific Attendance */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Attendance Statistics</CardTitle>
              <CardDescription>View detailed attendance data for events</CardDescription>
            </div>
            <div className="flex space-x-2">
              <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                <SelectTrigger className="w-64">
                  <SelectValue placeholder="Select an event" />
                </SelectTrigger>
                <SelectContent>
                  {events.map((event) => (
                    <SelectItem key={event.id} value={event.id}>
                      {event.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button 
                variant="outline" 
                onClick={exportAttendanceReport}
                disabled={!selectedEventId || attendanceData.length === 0}
              >
                <Download className="w-4 h-4 mr-2" />
                Export Report
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {selectedEventId ? (
            <>
              {attendanceData.length > 0 && (
                <div className="mb-6">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-medium">Average Attendance Rate</span>
                    <span className="text-sm text-muted-foreground">{averageAttendance}%</span>
                  </div>
                  <Progress value={averageAttendance} className="w-full" />
                </div>
              )}
              
              {loading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
                  <p className="mt-2 text-muted-foreground">Loading attendance data...</p>
                </div>
              ) : attendanceData.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No attendance data available</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Total Participants</TableHead>
                      <TableHead>Present</TableHead>
                      <TableHead>Attendance Rate</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {attendanceData.map((day) => (
                      <TableRow key={day.session_date}>
                        <TableCell>{new Date(day.session_date).toLocaleDateString()}</TableCell>
                        <TableCell>{day.total_participants}</TableCell>
                        <TableCell className="font-medium">{day.present_count}</TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-2">
                            <span>{day.attendance_rate}%</span>
                            <Progress value={day.attendance_rate} className="w-16" />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </>
          ) : (
            <p className="text-center text-muted-foreground py-8">Select an event to view attendance statistics</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AttendanceStats;