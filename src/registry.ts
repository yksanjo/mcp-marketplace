/**
 * Registry — loads and searches the MCP server database
 *
 * Uses the real scraped data from mcp-platform/discovery/data/
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MCPServer, SearchResult, SearchOptions } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Default path to the scraped data
const DEFAULT_DATA_PATH = '/Users/yoshikondo/mcp-platform/discovery/data/mcp_servers_complete.json';

export class Registry {
  private servers: MCPServer[] = [];
  private loaded = false;

  /**
   * Load servers from the scraped JSON file
   */
  async load(dataPath?: string): Promise<void> {
    if (this.loaded) return;

    const resolvedPath = dataPath || DEFAULT_DATA_PATH;

    try {
      const absolutePath = path.resolve(resolvedPath);
      if (!fs.existsSync(absolutePath)) {
        console.warn(`[mcpx] Data file not found at: ${absolutePath}`);
        console.warn('[mcpx] Using built-in sample data as fallback.');
        this.servers = getSampleServers();
        this.loaded = true;
        return;
      }

      const raw = fs.readFileSync(absolutePath, 'utf-8');
      const parsed = JSON.parse(raw);

      // Handle both array and object formats
      if (Array.isArray(parsed)) {
        this.servers = parsed.map(normalizeServer);
      } else if (parsed.servers && Array.isArray(parsed.servers)) {
        this.servers = parsed.servers.map(normalizeServer);
      } else {
        throw new Error('Unexpected JSON format');
      }

      this.loaded = true;
      console.error(`[mcpx] Loaded ${this.servers.length} MCP servers from registry`);
    } catch (err) {
      const error = err as Error;
      console.warn(`[mcpx] Failed to load data: ${error.message}`);
      console.warn('[mcpx] Using built-in sample data as fallback.');
      this.servers = getSampleServers();
      this.loaded = true;
    }
  }

  /**
   * Search for servers matching a query
   */
  search(query: string, options: SearchOptions = {}): SearchResult {
    const { category, limit = 20 } = options;
    const q = query.toLowerCase().trim();

    let results = this.servers;

    // Filter by category
    if (category) {
      results = results.filter(s =>
        s.category.toLowerCase() === category.toLowerCase()
      );
    }

    // Filter by source
    const sourceFilter = options.source;
    if (sourceFilter) {
      results = results.filter(s =>
        s.source.toLowerCase() === sourceFilter.toLowerCase()
      );
    }

    // Text search
    if (q) {
      results = results.filter(s =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.slug.toLowerCase().includes(q) ||
        s.author.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    }

    // Sort by stars (popularity)
    results.sort((a, b) => b.stars - a.stars || b.downloads - a.downloads);

    const total = results.length;
    results = results.slice(0, limit);

    return { servers: results, total, query };
  }

  /**
   * Get a single server by slug
   */
  getBySlug(slug: string): MCPServer | undefined {
    return this.servers.find(s =>
      s.slug.toLowerCase() === slug.toLowerCase()
    );
  }

  /**
   * Get all unique categories
   */
  getCategories(): { name: string; count: number }[] {
    const map = new Map<string, number>();
    for (const s of this.servers) {
      const cat = s.category || 'other';
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }

  /**
   * Get total server count
   */
  get count(): number {
    return this.servers.length;
  }
}

/**
 * Normalize a raw server entry from the scraped data
 */
function normalizeServer(raw: Record<string, unknown>): MCPServer {
  const githubUrl = raw.github_url
    ? (typeof raw.github_url === 'object'
      ? (raw.github_url as Record<string, string>).url || null
      : String(raw.github_url))
    : null;

  const name = String(raw.name || '');
  const description = String(raw.description || '');
  const rawCategory = String(raw.category || 'other');

  return {
    name,
    slug: String(raw.slug || ''),
    description,
    npm_package: raw.npm_package ? String(raw.npm_package) : null,
    github_url: githubUrl,
    install_command: String(raw.install_command || ''),
    docs_url: raw.docs_url ? String(raw.docs_url) : null,
    homepage_url: raw.homepage_url ? String(raw.homepage_url) : null,
    category: rawCategory === 'other' ? inferCategory(name, description) : rawCategory,
    source: String(raw.source || 'unknown'),
    author: String(raw.author || ''),
    stars: Number(raw.stars || 0),
    downloads: Number(raw.downloads || 0),
  };
}

/**
 * Infer a category from the server name and description
 */
function inferCategory(name: string, description: string): string {
  const text = `${name} ${description}`.toLowerCase();

  const patterns: [RegExp, string][] = [
    // Database
    [/(postgres|postgresql|mysql|sqlite|mongo|redis|database|db |sql |query|supabase|dynamo|cosmos)/, 'database'],
    // Cloud / Infrastructure
    [/(aws|s3|ec2|lambda|cloud|azure|gcp|google-cloud|kubernetes|k8s|docker|terraform|deploy)/, 'cloud'],
    // Development / Git
    [/(github|gitlab|git |repo|pull.request|code.review|devops|ci|cd|pipeline|deployment)/, 'development'],
    // AI / ML
    [/(llm|gpt|claude|openai|anthropic|langchain|vector|embedding|rag|ai |machine.learning|model)/, 'ai'],
    // Communication
    [/(slack|discord|teams|email|notification|message|chat|sms|telegram)/, 'communication'],
    // Web / Browser
    [/(web|browser|http|api.rest|graphql|search|crawl|scrape|html|url|fetch)/, 'web'],
    // Security
    [/(security|auth|oauth|jwt|token|password|encrypt|vulnerability|audit|compliance)/, 'security'],
    // File System / Storage
    [/(file|filesystem|storage|s3|dropbox|drive|upload|download)/, 'storage'],
    // Monitoring / Observability
    [/(monitor|logging|observability|metrics|alert|tracing|analytics|dashboard)/, 'monitoring'],
    // Automation
    [/(automation|workflow|scheduler|cron|task|pipeline|orchestrat)/, 'automation'],
    // Finance
    [/(finance|payment|stripe|crypto|blockchain|wallet|invoice|bank)/, 'finance'],
    // Media
    [/(image|video|audio|media|pdf|document|chart|diagram|visual)/, 'media'],
    // Browser Automation
    [/(puppeteer|playwright|selenium|browser|webdriver)/, 'browser-automation'],
    // Search
    [/(search|elastic|algolia|meilisearch|index)/, 'search'],
    // Maps / Location
    [/(map|geo|location|google.maps|coordinates)/, 'geolocation'],
    // Social
    [/(twitter|x\.com|linkedin|instagram|facebook|social|reddit)/, 'social'],
    // Testing
    [/(test|testing|jest|vitest|cypress|playwright)/, 'testing'],
  ];

  for (const [regex, category] of patterns) {
    if (regex.test(text)) {
      return category;
    }
  }

  return 'other';
}

/**
 * Fallback sample data when the real data file isn't available
 */
function getSampleServers(): MCPServer[] {
  return [
    {
      name: 'PostgreSQL Server',
      slug: 'postgres-server',
      description: 'Full PostgreSQL database integration with query execution, schema inspection, and data management',
      npm_package: '@mcp/postgres-server',
      github_url: 'https://github.com/mcp-servers/postgres',
      install_command: 'npx -y @mcp/postgres-server',
      docs_url: 'https://mcp.dev/servers/postgres',
      homepage_url: null,
      category: 'database',
      source: 'official',
      author: 'MCP Team',
      stars: 2450,
      downloads: 89200,
    },
    {
      name: 'GitHub Integration',
      slug: 'github-integration',
      description: 'Full GitHub API integration with repository management, issues, PRs, and actions',
      npm_package: '@mcp/github-server',
      github_url: 'https://github.com/mcp-servers/github',
      install_command: 'npx -y @mcp/github-server',
      docs_url: 'https://mcp.dev/servers/github',
      homepage_url: null,
      category: 'development',
      source: 'official',
      author: 'MCP Team',
      stars: 3200,
      downloads: 154200,
    },
    {
      name: 'Slack Notifier',
      slug: 'slack-notifier',
      description: 'Send notifications and messages to Slack channels with rich formatting',
      npm_package: '@community/slack-notifier',
      github_url: 'https://github.com/community/slack-notifier',
      install_command: 'npx -y @community/slack-notifier',
      docs_url: null,
      homepage_url: null,
      category: 'communication',
      source: 'community',
      author: 'Community',
      stars: 890,
      downloads: 34000,
    },
    {
      name: 'File System',
      slug: 'file-system',
      description: 'Read, write, and manage files with secure path handling',
      npm_package: '@mcp/filesystem',
      github_url: 'https://github.com/mcp-servers/filesystem',
      install_command: 'npx -y @mcp/filesystem',
      docs_url: 'https://mcp.dev/servers/filesystem',
      homepage_url: null,
      category: 'utilities',
      source: 'official',
      author: 'MCP Team',
      stars: 1800,
      downloads: 120000,
    },
    {
      name: 'AWS Services',
      slug: 'aws-services',
      description: 'Comprehensive AWS integration with S3, Lambda, EC2, and more',
      npm_package: '@aws/mcp-server',
      github_url: 'https://github.com/aws/mcp-server',
      install_command: 'npx -y @aws/mcp-server',
      docs_url: 'https://aws.amazon.com/mcp/',
      homepage_url: null,
      category: 'cloud',
      source: 'official',
      author: 'AWS Team',
      stars: 4100,
      downloads: 221000,
    },
    {
      name: 'SQLite Browser',
      slug: 'sqlite-browser',
      description: 'Browse and query SQLite databases with schema exploration',
      npm_package: '@mcp/sqlite-server',
      github_url: 'https://github.com/mcp-servers/sqlite',
      install_command: 'npx -y @mcp/sqlite-server',
      docs_url: null,
      homepage_url: null,
      category: 'database',
      source: 'official',
      author: 'MCP Team',
      stars: 1200,
      downloads: 45000,
    },
    {
      name: 'Docker Manager',
      slug: 'docker-manager',
      description: 'Manage Docker containers, images, and compose files',
      npm_package: '@mcp/docker-server',
      github_url: 'https://github.com/mcp-servers/docker',
      install_command: 'npx -y @mcp/docker-server',
      docs_url: null,
      homepage_url: null,
      category: 'devops',
      source: 'community',
      author: 'Docker Community',
      stars: 950,
      downloads: 28000,
    },
    {
      name: 'Web Search',
      slug: 'web-search',
      description: 'Search the web using DuckDuckGo and fetch page content as Markdown',
      npm_package: '@mcp/web-search',
      github_url: 'https://github.com/mcp-servers/web-search',
      install_command: 'npx -y @mcp/web-search',
      docs_url: null,
      homepage_url: null,
      category: 'web',
      source: 'community',
      author: 'Web Tools',
      stars: 670,
      downloads: 19000,
    },
  ];
}
