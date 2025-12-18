import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertRepl } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export function useRepls() {
  return useQuery({
    queryKey: [api.repls.list.path],
    queryFn: async () => {
      const res = await fetch(api.repls.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch repls");
      return api.repls.list.responses[200].parse(await res.json());
    },
  });
}

export function useRepl(id: number) {
  return useQuery({
    queryKey: [api.repls.get.path, id],
    queryFn: async () => {
      const url = buildUrl(api.repls.get.path, { id });
      const res = await fetch(url, { credentials: "include" });
      if (res.status === 404) throw new Error("Repl not found");
      if (!res.ok) throw new Error("Failed to fetch repl");
      return api.repls.get.responses[200].parse(await res.json());
    },
    enabled: !!id,
  });
}

export function useCreateRepl() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  return useMutation({
    mutationFn: async (data: InsertRepl) => {
      // Validate with schema first
      const validated = api.repls.create.input.parse(data);
      
      const res = await fetch(api.repls.create.path, {
        method: api.repls.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validated),
        credentials: "include",
      });

      if (!res.ok) {
        if (res.status === 400) {
          const error = api.repls.create.responses[400].parse(await res.json());
          throw new Error(error.message);
        }
        throw new Error("Failed to create repl");
      }
      return api.repls.create.responses[201].parse(await res.json());
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [api.repls.list.path] });
      toast({
        title: "Repl created!",
        description: `Started ${data.title} environment.`,
      });
      setLocation(`/repl/${data.id}`);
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
