'use server';
/**
 * @fileOverview A flow to scaffold a unit test from a Jira ticket.
 *
 * - scaffoldUnitTest - A function that returns a scaffolded unit test from a Jira ticket.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { ScaffoldUnitTestInputSchema, type ScaffoldUnitTestInput } from '@/ai/schemas/scaffold-unit-test-schema';
import { getFileContent } from '@/services/github-service';

const INSTRUCTIONS_FILE_PATH = '.github/copilot-instructions.md';

const scaffoldUnitTestFlow = ai.defineFlow(
  {
    name: 'scaffoldUnitTestFlow',
    inputSchema: ScaffoldUnitTestInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const [fileContent, instructions] = await Promise.all([
      getFileContent(input.filePathToTest),
      getFileContent(INSTRUCTIONS_FILE_PATH).catch(() => {
        console.warn('Could not find copilot-instructions.md file. Proceeding without it.');
        return '';
      })
    ]);

    const { text } = await ai.generate({
      prompt: `
        You are an expert software engineer specializing in unit tests.
        Generate a scaffold for a unit test file based on the provided Jira ticket details, the content of the file to be tested, and the provided instructions.
        The file should be named based on the branch name, but with a '.test.ts' extension.

        Here are your instructions for creating tests:
        <INSTRUCTIONS>
        ${instructions}
        </INSTRUCTIONS>

        Jira Ticket ID: ${input.ticketId}
        Jira Ticket Title: ${input.ticketTitle}
        Jira Ticket Description: ${input.ticketDescription || 'No description provided.'}

        File to test: ${input.filePathToTest}
        File content:
        \`\`\`
        ${fileContent}
        \`\`\`

        Create a comprehensive test structure. Include a describe block based on the ticket title, and generate relevant "it" blocks with placeholder assertions based on the file content and the instructions provided.
        The output should be only the code content for the test file, without any surrounding markdown or explanations.
      `,
    });
    return text;
  }
);

export async function scaffoldUnitTest(input: ScaffoldUnitTestInput): Promise<string> {
    return scaffoldUnitTestFlow(input);
}
