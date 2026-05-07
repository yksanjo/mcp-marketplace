# MCP Server Marketplace - Specification

## Project Overview
- **Project Name**: MCP Marketplace (mcpx)
- **Type**: CLI Tool / NPM-style Registry
- **Core Functionality**: NPM-style registry for discovering and installing MCP servers with one-command install, category search, community ratings, and auto-update of Claude desktop config
- **Target Users**: Developers using Claude Desktop who need to install MCP servers

## Functionality Specification

### Core Features

1. **Search by Category**
   - Categories: database, web, AI, local, cloud, communication, devtools, security, monitoring, automation
   - Command: `mcpx search --category <category>`
   - Fuzzy search support

2. **One-Command Install**
   - Command: `mcpx install <server-name>`
   - Example: `mcpx install postgres-server`
   - Auto-detects install method (npx, npm, pip)
   - Installs to Claude Desktop config automatically

3. **Browse & Discover**
   - Command: `mcpx list` - list all available servers
   - Command: `mcpx list --category <category>` - filtered list
   - Command: `mcpx info <server-name>` - detailed info

4. **Community Ratings & Usage Examples**
   - Star ratings (1-5)
   - Usage examples for each server
   - Download counts

5. **Auto-Update Claude Desktop Config**
   - Automatically adds installed servers to `claude_desktop_config.json`
   - Backup before modification
   - Supports multiple MCP servers

### Data Source
- Use existing scraped data from `mcp-platform/discovery/data/`
- 5,000+ MCP servers indexed
- Categories parsed from server descriptions

### CLI Commands
```
mcpx <command> [options]

Commands:
  search <query>          Search for MCP servers
  install <server>       Install an MCP server
  uninstall <server>     Uninstall an MCP server
  list                   List all available servers
  info <server>          Show detailed server info
  update                 Update Claude Desktop config
  categories             List all categories

Options:
  --category, -c         Filter by category
  --limit, -l            Limit results (default: 10)
  --json                 Output as JSON
  --help, -h             Show help
```

### User Flows

1. **Search and Install Flow**
   ```
   mcpx search postgres
   # Shows: postgres-server, postgres-mcp, etc.
   
   mcpx install postgres-server
   # 1. Validates server exists
   # 2. Gets install command
   # 3. Runs install
   # 4. Updates Claude Desktop config
   # 5. Shows success message
   ```

2. **Browse by Category**
   ```
   mcpx list --category database
   # Shows all database-related MCP servers
   ```

## Technical Implementation

### Architecture
- CLI tool using Node.js/TypeScript
- Uses existing MCP server data (JSON)
- Reads/writes Claude Desktop config (~/.claude.json)
- ANSI-colored output

### File Structure
```
mcp-marketplace/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts          # CLI entry point
│   ├── commands/
│   │   ├── search.ts
│   │   ├── install.ts
│   │   ├── uninstall.ts
│   │   ├── list.ts
│   │   ├── info.ts
│   │   └── categories.ts
│   ├── lib/
│   │   ├── registry.ts   # MCP server data
│   │   ├── claude.ts    # Claude Desktop config
│   │   └── installer.ts # Install logic
│   └── types/
│       └── index.ts
├── data/
│   └── servers.json      # MCP server data (copied from discovery)
└── README.md
```

## Acceptance Criteria

1. ✅ `mcpx search <query>` returns matching servers
2. ✅ `mcpx list --category database` filters correctly
3. ✅ `mcpx install <server>` installs and updates Claude config
4. ✅ `mcpx info <server>` shows ratings and examples
5. ✅ Claude Desktop config is backed up before modification
6. ✅ CLI handles errors gracefully
7. ✅ Help command works
8. ✅ JSON output option works
