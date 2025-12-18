import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { z } from "zod";

export function useFiles(replId: number) {
  return useQuery({
    queryKey: [api.files.list.path, replId],
    queryFn: async () => {
      const url = buildUrl(api.files.list.path, { replId });
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch files");
      return api.files.list.responses[200].parse(await res.json());
    },
    enabled: !!replId,
  });
}

export function useCreateFile(replId: number) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async (data: { name: string; content: string }) => {
      const url = buildUrl(api.files.create.path, { replId });
      const validated = api.files.create.input.parse(data);

      const res = await fetch(url, {
        method: api.files.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 400) {
          const error = api.files.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create file");
      }
      return api.files.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.files.list.path, replId] });
      toast({ title: "File created" });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });
}

export function useUpdateFile() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({ id, content, replId }: { id: number; content: string; replId: number }) => {
      const url = buildUrl(api.files.update.path, { id });
      const validated = api.files.update.input.parse({ content });

      const res = await fetch(url, {
        method: api.files.update.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) throw new Error("Failed to update file");
      return api.files.update.responses[200].parse(await res.json());
    },
    onSuccess: (_, variables) => {
      // Invalidate the specific file list
      queryClient.invalidateQueries({ queryKey: [api.files.list.path, variables.replId] });
    },
    onError: (error) => {
      console.error("Auto-save failed:", error);
      toast({
        title: "Save failed",
        description: "Could not save your changes. Check connection.",
        variant: "destructive",
      });
    },
  });
}
