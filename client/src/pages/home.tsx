import { useState } from "react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { useRepls, useCreateRepl } from "@/hooks/use-repls";
import { Navbar } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { LanguageBadge } from "@/components/language-badge";
import { Loader2, Plus, Code2, Terminal, Cpu } from "lucide-react";
import { LANGUAGES } from "@shared/schema";

export default function Home() {
  const { user, isAuthenticated, isLoading: authLoading } = useAuth();
  const { data: repls, isLoading: replsLoading } = useRepls();
  
  if (authLoading) return <div className="h-screen flex items-center justify-center bg-background"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      
      {isAuthenticated ? (
        <main className="flex-1 container mx-auto px-4 py-8 max-w-7xl">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
              <h1 className="text-3xl font-bold tracking-tight mb-2">My Repls</h1>
              <p className="text-muted-foreground">Pick up where you left off or start something new.</p>
            </div>
            <CreateReplButton />
          </div>

          {replsLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-48 rounded-xl bg-card/50 animate-pulse border border-white/5" />
              ))}
            </div>
          ) : repls?.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {repls?.map((repl, i) => (
                <motion.div
                  key={repl.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link href={`/repl/${repl.id}`}>
                    <Card className="h-full hover:border-primary/50 hover:shadow-lg hover:shadow-primary/5 transition-all duration-300 cursor-pointer group bg-card border-white/5">
                      <CardHeader className="pb-3">
                        <div className="flex justify-between items-start">
                          <CardTitle className="text-lg font-mono truncate pr-4 group-hover:text-primary transition-colors">
                            {repl.title}
                          </CardTitle>
                          <LanguageBadge lang={repl.language} />
                        </div>
                      </CardHeader>
                      <CardContent className="pb-3">
                        <div className="flex items-center gap-2 text-sm text-muted-foreground">
                          <Cpu className="w-4 h-4" />
                          <span>Env: {repl.language} runtime</span>
                        </div>
                      </CardContent>
                      <CardFooter className="pt-3 border-t border-white/5">
                        <span className="text-xs text-muted-foreground ml-auto">
                          Created {new Date(repl.createdAt || "").toLocaleDateString()}
                        </span>
                      </CardFooter>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </main>
      ) : (
        <LandingPage />
      )}
    </div>
  );
}

function CreateReplButton() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState(LANGUAGES[0]);
  const { mutate, isPending } = useCreateRepl();
  const { user } = useAuth();

  const handleCreate = () => {
    if (!user) return;
    mutate(
      { title, language, userId: user.id }, 
      { onSuccess: () => setOpen(false) }
    );
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="lg" className="shadow-lg shadow-primary/20 hover:shadow-primary/40 transition-all">
          <Plus className="w-4 h-4 mr-2" />
          New Repl
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create a new Repl</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Name</Label>
            <Input 
              placeholder="my-awesome-project" 
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="font-mono"
            />
          </div>
          <div className="space-y-2">
            <Label>Language</Label>
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((lang) => (
                  <SelectItem key={lang} value={lang} className="font-mono">
                    {lang}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button onClick={handleCreate} disabled={isPending || !title}>
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Create Repl"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EmptyState() {
  return (
    <div className="text-center py-20 bg-card/30 rounded-3xl border border-dashed border-white/10">
      <div className="bg-primary/10 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-6">
        <Code2 className="w-8 h-8 text-primary" />
      </div>
      <h3 className="text-xl font-bold mb-2">No Repls yet</h3>
      <p className="text-muted-foreground max-w-sm mx-auto mb-8">
        Start coding instantly in your browser with a fully configured environment.
      </p>
      <CreateReplButton />
    </div>
  );
}

function LandingPage() {
  return (
    <main className="flex-1 flex flex-col justify-center items-center text-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-3xl -z-10" />
      
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-3xl space-y-8"
      >
        <div className="inline-block px-4 py-1.5 rounded-full bg-primary/10 text-primary font-medium text-sm border border-primary/20 mb-4">
          Welcome to the future of coding
        </div>
        
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight bg-gradient-to-r from-white to-white/50 bg-clip-text text-transparent pb-2">
          Build software <br /> fast, directly in browser.
        </h1>
        
        <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
          An instant IDE for Node.js, Python, Go, C++, and Java. 
          Collaborate, code, and deploy without setup.
        </p>
        
        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-8">
          <a href="/api/login">
            <Button size="lg" className="h-14 px-8 text-lg shadow-xl shadow-primary/20 hover:scale-105 transition-transform">
              Start Coding Now
            </Button>
          </a>
          <Button size="lg" variant="outline" className="h-14 px-8 text-lg hover:bg-white/5">
            View Documentation
          </Button>
        </div>

        <div className="pt-16 grid grid-cols-2 md:grid-cols-4 gap-4 max-w-4xl mx-auto opacity-70">
          {['Node.js', 'Python', 'Go', 'Java'].map((lang) => (
            <div key={lang} className="flex items-center justify-center gap-2 p-4 rounded-xl border border-white/5 bg-white/5">
              <Terminal className="w-4 h-4" />
              <span className="font-mono font-bold">{lang}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </main>
  );
}
