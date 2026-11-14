import express, { type Express, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import {
  createCorsMiddleware,
  createRateLimiter,
  handleBodySizeError,
} from "./middleware";
import {
  CHECK_PETITION_DESCRIPTION,
  CHECK_PETITION_TOOL_NAME,
  executeCheckPetition,
} from "./tools/check-petition";
import {
  FIND_RESOURCES_DESCRIPTION,
  FIND_RESOURCES_TOOL_NAME,
  executeFindResources,
} from "./tools/find-resources";
import {
  LIST_RULES_DESCRIPTION,
  LIST_RULES_TOOL_NAME,
  executeListRules,
} from "./tools/list-rules";

export interface ServerConfig {
  allowedOrigin?: string;
  rateLimitMaxRequests?: number;
  rateLimitWindowMs?: number;
  mapServiceUrl?: string;
  mapServiceTimeoutMs?: number;
}

export interface SessionRecord {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
}

/**
 * Builds and configures the McpServer instance with the 3 PO-0100 petition tools.
 */
export function createMcpServer(config: ServerConfig = {}): McpServer {
  const server = new McpServer({
    name: "po-checker-mcp",
    version: "1.0.0",
  });

  // Tool 1: check_petition
  server.registerTool(
    CHECK_PETITION_TOOL_NAME,
    {
      description: CHECK_PETITION_DESCRIPTION,
      inputSchema: {
        petition: z
          .any()
          .optional()
          .describe("Petition answers containing petitioner, respondent, incidents, grounds, relief, etc."),
        extras: z
          .any()
          .optional()
          .describe("Optional form extras such as case details, weapons, or animals"),
        answers: z
          .any()
          .optional()
          .describe("Optional wrapped answers object { petition, extras }"),
      },
    },
    async (rawArgs) => {
      const result = await executeCheckPetition(rawArgs);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  // Tool 2: list_rules
  server.registerTool(
    LIST_RULES_TOOL_NAME,
    {
      description: LIST_RULES_DESCRIPTION,
      inputSchema: {
        severity: z
          .enum(["likely-denial", "worth-checking", "info"])
          .optional()
          .describe("Optional severity level filter"),
      },
    },
    async (rawArgs) => {
      const result = executeListRules(rawArgs);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  // Tool 3: find_resources
  server.registerTool(
    FIND_RESOURCES_TOOL_NAME,
    {
      description: FIND_RESOURCES_DESCRIPTION,
      inputSchema: {
        county: z
          .string()
          .optional()
          .describe("Indiana county to find resources for, e.g. Monroe or Marion"),
        category: z
          .enum(["court", "legal_aid", "advocacy", "other"])
          .optional()
          .describe("Resource category"),
        query: z
          .string()
          .optional()
          .describe("Search term matching name, city, address, or notes"),
      },
    },
    async (rawArgs) => {
      const result = await executeFindResources(rawArgs, {
        mapServiceUrl: config.mapServiceUrl,
        timeoutMs: config.mapServiceTimeoutMs,
      });

      if (result.error) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify(result, null, 2),
            },
          ],
          isError: true,
        };
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    },
  );

  return server;
}

/**
 * Creates the Express web application with Streamable HTTP MCP routes.
 */
export function createApp(config: ServerConfig = {}): {
  app: Express;
  sessions: Map<string, SessionRecord>;
} {
  const allowedOrigin =
    config.allowedOrigin ||
    process.env.ALLOWED_ORIGIN ||
    "https://po-checker.chadwicklabs.com";

  const app = express();
  const sessions = new Map<string, SessionRecord>();

  // 1. Strict CORS validation: allow only the configured origin, never wildcard.
  app.use(createCorsMiddleware(allowedOrigin));

  // 2. Strict body size cap: 64 KB limit.
  app.use(express.json({ limit: "64kb" }));
  app.use(handleBodySizeError);

  // 3. Rate limiting per IP.
  app.use(
    createRateLimiter({
      maxRequests: config.rateLimitMaxRequests ?? Number(process.env.MCP_RATE_LIMIT_PER_MINUTE || 60),
      windowMs: config.rateLimitWindowMs ?? 60_000,
    }),
  );

  // Health check endpoints
  const healthHandler = (_req: Request, res: Response) => {
    res.json({
      status: "ok",
      service: "po-mcp",
      sessions: sessions.size,
    });
  };
  app.get("/health", healthHandler);
  app.get("/mcp/health", healthHandler);

  // MCP Streamable HTTP POST handler
  app.post("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;

    try {
      if (sessionId) {
        const session = sessions.get(sessionId);
        if (!session) {
          res.status(404).json({
            jsonrpc: "2.0",
            error: {
              code: -32001,
              message: "Session not found",
            },
            id: null,
          });
          return;
        }
        await session.transport.handleRequest(req, res, req.body);
        return;
      }

      const isInit = req.body && typeof req.body === "object" && req.body.method === "initialize";

      if (isInit) {
        const sessionId = randomUUID();
        const server = createMcpServer(config);
        const transport = new StreamableHTTPServerTransport({
          sessionIdGenerator: () => sessionId,
        });
        sessions.set(sessionId, { transport, server });

        transport.onclose = () => {
          sessions.delete(sessionId);
        };

        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
        return;
      }

      // Stateless request (when no session is requested)
      const server = createMcpServer(config);
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });

      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);

      res.on("close", () => {
        transport.close();
        server.close();
      });
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal server error",
          },
          id: null,
        });
      }
    }
  });

  // MCP Streamable HTTP GET handler (SSE connection for a session)
  app.get("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    if (!sessionId) {
      res.status(400).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: "Missing mcp-session-id header",
        },
        id: null,
      });
      return;
    }

    const session = sessions.get(sessionId);
    if (!session) {
      res.status(404).json({
        jsonrpc: "2.0",
        error: {
          code: -32001,
          message: "Session not found",
        },
        id: null,
      });
      return;
    }

    await session.transport.handleRequest(req, res);
  });

  // MCP Streamable HTTP DELETE handler (terminate a session)
  app.delete("/mcp", async (req: Request, res: Response) => {
    const sessionId = req.headers["mcp-session-id"] as string | undefined;
    if (!sessionId) {
      res.status(400).json({
        jsonrpc: "2.0",
        error: {
          code: -32000,
          message: "Missing mcp-session-id header",
        },
        id: null,
      });
      return;
    }

    const session = sessions.get(sessionId);
    if (!session) {
      res.status(404).json({
        jsonrpc: "2.0",
        error: {
          code: -32001,
          message: "Session not found",
        },
        id: null,
      });
      return;
    }

    try {
      await session.transport.handleRequest(req, res);
    } finally {
      sessions.delete(sessionId);
    }
  });

  return { app, sessions };
}

/**
 * Starts the standalone HTTP server.
 */
export function startServer(port = Number(process.env.PORT || 8080)) {
  const { app, sessions } = createApp();

  const server = app.listen(port, () => {
    console.log(`po-mcp listening on port ${port}`);
  });

  const shutdown = async () => {
    for (const [id, { transport }] of sessions) {
      try {
        await transport.close();
      } catch {
        // ignore errors on close
      }
      sessions.delete(id);
    }
    server.close(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  return server;
}

// Start server if directly executed
const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  startServer();
}
