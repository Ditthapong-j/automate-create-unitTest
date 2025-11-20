# cUnitsTest - Development Workflow Automation

A powerful tool to streamline unit test creation for Venio CRM microservices and other projects. cUnitsTest automates the entire workflow from Jira ticket to pull request with AI-powered test generation.

## ✨ Features

- 🎫 **Jira Integration** - Fetch Jira tickets directly from your project
- 🌳 **Auto Branch Creation** - Automatically create feature branches
- 🤖 **AI-Powered Test Generation** - Generate comprehensive unit tests using Gemini AI
- 📋 **Venio UnitsTest Agent** - Specialized in Venio CRM test patterns (xUnit, Moq)
- 🔄 **Smart Test Detection** - Detects existing tests and suggests updates vs. new creation
- 🧪 **Automatic Test Execution** - Runs generated tests to verify they pass before PR
- 📊 **Code Coverage Analysis** - Shows test coverage metrics (lines, branches, functions, statements)
- 🚀 **Pull Request Automation** - Creates draft PRs with detailed descriptions

## 🎯 Perfect For

- **Venio CRM Development** - Built-in support for Venio's microservices architecture
- **C# Services** - xUnit with Moq patterns
- **TypeScript/React** - Jest/Vitest with Testing Library
- **Any Project** - Adapts to your test framework and structure

## 🚀 Quick Start

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd studio
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your credentials:

```bash
cp .env.example .env
```

**Required variables:**
```bash
# Gemini AI
GEMINI_API_KEY=your_gemini_api_key_here

# Jira
JIRA_HOST=your-company.atlassian.net
JIRA_USER_EMAIL=your-email@company.com
JIRA_API_TOKEN=your_jira_api_token
JIRA_PROJECT_KEY=YOUR_PROJECT
JIRA_DOMAIN=your-company.atlassian.net

# GitHub (your working repo)
GITHUB_USERNAME=your-github-username
GITHUB_REPO=your-repo-name
GITHUB_TOKEN=ghp_your_github_token

# Venio API (for UnitsTest Agent template)
VENIO_API_OWNER=gofive
VENIO_API_REPO=venio-api
VENIO_UNITTEST_AGENT_PATH=.github/agents/UnitsTest.agent.md
VENIO_API_BRANCH=main
```

### 3. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:9002](http://localhost:9002) in your browser.

## 📖 How It Works

### Workflow Steps

1. **Fetch Jira Tickets** - Select from your project's tickets
2. **Analyze Project** - Detects test structure, patterns, and frameworks
3. **Fetch Venio Agent** - Loads UnitsTest.agent.md guidelines from venio-api
4. **Generate Tests** - AI creates comprehensive unit tests
5. **Run Tests** - Automatically executes tests to verify they pass
6. **Review & Approve** - See generated tests and test results before creating PR
7. **Create Pull Request** - Auto-creates PR with test file and test results

### Example Workflow

```
🎫 Select Ticket → VENIO-123: Fix CompanyPreferenceService Bug
    ↓
🌳 Create Branch → feature/VENIO-123-fix-companypreferenceservice-bug
    ↓
🔍 Analyze Structure → Detects: xUnit, Moq, Tests/ directories
    ↓
📚 Fetch Guidelines → Loads UnitsTest.agent.md from venio-api
    ↓
🤖 Generate Tests → CompanyPreferenceServiceTests.cs (15KB)
    ↓
🧪 Run Tests → ✓ All 8 tests passed (2.3s)
    ↓
📊 Coverage → Lines: 85.5% | Branches: 78.3% | Functions: 90.2%
    ↓
✅ Review → Shows test file path, action (create/update), framework, test results
    ↓
🚀 Create PR → Draft PR ready for review with test execution report
```

## 🏗️ Architecture

```
src/
├── ai/
│   ├── flows/
│   │   ├── get-jira-tickets-flow.ts      # Jira API integration
│   │   ├── scaffold-unit-test-flow.ts    # Core test generation
│   │   └── create-pr-flow.ts             # GitHub PR creation
│   └── schemas/
│       ├── jira-ticket-schema.ts
│       └── scaffold-unit-test-schema.ts  # Structured output
├── services/
│   ├── github-service.ts                 # GitHub API wrapper
│   └── jira-service.ts                   # Jira API wrapper
└── components/
    └── workflow.tsx                      # Main UI component
```

## 🎨 Tech Stack

- **Frontend**: Next.js 15, React 18, TailwindCSS
- **AI**: Google Gemini (Genkit framework)
- **APIs**: GitHub API, Jira API
- **UI Components**: Radix UI, shadcn/ui

## 📚 Documentation

- [Venio UnitsTest Setup](./docs/VENIO_UNITTEST_SETUP.md) - Detailed Venio integration guide
- [App Blueprint](./docs/blueprint.md) - Original design specifications

## 🔧 Advanced Configuration

### Custom Test Templates

You can use your own test template instead of Venio's:

1. Create `.github/copilot-instructions.md` in your repo
2. The system will fall back to this if venio-api is unavailable

### Multi-Repository Support

To work with multiple repos, you can switch the `GITHUB_REPO` variable:

```bash
# Switch to venio-api
GITHUB_REPO=venio-api

# Switch to another project
GITHUB_REPO=my-other-project
```

## 🐛 Troubleshooting

### Common Issues

**"Failed to fetch UnitsTest.agent.md"**
- Check your `GITHUB_TOKEN` has repo access
- Verify `VENIO_API_OWNER` and `VENIO_API_REPO` are correct
- Ensure the branch and file path exist

**"AI generation timeout"**
- First run may take 30-60 seconds (normal)
- Check your `GEMINI_API_KEY` is valid
- Review console logs for specific errors

**"Cannot find test structure"**
- Ensure your repo has test files (e.g., `Tests/`, `__tests__/`)
- Check file naming conventions match your framework

See [Troubleshooting Guide](./docs/VENIO_UNITTEST_SETUP.md#troubleshooting) for more details.

## 🤝 Contributing

Contributions are welcome! Please read our contributing guidelines before submitting PRs.

## 📝 License

[Your License Here]

## 🙏 Acknowledgments

- Built with [Google Genkit](https://github.com/firebase/genkit)
- UI components from [shadcn/ui](https://ui.shadcn.com)
- Inspired by Venio CRM development practices

