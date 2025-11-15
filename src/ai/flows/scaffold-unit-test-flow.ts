'use server';
/**
 * @fileOverview A flow to scaffold a unit test from a Jira ticket.
 *
 * - scaffoldUnitTest - A function that returns a scaffolded unit test from a Jira ticket.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { ScaffoldUnitTestInputSchema, type ScaffoldUnitTestInput } from '@/ai/schemas/scaffold-unit-test-schema';

const scaffoldUnitTestFlow = ai.defineFlow(
  {
    name: 'scaffoldUnitTestFlow',
    inputSchema: ScaffoldUnitTestInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    const { text } = await ai.generate({
      prompt: `
        You are an expert software engineer specializing in unit tests.
        Generate a scaffold for a unit test file based on the provided Jira ticket details.
        The file should be named based on the branch name.

        Branch Name: ${input.branchName}
        Jira Ticket ID: ${input.ticketId}
        Jira Ticket Title: ${input.ticketTitle}
        Jira Ticket Description: ${input.ticketDescription || 'No description provided.'}

        Create a basic test structure. Include a describe block based on the ticket title, and generate at least two "it" blocks with placeholder assertions.
        The output should be only the code content for the test file.
      `,
    });
    return text;
  }
);

export async function scaffoldUnitTest(input: ScaffoldUnitTestInput): Promise<string> {
    return scaffoldUnitTestFlow(input);
}
