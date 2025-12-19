/* eslint-disable no-console, prefer-regex-literals */
"use server";
/**
 * @fileOverview A flow to scaffold a unit test from a Jira ticket.
 *
 * - scaffoldUnitTest - A function that returns a scaffolded unit test from a Jira ticket.
 */

import { ai } from "@/ai/genkit";
import { z } from "genkit";
import {
  ScaffoldUnitTestInputSchema,
  ScaffoldUnitTestOutputSchema,
  type ScaffoldUnitTestInput,
  type ScaffoldUnitTestOutput,
} from "@/ai/schemas/scaffold-unit-test-schema";
import {
  getFileContent,
  getRepoFileTree,
  getFileContentFromRepo,
} from "@/services/github-service";

// Venio API UnitsTest Agent Configuration
const VENIO_API_OWNER = process.env.VENIO_API_OWNER || "gofive";
const VENIO_API_REPO = process.env.VENIO_API_REPO || "venio-api";
const VENIO_UNITTEST_AGENT_PATH =
  process.env.VENIO_UNITTEST_AGENT_PATH || ".github/agents/UnitsTest.agent.md";
const VENIO_API_BRANCH = process.env.VENIO_API_BRANCH || "master";

const INSTRUCTIONS_FILE_PATH = ".github/copilot-instructions.md";

// Helper function to analyze test structure WITHOUT using AI tool
function analyzeTestStructureSync(fileTree: string[]): {
  testDirectories: string[];
  testFilePattern: string;
  testFramework: string;
  existingTestFiles: string[];
} {
  console.log("🔍 [Step 1/6] Analyzing project test structure...");

  // Detect test directories
  const testsRegex = /\.Tests?\//i;
  const testDirectories = [
    ...new Set(
      fileTree
        .filter(
          (path) =>
            path.includes("__tests__") ||
            path.includes("/tests/") ||
            path.includes("/test/") ||
            testsRegex.test(path)
        )
        .map((path) => {
          const testDirRegex = /(.*?)(__tests__|tests?|Tests)/i;
          const match = testDirRegex.exec(path);
          return match ? match[0] : path.split("/").slice(0, -1).join("/");
        })
    ),
  ];

  // Detect test file pattern
  let testFilePattern = ".test.ts";
  let testFramework = "Jest";

  const testsFileRegex = /Tests?\.cs$/i;
  if (fileTree.some((f) => f.endsWith(".spec.ts"))) {
    testFilePattern = ".spec.ts";
  } else if (fileTree.some((f) => testsFileRegex.test(f))) {
    testFilePattern = "Tests.cs";
    testFramework = "xUnit";
  } else if (fileTree.some((f) => f.endsWith(".test.tsx"))) {
    testFilePattern = ".test.tsx";
  }

  // Find existing test files
  const testFileRegex = /Tests?\.cs$/i;
  const existingTestFiles = fileTree.filter(
    (path) =>
      path.includes(".test.") ||
      path.includes(".spec.") ||
      testFileRegex.test(path)
  );

  console.log(`✅ Test Structure Analysis Complete:
    - Test Directories: ${
      testDirectories.length > 0
        ? testDirectories.join(", ")
        : "None (will use default)"
    }
    - Test Pattern: ${testFilePattern}
    - Test Framework: ${testFramework}
    - Existing Test Files: ${existingTestFiles.length}`);

  return {
    testDirectories,
    testFilePattern,
    testFramework,
    existingTestFiles,
  };
}

const fetchRepositoryFile = ai.defineTool(
  {
    name: "fetchRepositoryFile",
    description: "Fetches the content of a specific file from the repository.",
    inputSchema: z.object({
      filePath: z.string().describe("The path to the file to fetch."),
    }),
    outputSchema: z.string(),
  },
  async ({ filePath }) => {
    console.log(`📄 [Tool] Fetching file: ${filePath}`);
    return await getFileContent(filePath);
  }
);

const scaffoldUnitTestFlow = ai.defineFlow(
  {
    name: "scaffoldUnitTestFlow",
    inputSchema: ScaffoldUnitTestInputSchema,
    outputSchema: ScaffoldUnitTestOutputSchema,
  },
  async (input) => {
    console.log("🚀 [START] Scaffold Unit Test Flow");
    console.log(`📋 Ticket: ${input.ticketId} - ${input.ticketTitle}`);

    console.log(
      "📚 [Step 2/6] Fetching Venio UnitsTest Agent instructions and repository files..."
    );

    // Try to fetch UnitsTest.agent.md from venio-api first
    let instructions = "";
    try {
      instructions = await getFileContentFromRepo(
        VENIO_API_OWNER,
        VENIO_API_REPO,
        VENIO_UNITTEST_AGENT_PATH,
        VENIO_API_BRANCH
      );
      console.log("✅ Loaded UnitsTest.agent.md from venio-api repository");
    } catch (error) {
      console.warn(
        "⚠️  Could not fetch UnitsTest.agent.md from venio-api. Trying local copilot-instructions.md..."
      );
      try {
        instructions = await getFileContent(INSTRUCTIONS_FILE_PATH);
        console.log("✅ Loaded local copilot-instructions.md");
      } catch {
        console.warn(
          "⚠️  No instructions file found. Proceeding with default behavior."
        );
        instructions = "";
      }
    }

    const repoFileTree = await getRepoFileTree().catch((e) => {
      console.warn("⚠️  Could not fetch repo file tree:", e.message);
      return [];
    });

    console.log(`✅ Found ${repoFileTree.length} files in repository`);

    // Analyze test structure BEFORE calling AI
    const testStructure = analyzeTestStructureSync(repoFileTree);

    console.log("🤖 [Step 3/6] Calling AI to generate test scaffold...");
    console.log("⏳ This may take 30-60 seconds...");

    const startTime = Date.now();

    const { output } = await ai.generate({
      tools: [fetchRepositoryFile],
      output: { schema: ScaffoldUnitTestOutputSchema },
      prompt: `
        You are a Venio CRM Unit Test Specialist.
        You specialize in creating comprehensive unit tests for Venio CRM microservices and components.
        You follow xUnit and Moq conventions, and generate test files in the appropriate Tests/ directories.

        **TEST STRUCTURE ANALYSIS (Already Done):**
        - Test Directories: ${
          testStructure.testDirectories.length > 0
            ? testStructure.testDirectories.join(", ")
            : "Tests/ (Venio convention)"
        }
        - Test File Pattern: ${testStructure.testFilePattern}
        - Test Framework: ${testStructure.testFramework}
        - Existing Test Files Count: ${testStructure.existingTestFiles.length}

        **YOUR TASK:**
        1. Identify which source file needs testing based on the Jira ticket
        2. Check if a test file already exists in the list above
        3. Use 'fetchRepositoryFile' tool to read the source file and its dependencies
        4. Generate comprehensive test code following ${
          testStructure.testFramework
        } and Moq patterns
        5. Return structured output with all required fields

        **VENIO UNIT TEST GUIDELINES:**
        - For C# services: Use xUnit, Moq, and place tests in corresponding Tests/ directory
        - For TypeScript/React: Use Jest/Vitest with Testing Library
        - Follow existing test patterns in the codebase
        - Mock all external dependencies (DbContext, Services, APIs)
        - Test both success and failure scenarios
        - Include edge cases and validation tests
        - Set action to 'create' if new, 'update' if test exists
        - Return ONLY code in testFileContent (no markdown, no explanations)

        **CRITICAL: CODE COVERAGE REQUIREMENT**
        ⚠️ THE GENERATED TESTS MUST ACHIEVE MINIMUM 80% CODE COVERAGE
        
        To achieve 80%+ coverage, ensure you:
        1. **Test ALL public methods** in the source file
        2. **Cover ALL branches**: if/else, switch cases, ternary operators
        3. **Test ALL code paths**: success cases, error cases, edge cases
        4. **Test exception handling**: try/catch blocks, throw statements
        5. **Test validations**: null checks, empty checks, boundary conditions
        6. **Test async operations**: async/await, promises, callbacks
        7. **Test properties**: getters, setters, computed properties
        8. **Test integrations**: method calls between dependencies
        
        For each method in the source file:
        - Create at least 2-3 test cases (happy path + error scenarios)
        - Test with valid inputs, invalid inputs, null/undefined, edge cases
        - Mock all dependencies and verify interactions
        - Assert on return values, state changes, and side effects
        
        Example coverage checklist for a typical service method:
        ✓ Test with valid input → success case
        ✓ Test with invalid input → validation error
        ✓ Test with null/undefined → null check
        ✓ Test when dependency throws exception → error handling
        ✓ Test boundary conditions (min/max values, empty arrays)
        ✓ Verify all mocked dependencies are called correctly
        
        **DO NOT SKIP ANY METHODS OR BRANCHES - COMPREHENSIVE COVERAGE IS MANDATORY**

        Jira Ticket ID: ${input.ticketId}
        Jira Ticket Title: ${input.ticketTitle}
        Jira Ticket Description: ${
          input.ticketDescription || "No description provided."
        }

        ${
          instructions
            ? `
**VENIO UNITTEST AGENT INSTRUCTIONS:**
${instructions}
`
            : ""
        }

        Repository Files (${repoFileTree.length} total):
        ${repoFileTree.slice(0, 200).join("\n")}
        ${repoFileTree.length > 200 ? "... (truncated for brevity)" : ""}
      `,
    });

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`✅ [Step 4/6] AI generation completed in ${duration}s`);

    if (!output) {
      console.error("❌ ERROR: AI did not return structured output!");
      throw new Error("AI failed to generate structured test output");
    }

    console.log("✅ [Step 5/6] Validating output...");
    console.log(`  - Test File: ${output.testFilePath}`);
    console.log(`  - Source File: ${output.sourceFilePath}`);
    console.log(`  - Action: ${output.action}`);
    console.log(`  - Framework: ${output.testFramework}`);
    console.log(
      `  - Content Length: ${output.testFileContent.length} characters`
    );

    console.log("🎉 [Step 6/6] Flow completed successfully!");

    return output;
  }
);

export async function scaffoldUnitTest(
  input: ScaffoldUnitTestInput
): Promise<ScaffoldUnitTestOutput> {
  console.log("\n📦 Starting scaffoldUnitTest function...");
  const result = await scaffoldUnitTestFlow(input);
  console.log("✅ scaffoldUnitTest completed!\n");
  return result;
}
