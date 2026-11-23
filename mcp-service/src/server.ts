import express, { type Express, type NextFunction, type Request, type Response } from "express";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { ErrorCode, McpError } from "@modelcontextprotocol/sdk/types.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { toSafeError } from "./errors";
import {
  COUNTY_INVALID_TYPE,
  COUNTY_INVALID_VALUE,
  FIND_RESOURCES_ANNOTATIONS,
  LEGAL_NOTICE,
  SERVER_INSTRUCTIONS,
  TOOL_ANNOTATIONS,
  buildReviewPetitionPrompt,
  parseReviewCounty,
} from "./legal";
import {
  allowedHostnames,
  clientKey,
  createHostCheck,
  createOriginCheck,
  createRateLimiter,
  parseOrigins,
  parseTrustProxy,
  rpcError,
} from "./middleware";
import { MAX_TIMER_DELAY_MS, positiveIntegerEnv } from "./env";
import { JsonRpcBodySchema, MAX_BATCH, SessionIdSchema } from "./schemas";
import {
  CHECK_PETITION_DESCRIPTION,
  CHECK_PETITION_INPUT_SHAPE,
  CHECK_PETITION_OUTPUT_SHAPE,
  CHECK_PETITION_TOOL_NAME,
  citationWithPage,
  executeCheckPetition,
  formatCheckPetitionText,
} from "./tools/check-petition";
import {
  EXPLAIN_RULE_DESCRIPTION,
  EXPLAIN_RULE_INPUT_SHAPE,
  EXPLAIN_RULE_OUTPUT_SHAPE,
  EXPLAIN_RULE_TOOL_NAME,
  executeExplainRule,
} from "./tools/explain-rule";
import {
  FIND_RESOURCES_DESCRIPTION,
  FIND_RESOURCES_INPUT_SHAPE,
  FIND_RESOURCES_OUTPUT_SHAPE,
  FIND_RESOURCES_TOOL_NAME,
  executeFindResources,
} from "./tools/find-resources";
import {
  LIST_RULES_DESCRIPTION,
  LIST_RULES_INPUT_SHAPE,
  LIST_RULES_OUTPUT_SHAPE,
  LIST_RULES_TOOL_NAME,
  executeListRules,
} from "./tools/list-rules";

export interface ServerConfig {
  /** One origin, or several separated by commas. Exact match, no wildcard. */
  allowedOrigin?: string;
  /** Extra host names the service answers to, besides the origins' hosts and loopback. */
  allowedHosts?: string[];
  rateLimitMaxRequests?: number;
  rateLimitWindowMs?: number;
  /** Express "trust proxy" value. Defaults to private ranges, where Traefik sits. */
  trustProxy?: boolean | number | string;
  /** A session with no request for this long is closed. Default 5 minutes. */
  sessionIdleMs?: number;
  /** Most sessions open at once. Default 100. */
  maxSessions?: number;
  /** Most check_petition calls admitted at once. Default 2. */
  maxCheckPetitionsInFlight?: number;
  /** Clock, for tests. */
  now?: () => number;
  /** Optional test hook that runs after a check_petition call is admitted. */
  checkPetitionAdmissionHook?: () => Promise<void>;
  mapServiceUrl?: string;
  mapServiceTimeoutMs?: number;
}

export interface SessionRecord {
  transport: StreamableHTTPServerTransport;
  server: McpServer;
  lastSeen: number;
  clientKey: string;
  activeRequests: number;
}

export const DEFAULT_SESSION_IDLE_MS = 5 * 60_000;
export const DEFAULT_MAX_SESSIONS = 100;
export const MAX_SESSIONS_PER_CLIENT = 3;
export const MAX_CHECK_PETITION_IN_FLIGHT = 2;

/** A tool failure the caller can read. The text is fixed or names fields only, never input values. */
function toolError(err: unknown) {
  return { content: [{ type: "text" as const, text: toSafeError(err).message }], isError: true };
}

function toolOk(result: object, text?: string) {
  const body = text ?? JSON.stringify(result, null, 2);
  return {
    content: [{ type: "text" as const, text: body }],
    structuredContent: result as Record<string, unknown>,
  };
}

/**
 * Builds and configures the McpServer instance with the PO-0100 petition tools, rule resources, and prompts.
 */
export function createMcpServer(config: ServerConfig = {}): McpServer {
  const server = new McpServer(
    {
      name: "po-checker-mcp",
      version: "1.1.3",
    },
    { instructions: SERVER_INSTRUCTIONS },
  );

  server.registerTool(
    CHECK_PETITION_TOOL_NAME,
    {
      title: "Check a PO-0100 petition",
      description: CHECK_PETITION_DESCRIPTION,
      inputSchema: CHECK_PETITION_INPUT_SHAPE,
      outputSchema: CHECK_PETITION_OUTPUT_SHAPE,
      annotations: TOOL_ANNOTATIONS,
    },
    async (rawArgs) => {
      try {
        const result = await executeCheckPetition(rawArgs);
        return toolOk(result, formatCheckPetitionText(result));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    LIST_RULES_TOOL_NAME,
    {
      title: "List petition checks",
      description: LIST_RULES_DESCRIPTION,
      inputSchema: LIST_RULES_INPUT_SHAPE,
      outputSchema: LIST_RULES_OUTPUT_SHAPE,
      annotations: TOOL_ANNOTATIONS,
    },
    async (rawArgs) => {
      try {
        return toolOk(executeListRules(rawArgs));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    EXPLAIN_RULE_TOOL_NAME,
    {
      title: "Explain one petition check",
      description: EXPLAIN_RULE_DESCRIPTION,
      inputSchema: EXPLAIN_RULE_INPUT_SHAPE,
      outputSchema: EXPLAIN_RULE_OUTPUT_SHAPE,
      annotations: TOOL_ANNOTATIONS,
    },
    async (rawArgs) => {
      try {
        return toolOk(executeExplainRule(rawArgs));
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerTool(
    FIND_RESOURCES_TOOL_NAME,
    {
      title: "Find local legal resources",
      description: FIND_RESOURCES_DESCRIPTION,
      inputSchema: FIND_RESOURCES_INPUT_SHAPE,
      outputSchema: FIND_RESOURCES_OUTPUT_SHAPE,
      annotations: FIND_RESOURCES_ANNOTATIONS,
    },
    async (rawArgs) => {
      try {
        const result = await executeFindResources(rawArgs, {
          mapServiceUrl: config.mapServiceUrl,
          timeoutMs: config.mapServiceTimeoutMs,
        });
        return {
          ...toolOk(result),
          ...(result.error ? { isError: true } : {}),
        };
      } catch (err) {
        return toolError(err);
      }
    },
  );

  server.registerResource(
    "rules",
    "po-checker://rules",
    {
      title: "PO-0100 rule catalog",
      description:
        "Every check_petition rule with its title, severity, form section, and citation. This is legal information, not legal advice. It does not tell the user what to write.",
      mimeType: "application/json",
    },
    async (uri) => {
      const listed = executeListRules();
      const rules = listed.rules.map((rule) => ({
        ruleId: rule.ruleId,
        title: rule.title,
        severity: rule.severity,
        formSection: rule.formSection,
        citation: citationWithPage(rule.citations),
      }));
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: "application/json",
            text: JSON.stringify({ rules, count: rules.length, disclaimer: LEGAL_NOTICE }, null, 2),
          },
        ],
      };
    },
  );

  server.registerResource(
    "rule",
    new ResourceTemplate("po-checker://rules/{ruleId}", {
      list: async () => {
        const listed = executeListRules();
        return {
          resources: listed.rules.map((rule) => ({
            uri: `po-checker://rules/${rule.ruleId}`,
            name: rule.ruleId,
            title: rule.title,
            mimeType: "application/json",
          })),
        };
      },
    }),
    {
      title: "One PO-0100 rule",
      description:
        "The catalog entry for one rule id, including the citation and when the check applies. This is legal information, not legal advice. It does not tell the user what to write.",
      mimeType: "application/json",
    },
    async (uri, variables) => {
      const ruleId = typeof variables.ruleId === "string" ? variables.ruleId : "";
      try {
        const result = executeExplainRule({ ruleId });
        return {
          contents: [
            {
              uri: uri.href,
              mimeType: "application/json",
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch {
        throw new McpError(
          ErrorCode.InvalidParams,
          "Unknown rule id. Use list_rules or po-checker://rules to see valid ids.",
        );
      }
    },
  );

  server.registerPrompt(
    "review_petition",
    {
      title: "Review a PO-0100 petition",
      description:
        "Walk through a consistency check of a draft Indiana PO-0100 petition. For legal aid advocates, court staff, and developers. This is legal information, not legal advice. Do not draft petition text.",
      argsSchema: {
        county: z
          .any()
          .optional()
          .describe(
            'Optional Indiana county, used only if the helper also looks up filing or help resources. Up to 100 letters, spaces, periods, apostrophes, or hyphens. Example: "St. Joseph".',
          ),
      },
    },
    (args) => {
      let county: string | undefined;
      try {
        county = parseReviewCounty(args.county);
      } catch (err) {
        const code = err instanceof Error ? err.message : "";
        const message = code === "COUNTY_INVALID_TYPE" ? COUNTY_INVALID_TYPE : COUNTY_INVALID_VALUE;
        throw new McpError(ErrorCode.InvalidParams, message);
      }
      return {
        messages: [
          {
            role: "user" as const,
            content: { type: "text" as const, text: buildReviewPetitionPrompt(county) },
          },
        ],
      };
    },
  );

  return server;
}

type AsyncHandler = (req: Request, res: Response) => Promise<void>;

/** Runs a route and turns any failure into a fixed 500, so an error never carries input or logs. */
function route(handler: AsyncHandler) {
  return (req: Request, res: Response): void => {
    handler(req, res).catch(() => {
      if (!res.headersSent) rpcError(res, 500, -32603, "Internal server error");
      else res.end();
    });
  };
}

/**
 * Creates the Express web application with Streamable HTTP MCP routes.
 *
 * Request order matters: rate limit first (cheapest, and it runs before any body is read), then
 * the Host and Origin checks, then routing. The body is parsed only on POST /mcp.
 */
export function createApp(config: ServerConfig = {}): {
  app: Express;
  sessions: Map<string, SessionRecord>;
  /** Closes sessions idle past the limit. Returns how many were closed. */
  sweepIdleSessions: () => Promise<number>;
  /** The timer that calls sweepIdleSessions. Unref'd so it never keeps the process alive. */
  sweeper: NodeJS.Timeout;
  /** Stops the sweeper. Open sessions are closed by closeAllSessions. */
  close: () => void;
  closeAllSessions: () => Promise<void>;
} {
  const origins = parseOrigins(
    config.allowedOrigin || process.env.ALLOWED_ORIGIN || "https://po-checker.chadwicklabs.com",
  );
  const hostnames = allowedHostnames(
    origins,
    config.allowedHosts ?? (process.env.ALLOWED_HOSTS || "").split(","),
  );
  const now = config.now ?? Date.now;
  const idleMs = config.sessionIdleMs ?? positiveIntegerEnv(
    process.env.MCP_SESSION_IDLE_MINUTES,
    DEFAULT_SESSION_IDLE_MS / 60_000,
    Math.floor(MAX_TIMER_DELAY_MS / 60_000),
  ) * 60_000;
  const maxSessions = config.maxSessions ?? positiveIntegerEnv(process.env.MCP_MAX_SESSIONS, DEFAULT_MAX_SESSIONS);
  const maxCheckPetitionsInFlight =
    config.maxCheckPetitionsInFlight ??
    positiveIntegerEnv(process.env.MCP_MAX_CHECK_PETITION_IN_FLIGHT, MAX_CHECK_PETITION_IN_FLIGHT);

  const app = express();
  const sessions = new Map<string, SessionRecord>();
  let initializing = 0;
  const initializingByClient = new Map<string, number>();
  let checkPetitionsInFlight = 0;

  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy ?? parseTrustProxy(process.env.TRUST_PROXY));

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    next();
  });

  // 1. Per-client rate limit, before anything is read.
  app.use(
    createRateLimiter({
      maxRequests: config.rateLimitMaxRequests ?? positiveIntegerEnv(process.env.MCP_RATE_LIMIT_PER_MINUTE, 60),
      windowMs: config.rateLimitWindowMs ?? 60_000,
    }),
  );
  // 2. DNS rebinding defence: Host must be ours, Origin (when sent) must be on the list.
  app.use(createHostCheck(hostnames));
  app.use(createOriginCheck(origins));

  const healthHandler = (_req: Request, res: Response) => {
    res.json({ status: "ok", service: "po-mcp" });
  };
  app.get("/health", healthHandler);
  app.get("/mcp/health", healthHandler);

  // 3. Body: 64 KB cap, JSON only, never inflated. Applied to POST /mcp only.
  const parseBody = express.json({ limit: "64kb", inflate: false, type: () => true, strict: false });
  const bodyGate = (req: Request, res: Response, next: NextFunction): void => {
    if (req.headers["content-encoding"] && req.headers["content-encoding"] !== "identity") {
      rpcError(res, 415, -32700, "Compressed request bodies are not accepted.");
      return;
    }
    if (!/^application\/json\s*(;|$)/i.test(req.headers["content-type"] || "")) {
      rpcError(res, 415, -32700, "Content-Type must be application/json.");
      return;
    }
    parseBody(req, res, (err?: unknown) => {
      if (!err) {
        next();
        return;
      }
      const status = (err as { status?: number }).status;
      if (status === 413) rpcError(res, 413, -32700, "Payload too large. Request body exceeds the 64 KB limit.");
      else if (status === 415) rpcError(res, 415, -32700, "Request body encoding is not accepted.");
      else rpcError(res, 400, -32700, "Request body is not valid JSON.");
    });
  };

  async function closeSession(id: string): Promise<void> {
    const record = sessions.get(id);
    sessions.delete(id);
    if (!record) return;
    try {
      await record.transport.close();
    } catch {
      // closing is best effort
    }
    try {
      await record.server.close();
    } catch {
      // closing is best effort
    }
  }

  async function sweepIdleSessions(): Promise<number> {
    const cutoff = now() - idleMs;
    const stale = [...sessions]
      .filter(([, record]) => record.activeRequests === 0 && record.lastSeen <= cutoff)
      .map(([id]) => id);
    await Promise.all(stale.map(closeSession));
    return stale.length;
  }

  async function closeAllSessions(): Promise<void> {
    await Promise.all([...sessions.keys()].map(closeSession));
  }

  const sweeper = setInterval(
    () => void sweepIdleSessions().catch(() => undefined),
    Math.max(1000, Math.min(60_000, Math.floor(idleMs / 2))),
  );
  sweeper.unref();

  function sessionFor(req: Request, res: Response): SessionRecord | null {
    const header = req.headers["mcp-session-id"];
    const parsed = SessionIdSchema.safeParse(header);
    if (!parsed.success) {
      rpcError(res, header === undefined ? 400 : 404, -32001, header === undefined ? "Missing mcp-session-id header" : "Session not found");
      return null;
    }
    const record = sessions.get(parsed.data);
    if (!record) {
      rpcError(res, 404, -32001, "Session not found");
      return null;
    }
    record.lastSeen = now();
    return record;
  }

  // MCP Streamable HTTP POST handler
  app.post(
    "/mcp",
    bodyGate,
    route(async (req, res) => {
      if (Array.isArray(req.body) && req.body.length > MAX_BATCH) {
        rpcError(res, 400, -32600, `A JSON-RPC batch may contain at most ${MAX_BATCH} messages.`);
        return;
      }
      const body = JsonRpcBodySchema.safeParse(req.body);
      if (!body.success) {
        rpcError(res, 400, -32600, "Request is not a valid JSON-RPC 2.0 message.");
        return;
      }

      const messages = Array.isArray(body.data) ? body.data : [body.data];
      const toolCalls = messages.filter((message) => message.method === "tools/call").length;
      const petitionCalls = messages.filter(
        (message) => message.method === "tools/call" && message.params?.name === CHECK_PETITION_TOOL_NAME,
      ).length;
      if (toolCalls > 1) {
        rpcError(res, 400, -32600, "A request may contain at most one tools/call message.");
        return;
      }
      // The process-wide admission cap (MCP_MAX_CHECK_PETITION_IN_FLIGHT) and the per-client rate
      // limiter (MCP_RATE_LIMIT_PER_MINUTE) are both environment-configured backstops. The class
      // demo sets both very high so they do not act as its primary traffic control.
      if (petitionCalls && checkPetitionsInFlight >= maxCheckPetitionsInFlight) {
        res.setHeader("Retry-After", "1");
        rpcError(res, 503, -32000, "Too many check_petition calls are in progress. Try again shortly.");
        return;
      }

      if (petitionCalls) checkPetitionsInFlight += 1;
      try {
        if (petitionCalls && config.checkPetitionAdmissionHook) {
          await config.checkPetitionAdmissionHook();
        }
        if (req.headers["mcp-session-id"] !== undefined) {
          const record = sessionFor(req, res);
          if (record) {
            record.activeRequests += 1;
            try {
              await record.transport.handleRequest(req, res, req.body);
            } finally {
              record.activeRequests -= 1;
            }
          }
          return;
        }

        if (messages.some((m) => m.method === "initialize")) {
          const owner = clientKey(req);
          const owned = () => [...sessions].filter(([, record]) => record.clientKey === owner);
          // Count this request before any await. Two initializes that both read the old count
          // and then wait on an eviction can each open a session and exceed the per-client cap.
          initializing += 1;
          initializingByClient.set(owner, (initializingByClient.get(owner) ?? 0) + 1);
          try {
            const others = () => owned().length + (initializingByClient.get(owner) ?? 0) - 1;
            if (others() >= MAX_SESSIONS_PER_CLIENT) {
              const oldest = owned().filter(([, record]) => record.activeRequests === 0).sort((a, b) => a[1].lastSeen - b[1].lastSeen)[0];
              if (oldest) await closeSession(oldest[0]);
              else {
                res.setHeader("Retry-After", "1");
                rpcError(res, 503, -32000, "Too many active sessions for this client. Try again shortly.");
                return;
              }
              if (others() >= MAX_SESSIONS_PER_CLIENT) {
                res.setHeader("Retry-After", "1");
                rpcError(res, 503, -32000, "Too many active sessions for this client. Try again shortly.");
                return;
              }
            }
            // This request is already in `initializing`, so the cap is exceeded only above maxSessions.
            if (sessions.size + initializing > maxSessions) await sweepIdleSessions();
            if (sessions.size + initializing > maxSessions) {
              res.setHeader("Retry-After", "60");
              rpcError(res, 503, -32000, "Too many open sessions. Try again later.");
              return;
            }
            const server = createMcpServer(config);
            const transport = new StreamableHTTPServerTransport({
              sessionIdGenerator: () => randomUUID(),
              // The session is recorded only once initialize has succeeded, so a failed or malformed
              // initialize leaves nothing behind.
              onsessioninitialized: (id) => {
                sessions.set(id, { transport, server, lastSeen: now(), clientKey: owner, activeRequests: 0 });
              },
            });
            transport.onclose = () => {
              if (transport.sessionId) sessions.delete(transport.sessionId);
            };
            try {
              await server.connect(transport);
              await transport.handleRequest(req, res, req.body);
            } finally {
              if (!transport.sessionId || !sessions.has(transport.sessionId)) {
                void transport.close().catch(() => undefined);
                void server.close().catch(() => undefined);
              }
            }
          } finally {
            initializing -= 1;
            const remaining = (initializingByClient.get(owner) ?? 1) - 1;
            if (remaining) initializingByClient.set(owner, remaining);
            else initializingByClient.delete(owner);
          }
          return;
        }

        // Stateless request (no session was asked for). The server and transport live for this
        // one request only.
        const server = createMcpServer(config);
        const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
        res.on("close", () => {
          void transport.close().catch(() => undefined);
          void server.close().catch(() => undefined);
        });
        await server.connect(transport);
        await transport.handleRequest(req, res, req.body);
      } finally {
        if (petitionCalls) checkPetitionsInFlight -= 1;
      }
    }),
  );

  // MCP Streamable HTTP GET handler (SSE connection for a session)
  app.get(
    "/mcp",
    route(async (req, res) => {
      const record = sessionFor(req, res);
      if (record) {
        record.activeRequests += 1;
        try {
          await record.transport.handleRequest(req, res);
        } finally {
          record.activeRequests -= 1;
        }
      }
    }),
  );

  // MCP Streamable HTTP DELETE handler (terminate a session)
  app.delete(
    "/mcp",
    route(async (req, res) => {
      const record = sessionFor(req, res);
      if (!record) return;
      const id = String(req.headers["mcp-session-id"]);
      try {
        await record.transport.handleRequest(req, res);
      } finally {
        await closeSession(id);
      }
    }),
  );

  app.all("/mcp", (_req, res) => {
    res.setHeader("Allow", "GET, POST, DELETE, OPTIONS");
    rpcError(res, 405, -32000, "Method not allowed");
  });

  app.use((_req, res) => {
    rpcError(res, 404, -32000, "Not found");
  });

  // Last resort. The default Express handler would log the error, and an error can hold input.
  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (!res.headersSent) rpcError(res, 500, -32603, "Internal server error");
    else res.end();
  });

  return {
    app,
    sessions,
    sweepIdleSessions,
    sweeper,
    close: () => clearInterval(sweeper),
    closeAllSessions,
  };
}

/**
 * Starts the standalone HTTP server.
 */
export function startServer(port = Number(process.env.PORT || 8080)) {
  const { app, closeAllSessions, close } = createApp();

  const server = app.listen(port, () => {
    console.log(`po-mcp listening on port ${port}`);
  });
  server.headersTimeout = 10_000;
  server.requestTimeout = 15_000;
  server.keepAliveTimeout = 5_000;

  const shutdown = async () => {
    close();
    await closeAllSessions();
    server.close(() => {
      process.exit(0);
    });
    server.closeAllConnections();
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
