/**
 * @fileoverview Service for interacting with the GitHub API.
 */

const GITHUB_API_BASE = 'https://api.github.com';

async function getGitHubHeaders() {
    const token = process.env.GITHUB_TOKEN;
    if (!token) {
        throw new Error("GitHub token is not configured in environment variables.");
    }
    return {
        'Authorization': `Bearer ${token}`,
        'Accept': 'application/vnd.github.v3+json',
        'X-GitHub-Api-Version': '2022-11-28'
    };
}

async function getRepoDetails() {
    const owner = process.env.GITHUB_USERNAME;
    const repo = process.env.GITHUB_REPO;
    if (!owner || !repo) {
        throw new Error("GitHub username or repo is not configured in environment variables.");
    }
    return { owner, repo };
}

export async function getRepoFileTree(): Promise<string[]> {
    const { owner, repo } = await getRepoDetails();
    const headers = await getGitHubHeaders();
    const branch = 'main'; // Or get dynamically if needed

    const refResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/ref/heads/${branch}`, { headers });
    if (!refResponse.ok) throw new Error(`Failed to get ref for ${branch}`);
    const refData = await refResponse.json();
    const treeSha = refData.object.sha;

    const treeResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/trees/${treeSha}?recursive=1`, { headers });
    if (!treeResponse.ok) {
        throw new Error(`Failed to fetch file tree: ${treeResponse.statusText}`);
    }

    const treeData = await treeResponse.json();
    return treeData.tree
        .filter((node: any) => node.type === 'blob')
        .map((node: any) => node.path);
}


export async function getFileContent(filePath: string): Promise<string> {
    const { owner, repo } = await getRepoDetails();
    const headers = await getGitHubHeaders();
    const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${filePath}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
        throw new Error(`Failed to fetch file content: ${response.statusText}`);
    }

    const data = await response.json();
    // Handle cases where the path is a directory or content is not available
    if (data.content) {
        return Buffer.from(data.content, 'base64').toString('utf-8');
    }
    // If you expect directories, you might want to handle this differently.
    // For now, we return an empty string if there's no content.
    return '';
}

/**
 * Fetch file content from a specific GitHub repository
 * @param owner - Repository owner (e.g., 'gofive')
 * @param repo - Repository name (e.g., 'venio-api')
 * @param filePath - Path to the file (e.g., '.github/agents/UnitsTest.agent.md')
 * @param branch - Branch name (default: 'main')
 */
export async function getFileContentFromRepo(
    owner: string,
    repo: string,
    filePath: string,
    branch: string = 'main'
): Promise<string> {
    const headers = await getGitHubHeaders();
    const url = `${GITHUB_API_BASE}/repos/${owner}/${repo}/contents/${filePath}?ref=${branch}`;

    const response = await fetch(url, { headers });
    if (!response.ok) {
        throw new Error(`Failed to fetch file from ${owner}/${repo}: ${response.statusText}`);
    }

    const data = await response.json();
    if (data.content) {
        return Buffer.from(data.content, 'base64').toString('utf-8');
    }
    return '';
}

export async function createCommit({
    branch,
    filePath,
    fileContent,
    commitMessage
}: {
    branch: string;
    filePath: string;
    fileContent: string;
    commitMessage: string;
}): Promise<void> {
    const { owner, repo } = await getRepoDetails();
    const headers = await getGitHubHeaders();

    // 1. Get the latest commit SHA of the base branch (e.g., main)
    const baseBranch = 'main';
    const refResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/ref/heads/${baseBranch}`, { headers });
    if (!refResponse.ok) throw new Error(`Failed to get ref for ${baseBranch}`);
    const refData = await refResponse.json();
    const baseSha = refData.object.sha;

    // 2. Create a new branch
    const createBranchResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/refs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            ref: `refs/heads/${branch}`,
            sha: baseSha,
        }),
    });
    // It's okay if branch already exists, we'll just add a commit to it.
    if (!createBranchResponse.ok && createBranchResponse.status !== 422) {
         throw new Error(`Failed to create branch: ${await createBranchResponse.text()}`);
    }
    
    // 3. Create a blob for the new file content
    const blobResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/blobs`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            content: fileContent,
            encoding: 'utf-8',
        }),
    });
    if (!blobResponse.ok) throw new Error('Failed to create blob');
    const blobData = await blobResponse.json();

    // 4. Create a new tree with the new file
    const treeResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/trees`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            base_tree: baseSha,
            tree: [{
                path: filePath,
                mode: '100644', // file mode
                type: 'blob',
                sha: blobData.sha,
            }],
        }),
    });
    if (!treeResponse.ok) throw new Error('Failed to create tree');
    const treeData = await treeResponse.json();

    // 5. Create the commit
    const commitResponse = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/commits`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            message: commitMessage,
            tree: treeData.sha,
            parents: [baseSha],
        }),
    });
    if (!commitResponse.ok) throw new Error('Failed to create commit');
    const commitData = await commitResponse.json();

    // 6. Update the branch reference to point to the new commit
    await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/git/refs/heads/${branch}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
            sha: commitData.sha,
        }),
    });
}


export async function createPullRequest({
    head,
    base,
    title,
    body
}: {
    head: string;
    base: string;
    title: string;
    body: string;
}): Promise<string> {
    const { owner, repo } = await getRepoDetails();
    const headers = await getGitHubHeaders();

    const response = await fetch(`${GITHUB_API_BASE}/repos/${owner}/${repo}/pulls`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ title, head, base, body }),
    });

    if (!response.ok) {
        const errorBody = await response.text();
        console.error(errorBody);
        throw new Error(`Failed to create pull request ${response.status}: ${errorBody}`);
    }

    const data = await response.json();
    return data.html_url;
}
