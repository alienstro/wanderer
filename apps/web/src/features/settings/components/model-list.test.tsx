import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { FreeModelView } from "@wanderer/shared";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ModelList } from "./model-list";

const freeModels: FreeModelView[] = [
  { id: "f1", displayName: "DeepSeek V3", energyPrice: 1, isDefault: true, isActive: true },
  { id: "f2", displayName: "Gemma", energyPrice: 2, isDefault: false, isActive: false },
];

function stubApi(models = freeModels) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/free-models/f2/activate") && init?.method === "POST") {
      return Response.json(freeModels);
    }
    if (url.endsWith("/free-models")) {
      return Response.json(models);
    }
    return Response.json({ error: "not_found" }, { status: 404 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderTiles() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ModelList />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ModelList", () => {
  it("shows a row for each model of the admin with its price, and the active one is checked", async () => {
    stubApi();
    renderTiles();
    const active = await screen.findByRole("radio", { name: /DeepSeek V3/ });
    expect(active).toBeChecked();
    expect(active.closest("label")).toHaveTextContent("1 energy for each reply");
    expect(screen.getByRole("radio", { name: /Gemma/ })).not.toBeChecked();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("with no model, says that no model is available", async () => {
    stubApi([]);
    renderTiles();
    expect(await screen.findByText("No model is available now. Try again later.")).toBeInTheDocument();
  });

  it("a click on a free model sends POST /free-models/<id>/activate", async () => {
    const fetchMock = stubApi();
    renderTiles();
    await userEvent.click(await screen.findByRole("radio", { name: /Gemma/ }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("/free-models/f2/activate"), expect.objectContaining({ method: "POST" })),
    );
  });
});
