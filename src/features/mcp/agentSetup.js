export const MCP_URL = "https://api.ccreward.app/mcp";

// Hosted in ccreward-docs/public/agent-setup/. SKILL.md is the agent-readable install
// (OAuth first, verify with ccreward_search_card). prompt.md next to it is older (API key
// only, 9 tools), so the page no longer links it.
export const SKILL_URL = "https://developer.ccreward.app/agent-setup/SKILL.md";

// Human setup guides, one page per AI app (ccreward-docs/src/pages/mcp/).
export const DOCS_URL = "https://developer.ccreward.app/mcp";

export const ONE_LINER = `Please install the ccreward MCP using ${SKILL_URL}`;
