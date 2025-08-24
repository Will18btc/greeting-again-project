import { Button } from "@/components/ui/button";
import heroImage from "@/assets/hero-gradient.jpg";

const Hero = () => {
  return (
    <section className="min-h-screen flex items-center justify-center relative overflow-hidden bg-gradient-subtle">
      {/* Background Image */}
      <div 
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: `url(${heroImage})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat'
        }}
      />
      
      {/* Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-hero opacity-10" />
      
      {/* Content */}
      <div className="relative z-10 text-center px-4 max-w-4xl mx-auto">
        <h1 className="text-5xl md:text-7xl font-bold bg-gradient-primary bg-clip-text text-transparent mb-6 animate-in slide-in-from-bottom-10 duration-1000">
          Welcome to the Future
        </h1>
        
        <p className="text-xl md:text-2xl text-muted-foreground mb-8 max-w-2xl mx-auto leading-relaxed animate-in slide-in-from-bottom-10 duration-1000 delay-200">
          Experience the next generation of digital innovation with our cutting-edge platform designed for tomorrow's visionaries.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center animate-in slide-in-from-bottom-10 duration-1000 delay-500">
          <Button 
            variant="hero" 
            size="lg"
            className="shadow-glow hover:shadow-elegant transition-all duration-300 hover:scale-105"
          >
            Get Started
          </Button>
          
          <Button 
            variant="outline" 
            size="lg"
            className="border-primary/30 hover:border-primary transition-all duration-300"
          >
            Learn More
          </Button>
        </div>
      </div>
      
      {/* Floating Elements */}
      <div className="absolute top-1/4 left-10 w-20 h-20 bg-primary/20 rounded-full blur-xl animate-pulse" />
      <div className="absolute bottom-1/4 right-10 w-32 h-32 bg-primary-glow/20 rounded-full blur-2xl animate-pulse delay-1000" />
      <div className="absolute top-1/2 right-1/4 w-16 h-16 bg-primary/10 rounded-full blur-lg animate-pulse delay-500" />
    </section>
  );
};

export default Hero;