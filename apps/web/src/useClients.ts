import { loadClients } from "./api";
import type { ClientsSnapshot } from "./types";
import { useLiveResource } from "./useLiveResource";

export const useClients = (active: boolean) =>
  useLiveResource<ClientsSnapshot>(active, loadClients, "Falha ao carregar clientes");
