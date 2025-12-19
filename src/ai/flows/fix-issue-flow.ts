/* eslint-disable no-console, prefer-regex-literals */
"use server";
/**
 * @fileOverview A flow to fix a production issue from a Jira ticket.
 *
 * - fixIssue - A function that returns a fixed source code from a Jira ticket.
 */

import { ai } from "@/ai/genkit";
import { z } from "genkit";
import {
  FixIssueInputSchema,
  FixIssueOutputSchema,
  type FixIssueInput,
  type FixIssueOutput,
} from "@/ai/schemas/fix-issue-schema";
import {
  getFileContent,
  getRepoFileTree,
  getFileContentFromRepo,
} from "@/services/github-service";

// Venio API UnitsTest Agent Configuration
const VENIO_API_OWNER = process.env.VENIO_API_OWNER || "gofive";
const VENIO_API_REPO = process.env.VENIO_API_REPO || "venio-api";
// Reusing the same agent instructions for now, or we could have a specific one for bug fixing
const VENIO_UNITTEST_AGENT_PATH =
  process.env.VENIO_UNITTEST_AGENT_PATH || ".github/agents/UnitsTest.agent.md";
const VENIO_API_BRANCH = process.env.VENIO_API_BRANCH || "master";

const INSTRUCTIONS_FILE_PATH = ".github/copilot-instructions.md";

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

const fixIssueFlow = ai.defineFlow(
  {
    name: "fixIssueFlow",
    inputSchema: FixIssueInputSchema,
    outputSchema: FixIssueOutputSchema,
  },
  async (input) => {
    console.log("🚀 [START] Fix Issue Flow");
    console.log(`📋 Ticket: ${input.ticketId} - ${input.ticketTitle}`);

    // Fetch instructions (reusing the logic from scaffold-unit-test-flow)
    let instructions = "";
    try {
      instructions = await getFileContent(INSTRUCTIONS_FILE_PATH);
      console.log("✅ Loaded local copilot-instructions.md");
    } catch {
      console.warn(
        "⚠️  No instructions file found. Proceeding with default behavior."
      );
      instructions = "";
    }

    const repoFileTree = await getRepoFileTree().catch((e) => {
      console.warn("⚠️  Could not fetch repo file tree:", e.message);
      return [];
    });

    console.log(`✅ Found ${repoFileTree.length} files in repository`);

    console.log("🤖 [Step 2/3] Calling AI to generate fix...");
    console.log("⏳ This may take 30-60 seconds...");

    const startTime = Date.now();

    const { output } = await ai.generate({
      tools: [fetchRepositoryFile],
      output: { schema: FixIssueOutputSchema },
      prompt: `
        You are a Senior Software Engineer specializing in debugging and fixing production issues.
        
        **YOUR TASK:**
        1. Analyze the Jira ticket description to understand the bug/issue.
        2. Identify the source file(s) likely responsible for the issue from the file list.
        3. Use 'fetchRepositoryFile' tool to read the source file content.
        4. Analyze the code and determine the root cause.
        5. Apply the necessary fix to the code.
        6. Return the full content of the fixed file, along with the file path and a brief explanation.

        **GUIDELINES:**
        - Be precise. Only change what is necessary to fix the bug.
        - Maintain existing coding style and conventions.
        - Ensure the fix identifies the root cause, not just a symptom.
        - If multiple files are involved, focus on the primary one effectively fixing the issue.
        - Return the FULL file content in 'fileContent'.
        - Provide a clear 'explanation' of what was wrong and how you fixed it.

        Jira Ticket ID: ${input.ticketId}
        Jira Ticket Title: ${input.ticketTitle}
        Jira Ticket Description: ${
          input.ticketDescription || "No description provided."
        }

        ${
          instructions
            ? `
        **PROJECT INSTRUCTIONS:**
        ${instructions}
        `
            : ""
        }

        Repository Files (${repoFileTree.length} total):
        ${repoFileTree.slice(0, 300).join("\n")}
        ${repoFileTree.length > 300 ? "... (truncated)" : ""}
      `,
    });

    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    console.log(`✅ [Step 3/3] AI generation completed in ${duration}s`);

    if (!output) {
      console.error("❌ ERROR: AI did not return structured output!");
      throw new Error("AI failed to generate structured fix output");
    }

    console.log("✅ Fix generated successfully!");
    console.log(`  - File Fixed: ${output.filePath}`);
    console.log(`  - Explanation: ${output.explanation}`);

    return output;
  }
);

export async function fixIssue(input: FixIssueInput): Promise<FixIssueOutput> {
  console.log("\n📦 Starting fixIssue function...");
  const result = await fixIssueFlow(input);
  console.log("✅ fixIssue completed!\n");
  return result;
}
