
'use server';
/**
 * @fileOverview A flow to create a pull request on GitHub.
 *
 * - createPR - A function that creates a commit and a pull request.
 */
import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { createCommit, createPullRequest } from '@/services/github-service';
import type { CreatePRInput } from '@/ai/schemas/create-pr-schema';
import { CreatePRInputSchema } from '@/ai/schemas/create-pr-schema';


const createPRFlow = ai.defineFlow(
  {
    name: 'createPRFlow',
    inputSchema: CreatePRInputSchema,
    outputSchema: z.string(),
  },
  async (input) => {
    await createCommit({
      branch: input.branchName,
      filePath: input.filePath,
      fileContent: input.fileContent,
      commitMessage: input.commitMessage,
    });

    const prUrl = await createPullRequest({
      head: input.branchName,
      base: input.baseBranch,
      title: input.prTitle,
      body: input.prBody,
    });

    return prUrl;
  }
);

export async function createPR(input: CreatePRInput): Promise<string> {
  return createPRFlow(input);
}
