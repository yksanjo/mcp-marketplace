/**
 * Types for mcpx — MCP Server Installer
 */

/** A single MCP server from the registry */
export interface MCPServer {
  name: string;
  slug: string;
  description: string;
  npm_package: string | null;
  github_url: string | null;
  install_command: string;
  docs_url: string | null;
  homepage_url: string | null;
  category: string;
  source: string;
  author: string;
  stars: number;
  downloads: number;
}

/** A server that's been installed */
export interface InstalledServer {
  slug: string;
  name: string;
  installCommand: string;
  installedAt: string;
  config: Record<string, unknown>;
}

/** Claude Desktop MCP server config entry */
export interface ClaudeMcpServerConfig {
  command: string;
  args: string[];
  env?: Record<string, string>;
}

/** Full Claude Desktop config */
export interface ClaudeDesktopConfig {
  mcpServers: Record<string, ClaudeMcpServerConfig>;
  [key: string]: unknown;
}

/** Search result with metadata */
export interface SearchResult {
  servers: MCPServer[];
  total: number;
  query: string;
}

/** CLI options for search */
export interface SearchOptions {
  category?: string;
  limit?: number;
  source?: string;
}
