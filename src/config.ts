/**
 * Config — manages Claude Desktop MCP server configuration
 *
 * Reads/writes the Claude Desktop config file to install/uninstall MCP servers.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';
import { ClaudeDesktopConfig, ClaudeMcpServerConfig, InstalledServer } from './types.js';

// Claude Desktop config location (macOS)
const CLAUDE_CONFIG_PATH = path.join(
  os.homedir(),
  'Library', 'Application Support', 'Claude', 'claude_desktop_config.json'
);

// Local mcpx state file
const MCPX_STATE_DIR = path.join(os.homedir(), '.mcpx');
const MCPX_STATE_FILE = path.join(MCPX_STATE_DIR, 'installed.json');

export class ConfigManager {
  private installed: InstalledServer[] = [];

  constructor() {
    this.loadState();
  }

  /**
   * Read the current Claude Desktop config
   */
  readClaudeConfig(): ClaudeDesktopConfig {
    try {
      if (!fs.existsSync(CLAUDE_CONFIG_PATH)) {
        return { mcpServers: {} };
      }
      const raw = fs.readFileSync(CLAUDE_CONFIG_PATH, 'utf-8');
      return JSON.parse(raw) as ClaudeDesktopConfig;
    } catch (err) {
      console.error(`[mcpx] Warning: Could not read Claude config: ${(err as Error).message}`);
      return { mcpServers: {} };
    }
  }

  /**
   * Write the Claude Desktop config (with backup)
   */
  writeClaudeConfig(config: ClaudeDesktopConfig): void {
    // Create backup
    if (fs.existsSync(CLAUDE_CONFIG_PATH)) {
      const backupPath = CLAUDE_CONFIG_PATH + '.backup';
      fs.copyFileSync(CLAUDE_CONFIG_PATH, backupPath);
    }

    // Ensure directory exists
    const dir = path.dirname(CLAUDE_CONFIG_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    fs.writeFileSync(CLAUDE_CONFIG_PATH, JSON.stringify(config, null, 2), 'utf-8');
  }

  /**
   * Install an MCP server into Claude Desktop
   */
  install(slug: string, name: string, installCommand: string): boolean {
    const config = this.readClaudeConfig();

    // Parse the install command into command + args
    const parsed = parseInstallCommand(installCommand);
    if (!parsed) {
      console.error(`[mcpx] Error: Could not parse install command: ${installCommand}`);
      return false;
    }

    // Check if already installed
    if (config.mcpServers[slug]) {
      console.error(`[mcpx] Server "${slug}" is already installed. Use "mcpx update" to reinstall.`);
      return false;
    }

    // Add to config
    config.mcpServers[slug] = parsed;
    this.writeClaudeConfig(config);

    // Track in local state
    this.installed.push({
      slug,
      name,
      installCommand,
      installedAt: new Date().toISOString(),
      config: parsed as unknown as Record<string, unknown>,
    });
    this.saveState();

    return true;
  }

  /**
   * Uninstall an MCP server from Claude Desktop
   */
  uninstall(slug: string): boolean {
    const config = this.readClaudeConfig();

    if (!config.mcpServers[slug]) {
      console.error(`[mcpx] Server "${slug}" is not installed.`);
      return false;
    }

    delete config.mcpServers[slug];
    this.writeClaudeConfig(config);

    // Remove from local state
    this.installed = this.installed.filter(s => s.slug !== slug);
    this.saveState();

    return true;
  }

  /**
   * List all installed servers
   */
  listInstalled(): InstalledServer[] {
    // Sync with actual Claude config
    const config = this.readClaudeConfig();
    const installedSlugs = new Set(Object.keys(config.mcpServers));

    // Remove any that are no longer in the config
    this.installed = this.installed.filter(s => installedSlugs.has(s.slug));

    // Add any that are in config but not tracked
    for (const [slug, serverConfig] of Object.entries(config.mcpServers)) {
      if (!this.installed.find(s => s.slug === slug)) {
        this.installed.push({
          slug,
          name: slug,
          installCommand: `${serverConfig.command} ${serverConfig.args.join(' ')}`,
          installedAt: 'unknown',
          config: serverConfig as unknown as Record<string, unknown>,
        });
      }
    }

    return this.installed;
  }

  /**
   * Load local state from disk
   */
  private loadState(): void {
    try {
      if (fs.existsSync(MCPX_STATE_FILE)) {
        const raw = fs.readFileSync(MCPX_STATE_FILE, 'utf-8');
        this.installed = JSON.parse(raw);
      }
    } catch {
      this.installed = [];
    }
  }

  /**
   * Save local state to disk
   */
  private saveState(): void {
    try {
      if (!fs.existsSync(MCPX_STATE_DIR)) {
        fs.mkdirSync(MCPX_STATE_DIR, { recursive: true });
      }
      fs.writeFileSync(MCPX_STATE_FILE, JSON.stringify(this.installed, null, 2), 'utf-8');
    } catch (err) {
      console.error(`[mcpx] Warning: Could not save state: ${(err as Error).message}`);
    }
  }
}

/**
 * Parse an install command like "npx -y @mcp/postgres-server" into { command, args }
 */
function parseInstallCommand(cmd: string): ClaudeMcpServerConfig | null {
  if (!cmd || !cmd.trim()) return null;

  // Handle common patterns
  const parts = cmd.trim().split(/\s+/);
  if (parts.length === 0) return null;

  const command = parts[0];
  const args = parts.slice(1);

  return { command, args };
}
