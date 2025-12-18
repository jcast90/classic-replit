import { z } from 'zod';
import { insertReplSchema, insertFileSchema, repls, files } from './schema';

export const errorSchemas = {
  validation: z.object({ message: z.string(), field: z.string().optional() }),
  notFound: z.object({ message: z.string() }),
  internal: z.object({ message: z.string() }),
};

export const api = {
  repls: {
    list: {
      method: 'GET' as const,
      path: '/api/repls',
      responses: { 200: z.array(z.custom<typeof repls.$inferSelect>()) },
    },
    get: {
      method: 'GET' as const,
      path: '/api/repls/:id',
      responses: { 200: z.custom<typeof repls.$inferSelect>(), 404: errorSchemas.notFound },
    },
    create: {
      method: 'POST' as const,
      path: '/api/repls',
      input: insertReplSchema,
      responses: { 201: z.custom<typeof repls.$inferSelect>(), 400: errorSchemas.validation },
    },
  },
  files: {
    list: {
      method: 'GET' as const,
      path: '/api/repls/:replId/files',
      responses: { 200: z.array(z.custom<typeof files.$inferSelect>()) },
    },
    create: {
      method: 'POST' as const,
      path: '/api/repls/:replId/files',
      input: insertFileSchema.omit({ replId: true }),
      responses: { 201: z.custom<typeof files.$inferSelect>(), 400: errorSchemas.validation },
    },
    update: {
      method: 'PUT' as const,
      path: '/api/files/:id',
      input: z.object({ content: z.string() }),
      responses: { 200: z.custom<typeof files.$inferSelect>(), 404: errorSchemas.notFound },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
