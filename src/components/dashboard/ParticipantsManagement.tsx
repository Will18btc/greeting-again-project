import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { Plus, Upload, Download, Trash2 } from 'lucide-react';

interface Event {
  id: string;
  name: string;
}

interface Participant {
  id: string;
  email: string;
  full_name: string;
  phone_number?: number | null;
  grade?: number | null;
  event_id: string;
  event_name: string;
  created_at: string;
}

const ParticipantsManagement = () => {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    email: '',
    full_name: '',
    phone_number: '',
    grade: '',
    event_id: ''
  });
  const [editingParticipant, setEditingParticipant] = useState<Participant | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      fetchParticipants();
    }
  }, [selectedEventId]);

  const fetchEvents = async () => {
    const { data, error } = await supabase
      .from('events')
      .select('id, name')
      .order('name');

    if (!error) {
      setEvents(data || []);
    }
  };

  const fetchParticipants = async () => {
    if (!selectedEventId) {
      setParticipants([]);
      return;
    }

    const { data, error } = await supabase
      .from('participants')
      .select(`
        *,
        events!inner(name)
      `)
      .eq('event_id', selectedEventId)
      .order('created_at', { ascending: false });

    if (error) {
      toast({
        title: "Error",
        description: "Failed to load participants",
        variant: "destructive"
      });
    } else {
      const formattedData = data?.map(p => ({
        ...p,
        event_name: p.events.name
      })) || [];
      setParticipants(formattedData);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const { error } = await supabase
        .from('participants')
        .insert({
          email: formData.email,
          full_name: formData.full_name,
          phone_number: formData.phone_number ? parseInt(formData.phone_number) : null,
          grade: formData.grade ? parseInt(formData.grade) : null,
          event_id: formData.event_id
        });

      if (error) throw error;

      toast({ title: "Success", description: "Participant added successfully" });
      setDialogOpen(false);
      setFormData({ email: '', full_name: '', phone_number: '', grade: '', event_id: '' });
      fetchParticipants();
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

  const handleDelete = async (participantId: string) => {
    if (!confirm('Are you sure you want to delete this participant?')) {
      return;
    }

    const { error } = await supabase
      .from('participants')
      .delete()
      .eq('id', participantId);

    if (error) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive"
      });
    } else {
      toast({ title: "Success", description: "Participant deleted successfully" });
      fetchParticipants();
    }
  };

  const handleCSVUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedEventId) return;

    const text = await file.text();
    const lines = text.split('\n');
    const participants = [];

    // Skip header row and process data
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line) {
        const [email, full_name] = line.split(',').map(s => s.trim().replace(/"/g, ''));
        if (email && full_name) {
          participants.push({
            email,
            full_name,
            event_id: selectedEventId
          });
        }
      }
    }

    if (participants.length > 0) {
      const { error } = await supabase
        .from('participants')
        .insert(participants);

      if (error) {
        toast({
          title: "Error",
          description: error.message,
          variant: "destructive"
        });
      } else {
        toast({
          title: "Success",
          description: `${participants.length} participants imported successfully`
        });
        fetchParticipants();
        setUploadDialogOpen(false);
      }
    }
  };

  const handleEdit = (participant: Participant) => {
    setEditingParticipant(participant);
    setFormData({
      email: participant.email,
      full_name: participant.full_name,
      phone_number: participant.phone_number?.toString() || '',
      grade: participant.grade?.toString() || '',
      event_id: participant.event_id
    });
    setEditDialogOpen(true);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingParticipant) return;
    
    setLoading(true);
    try {
      const { error } = await supabase
        .from('participants')
        .update({
          full_name: formData.full_name,
          phone_number: formData.phone_number ? parseInt(formData.phone_number) : null,
          grade: formData.grade ? parseInt(formData.grade) : null
        })
        .eq('id', editingParticipant.id);

      if (error) throw error;

      toast({ title: "Success", description: "Participant updated successfully" });
      setEditDialogOpen(false);
      setEditingParticipant(null);
      setFormData({ email: '', full_name: '', phone_number: '', grade: '', event_id: '' });
      fetchParticipants();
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

  const exportCSV = () => {
    if (participants.length === 0) return;

    const headers = ['Email', 'Full Name', 'Phone Number', 'Grade', 'Event', 'Registration Date'];
    const csvContent = [
      headers.join(','),
      ...participants.map(p => [
        p.email,
        p.full_name,
        p.phone_number || '',
        p.grade || '',
        p.event_name,
        new Date(p.created_at).toLocaleDateString()
      ].join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `participants-${events.find(e => e.id === selectedEventId)?.name || 'event'}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex justify-between items-center">
          <div>
            <CardTitle>Participants Management</CardTitle>
            <CardDescription>Manage event participants</CardDescription>
          </div>
          <div className="flex space-x-2">
            <Button variant="outline" onClick={exportCSV} disabled={participants.length === 0 || !selectedEventId}>
              <Download className="w-4 h-4 mr-2" />
              Export CSV
            </Button>
            <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
              <DialogTrigger asChild>
                <Button variant="outline" disabled={!selectedEventId}>
                  <Upload className="w-4 h-4 mr-2" />
                  Import CSV
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Import Participants from CSV</DialogTitle>
                  <DialogDescription>
                    Upload a CSV file with columns: Email, Full Name
                  </DialogDescription>
                </DialogHeader>
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="csvFile">CSV File</Label>
                    <Input
                      id="csvFile"
                      type="file"
                      accept=".csv"
                      onChange={handleCSVUpload}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    CSV format: Email, Full Name (one participant per line)
                  </p>
                </div>
              </DialogContent>
            </Dialog>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button disabled={!selectedEventId}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Participant
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Participant</DialogTitle>
                  <DialogDescription>
                    Add a participant to an event
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="event">Event</Label>
                    <Select value={formData.event_id} onValueChange={(value) => setFormData({ ...formData, event_id: value })}>
                      <SelectTrigger>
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
                  </div>
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="full_name">Full Name</Label>
                    <Input
                      id="full_name"
                      value={formData.full_name}
                      onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="phone_number">Phone Number</Label>
                    <Input
                      id="phone_number"
                      value={formData.phone_number}
                      onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="grade">Grade</Label>
                    <Input
                      id="grade"
                      value={formData.grade}
                      onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                    />
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={loading}>
                      {loading ? 'Adding...' : 'Add Participant'}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
          <Label htmlFor="eventFilter">Select Event</Label>
          <Select value={selectedEventId} onValueChange={setSelectedEventId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Choose an event to view participants" />
            </SelectTrigger>
            <SelectContent>
              {events.map((event) => (
                <SelectItem key={event.id} value={event.id}>
                  {event.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {!selectedEventId ? (
          <p className="text-center text-muted-foreground py-8">Please select an event to view participants</p>
        ) : participants.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">No participants found for this event</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Phone Number</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Event</TableHead>
                <TableHead>Registration Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {participants.map((participant) => (
                <TableRow key={participant.id}>
                  <TableCell>{participant.email}</TableCell>
                  <TableCell className="font-medium">{participant.full_name}</TableCell>
                  <TableCell>{participant.phone_number || '-'}</TableCell>
                  <TableCell>{participant.grade || '-'}</TableCell>
                  <TableCell>{participant.event_name}</TableCell>
                  <TableCell>{new Date(participant.created_at).toLocaleDateString()}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex space-x-2">
                      <Button variant="ghost" size="sm" onClick={() => handleEdit(participant)}>
                        Edit
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => handleDelete(participant.id)}>
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}

        {/* Edit Participant Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit Participant</DialogTitle>
              <DialogDescription>
                Update participant information
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <Label htmlFor="edit_email">Email</Label>
                <Input
                  id="edit_email"
                  type="email"
                  value={formData.email}
                  disabled
                  className="bg-muted"
                />
              </div>
              <div>
                <Label htmlFor="edit_full_name">Full Name</Label>
                <Input
                  id="edit_full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                />
              </div>
              <div>
                <Label htmlFor="edit_phone_number">Phone Number</Label>
                <Input
                  id="edit_phone_number"
                  value={formData.phone_number}
                  onChange={(e) => setFormData({ ...formData, phone_number: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="edit_grade">Grade</Label>
                <Input
                  id="edit_grade"
                  value={formData.grade}
                  onChange={(e) => setFormData({ ...formData, grade: e.target.value })}
                />
              </div>
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Updating...' : 'Update Participant'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default ParticipantsManagement;