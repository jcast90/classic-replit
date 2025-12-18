import { useEffect, useRef, useState } from "react";
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import "xterm/css/xterm.css";

interface UseTerminalProps {
  replId: number;
  terminalRef: React.RefObject<HTMLDivElement>;
}

export function useTerminal({ replId, terminalRef }: UseTerminalProps) {
  const [isConnected, setIsConnected] = useState(false);
  const xtermRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    if (!terminalRef.current || xtermRef.current) return;

    // Initialize xterm
    const term = new Terminal({
      cursorBlink: true,
      fontSize: 14,
      fontFamily: "'JetBrains Mono', monospace",
      theme: {
        background: '#1e293b', // matches slate-800
        foreground: '#e2e8f0', // matches slate-200
        cursor: '#38bdf8',
        selectionBackground: 'rgba(56, 189, 248, 0.3)',
      },
    });

    const fitAddon = new FitAddon();
    term.loadAddon(fitAddon);
    term.open(terminalRef.current);
    fitAddon.fit();

    xtermRef.current = term;
    fitAddonRef.current = fitAddon;

    // Handle terminal input
    term.onData((data) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // Resize observer
    const resizeObserver = new ResizeObserver(() => {
      fitAddon.fit();
    });
    resizeObserver.observe(terminalRef.current);

    return () => {
      resizeObserver.disconnect();
      term.dispose();
      xtermRef.current = null;
    };
  }, [terminalRef]);

  useEffect(() => {
    if (!replId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws/repl?id=${replId}`;
    
    console.log('Connecting to WebSocket:', wsUrl);
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      if (xtermRef.current) {
        xtermRef.current.clear();
        xtermRef.current.write('Connected to Replit Clone container...\r\n');
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      xtermRef.current?.write('WebSocket error: ' + error + '\r\n');
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'output' && xtermRef.current) {
          // Ensure lines end with proper carriage return + line feed
          let output = msg.data;
          if (!output.endsWith('\n')) {
            output += '\r\n';
          } else if (!output.endsWith('\r\n')) {
            output = output.replace(/\n/g, '\r\n');
          }
          xtermRef.current.write(output);
        }
      } catch (e) {
        console.error('Failed to parse WS message', e);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      xtermRef.current?.write('\r\nConnection lost. Reconnecting...\r\n');
      // Simple reconnect logic could go here
    };

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [replId]);

  const runCommand = (command: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      console.log('Running code');
      wsRef.current.send(JSON.stringify({ type: 'run' }));
    } else {
      console.warn('WebSocket not connected. State:', wsRef.current?.readyState);
    }
  };

  return { isConnected, runCommand };
}
