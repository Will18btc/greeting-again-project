import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-primary/10 flex items-center justify-center p-4">
      <div className="max-w-4xl mx-auto text-center">
        <div className="mb-12">
          <h1 className="text-5xl font-bold text-foreground mb-4">
            Atten<span className="text-primary">do</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Simple and elegant event attendance tracking system. Choose your role to get started.
          </p>
        </div>

        <div className="max-w-md mx-auto">
          <Card className="border-2 hover:border-primary/50 transition-colors cursor-pointer"
                onClick={() => navigate('/auth')}>
            <CardHeader className="text-center pb-4">
              <div className="mx-auto mb-4 p-3 bg-primary/10 rounded-full w-fit">
                <Users className="w-8 h-8 text-primary" />
              </div>
              <CardTitle className="text-2xl">Admin Login</CardTitle>
              <CardDescription>
                Sign in to manage events and attendance
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button 
                size="lg" 
                className="w-full"
                onClick={() => navigate('/auth')}
              >
                Admin Login
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="mt-12 text-sm text-muted-foreground">
          <p>Track attendance • Manage events • Export reports</p>
        </div>
      </div>
    </div>
  );
};

export default Home;