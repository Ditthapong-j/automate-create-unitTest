# Test Coverage Feature

## Overview

cUnitsTest automatically runs unit tests with code coverage analysis after generating test files. This ensures your tests are not only passing but also provide adequate code coverage.

## What is Code Coverage?

Code coverage measures how much of your source code is executed when running tests. Higher coverage means more of your code is tested.

### Coverage Metrics

cUnitsTest tracks four key coverage metrics:

1. **Lines Coverage** - Percentage of code lines executed during tests
2. **Branches Coverage** - Percentage of conditional branches tested
3. **Functions Coverage** - Percentage of functions/methods called
4. **Statements Coverage** - Percentage of statements executed

## Coverage Thresholds

The UI uses color coding to indicate coverage quality:

- 🟢 **Green (≥80%)** - Excellent coverage
- 🟡 **Yellow (60-79%)** - Good coverage, could be improved
- 🔴 **Red (<60%)** - Insufficient coverage, needs attention

## Test Commands with Coverage

### C# (xUnit/NUnit)
```bash
dotnet test <TestFile.cs> \
  --verbosity minimal \
  /p:CollectCoverage=true \
  /p:CoverletOutputFormat=json \
  --collect:"XPlat Code Coverage"
```

**Requirements:**
- Install `coverlet.msbuild` package
- Or use `dotnet-coverage` tool

### TypeScript/JavaScript (Jest)
```bash
npm test -- <test-file> --coverage --passWithNoTests
```

**Configuration in `package.json`:**
```json
{
  "jest": {
    "collectCoverageFrom": [
      "src/**/*.{ts,tsx}",
      "!src/**/*.d.ts"
    ],
    "coverageThresholds": {
      "global": {
        "lines": 80,
        "branches": 75,
        "functions": 80,
        "statements": 80
      }
    }
  }
}
```

### Vitest
```bash
npm run test -- <test-file> --coverage
```

**Configuration in `vitest.config.ts`:**
```typescript
export default defineConfig({
  test: {
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      lines: 80,
      branches: 75,
      functions: 80,
      statements: 80
    }
  }
})
```

## UI Display

### Test Results Section
```
🧪 Run Unit Tests
   Status: ✓ Running

   ✓ Tests Passed
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   ✓ 8 passed  Total: 8
   
   ✓ All tests passed
   
   Test Suites: 1 passed, 1 total
   Tests:       8 passed, 8 total
   Time:        2.34s
   
   📊 Code Coverage
   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━
   Lines:      85.5%  ████████████████░░░░
   Branches:   78.3%  ███████████████░░░░░
   Functions:  90.2%  ██████████████████░░
   Statements: 85.5%  ████████████████░░░░
```

## Pull Request Integration

When creating a PR, coverage information is automatically included:

```markdown
**Test Details:**
- Source File: `Venio.BLL/Services/CompanyPreferenceService.cs`
- Test File: `Venio.BLL.Tests/Services/CompanyPreferenceServiceTests.cs`
- Framework: xUnit
- Action: create

**Test Results:** ✅ Passed
- Tests: 8/8 passed

**Code Coverage:**
- Lines: 85.5%
- Branches: 78.3%
- Functions: 90.2%
- Statements: 85.5%
```

## Best Practices

### Minimum Coverage Goals

**For Critical Code:**
- Lines: ≥90%
- Branches: ≥85%
- Functions: ≥90%

**For General Code:**
- Lines: ≥80%
- Branches: ≥75%
- Functions: ≥80%

### Improving Coverage

If coverage is low:

1. **Add more test cases** for edge cases
2. **Test error scenarios** (exceptions, validation failures)
3. **Test all branches** (if/else, switch cases)
4. **Mock dependencies** to isolate code under test
5. **Test private methods** indirectly through public APIs

### When Low Coverage is Acceptable

- **Generated code** (AutoMapper profiles, migrations)
- **Simple DTOs** (data classes with no logic)
- **Configuration classes** (startup, program.cs)
- **UI markup** (pure HTML/JSX)

## Troubleshooting

### "Coverage not available"

**Possible causes:**
- Coverage tools not installed
- Test framework doesn't support coverage
- Command failed to execute

**Solutions:**

For C#:
```bash
dotnet add package coverlet.msbuild
# or
dotnet tool install --global dotnet-coverage
```

For Jest:
```bash
npm install --save-dev @jest/test-utils
```

For Vitest:
```bash
npm install --save-dev @vitest/coverage-v8
```

### Inaccurate Coverage Numbers

Coverage tools might count:
- Generated code
- Test helpers
- Mock implementations

**Solution:** Configure coverage exclusions in your test config.

## Advanced Configuration

### Exclude Files from Coverage

**Jest:**
```json
{
  "coveragePathIgnorePatterns": [
    "/node_modules/",
    "/dist/",
    ".*\\.d\\.ts"
  ]
}
```

**Coverlet (.NET):**
```xml
<PropertyGroup>
  <CoverletExclude>
    [*]*.Migrations.*,
    [*]*.Program,
    [*]*.Startup
  </CoverletExclude>
</PropertyGroup>
```

### Generate Coverage Reports

For detailed HTML reports:

**C#:**
```bash
dotnet test /p:CollectCoverage=true /p:CoverletOutputFormat=html
```

**Jest:**
```bash
npm test -- --coverage --coverageReporters=html
```

Coverage reports are typically generated in:
- C#: `coverage/` directory
- Jest: `coverage/lcov-report/index.html`

## Future Enhancements

Planned features:
- 📈 Coverage trend tracking over time
- 🎯 Per-file coverage breakdown
- 🔍 Highlight uncovered lines in diff
- 📊 Coverage comparison with base branch
- ⚠️ Block PR if coverage drops below threshold
