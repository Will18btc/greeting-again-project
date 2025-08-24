import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Calendar, Users, BarChart, Settings, LogOut } from 'lucide-react';
import EventsManagement from '@/components/dashboard/EventsManagement';
import ParticipantsManagement from '@/components/dashboard/ParticipantsManagement';
import AttendanceStats from '@/components/dashboard/AttendanceStats';
import AdminManagement from '@/components/dashboard/AdminManagement';

const Dashboard = () => {
  const { user, profile, loading, signOut } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && (!user || !profile || (profile.role !== 'admin' && profile.role !== 'superadmin'))) {
      navigate('/auth');
    }
  }, [user, profile, loading, navigate]);

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10">
      <header className="border-b bg-background/80 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <div className="flex items-center space-x-4">
            <h1 className="text-2xl font-bold">
              Atten<span className="text-primary">do</span> Dashboard
            </h1>
            <Badge variant={profile.role === 'superadmin' ? 'default' : 'secondary'}>
              {profile.role}
            </Badge>
          </div>
          <div className="flex items-center space-x-4">
            <span className="text-sm text-muted-foreground">
              Welcome, {profile.full_name || profile.email}
            </span>
            <Button variant="ghost" size="sm" onClick={handleSignOut}>
              <LogOut className="w-4 h-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="events" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="events" className="flex items-center space-x-2">
              <Calendar className="w-4 h-4" />
              <span>Events</span>
            </TabsTrigger>
            <TabsTrigger value="participants" className="flex items-center space-x-2">
              <Users className="w-4 h-4" />
              <span>Participants</span>
            </TabsTrigger>
            <TabsTrigger value="stats" className="flex items-center space-x-2">
              <BarChart className="w-4 h-4" />
              <span>Statistics</span>
            </TabsTrigger>
            {profile.role === 'superadmin' && (
              <TabsTrigger value="admins" className="flex items-center space-x-2">
                <Settings className="w-4 h-4" />
                <span>Admins</span>
              </TabsTrigger>
            )}
          </TabsList>

          <TabsContent value="events">
            <EventsManagement />
          </TabsContent>

          <TabsContent value="participants">
            <ParticipantsManagement />
          </TabsContent>

          <TabsContent value="stats">
            <AttendanceStats />
          </TabsContent>

          {profile.role === 'superadmin' && (
            <TabsContent value="admins">
              <AdminManagement />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
};

export default Dashboard;