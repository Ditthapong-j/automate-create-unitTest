/**
 * @fileOverview Defines the schema and type for a Jira ticket.
 *
 * - JiraTicketSchema - The Zod schema for a Jira ticket.
 * - JiraTicket - The TypeScript type for a Jira ticket.
 */

import { z } from 'genkit';

export const JiraTicketSchema = z.object({
  id: z.string().describe('The Jira ticket ID.'),
  title: z.string().describe('The title of the Jira ticket.'),
  description: z.string().optional().describe('The description of the Jira ticket.'),
});

export type JiraTicket = z.infer<typeof JiraTicketSchema>;
