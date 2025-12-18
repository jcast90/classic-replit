import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "wouter";
import Editor from "@monaco-editor/react";
import { useAuth } from "@/hooks/use-auth";
import { useRepl, useRepls } from "@/hooks/use-repls";
import { useFiles, useCreateFile, useUpdateFile } from "@/hooks/use-files";
import { useTerminal } from "@/hooks/use-terminal";
import { Sidebar } from "@/components/layout";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import { 
  Play, 
  FileCode, 
  Plus, 
  Loader2, 
  ChevronLeft,
  Save
} from "lucide-react";
import { clsx } from "clsx";
import type { File } from "@shared/schema";

export default function ReplPage() {
  const { id } = useParams<{ id: string }>();
  const replId = Number(id);
  const { user, isLoading: authLoading } = useAuth();
  const { data: repl, isLoading: replLoading } = useRepl(replId);
  
  if (authLoading || replLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background text-primary">
        <Loader2 className="w-10 h-10 animate-spin" />
      </div>
    );
  }

  if (!repl) return <div>Repl not found</div>;

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Mini Sidebar */}
      <aside className="w-14 border-r flex flex-col items-center py-4 bg-card z-10">
        <Link href="/">
          <div className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground mb-4 transition-colors">
            <ChevronLeft className="w-5 h-5" />
          </div>
        </Link>
        <div className="w-8 h-8 rounded bg-primary/20 flex items-center justify-center text-primary font-bold">
          {repl.language[0].toUpperCase()}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <ReplHeader repl={repl} />
        <ReplWorkspace replId={replId} language={repl.language} />
      </div>
    </div>
  );
}

function ReplHeader({ repl }: { repl: any }) {
  return (
    <header className="h-14 border-b flex items-center justify-between px-4 bg-card/50 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <h1 className="font-semibold text-sm">{repl.title}</h1>
        <span className="px-2 py-0.5 rounded-full text-xs bg-muted text-muted-foreground">
          {repl.language}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <Button size="sm" variant="ghost" className="text-muted-foreground">
          <Save className="w-4 h-4 mr-2" />
          Auto-saved
        </Button>
      </div>
    </header>
  );
}

function ReplWorkspace({ replId, language }: { replId: number; language: string }) {
  const { data: files, isLoading: filesLoading } = useFiles(replId);
  const { mutate: createFile } = useCreateFile(replId);
  const { mutate: updateFile } = useUpdateFile();
  
  const [activeFileId, setActiveFileId] = useState<number | null>(null);
  const terminalRef = useRef<HTMLDivElement>(null);
  const { runCommand } = useTerminal({ replId, terminalRef });
  const [isRunning, setIsRunning] = useState(false);

  // Set initial active file once loaded
  useEffect(() => {
    if (files && files.length > 0 && activeFileId === null) {
      // Prefer main file if exists, otherwise first file
      const mainFile = files.find(f => f.name.startsWith('main') || f.name.startsWith('index'));
      setActiveFileId(mainFile ? mainFile.id : files[0].id);
    }
  }, [files]);

  const activeFile = files?.find(f => f.id === activeFileId);

  const handleRun = () => {
    setIsRunning(true);
    let cmd = "";
    switch (language) {
      case "nodejs": cmd = "node index.js"; break;
      case "python": cmd = "python3 main.py"; break;
      case "go": cmd = "go run main.go"; break;
      case "java": cmd = "javac Main.java && java Main"; break;
      case "cpp": cmd = "g++ main.cpp -o main && ./main"; break;
    }
    runCommand(cmd);
    
    // Simulate running state for visual feedback
    setTimeout(() => setIsRunning(false), 1000);
  };

  const handleEditorChange = (value: string | undefined) => {
    if (value !== undefined && activeFile) {
      // Debounced save could go here, for now just updating react-query cache via mutation would be too frequent
      // Real implementation would use a debounced mutation
      updateFile({ id: activeFile.id, content: value, replId });
    }
  };

  return (
    <ResizablePanelGroup direction="horizontal" className="flex-1">
      {/* File Explorer */}
      <ResizablePanel defaultSize={15} minSize={10} maxSize={20} className="bg-card/30 border-r border-white/5">
        <div className="flex items-center justify-between p-3 border-b border-white/5">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Files</span>
          <Button 
            variant="ghost" 
            size="icon" 
            className="h-6 w-6"
            onClick={() => createFile({ name: 'new_file.js', content: '' })}
          >
            <Plus className="w-3 h-3" />
          </Button>
        </div>
        <ScrollArea className="h-[calc(100vh-8rem)]">
          <div className="p-2 space-y-1">
            {files?.map((file) => (
              <div
                key={file.id}
                onClick={() => setActiveFileId(file.id)}
                className={clsx(
                  "flex items-center gap-2 px-3 py-2 text-sm rounded-md cursor-pointer transition-colors",
                  activeFileId === file.id 
                    ? "bg-primary/10 text-primary font-medium" 
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <FileCode className="w-4 h-4 opacity-70" />
                {file.name}
              </div>
            ))}
          </div>
        </ScrollArea>
      </ResizablePanel>

      <ResizableHandle className="w-1 bg-border/50 hover:bg-primary transition-colors" />

      {/* Editor & Terminal Split */}
      <ResizablePanel defaultSize={85}>
        <ResizablePanelGroup direction="vertical">
          
          {/* Editor Area */}
          <ResizablePanel defaultSize={70} className="relative">
            {activeFile ? (
              <Editor
                height="100%"
                theme="vs-dark"
                path={activeFile.name}
                defaultLanguage={language === "nodejs" ? "javascript" : language}
                defaultValue={activeFile.content}
                onChange={handleEditorChange}
                options={{
                  minimap: { enabled: false },
                  fontSize: 14,
                  fontFamily: "'JetBrains Mono', monospace",
                  padding: { top: 16 },
                  scrollBeyondLastLine: false,
                  smoothScrolling: true,
                }}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                Select a file to edit
              </div>
            )}
            
            {/* Floating Run Button */}
            <div className="absolute top-4 right-6 z-10">
              <Button 
                size="sm" 
                onClick={handleRun}
                className="shadow-lg shadow-green-500/20 bg-green-600 hover:bg-green-500 text-white font-semibold transition-all hover:scale-105 active:scale-95"
              >
                {isRunning ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Play className="w-4 h-4 mr-2 fill-current" />}
                Run
              </Button>
            </div>
          </ResizablePanel>

          <ResizableHandle className="h-1 bg-border/50 hover:bg-primary transition-colors" />

          {/* Terminal Area */}
          <ResizablePanel defaultSize={30} minSize={10} className="bg-[#1e293b]">
            <div className="h-8 bg-slate-800 border-b border-white/5 px-4 flex items-center justify-between">
              <span className="text-xs font-mono text-slate-400">CONSOLE</span>
              <div className="flex gap-1.5">
                <div className="w-2.5 h-2.5 rounded-full bg-slate-600" />
                <div className="w-2.5 h-2.5 rounded-full bg-slate-600" />
              </div>
            </div>
            <div className="h-[calc(100%-2rem)] p-2">
              <div 
                ref={terminalRef} 
                className="h-full w-full rounded-md overflow-hidden" 
              />
            </div>
          </ResizablePanel>

        </ResizablePanelGroup>
      </ResizablePanel>
    </ResizablePanelGroup>
  );
}
