# Venio UnitsTest Agent Integration

This project integrates with the Venio API repository to fetch the `UnitsTest.agent.md` file, which contains comprehensive guidelines for creating unit tests for Venio CRM microservices.

## How It Works

The scaffold unit test flow automatically:

1. **Fetches UnitsTest.agent.md** from the `venio-api` repository (configurable via environment variables)
2. **Analyzes your project structure** to detect test patterns (xUnit for C#, Jest/Vitest for TypeScript)
3. **Generates comprehensive unit tests** following Venio CRM conventions
4. **Executes the tests** to verify they pass before creating PR
5. **Creates or updates test files** in the appropriate `Tests/` directories

## Configuration

Add these variables to your `.env` file:

```bash
# Venio API Repository Configuration
VENIO_API_OWNER=gofive                           # GitHub organization/user
VENIO_API_REPO=venio-api                         # Repository name
VENIO_UNITTEST_AGENT_PATH=.github/agents/UnitsTest.agent.md
VENIO_API_BRANCH=main                            # Branch to fetch from (main, development, etc.)
```

## Flow Process

When you select a Jira ticket and run the workflow:

```
🚀 [START] Scaffold Unit Test Flow
📋 Ticket: VENIO-123 - Fix CompanyPreferenceService Bug
🔍 [Step 1/6] Analyzing project test structure...
   ✅ Test Structure Analysis Complete:
      - Test Directories: Venio.BLL.Tests, Venio.Services.Tests
      - Test Pattern: Tests.cs
      - Test Framework: xUnit
      - Existing Test Files: 45

📚 [Step 2/6] Fetching Venio UnitsTest Agent instructions...
   ✅ Loaded UnitsTest.agent.md from venio-api repository

🤖 [Step 3/6] Calling AI to generate test scaffold...
   ⏳ This may take 30-60 seconds...
   📄 [Tool] Fetching file: Venio.BLL/Services/CompanyPreferenceService.cs
   📄 [Tool] Fetching file: Venio.Common/Models/Dtos/CompanyPreferenceDto.cs

✅ [Step 4/6] AI generation completed in 42.3s

✅ [Step 5/6] Validating output...
   - Test File: Venio.BLL.Tests/Services/CompanyPreferenceServiceTests.cs
   - Source File: Venio.BLL/Services/CompanyPreferenceService.cs
   - Action: create
   - Framework: xUnit
   - Content Length: 15243 characters

🧪 [Step 6/7] Running unit tests...
   ✓ All tests passed
   
   Test Suites: 1 passed, 1 total
   Tests:       8 passed, 8 total
   Time:        2.34s

🎉 [Step 7/7] Flow completed successfully!
```

## Test Generation Guidelines

The AI follows these Venio-specific conventions:

### For C# Services (xUnit + Moq)
- Places test files in corresponding `Tests/` directories
- Follows naming convention: `{ServiceName}Tests.cs`
- Mocks all dependencies (DbContext, Services, External APIs)
- Tests both success and failure scenarios
- Includes edge cases and validation tests

### For TypeScript/React Components
- Uses Jest or Vitest with React Testing Library
- Places tests in `__tests__/` or co-located `.test.ts` files
- Mocks external services and API calls
- Tests component rendering, user interactions, and state changes

## Example Output

The flow returns structured data:

```typescript
{
  testFileContent: "using Xunit;\nusing Moq;\n...",
  testFilePath: "Venio.BLL.Tests/Services/CompanyPreferenceServiceTests.cs",
  sourceFilePath: "Venio.BLL/Services/CompanyPreferenceService.cs",
  action: "create",  // or "update"
  testFramework: "xUnit"
}
```

## Fallback Behavior

If the `UnitsTest.agent.md` file cannot be fetched from venio-api:

1. The system tries to load local `.github/copilot-instructions.md`
2. If that also fails, it proceeds with default test generation behavior
3. All attempts are logged in the console for debugging

## Troubleshooting

### "Failed to fetch file from venio-api"

**Possible causes:**
- Invalid GitHub token (check `GITHUB_TOKEN` in `.env`)
- Wrong repository owner/name (check `VENIO_API_OWNER` and `VENIO_API_REPO`)
- Branch doesn't exist (check `VENIO_API_BRANCH`)
- File path is incorrect (check `VENIO_UNITTEST_AGENT_PATH`)

**Solution:**
```bash
# Verify your GitHub token has repo access
# Check the console logs for specific error messages
# Ensure the venio-api repository is accessible
```

### "AI generation takes too long"

**Optimization tips:**
- The first generation may take 30-60 seconds (normal)
- Large repositories (>200 files) are automatically truncated
- Use specific Jira tickets to help AI focus on relevant files

## Security Notes

⚠️ **Important**: Never commit your `.env` file to Git!

The `.gitignore` file should include:
```
.env
.env*
!.env.example
```

Your GitHub token needs at least `repo` scope to:
- Read files from private repositories
- Create branches and pull requests
- Access repository file trees
