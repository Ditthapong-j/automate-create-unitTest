'use server';
/**
 * @fileOverview A flow to get a list of Jira tickets.
 *
 * - getJiraTickets - A function that returns a list of Jira tickets from the API.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { JiraTicketSchema } from '@/ai/schemas/jira-ticket-schema';
import type { JiraTicket } from '@/ai/schemas/jira-ticket-schema';
import { getJiraTicketsFromApi } from '@/services/jira-service';

const GetJiraTicketsOutputSchema = z.array(JiraTicketSchema);

const fetchJiraTicketsTool = ai.defineTool(
    {
      name: 'fetchJiraTickets',
      description: 'Fetches a list of Jira tickets assigned to the current user.',
      inputSchema: z.void(),
      outputSchema: GetJiraTicketsOutputSchema,
    },
    async () => {
      return await getJiraTicketsFromApi();
    }
  );


const getJiraTicketsFlow = ai.defineFlow(
  {
    name: 'getJiraTicketsFlow',
    inputSchema: z.void(),
    outputSchema: GetJiraTicketsOutputSchema,
  },
  async () => {
    return await fetchJiraTicketsTool();
  }
);

export async function getJiraTickets(): Promise<JiraTicket[]> {
    return getJiraTicketsFlow();
}
