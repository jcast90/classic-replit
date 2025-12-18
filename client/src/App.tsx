import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/home";
import ReplPage from "@/pages/repl";
import { useAuth } from "@/hooks/use-auth";

function Router() {
  const { isLoading } = useAuth();
  
  if (isLoading) {
    return null; // Let the layout/page handle loading states or show a global spinner here
  }

  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/repl/:id" component={ReplPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Router />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
