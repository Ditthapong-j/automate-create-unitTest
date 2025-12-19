/**
 * @fileOverview Defines the schema and type for fixing a production issue.
 *
 * - FixIssueInputSchema - The Zod schema for the fix issue input.
 * - FixIssueInput - The TypeScript type for the fix issue input.
 * - FixIssueOutputSchema - The Zod schema for the fix issue output.
 * - FixIssueOutput - The TypeScript type for the fix issue output.
 */
import { z } from "genkit";

export const FixIssueInputSchema = z.object({
  ticketId: z.string().describe("The Jira ticket ID."),
  ticketTitle: z.string().describe("The title of the Jira ticket."),
  ticketDescription: z
    .string()
    .optional()
    .describe("The description of the Jira ticket."),
  branchName: z.string().describe("The name of the git branch."),
});

export type FixIssueInput = z.infer<typeof FixIssueInputSchema>;

export const FixIssueOutputSchema = z.object({
  fileContent: z.string().describe("The fixed source file content."),
  filePath: z.string().describe("The path of the source file being fixed."),
  explanation: z.string().describe("A brief explanation of the fix applied."),
  diff: z.string().optional().describe("The diff of the changes made."),
});

export type FixIssueOutput = z.infer<typeof FixIssueOutputSchema>;
