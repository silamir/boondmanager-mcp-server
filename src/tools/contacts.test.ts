import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { registerContactTools } from "./contacts.js";
import * as boondClient from "../services/boond-client.js";

function createMockServer() {
  return {
    registerTool: vi.fn(),
  } as unknown as McpServer;
}

function getHandler(server: McpServer, name: string) {
  const call = vi.mocked(server.registerTool).mock.calls.find((c) => c[0] === name);
  if (!call) throw new Error(`tool ${name} not registered`);
  return call[2] as (params: unknown) => Promise<unknown>;
}

describe("registerContactTools", () => {
  let server: McpServer;

  beforeEach(() => {
    server = createMockServer();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("updates via PUT /contacts/{id}/information (issue #134)", async () => {
    registerContactTools(server);
    const apiSpy = vi
      .spyOn(boondClient, "apiRequest")
      .mockResolvedValue({ data: { id: "9", type: "contact", attributes: {} } } as never);

    const handler = getHandler(server, "boond_contacts_update");
    await handler({ id: "9", phone1: "+33769594357" });

    const [path, method] = apiSpy.mock.calls[0];
    // The base resource returns 405 on PATCH; updates target the
    // /information sub-resource with PUT.
    expect(path).toBe("/contacts/9/information");
    expect(method).toBe("PUT");
  });

  it("should register CRUD tools + 6 tab tools = 11 total", () => {
    registerContactTools(server);
    expect(server.registerTool).toHaveBeenCalledTimes(11);
  });

  it("should register all CRUD tools", () => {
    registerContactTools(server);
    const names = vi.mocked(server.registerTool).mock.calls.map((c) => c[0]);
    expect(names).toContain("boond_contacts_search");
    expect(names).toContain("boond_contacts_get");
    expect(names).toContain("boond_contacts_create");
    expect(names).toContain("boond_contacts_update");
    expect(names).toContain("boond_contacts_delete");
  });

  it("should register all 6 tab tools", () => {
    registerContactTools(server);
    const names = vi.mocked(server.registerTool).mock.calls.map((c) => c[0]);
    expect(names).toContain("boond_contacts_information");
    expect(names).toContain("boond_contacts_actions");
    expect(names).toContain("boond_contacts_opportunities");
    expect(names).toContain("boond_contacts_projects");
    expect(names).toContain("boond_contacts_orders");
    expect(names).toContain("boond_contacts_invoices");
  });

  it("should register tab tools as readOnly and non-destructive", () => {
    registerContactTools(server);
    const tabCalls = vi
      .mocked(server.registerTool)
      .mock.calls.filter(
        (c) =>
          typeof c[0] === "string" &&
          [
            "boond_contacts_information",
            "boond_contacts_actions",
            "boond_contacts_opportunities",
            "boond_contacts_projects",
            "boond_contacts_orders",
            "boond_contacts_invoices",
          ].includes(c[0] as string)
      );

    expect(tabCalls).toHaveLength(6);
    for (const call of tabCalls) {
      const [, metadata] = call;
      expect(metadata.annotations?.readOnlyHint).toBe(true);
      expect(metadata.annotations?.destructiveHint).toBe(false);
    }
  });
});

describe("contact handlers (#245)", () => {
  let server: McpServer;
  beforeEach(() => {
    server = createMockServer();
    registerContactTools(server);
  });
  afterEach(() => vi.restoreAllMocks());

  it("create attaches the company as a relationship when given, and only then", async () => {
    const apiSpy = vi
      .spyOn(boondClient, "apiRequest")
      .mockResolvedValue({ data: { id: "3", type: "contact", attributes: {} } } as never);
    await getHandler(server, "boond_contacts_create")({ firstName: "Jean", lastName: "Dupont", companyId: "6420" });
    await getHandler(server, "boond_contacts_create")({ firstName: "Sans", lastName: "Société" });
    expect(apiSpy.mock.calls[0][2]).toEqual({
      data: {
        type: "contact",
        attributes: { firstName: "Jean", lastName: "Dupont" },
        relationships: { company: { data: { id: "6420", type: "company" } } },
      },
    });
    expect(apiSpy.mock.calls[1][2]).toEqual({
      data: { type: "contact", attributes: { firstName: "Sans", lastName: "Société" } },
    });
  });

  it("sends city, postcode and title under the attribute names Boond stores", async () => {
    const apiSpy = vi
      .spyOn(boondClient, "apiRequest")
      .mockResolvedValue({ data: { id: "3", type: "contact", attributes: {} } } as never);
    await getHandler(
      server,
      "boond_contacts_create"
    )({
      firstName: "Léa",
      lastName: "Fictive",
      city: "Rouen",
      postcode: "76000",
      title: "Directrice des opérations",
    });
    await getHandler(server, "boond_contacts_update")({ id: "3", title: "DSI" });
    // BoondManager ignores `city` and `title` without error: they must become
    // `town` and `function`.
    expect(apiSpy.mock.calls[0][2]).toEqual({
      data: {
        type: "contact",
        attributes: {
          firstName: "Léa",
          lastName: "Fictive",
          postcode: "76000",
          town: "Rouen",
          function: "Directrice des opérations",
        },
      },
    });
    expect(apiSpy.mock.calls[1][2]).toEqual({
      data: { type: "contact", id: "3", attributes: { function: "DSI" } },
    });
  });

  it("update PUTs /contacts/{id}/information with the id in the body", async () => {
    const apiSpy = vi
      .spyOn(boondClient, "apiRequest")
      .mockResolvedValue({ data: { id: "3", type: "contact", attributes: {} } } as never);
    await getHandler(server, "boond_contacts_update")({ id: "3", email1: "j@x.fr" });
    expect(apiSpy.mock.calls[0]).toEqual([
      "/contacts/3/information",
      "PUT",
      { data: { type: "contact", id: "3", attributes: { email1: "j@x.fr" } } },
    ]);
  });

  it("tab tools read `/contacts/{id}/{tab}`", async () => {
    const apiSpy = vi.spyOn(boondClient, "apiRequest").mockResolvedValue({ data: [] } as never);
    await getHandler(server, "boond_contacts_opportunities")({ id: "3" });
    expect(apiSpy.mock.calls[0][0]).toBe("/contacts/3/opportunities");
  });
});
