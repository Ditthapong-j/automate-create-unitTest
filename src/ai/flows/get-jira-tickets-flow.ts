'use server';
/**
 * @fileOverview A flow to get a list of Jira tickets.
 *
 * - getJiraTickets - A function that returns a mock list of Jira tickets.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';
import { JiraTicketSchema } from '@/ai/schemas/jira-ticket-schema';
import type { JiraTicket } from '@/ai/schemas/jira-ticket-schema';

const GetJiraTicketsOutputSchema = z.array(JiraTicketSchema);

const getJiraTicketsFlow = ai.defineFlow(
  {
    name: 'getJiraTicketsFlow',
    inputSchema: z.void(),
    outputSchema: GetJiraTicketsOutputSchema,
  },
  async () => {
    // In a real application, you would fetch this from the Jira API.
    // For this demo, we'll return a hardcoded list.
    return [
      {
        id: 'AUTOP-123',
        title: 'Implement New Login Button',
        description:
          'As a user, I want a new login button on the homepage so I can access my account easily.',
      },
      {
        id: 'AUTOP-124',
        title: 'Fix Header Alignment on Mobile',
        description:
          'The header logo and navigation links are misaligned on screen widths below 480px.',
      },
      {
        id: 'AUTOP-125',
        title: 'Add User Profile Page',
        description:
          'Create a new page where users can view and edit their profile information.',
      },
    ];
  }
);

export async function getJiraTickets(): Promise<JiraTicket[]> {
    return getJiraTicketsFlow();
}
