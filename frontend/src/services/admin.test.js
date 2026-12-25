// Tests du service admin : lecture de la liste paginée des comptes.
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./api", () => ({ api: { get: vi.fn() } }));
import { api } from "./api";
import { fetchUsers } from "./admin";

const compte = (id) => ({ id, nom: `Compte ${id}`, role: "utilisateur", est_actif: true, date_inscription: "2026-12-01T10:00:00Z" });

describe("fetchUsers", () => {
  beforeEach(() => api.get.mockReset());

  it("lit toutes les pages tant que l'API donne une page suivante", async () => {
    api.get
      .mockResolvedValueOnce({ data: { count: 3, next: "page=2", results: [compte(1), compte(2)] } })
      .mockResolvedValueOnce({ data: { count: 3, next: null, results: [compte(3)] } });

    const comptes = await fetchUsers({ q: "awa" });

    expect(comptes.map((c) => c.id)).toEqual([1, 2, 3]);
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(api.get).toHaveBeenLastCalledWith("/admin/utilisateurs", { params: { q: "awa", role: undefined, page: 2 } });
  });

  it("s'arrête à 50 pages même si l'API annonce toujours une suite", async () => {
    api.get.mockResolvedValue({ data: { count: 9999, next: "suite", results: [compte(1)] } });

    const comptes = await fetchUsers();

    expect(api.get).toHaveBeenCalledTimes(50);
    expect(comptes).toHaveLength(50);
  });
});
