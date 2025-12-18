import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import {
  Terminal,
  Code2,
  Settings,
  LogOut,
  User as UserIcon,
  Plus,
} from "lucide-react";

export function Navbar() {
  const { user, logout } = useAuth();

  return (
    <nav className="h-16 border-b bg-card/50 backdrop-blur-sm flex items-center justify-between px-6 z-50">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="flex items-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
        >
          <div className="bg-primary p-1.5 rounded-lg shadow-lg shadow-primary/20">
            <Terminal className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="font-mono font-bold text-lg tracking-tight">
            classic replit
          </span>
        </Link>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              My Repls
            </Link>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium hidden sm:block">
                {user.email}
              </span>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => logout()}
                className="hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </div>
        ) : (
          <Link href="/api/login">
            <Button size="sm">Log In</Button>
          </Link>
        )}
      </div>
    </nav>
  );
}

export function Sidebar({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const isActive = (path: string) => location === path;

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      <aside className="w-16 border-r flex flex-col items-center py-6 bg-card">
        <div className="space-y-4 w-full px-3">
          <Link href="/">
            <div
              className={`p-3 rounded-xl transition-all cursor-pointer ${
                isActive("/")
                  ? "bg-primary text-primary-foreground shadow-md"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Code2 className="w-5 h-5 mx-auto" />
            </div>
          </Link>

          <div className="w-full h-px bg-border/50" />

          <div className="p-3 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-all cursor-pointer">
            <Settings className="w-5 h-5 mx-auto" />
          </div>
        </div>

        <div className="mt-auto px-3 w-full">
          <div className="p-3 rounded-xl bg-muted/50 text-muted-foreground cursor-pointer">
            <UserIcon className="w-5 h-5 mx-auto" />
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-hidden flex flex-col">{children}</main>
    </div>
  );
}
