# Singularity Brain

[Русский](README.md)

A desktop app where AI agents running different models work on your projects and share one base of skills. External agents connect to the base over MCP. The app interface is in Russian.

Projects and agents are on the left, chat is on the right, and the middle shows the galaxy, agents, file edits, commands or project settings. A project coordinator splits a task into threads, and threads into subagents. In swarm mode several agents work at once, each on its own files.

The knowledge base is shown as a 3D galaxy: a cluster is a branch, a star is a skill, and its satellites are the skill's sections. Agents fly as ships to what they read, and questions between them show as sparks. The galaxy's shape and centre can be changed in settings. Without WebGL the app shows a list instead.

Keys: Ctrl+K quick jump, Ctrl+1…5 middle views, Ctrl+J chat, Ctrl+, settings, Esc closes a skill. On macOS use Cmd instead of Ctrl.

Camera: orbit, free flight (W A S D, Q and E, Shift, mouse), following what the model reads, and a slow fly-around. Switch modes at the bottom of the scene; sensitivity is in settings.

## Install

Download the installer from [Releases](https://github.com/Xvizz102/singularity-brain-app/releases/latest). On Windows it is the `…-win-x64.exe` file: it installs for the current user with no administrator rights.

The app is not signed, so Windows SmartScreen shows "Windows protected your PC". Choose "More info", then "Run anyway". Only do this for a file from this repository's Releases page.

Updates: Windows and Linux (AppImage) download new versions and install them on "restart and update" or on quit. Unsigned macOS builds only show a link. Chats, keys and settings live in your user profile and survive updates and uninstall.

To release: bump `version` in `package.json`, push a `vX.Y.Z` tag, wait for the draft release and publish it by hand.

## Run from source

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

`npm test` runs the tests, `npm run validate:knowledge` checks the notes, `npm run dist` builds an installer for your system. GitHub Actions builds Windows, macOS and Linux installers. They are unsigned, so Windows and macOS will warn on launch.

## Connect Claude Code

```bash
npm install && npm run build:mcp
claude mcp add singularity-brain --scope user -- node "$(pwd)/dist-mcp/server.mjs"
```

In PowerShell use `$PWD` instead of `$(pwd)`. The server reads the knowledge folder chosen in the app settings, or the bundled one; `--knowledge <path>` overrides it.

## Other agents

```json
{
  "mcpServers": {
    "singularity-brain": {
      "command": "node",
      "args": ["/path/to/singularity-brain/dist-mcp/server.mjs"]
    }
  }
}
```

Knowledge tools are read-only: `search_knowledge`, `get_note`, `list_categories`, `get_checklist`.

## Chat providers

Claude through your installed Claude Code, Claude, OpenAI, Gemini and OpenRouter with an API key, and local Ollama.

The app runs your unmodified `claude` binary and never sees your sign-in. [Anthropic's terms](https://code.claude.com/docs/en/legal-and-compliance) require a product that runs Claude Code to accept the Commercial Terms, leave the binary and its sign-in methods untouched, and not pay for or resell usage. A product may not offer claude.ai login itself, and this one does not. Check these terms before distributing the app.

## Scripts

A model sends one `run_script` call instead of many tool calls and gets back only the result. The built-in `brief` script takes a task and returns the matching rules, don'ts and checklist. Models can save scripts with `save_script`. External MCP servers are added in settings. Script execution for external agents is off by default.

## Security

- API keys stay in the main process and are encrypted by the OS. Without OS encryption they last until the app closes.
- `contextIsolation` and `sandbox` on, `nodeIntegration` off, strict CSP, sanitized Markdown with no images.
- Model-written scripts run in QuickJS with no access to the computer. You confirm calls to external tools.
- A stdio server is a program running with your permissions. Add only ones you trust.
