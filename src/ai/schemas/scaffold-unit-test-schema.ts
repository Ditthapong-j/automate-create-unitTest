/**
 * @fileOverview Defines the schema and type for scaffolding a unit test.
 *
 * - ScaffoldUnitTestInputSchema - The Zod schema for the unit test scaffolding input.
 * - ScaffoldUnitTestInput - The TypeScript type for the unit test scaffolding input.
 * - ScaffoldUnitTestOutputSchema - The Zod schema for the unit test scaffolding output.
 * - ScaffoldUnitTestOutput - The TypeScript type for the unit test scaffolding output.
 */
import { z } from 'genkit';

export const ScaffoldUnitTestInputSchema = z.object({
    ticketId: z.string().describe('The Jira ticket ID.'),
    ticketTitle: z.string().describe('The title of the Jira ticket.'),
    ticketDescription: z.string().optional().describe('The description of the Jira ticket.'),
    branchName: z.string().describe('The name of the git branch.'),
  });
  
export type ScaffoldUnitTestInput = z.infer<typeof ScaffoldUnitTestInputSchema>;

export const ScaffoldUnitTestOutputSchema = z.object({
    testFileContent: z.string().describe('The generated test file content.'),
    testFilePath: z.string().describe('The path where the test file should be created (e.g., __tests__/MyComponent.test.ts).'),
    sourceFilePath: z.string().describe('The path of the source file being tested.'),
    action: z.enum(['create', 'update']).describe('Whether to create a new test file or update an existing one.'),
    testFramework: z.string().describe('The test framework used (e.g., Jest, Vitest, xUnit).'),
  });

export type ScaffoldUnitTestOutput = z.infer<typeof ScaffoldUnitTestOutputSchema>;
