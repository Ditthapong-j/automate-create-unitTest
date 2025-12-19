/**
 * @fileOverview Defines the schema and type for creating a pull request.
 *
 * - CreatePRInputSchema - The Zod schema for the pull request creation input.
 * - CreatePRInput - The TypeScript type for the pull request creation input.
 */
import { z } from "genkit";

export const CreatePRInputSchema = z.object({
  branchName: z.string().describe("The name of the new branch."),
  filePath: z.string().describe("The path of the file to be committed."),
  fileContent: z.string().describe("The content of the file to be committed."),
  commitMessage: z.string().describe("The commit message."),
  prTitle: z.string().describe("The title of the pull request."),
  prBody: z.string().describe("The body of the pull request."),
  baseBranch: z
    .string()
    .default("master")
    .describe("The base branch for the pull request."),
});

export type CreatePRInput = z.infer<typeof CreatePRInputSchema>;
