/**
 * @fileOverview Defines the schema and type for scaffolding a unit test.
 *
 * - ScaffoldUnitTestInputSchema - The Zod schema for the unit test scaffolding input.
 * - ScaffoldUnitTestInput - The TypeScript type for the unit test scaffolding input.
 */
import { z } from 'genkit';

export const ScaffoldUnitTestInputSchema = z.object({
    ticketId: z.string().describe('The Jira ticket ID.'),
    ticketTitle: z.string().describe('The title of the Jira ticket.'),
    ticketDescription: z.string().optional().describe('The description of the Jira ticket.'),
    branchName: z.string().describe('The name of the git branch.'),
    filePathToTest: z.string().describe('The path to the file that needs a unit test.'),
  });
  
export type ScaffoldUnitTestInput = z.infer<typeof ScaffoldUnitTestInputSchema>;
