/**
 * @fileoverview Service for interacting with the Jira API.
 */
import type { JiraTicket } from '@/ai/schemas/jira-ticket-schema';

// This function fetches Jira tickets. In a real-world scenario, you would use an HTTP client
// to make a request to the Jira API. For this example, we'll simulate the API call.
export async function getJiraTicketsFromApi(): Promise<JiraTicket[]> {
  const jiraDomain = process.env.JIRA_DOMAIN;
  const jiraUser = process.env.JIRA_USER_EMAIL;
  const jiraToken = process.env.JIRA_API_TOKEN;
  const jiraProjectKey = process.env.JIRA_PROJECT_KEY;
  const jiraIssueTypeName = process.env.JIRA_ISSUE_TYPE_NAME;

  if (!jiraDomain || !jiraUser || !jiraToken || !jiraProjectKey || !jiraIssueTypeName) {
    console.warn("Jira credentials or project configuration are not fully set in the environment variables. Using mock data.");
    // For demonstration, we'll return a hardcoded list if the API call is not implemented.
    // This helps in development without needing live credentials.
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

  // JQL to get issues from a specific project, of a certain type, assigned to the current user, and in 'To Do' or 'In Progress' status
  const jql = `project = "${jiraProjectKey}" AND issuetype = "${jiraIssueTypeName}" AND assignee = currentUser() AND status in ("To Do", "In Progress") ORDER BY created DESC`;
  
  // In a real implementation, you would use `fetch` to call the Jira API.
  // The following code is commented out but shows how you would do it.
  
  const url = `https://${jiraDomain}/rest/api/3/search?jql=${encodeURIComponent(jql)}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Basic ${Buffer.from(`${jiraUser}:${jiraToken}`).toString(
          'base64'
        )}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
        const errorText = await response.text();
        console.error(`Failed to fetch Jira tickets: ${response.statusText}`, errorText);
        throw new Error(`Failed to fetch Jira tickets: ${response.statusText}`);
    }

    const data = await response.json();
    
    return data.issues.map((issue: any) => ({
        id: issue.key,
        title: issue.fields.summary,
        description: issue.fields.description?.content[0]?.content[0]?.text || 'No description',
    }));
  } catch (error) {
    console.error("Error fetching from Jira API:", error);
    throw error;
  }
}
