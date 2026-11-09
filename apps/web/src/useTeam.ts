import { loadTeam } from "./api";
import type { TeamSnapshot } from "./types";
import { useLiveResource } from "./useLiveResource";

export const useTeam = (active: boolean) =>
  useLiveResource<TeamSnapshot>(active, loadTeam, "Falha ao carregar a equipe");
