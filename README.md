# mcpx — MCP Server Installer

> **npm-style CLI for discovering and installing MCP (Model Context Protocol) servers into Claude Desktop.**

```bash
# Search for servers
mcpx search postgres

# Install with one command
mcpx install postgres-server

# List installed servers
mcpx list

# Remove a server
mcpx remove postgres-server
```

## Why mcpx?

Installing MCP servers for Claude Desktop is currently a manual process — find the right npm package, edit `claude_desktop_config.json`, get the syntax right. **mcpx** automates all of that.

- **Search** 5,000+ MCP servers from the registry
- **Install** with a single command — auto-configures Claude Desktop
- **Manage** installed servers with simple CLI commands
- **Discover** by category, keyword, or popularity

## Installation

```bash
npm install -g mcpx
```

Or run directly:

```bash
npx mcpx search postgres
```

## Usage

### Search for servers

```bash
# Search by keyword
mcpx search postgres

# Filter by category
mcpx search slack --category communication

# Limit results
mcpx search database --limit 10
```

### Install a server

```bash
mcpx install postgres-server
```

This automatically adds the server to your Claude Desktop config (`claude_desktop_config.json`). Restart Claude Desktop to use it.

### List installed servers

```bash
mcpx list
# or
mcpx ls
```

### Remove a server

```bash
mcpx remove postgres-server
# or
mcpx rm postgres-server
```

### View server details

```bash
mcpx info postgres-server
```

### Browse categories

```bash
mcpx categories
```

## How it works

1. **`mcpx search`** queries a registry of 5,000+ MCP servers (scraped from Glama, npm, GitHub, and Awesome MCP lists)
2. **`mcpx install`** adds the server entry to `~/Library/Application Support/Claude/claude_desktop_config.json`
3. **`mcpx list`** reads your current Claude Desktop config to show installed servers
4. **`mcpx remove`** removes the server entry from the config

## Requirements

- macOS (Claude Desktop config path is macOS-specific)
- Node.js 18+
- Claude Desktop (to use the installed servers)

## License

MIT
