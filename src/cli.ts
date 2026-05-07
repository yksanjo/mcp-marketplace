#!/usr/bin/env node

/**
 * mcpx — MCP Server Installer CLI
 *
 * Usage:
 *   mcpx search <query>     Search for MCP servers
 *   mcpx install <slug>     Install an MCP server
 *   mcpx list               List installed servers
 *   mcpx remove <slug>      Uninstall an MCP server
 *   mcpx info <slug>        Show server details
 *   mcpx categories         List all categories
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { Registry } from './registry.js';
import { ConfigManager } from './config.js';
import { MCPServer } from './types.js';

const program = new Command();
const registry = new Registry();
const config = new ConfigManager();

program
  .name('mcpx')
  .description('MCP Server Installer — npm-style CLI for discovering and installing MCP servers')
  .version('1.0.0');

// ─── search ────────────────────────────────────────────────────────────────

program
  .command('search')
  .description('Search for MCP servers')
  .argument('<query>', 'Search query (e.g., "postgres", "slack", "github")')
  .option('-c, --category <category>', 'Filter by category')
  .option('-l, --limit <number>', 'Maximum results', '20')
  .option('--source <source>', 'Filter by source (glama, npm, official)')
  .action(async (query: string, options: { category?: string; limit: string; source?: string }) => {
    await registry.load();

    const result = registry.search(query, {
      category: options.category,
      limit: parseInt(options.limit, 10) || 20,
      source: options.source,
    });

    if (result.servers.length === 0) {
      console.log(chalk.yellow(`\n  No servers found matching "${query}"`));
      console.log(chalk.dim('  Try a different search term or use "mcpx categories" to browse\n'));
      return;
    }

    console.log(chalk.bold(`\n  Found ${result.total} server(s) for "${query}"\n`));

    const table: string[] = [];
    for (const server of result.servers) {
      const stars = server.stars > 0 ? chalk.yellow(`★ ${server.stars}`) : chalk.dim('☆ 0');
      const name = chalk.cyan(server.slug);
      const desc = truncate(server.description, 60);
      const install = chalk.dim(server.install_command || 'npx -y ' + server.npm_package || 'N/A');

      table.push(`  ${name}`);
      table.push(`  ${desc}`);
      table.push(`  ${stars}  ${install}`);
      table.push('');
    }

    console.log(table.join('\n'));
    console.log(chalk.dim(`  Tip: mcpx install <slug> to install a server\n`));
  });

// ─── install ───────────────────────────────────────────────────────────────

program
  .command('install')
  .description('Install an MCP server into Claude Desktop')
  .argument('<slug>', 'Server slug (e.g., "postgres-server")')
  .action(async (slug: string) => {
    await registry.load();

    const server = registry.getBySlug(slug);
    if (!server) {
      console.log(chalk.red(`\n  Server "${slug}" not found in registry.\n`));
      console.log(chalk.dim('  Search for servers first: mcpx search <query>\n'));
      return;
    }

    const installCmd = server.install_command || `npx -y ${server.npm_package}`;
    if (!installCmd) {
      console.log(chalk.red(`\n  No install command available for "${server.name}".\n`));
      return;
    }

    console.log(chalk.bold(`\n  Installing: ${chalk.cyan(server.name)}\n`));
    console.log(`  ${chalk.dim(server.description)}`);
    console.log(`  ${chalk.dim('Command:')} ${installCmd}\n`);

    const success = config.install(server.slug, server.name, installCmd);

    if (success) {
      console.log(chalk.green(`  ✓ "${server.name}" installed successfully!\n`));
      console.log(chalk.dim('  Restart Claude Desktop to use this server.\n'));
    } else {
      console.log(chalk.red(`  ✗ Failed to install "${server.name}".\n`));
    }
  });

// ─── list ──────────────────────────────────────────────────────────────────

program
  .command('list')
  .alias('ls')
  .description('List installed MCP servers')
  .action(() => {
    const installed = config.listInstalled();

    if (installed.length === 0) {
      console.log(chalk.yellow('\n  No MCP servers installed.\n'));
      console.log(chalk.dim('  Search and install one: mcpx search <query>\n'));
      return;
    }

    console.log(chalk.bold(`\n  Installed MCP Servers (${installed.length})\n`));

    for (const s of installed) {
      const name = chalk.cyan(s.slug);
      const cmd = chalk.dim(s.installCommand);
      const date = chalk.gray(s.installedAt !== 'unknown' ? new Date(s.installedAt).toLocaleDateString() : '?');
      console.log(`  ${name}  ${date}`);
      console.log(`  ${cmd}`);
      console.log('');
    }

    console.log(chalk.dim('  Config: ~/Library/Application Support/Claude/claude_desktop_config.json\n'));
  });

// ─── remove ────────────────────────────────────────────────────────────────

program
  .command('remove')
  .alias('rm')
  .description('Uninstall an MCP server from Claude Desktop')
  .argument('<slug>', 'Server slug to remove')
  .action((slug: string) => {
    const success = config.uninstall(slug);

    if (success) {
      console.log(chalk.green(`\n  ✓ "${slug}" uninstalled.\n`));
      console.log(chalk.dim('  Restart Claude Desktop for changes to take effect.\n'));
    } else {
      console.log(chalk.red(`\n  ✗ Could not uninstall "${slug}".\n`));
    }
  });

// ─── info ──────────────────────────────────────────────────────────────────

program
  .command('info')
  .description('Show detailed information about an MCP server')
  .argument('<slug>', 'Server slug')
  .action(async (slug: string) => {
    await registry.load();

    const server = registry.getBySlug(slug);
    if (!server) {
      console.log(chalk.red(`\n  Server "${slug}" not found.\n`));
      return;
    }

    console.log('');
    console.log(chalk.bold(`  ${server.name}`));
    console.log(`  ${chalk.dim(server.slug)}`);
    console.log('');
    console.log(`  ${server.description}`);
    console.log('');
    console.log(`  ${chalk.bold('Category:')}   ${server.category}`);
    console.log(`  ${chalk.bold('Author:')}     ${server.author}`);
    console.log(`  ${chalk.bold('Source:')}     ${server.source}`);
    console.log(`  ${chalk.bold('Stars:')}      ${server.stars > 0 ? `★ ${server.stars}` : 'N/A'}`);
    console.log(`  ${chalk.bold('Downloads:')}  ${server.downloads > 0 ? server.downloads.toLocaleString() : 'N/A'}`);

    if (server.install_command) {
      console.log(`  ${chalk.bold('Install:')}    ${server.install_command}`);
    }
    if (server.npm_package) {
      console.log(`  ${chalk.bold('NPM:')}        ${server.npm_package}`);
    }
    if (server.github_url) {
      console.log(`  ${chalk.bold('GitHub:')}     ${server.github_url}`);
    }
    if (server.docs_url) {
      console.log(`  ${chalk.bold('Docs:')}       ${server.docs_url}`);
    }
    if (server.homepage_url) {
      console.log(`  ${chalk.bold('Homepage:')}   ${server.homepage_url}`);
    }

    console.log('');
    console.log(chalk.dim(`  Install: mcpx install ${server.slug}\n`));
  });

// ─── categories ────────────────────────────────────────────────────────────

program
  .command('categories')
  .description('List all available categories')
  .action(async () => {
    await registry.load();

    const categories = registry.getCategories();

    console.log(chalk.bold(`\n  Categories (${registry.count} total servers)\n`));

    for (const cat of categories) {
      const name = chalk.cyan(cat.name);
      const count = chalk.dim(`(${cat.count} servers)`);
      console.log(`  ${name}  ${count}`);
    }

    console.log('');
    console.log(chalk.dim('  Search by category: mcpx search <query> --category <name>\n'));
  });

// ─── Parse args ────────────────────────────────────────────────────────────

program.parse(process.argv);

// Show help if no command
if (!process.argv.slice(2).length) {
  program.outputHelp();
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function truncate(str: string, max: number): string {
  if (str.length <= max) return str;
  return str.slice(0, max - 3) + '...';
}
