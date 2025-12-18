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
      const data = JSON.parse(message.toString());

      if (data.type === 'run') {
        if (process) {
          process.kill();
        }

        // Fetch Repl and Files
        const repl = await storage.getRepl(Number(replId));
        const files = await storage.getFiles(Number(replId));

        if (!repl) return;

        // Create temp dir
        tempDir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'repl-'));
        
        // Write files
        for (const file of files) {
          await fs.promises.writeFile(path.join(tempDir, file.name), file.content);
        }

        let command = '';
        let args: string[] = [];

        switch (repl.language) {
            case 'nodejs':
                command = 'node';
                args = ['index.js'];
                break;
            case 'python':
                command = 'python3';
                args = ['main.py']; // Assuming main file
                break;
            case 'go':
                command = 'go';
                args = ['run', 'main.go'];
                break;
            case 'java':
                // Java needs compilation
                await new Promise<void>((resolve, reject) => {
                     const compile = spawn('javac', ['Main.java'], { cwd: tempDir! });
                     compile.on('close', (code) => code === 0 ? resolve() : reject());
                }).catch(() => {
                    ws.send(JSON.stringify({ type: 'output', data: 'Compilation failed\n' }));
                    return;
                });
                command = 'java';
                args = ['Main'];
                break;
            case 'cpp':
                await new Promise<void>((resolve, reject) => {
                     const compile = spawn('clang++', ['main.cpp', '-o', 'main'], { cwd: tempDir! });
                     compile.on('close', (code) => code === 0 ? resolve() : reject());
                }).catch(() => {
                    ws.send(JSON.stringify({ type: 'output', data: 'Compilation failed\n' }));
                    return;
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
                 ws.send(JSON.stringify({ type: 'output', data: `\nProcess exited with code ${code}\n` }));
                 // Cleanup
                 if (tempDir) {
                     fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
                 }
            });
        }
      } else if (data.type === 'input') {
          if (process) {
              process.stdin.write(data.data);
          }
      }
    });

    ws.on('close', () => {
      if (process) process.kill();
      if (tempDir) fs.promises.rm(tempDir, { recursive: true, force: true }).catch(() => {});
    });
  });

  return httpServer;
}
