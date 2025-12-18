import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { setupAuth, registerAuthRoutes } from "./replit_integrations/auth";
import { WebSocketServer, WebSocket } from 'ws';
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // Setup Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // Repl Routes
  app.get(api.repls.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const userId = (req.user as any).claims.sub;
    const repls = await storage.getRepls(userId);
    res.json(repls);
  });

  app.get(api.repls.get.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const repl = await storage.getRepl(Number(req.params.id));
    if (!repl) return res.status(404).json({ message: "Repl not found" });
    res.json(repl);
  });

  app.post(api.repls.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const userId = (req.user as any).claims.sub;
    try {
      const input = api.repls.create.input.parse(req.body);
      const repl = await storage.createRepl({ ...input, userId });
      res.status(201).json(repl);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({ message: err.errors[0].message });
      } else {
        res.status(500).json({ message: "Internal Server Error" });
      }
    }
  });

  // File Routes
  app.get(api.files.list.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const files = await storage.getFiles(Number(req.params.replId));
    res.json(files);
  });

  app.post(api.files.create.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const replId = Number(req.params.replId);
    try {
      const input = api.files.create.input.parse(req.body);
      const file = await storage.createFile({ ...input, replId });
      res.status(201).json(file);
    } catch (err) {
      res.status(400).json({ message: "Invalid input" });
    }
  });

  app.put(api.files.update.path, async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).send();
    const { content } = req.body;
    const file = await storage.updateFile(Number(req.params.id), content);
    res.json(file);
  });

  // WebSocket for Terminal
  const wss = new WebSocketServer({ server: httpServer, path: '/ws/repl' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url!, `http://${req.headers.host}`);
    const replId = url.searchParams.get('id'); // Pass ID as query param

    if (!replId) {
      ws.close();
      return;
    }

    let process: ChildProcessWithoutNullStreams | null = null;
    let tempDir: string | null = null;

    ws.on('message', async (message) => {
      try {
        const data = JSON.parse(message.toString());

        if (data.type === 'run') {
          // Kill previous process if running
          if (process) {
            process.kill();
            process = null;
          }

          // Fetch Repl and Files
          const repl = await storage.getRepl(Number(replId));
          const files = await storage.getFiles(Number(replId));

          if (!repl) {
            ws.send(JSON.stringify({ type: 'output', data: 'Error: Repl not found\n' }));
            return;
          }

          // Create temp dir
          tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'repl-'));
          
          // Write files
          for (const file of files) {
            await fs.promises.writeFile(path.join(tempDir, file.name), file.content);
          }

          ws.send(JSON.stringify({ type: 'output', data: `\x1b[36m$ Running ${repl.language}...\x1b[0m\n` }));

          let command = '';
          let args: string[] = [];

          switch (repl.language) {
            case 'nodejs':
              command = 'node';
              args = ['index.js'];
              break;
            case 'python':
              command = 'python3';
              args = ['main.py'];
              break;
            case 'go':
              command = 'go';
              args = ['run', 'main.go'];
              break;
            case 'java':
              // Java needs compilation first
              await new Promise<void>((resolve, reject) => {
                const compile = spawn('javac', ['Main.java'], { cwd: tempDir });
                compile.on('close', (code) => {
                  if (code === 0) resolve();
                  else reject(new Error(`Compilation failed with code ${code}`));
                });
                compile.stderr.on('data', (data) => {
                  ws.send(JSON.stringify({ type: 'output', data: data.toString() }));
                });
              }).catch((err) => {
                ws.send(JSON.stringify({ type: 'output', data: `\x1b[31mCompilation error: ${err.message}\x1b[0m\n` }));
              });
              command = 'java';
              args = ['Main'];
              break;
            case 'cpp':
              // C++ needs compilation first
              await new Promise<void>((resolve, reject) => {
                const compile = spawn('clang++', ['main.cpp', '-o', 'main'], { cwd: tempDir });
                compile.on('close', (code) => {
                  if (code === 0) resolve();
                  else reject(new Error(`Compilation failed with code ${code}`));
                });
                compile.stderr.on('data', (data) => {
                  ws.send(JSON.stringify({ type: 'output', data: data.toString() }));
                });
              }).catch((err) => {
                ws.send(JSON.stringify({ type: 'output', data: `\x1b[31mCompilation error: ${err.message}\x1b[0m\n` }));
              });
              command = './main';
              args = [];
              break;
          }

          if (command) {
            process = spawn(command, args, { cwd: tempDir });
            
            process.stdout.on('data', (data) => {
              ws.send(JSON.stringify({ type: 'output', data: data.toString() }));
            });

            process.stderr.on('data', (data) => {
              ws.send(JSON.stringify({ type: 'output', data: data.toString() }));
            });

            process.on('close', (code) => {
              ws.send(JSON.stringify({ type: 'output', data: `\n\x1b[33m$ Process exited with code ${code}\x1b[0m\n` }));
              // Cleanup
              if (tempDir) {
                fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
                tempDir = null;
              }
              process = null;
            });

            process.on('error', (err) => {
              ws.send(JSON.stringify({ type: 'output', data: `\x1b[31mError: ${err.message}\x1b[0m\n` }));
            });
          }
        } else if (data.type === 'input' && process?.stdin) {
          process.stdin.write(data.data);
        }
      } catch (err) {
        console.error('WebSocket message error:', err);
        ws.send(JSON.stringify({ type: 'output', data: `\x1b[31mError: ${err}\x1b[0m\n` }));
      }
    });

    ws.on('close', () => {
      if (process) process.kill();
      if (tempDir) fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    });
  });

  return httpServer;
}
