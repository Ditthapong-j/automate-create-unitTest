'use server';
/**
 * @fileOverview A flow to scaffold a unit test from a Jira ticket.
 *
 * - scaffoldUnitTest - A function that returns a scaffolded unit test from a Jira ticket.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { ScaffoldUnitTestInputSchema, type ScaffoldUnitTestInput } from '@/ai/schemas/scaffold-unit-test-schema';
import { getFileContent, getRepoFileTree } from '@/services/github-service';

const INSTRUCTIONS_FILE_PATH = '.github/copilot-instructions.md';

const fetchRepositoryFile = ai.defineTool(
    {
      name: 'fetchRepositoryFile',
      description: 'Fetches the content of a specific file from the repository.',
      inputSchema: z.object({
        filePath: z.string().describe('The path to the file to fetch.'),
      }),
      outputSchema: z.string(),
    },
    async ({ filePath }) => {
      console.log(`AI is fetching file: ${filePath}`);
      return await getFileContent(filePath);
    }
  );

const scaffoldUnitTestFlow = ai.defineFlow(
  {
    name: 'scaffoldUnitTestFlow',
    inputSchema: ScaffoldUnitTestInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const [instructions, repoFileTree] = await Promise.all([
      getFileContent(INSTRUCTIONS_FILE_PATH).catch(() => {
        console.warn('Could not find copilot-instructions.md file. Proceeding without it.');
        return '';
      }),
      getRepoFileTree().catch((e) => {
        console.warn('Could not fetch repo file tree.', e.message);
        return [];
      }),
    ]);

    const { text } = await ai.generate({
      tools: [fetchRepositoryFile],
      prompt: `
        You are an expert software engineer specializing in unit tests.
        Your task is to analyze a Jira ticket and the repository's file structure to determine which file needs a unit test, and then generate a scaffold for that test.

        You have been provided with the following context:
        1. The details of a Jira ticket.
        2. General instructions for creating tests.
        3. A list of all files in the repository.

        **Your first step is to decide which file to test.** Based on the Jira ticket title and description, identify the most relevant file from the list of files in the repository.

        Once you have identified the file, your goal is to create a comprehensive, high-quality unit test scaffold for it.
        To do this, you may need to understand the dependencies of the file being tested.
        Use the 'fetchRepositoryFile' tool to read the contents of the file you are testing and any other files from the repository that you need to see (e.g., imported components, utility functions, or type definitions).

        The final output should be only the code content for the test file, without any surrounding markdown or explanations.

        Here are your instructions for creating tests:
        <INSTRUCTIONS>
        ${instructions}
        </INSTRUCTIONS>

        Jira Ticket ID: ${input.ticketId}
        Jira Ticket Title: ${input.ticketTitle}
        Jira Ticket Description: ${input.ticketDescription || 'No description provided.'}

        List of all files in the repository:
        ${repoFileTree.join('\n')}
      `,
    });
    return text;
  }
);

export async function scaffoldUnitTest(input: ScaffoldUnitTestInput): Promise<string> {
    return scaffoldUnitTestFlow(input);
}
