"use client";

import { useState, useEffect, useMemo, type ReactNode } from "react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  FilePlus,
  GitBranch,
  GitPullRequest,
  Loader,
  RefreshCw,
  Ticket,
  PlayCircle,
  Edit3,
  RotateCcw,
  History,
  Copy,
  Check,
  Download,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { getJiraTickets } from "@/ai/flows/get-jira-tickets-flow";
import type { JiraTicket } from "@/ai/schemas/jira-ticket-schema";
import { scaffoldUnitTest } from "@/ai/flows/scaffold-unit-test-flow";
import type { ScaffoldUnitTestOutput } from "@/ai/schemas/scaffold-unit-test-schema";
import { fixIssue } from "@/ai/flows/fix-issue-flow";
import type { FixIssueOutput } from "@/ai/schemas/fix-issue-schema";
import { createPR } from "@/ai/flows/create-pr-flow";
import { runUnitTests } from "@/services/test-runner-service";
import type { TestRunResult } from "@/services/test-runner-service";

type WorkflowStep =
  | "idle"
  | "loading_tickets"
  | "selecting_ticket"
  | "fetching"
  | "branching"
  | "scaffolding"
  | "fixing"
  | "running_tests"
  | "pr"
  | "creating_pr"
  | "done";

type Status = "pending" | "running" | "done" | "error";

const StatusStep = ({
  icon,
  title,
  status,
  children,
}: {
  icon: ReactNode;
  title: string;
  status: Status;
  children?: ReactNode;
}) => {
  const statusIcon = useMemo(() => {
    switch (status) {
      case "running":
        return <Loader className="h-5 w-5 animate-spin text-accent" />;
      case "done":
        return <CheckCircle2 className="h-5 w-5 text-primary" />;
      case "error":
        return <AlertCircle className="h-5 w-5 text-destructive" />;
      case "pending":
      default:
        return <CircleDashed className="h-5 w-5 text-muted-foreground" />;
    }
  }, [status]);

  return (
    <div
      className={cn(
        "flex gap-4 transition-opacity duration-500",
        status === "pending" ? "opacity-50" : "opacity-100"
      )}
    >
      <div className="flex flex-col items-center">{statusIcon}</div>
      <div className="w-full">
        <div className="flex items-center gap-3">
          {icon}
          <p className="font-medium">{title}</p>
        </div>
        {children && <div className="mt-3 text-sm">{children}</div>}
      </div>
    </div>
  );
};

export function Workflow() {
  const [step, setStep] = useState<WorkflowStep>("idle");
  const [jiraTickets, setJiraTickets] = useState<JiraTicket[]>([]);
  const [selectedJiraId, setSelectedJiraId] = useState("");
  const [jiraTicket, setJiraTicket] = useState<JiraTicket | null>(null);
  const [branchName, setBranchName] = useState("");
  const [workflowMode, setWorkflowMode] = useState<"scaffold" | "fix">(
    "scaffold"
  );
  const [testResult, setTestResult] = useState<ScaffoldUnitTestOutput | null>(
    null
  );
  const [fixResult, setFixResult] = useState<FixIssueOutput | null>(null);
  const [testRunResult, setTestRunResult] = useState<TestRunResult | null>(
    null
  );
  const [prUrl, setPrUrl] = useState("");

  // NEW: State for editing and regenerating tests
  const [editedTestCode, setEditedTestCode] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [testHistory, setTestHistory] = useState<
    Array<{
      version: number;
      content: string;
      timestamp: Date;
      regenerated?: boolean;
    }>
  >([]);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [progress, setProgress] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");

  const { toast } = useToast();

  // Filter tickets based on search query
  const filteredTickets = useMemo(() => {
    if (!searchQuery.trim()) return jiraTickets;
    const query = searchQuery.toLowerCase();
    return jiraTickets.filter(
      (ticket) =>
        ticket.id.toLowerCase().includes(query) ||
        ticket.title.toLowerCase().includes(query) ||
        (ticket.description && ticket.description.toLowerCase().includes(query))
    );
  }, [jiraTickets, searchQuery]);

  // Save workflow to localStorage
  useEffect(() => {
    if (step !== "idle" && step !== "done") {
      const draftState = {
        step,
        selectedJiraId,
        jiraTicket,
        branchName,
        testResult,
        testRunResult,
        progress,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem("workflow-draft", JSON.stringify(draftState));
    }
  }, [
    step,
    selectedJiraId,
    jiraTicket,
    branchName,
    testResult,
    testRunResult,
    progress,
  ]);

  // Load workflow from localStorage on mount
  useEffect(() => {
    const savedDraft = localStorage.getItem("workflow-draft");
    if (savedDraft) {
      try {
        const draft = JSON.parse(savedDraft);
        const savedTime = new Date(draft.savedAt);
        const now = new Date();
        const hoursDiff =
          (now.getTime() - savedTime.getTime()) / (1000 * 60 * 60);

        // Only restore if saved within last 24 hours
        if (hoursDiff < 24) {
          toast({
            title: "Draft Found",
            description: `Found a workflow draft from ${savedTime.toLocaleString()}. Would you like to restore it?`,
            action: (
              <Button
                size="sm"
                onClick={() => {
                  setStep(draft.step);
                  setSelectedJiraId(draft.selectedJiraId || "");
                  setJiraTicket(draft.jiraTicket || null);
                  setBranchName(draft.branchName || "");
                  setTestResult(draft.testResult || null);
                  setTestRunResult(draft.testRunResult || null);
                  setProgress(draft.progress || 0);
                  toast({
                    title: "Draft Restored",
                    description: "Your previous workflow has been restored.",
                  });
                }}
              >
                Restore
              </Button>
            ),
          });
        }
      } catch (error) {
        console.error("Failed to load draft:", error);
      }
    }
  }, []);

  const handleFetchTickets = async () => {
    setStep("loading_tickets");
    setProgress(10);
    try {
      const tickets = await getJiraTickets();
      setJiraTickets(tickets);
      setProgress(100);
      setStep("selecting_ticket");
    } catch (error) {
      toast({
        title: "Error",
        description:
          "Failed to fetch Jira tickets. Check your credentials in the .env file.",
        variant: "destructive",
      });
      setProgress(0);
      setStep("idle");
    }
  };

  const handleTicketSelect = (ticketId: string) => {
    const selectedTicket = jiraTickets.find((t) => t.id === ticketId);
    if (selectedTicket) {
      setSelectedJiraId(ticketId);
      setJiraTicket(selectedTicket);
      setProgress(15);
      setStep("fetching");
    }
  };

  const handleCreatePR = async () => {
    if (!jiraTicket || !branchName) return;
    if (workflowMode === "scaffold" && !testResult) return;
    if (workflowMode === "fix" && !fixResult) return;

    setStep("creating_pr");
    setProgress(95);
    try {
      // Build comprehensive test results section for PR body
      let testResultsSection = "";
      if (testRunResult) {
        const statusEmoji = testRunResult.success ? "✅" : "❌";
        testResultsSection = `\n\n## Test Results ${statusEmoji}\n\n`;
        testResultsSection += `**Status:** ${
          testRunResult.success ? "✓ All tests passed" : "✗ Some tests failed"
        }\n`;
        testResultsSection += `**Duration:** ${(
          testRunResult.duration / 1000
        ).toFixed(2)}s\n`;
        testResultsSection += `**Exit Code:** ${testRunResult.exitCode}\n`;

        if (testRunResult.testStats) {
          testResultsSection += `\n### Test Statistics\n`;
          testResultsSection += `| Metric | Count |\n`;
          testResultsSection += `|--------|-------|\n`;
          testResultsSection += `| Total | ${testRunResult.testStats.total} |\n`;
          testResultsSection += `| ✓ Passed | ${testRunResult.testStats.passed} |\n`;
          if (testRunResult.testStats.failed > 0) {
            testResultsSection += `| ✗ Failed | ${testRunResult.testStats.failed} |\n`;
          }
          if (testRunResult.testStats.skipped > 0) {
            testResultsSection += `| ⊘ Skipped | ${testRunResult.testStats.skipped} |\n`;
          }
        }

        if (testRunResult.coverage) {
          const { lines, branches, functions, statements } =
            testRunResult.coverage;
          testResultsSection += `\n### Code Coverage\n`;
          testResultsSection += `| Metric | Coverage | Status |\n`;
          testResultsSection += `|--------|----------|--------|\n`;
          testResultsSection += `| Lines | ${lines.toFixed(1)}% | ${
            lines >= 80 ? "🟢 Good" : lines >= 60 ? "🟡 Fair" : "🔴 Low"
          } |\n`;
          testResultsSection += `| Branches | ${branches.toFixed(1)}% | ${
            branches >= 80 ? "🟢 Good" : branches >= 60 ? "🟡 Fair" : "🔴 Low"
          } |\n`;
          testResultsSection += `| Functions | ${functions.toFixed(1)}% | ${
            functions >= 80 ? "🟢 Good" : functions >= 60 ? "🟡 Fair" : "🔴 Low"
          } |\n`;
          testResultsSection += `| Statements | ${statements.toFixed(1)}% | ${
            statements >= 80
              ? "🟢 Good"
              : statements >= 60
              ? "🟡 Fair"
              : "🔴 Low"
          } |\n`;

          // Add coverage warning if below 80%
          const belowThreshold = [
            { name: "Lines", value: lines },
            { name: "Branches", value: branches },
            { name: "Functions", value: functions },
            { name: "Statements", value: statements },
          ].filter((metric) => metric.value < 80);

          if (belowThreshold.length > 0) {
            testResultsSection += `\n> ⚠️ **Coverage Warning:** The following metrics are below 80% threshold:\n`;
            belowThreshold.forEach((metric) => {
              testResultsSection += `> - ${metric.name}: ${metric.value.toFixed(
                1
              )}% (target: 80%+)\n`;
            });
            testResultsSection += `>\n> Please add more test cases to improve coverage.\n`;
          } else {
            testResultsSection += `\n> ✅ **Excellent Coverage:** All metrics meet or exceed 80% threshold!\n`;
          }
        }

        if (testRunResult.output) {
          testResultsSection += `\n### Test Output\n\`\`\`\n${testRunResult.output}\n\`\`\`\n`;
        }
      }

      let prData;
      if (workflowMode === "scaffold" && testResult) {
        prData = {
          filePath: testResult.testFilePath,
          fileContent: testResult.testFileContent,
          commitMessage: `feat(${jiraTicket.id}): ${
            testResult.action === "update" ? "update" : "add"
          } unit test for ${jiraTicket.title}`,
          prTitle: `[${jiraTicket.id}] ${jiraTicket.title}`,
          prBody: `This PR ${
            testResult.action === "update" ? "updates" : "introduces"
          } unit tests for the feature described in Jira ticket ${
            jiraTicket.id
          }.
    
    ## Jira Ticket
    **ID:** ${jiraTicket.id}
    **Title:** ${jiraTicket.title}
    **Description:** ${jiraTicket.description}
    
    ## Test Details
    - **Source File:** \`${testResult.sourceFilePath}\`
    - **Test File:** \`${testResult.testFilePath}\`
    - **Framework:** ${testResult.testFramework}
    - **Action:** ${
      testResult.action === "create"
        ? "✨ Created new test file"
        : "🔄 Updated existing test file"
    }${testResultsSection}
    
    ---
    *Generated automatically by cUnitsTest 🤖*`,
        };
      } else if (workflowMode === "fix" && fixResult) {
        prData = {
          filePath: fixResult.filePath,
          fileContent: fixResult.fileContent,
          commitMessage: `fix(${jiraTicket.id}): automate fix for ${jiraTicket.title}`,
          prTitle: `[${jiraTicket.id}] ${jiraTicket.title}`,
          prBody: `This PR automatically applies a fix for the issue described in Jira ticket ${
            jiraTicket.id
          }.
    
    ## Jira Ticket
    **ID:** ${jiraTicket.id}
    **Title:** ${jiraTicket.title}
    **Description:** ${jiraTicket.description}
    
    ## Fix Details
    - **Fixed File:** \`${fixResult.filePath}\`
    - **Explanation:** ${fixResult.explanation}
    ${fixResult.diff ? `\n## Diff\n\`\`\`diff\n${fixResult.diff}\n\`\`\`` : ""}
    
    ---
    *Generated automatically by AutoFix 🤖*`,
        };
      }

      if (!prData) throw new Error("Missing result data for PR creation");

      const url = await createPR({
        branchName,
        filePath: prData.filePath,
        fileContent: prData.fileContent,
        commitMessage: prData.commitMessage,
        prTitle: prData.prTitle,
        prBody: prData.prBody,
        baseBranch: "master",
      });
      setPrUrl(url);
      setProgress(100);
      setStep("done");
      // Clear draft on successful completion
      localStorage.removeItem("workflow-draft");
    } catch (error) {
      toast({
        title: "Error Creating PR",
        description: `${error}`,
        variant: "destructive",
      });
      setStep("pr");
    }
  };

  const handleRunTests = async () => {
    if (!testResult) return;
    setStep("running_tests");
    try {
      toast({
        title: "Running Tests",
        description: `Testing ${testResult.testFilePath}`,
      });

      // Run the actual tests using the test runner service
      const result = await runUnitTests(
        testResult.testFilePath,
        testResult.testFramework
      );

      setTestRunResult(result);

      // Check coverage requirements
      const hasLowCoverage =
        result.coverage &&
        (result.coverage.lines < 80 ||
          result.coverage.branches < 80 ||
          result.coverage.functions < 80 ||
          result.coverage.statements < 80);

      if (result.success) {
        if (hasLowCoverage) {
          toast({
            title: "Tests Passed with Warning ⚠️",
            description: "Some coverage metrics are below 80% threshold",
            variant: "destructive",
          });
        } else {
          toast({
            title: "Tests Passed ✓",
            description: `All tests completed successfully in ${(
              result.duration / 1000
            ).toFixed(1)}s`,
          });
        }
      } else {
        toast({
          title: "Tests Failed",
          description: "Some tests failed. Check the output for details.",
          variant: "destructive",
        });
      }

      setStep("pr");
    } catch (error) {
      setTestRunResult({
        success: false,
        output: `Test execution failed: ${error}`,
        exitCode: 1,
        duration: 0,
      });
      toast({
        title: "Test Execution Error",
        description: `${error}`,
        variant: "destructive",
      });
      setStep("pr");
    }
  };

  const handleReset = () => {
    setStep("idle");
    setJiraTickets([]);
    setSelectedJiraId("");
    setJiraTicket(null);
    setBranchName("");
    setTestResult(null);
    setFixResult(null);
    setTestRunResult(null);
    setPrUrl("");
    // Reset new states
    setEditedTestCode("");
    setIsEditing(false);
    setTestHistory([]);
    setIsRegenerating(false);
    setShowHistory(false);
    setCopiedCode(false);
    setProgress(0);
    // Clear localStorage draft
    localStorage.removeItem("workflow-draft");
  };

  // NEW: Copy to clipboard
  const handleCopyCode = async () => {
    if (!testResult) return;

    try {
      await navigator.clipboard.writeText(testResult.testFileContent);
      setCopiedCode(true);

      toast({
        title: "Copied!",
        description: "Test code copied to clipboard",
      });

      // Reset icon after 2 seconds
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (error) {
      toast({
        title: "Copy Failed",
        description: "Failed to copy to clipboard",
        variant: "destructive",
      });
    }
  };

  // NEW: Export test results
  const handleExportResults = (format: "json" | "markdown") => {
    if (!testResult || !testRunResult) {
      toast({
        title: "No Results",
        description: "No test results available to export",
        variant: "destructive",
      });
      return;
    }

    const timestamp = new Date().toISOString();
    let content = "";
    let filename = "";
    let mimeType = "";

    if (format === "json") {
      const exportData = {
        timestamp,
        jiraTicket: jiraTicket
          ? {
              id: jiraTicket.id,
              title: jiraTicket.title,
              description: jiraTicket.description,
            }
          : null,
        branchName,
        testFile: {
          path: testResult.testFilePath,
          framework: testResult.testFramework,
          action: testResult.action,
        },
        testResults: {
          success: testRunResult.success,
          duration: testRunResult.duration,
          exitCode: testRunResult.exitCode,
          stats: testRunResult.testStats,
          coverage: testRunResult.coverage,
        },
      };
      content = JSON.stringify(exportData, null, 2);
      filename = `test-results-${
        jiraTicket?.id || "export"
      }-${Date.now()}.json`;
      mimeType = "application/json";
    } else {
      // Markdown format
      content = `# Test Results Report\n\n`;
      content += `**Generated:** ${new Date(timestamp).toLocaleString()}\n\n`;

      if (jiraTicket) {
        content += `## Jira Ticket\n`;
        content += `- **ID:** ${jiraTicket.id}\n`;
        content += `- **Title:** ${jiraTicket.title}\n`;
        content += `- **Description:** ${jiraTicket.description}\n\n`;
      }

      content += `## Test Configuration\n`;
      content += `- **Branch:** \`${branchName}\`\n`;
      content += `- **Test File:** \`${testResult.testFilePath}\`\n`;
      content += `- **Source File:** \`${testResult.sourceFilePath}\`\n`;
      content += `- **Framework:** ${testResult.testFramework}\n`;
      content += `- **Action:** ${testResult.action}\n\n`;

      content += `## Test Execution\n`;
      content += `- **Status:** ${
        testRunResult.success ? "✅ Passed" : "❌ Failed"
      }\n`;
      content += `- **Duration:** ${(testRunResult.duration / 1000).toFixed(
        2
      )}s\n`;
      content += `- **Exit Code:** ${testRunResult.exitCode}\n\n`;

      if (testRunResult.testStats) {
        content += `### Statistics\n`;
        content += `| Metric | Count |\n`;
        content += `|--------|-------|\n`;
        content += `| Total | ${testRunResult.testStats.total} |\n`;
        content += `| Passed | ${testRunResult.testStats.passed} |\n`;
        content += `| Failed | ${testRunResult.testStats.failed} |\n`;
        content += `| Skipped | ${testRunResult.testStats.skipped} |\n\n`;
      }

      if (testRunResult.coverage) {
        content += `### Coverage\n`;
        content += `| Metric | Coverage |\n`;
        content += `|--------|----------|\n`;
        content += `| Lines | ${testRunResult.coverage.lines.toFixed(2)}% |\n`;
        content += `| Branches | ${testRunResult.coverage.branches.toFixed(
          2
        )}% |\n`;
        content += `| Functions | ${testRunResult.coverage.functions.toFixed(
          2
        )}% |\n`;
        content += `| Statements | ${testRunResult.coverage.statements.toFixed(
          2
        )}% |\n\n`;
      }

      if (testRunResult.output) {
        content += `### Output\n\`\`\`\n${testRunResult.output}\n\`\`\`\n`;
      }

      filename = `test-results-${jiraTicket?.id || "export"}-${Date.now()}.md`;
      mimeType = "text/markdown";
    }

    // Create download
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast({
      title: "Export Successful",
      description: `Test results exported as ${format.toUpperCase()}`,
    });
  };

  // NEW: Handle editing test code
  const handleSaveEdit = () => {
    if (!testResult) return;

    // Save current version to history before updating
    setTestHistory((prev) => [
      ...prev,
      {
        version: prev.length + 1,
        content: testResult.testFileContent,
        timestamp: new Date(),
      },
    ]);

    // Update test result with edited content
    setTestResult({
      ...testResult,
      testFileContent: editedTestCode,
    });

    setIsEditing(false);

    toast({
      title: "Test Code Updated",
      description: "Your changes have been saved. Remember to run tests again.",
    });
  };

  const handleStartEdit = () => {
    if (!testResult) return;
    setEditedTestCode(testResult.testFileContent);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditedTestCode("");
  };

  // NEW: Handle regenerating test
  const handleRegenerateTest = async () => {
    if (!jiraTicket || !branchName || !testResult) return;

    setIsRegenerating(true);

    try {
      // Save current version to history
      setTestHistory((prev) => [
        ...prev,
        {
          version: prev.length + 1,
          content: testResult.testFileContent,
          timestamp: new Date(),
          regenerated: true,
        },
      ]);

      toast({
        title: "Regenerating Tests",
        description: "AI is creating a new version...",
      });

      // Call scaffold API again
      const result = await scaffoldUnitTest({
        ticketId: jiraTicket.id,
        ticketTitle: jiraTicket.title,
        ticketDescription: jiraTicket.description,
        branchName: branchName,
      });

      setTestResult(result);
      setTestRunResult(null); // Clear previous test results

      toast({
        title: "Tests Regenerated",
        description: "New test version created. Review and run tests again.",
      });
    } catch (error) {
      toast({
        title: "Regeneration Failed",
        description: `${error}`,
        variant: "destructive",
      });
    } finally {
      setIsRegenerating(false);
    }
  };

  // NEW: Restore from history
  const handleRestoreVersion = (content: string, version: number) => {
    if (!testResult) return;

    setTestResult({
      ...testResult,
      testFileContent: content,
    });

    setShowHistory(false);
    setTestRunResult(null); // Clear test results when restoring

    toast({
      title: "Version Restored",
      description: `Restored to version ${version}. Remember to run tests again.`,
    });
  };

  useEffect(() => {
    let timeoutId: NodeJS.Timeout | undefined;

    const runWorkflow = async () => {
      if (step === "fetching") {
        setProgress(20);
        timeoutId = setTimeout(() => {
          setStep("branching");
        }, 500);
      } else if (step === "branching" && jiraTicket) {
        setProgress(30);
        timeoutId = setTimeout(() => {
          const formattedTitle = jiraTicket.title
            .toLowerCase()
            .replace(/\s+/g, "-")
            .replace(/[^a-z0-9-]/g, "");
          setBranchName(
            `${workflowMode === "fix" ? "bugfix" : "feature"}/${
              jiraTicket.id
            }-${formattedTitle}`
          );
          setProgress(40);
          if (workflowMode === "fix") {
            setStep("fixing");
          } else {
            setStep("scaffolding");
          }
        }, 1500);
      } else if (step === "scaffolding" && branchName && jiraTicket) {
        setProgress(50);
        try {
          const result = await scaffoldUnitTest({
            ticketId: jiraTicket.id,
            ticketTitle: jiraTicket.title,
            ticketDescription: jiraTicket.description,
            branchName: branchName,
          });
          setTestResult(result);
          setProgress(70);
          setStep("running_tests");
        } catch (error) {
          toast({
            title: "Error",
            description: `${error}`,
            variant: "destructive",
          });
          setProgress(0);
          setStep("scaffolding"); // Stay on this step if it fails
        }
      } else if (step === "fixing" && branchName && jiraTicket) {
        setProgress(50);
        try {
          const result = await fixIssue({
            ticketId: jiraTicket.id,
            ticketTitle: jiraTicket.title,
            ticketDescription: jiraTicket.description,
            branchName: branchName,
          });
          setFixResult(result);
          // For 'fix' mode, we skip running tests for now and go to PR review
          // Ideally we should run tests on the fixed file, but that requires more complex logic
          setProgress(80);
          setStep("pr");
        } catch (error) {
          toast({
            title: "Error",
            description: `${error}`,
            variant: "destructive",
          });
          setProgress(0);
          setStep("fixing");
        }
      } else if (step === "running_tests" && testResult) {
        setProgress(80);
        // Auto-run tests
        handleRunTests();
      } else if (step === "pr") {
        setProgress(90);
      } else if (step === "done") {
        setProgress(100);
      }
    };

    runWorkflow();

    return () => clearTimeout(timeoutId);
  }, [step, jiraTicket, branchName, toast]);

  const getStatus = (
    currentStep: WorkflowStep,
    errorStep?: boolean
  ): Status => {
    const stepOrder: WorkflowStep[] = [
      "idle",
      "loading_tickets",
      "selecting_ticket",
      "fetching",
      "branching",
      workflowMode === "fix" ? "fixing" : "scaffolding",
      ...(workflowMode === "fix" ? [] : (["running_tests"] as WorkflowStep[])),
      "pr",
      "creating_pr",
      "done",
    ];
    const currentIndex = stepOrder.indexOf(step);
    const targetIndex = stepOrder.indexOf(currentStep);

    if (errorStep) return "error";
    if (targetIndex < currentIndex) return "done";
    if (targetIndex === currentIndex) return "running";
    return "pending";
  };

  const isFinished = step === "done";
  const showWorkflow =
    step !== "idle" &&
    step !== "loading_tickets" &&
    step !== "selecting_ticket";

  return (
    <Card className="w-full max-w-2xl bg-card/50 backdrop-blur-sm shadow-2xl shadow-primary/5">
      <CardHeader>
        <CardTitle className="font-headline text-2xl text-primary/90">
          Development Workflow Automation
        </CardTitle>
        <CardDescription>
          Select a Jira ticket to start the automated workflow.
        </CardDescription>
        {step === "idle" && (
          <div className="mt-4 flex items-center justify-center gap-4">
            <div className="flex items-center space-x-2">
              <Select
                value={workflowMode}
                onValueChange={(value: "scaffold" | "fix") =>
                  setWorkflowMode(value)
                }
              >
                <SelectTrigger className="w-[200px]">
                  <SelectValue placeholder="Select Mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="scaffold">Create Unit Test</SelectItem>
                  <SelectItem value="fix">Fix Production Issue</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        {showWorkflow && progress > 0 && progress < 100 && (
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Progress</span>
              <span className="font-mono font-medium">{progress}%</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        )}
      </CardHeader>
      <CardContent>
        {isFinished ? (
          <div className="flex flex-col items-center justify-center gap-6 p-8 text-center">
            <CheckCircle2 className="h-16 w-16 text-primary" />
            <h3 className="text-2xl font-bold font-headline">
              Workflow Complete!
            </h3>
            <p className="text-muted-foreground">
              The pull request has been successfully drafted.
            </p>
            <Button asChild>
              <a href={prUrl} target="_blank" rel="noopener noreferrer">
                View Pull Request <ArrowRight className="ml-2 h-4 w-4" />
              </a>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {step === "idle" && (
              <div className="flex w-full items-center justify-center">
                <Button
                  onClick={handleFetchTickets}
                  className="bg-primary/90 hover:bg-primary text-primary-foreground"
                >
                  <Ticket className="mr-2" />
                  Fetch Jira Tickets
                </Button>
              </div>
            )}

            {(step === "loading_tickets" || step === "selecting_ticket") && (
              <div className="space-y-3">
                {step === "selecting_ticket" && jiraTickets.length > 0 && (
                  <div className="relative">
                    <Input
                      type="text"
                      placeholder="Search tickets by ID, title, or description..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full"
                    />
                    {searchQuery && (
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
                        {filteredTickets.length} of {jiraTickets.length}
                      </span>
                    )}
                  </div>
                )}
                <Select
                  onValueChange={handleTicketSelect}
                  disabled={step !== "selecting_ticket"}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue
                      placeholder={
                        step === "loading_tickets"
                          ? "Loading tickets..."
                          : filteredTickets.length === 0
                          ? "No tickets found"
                          : "Select a Jira ticket..."
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {filteredTickets.map((ticket) => (
                      <SelectItem key={ticket.id} value={ticket.id}>
                        <span className="font-medium">{ticket.id}</span>
                        <span className="text-muted-foreground ml-2">
                          {ticket.title}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {showWorkflow && (
              <>
                <Separator />
                <div className="space-y-6">
                  <StatusStep
                    icon={
                      <div className="font-bold font-mono text-accent bg-accent/10 px-2 py-1 rounded-md">
                        {jiraTicket?.id}
                      </div>
                    }
                    title="Jira Ticket Details"
                    status={getStatus("fetching")}
                  >
                    {jiraTicket?.description && (
                      <p className="text-muted-foreground pl-10 border-l-2 border-border ml-2.5 ">
                        <i className="pl-4">{jiraTicket.description}</i>
                      </p>
                    )}
                  </StatusStep>

                  <StatusStep
                    icon={<GitBranch className="text-accent" />}
                    title="Create Git Branch"
                    status={getStatus("branching")}
                  >
                    {branchName && (
                      <p className="font-mono text-accent bg-accent/10 p-2 rounded-md">
                        {branchName}
                      </p>
                    )}
                  </StatusStep>

                  {workflowMode === "scaffold" ? (
                    <StatusStep
                      icon={<FilePlus className="text-accent" />}
                      title="Scaffold Unit Test"
                      status={getStatus("scaffolding")}
                    >
                      <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">
                          The AI will determine the file to test based on the
                          Jira ticket and generate the unit test code.
                        </p>
                        {testResult && (
                          <>
                            <div className="flex flex-wrap gap-2 text-xs">
                              <span className="bg-accent/10 text-accent px-2 py-1 rounded">
                                {testResult.action === "create"
                                  ? "✨ New Test"
                                  : "🔄 Update Test"}
                              </span>
                              <span className="bg-primary/10 text-primary px-2 py-1 rounded">
                                {testResult.testFramework}
                              </span>
                              {testHistory.length > 0 && (
                                <span className="bg-blue-500/10 text-blue-400 px-2 py-1 rounded">
                                  v{testHistory.length + 1}
                                </span>
                              )}
                            </div>
                            <div className="space-y-1 text-sm">
                              <p>
                                <span className="text-muted-foreground">
                                  Source:
                                </span>{" "}
                                <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                                  {testResult.sourceFilePath}
                                </code>
                              </p>
                              <p>
                                <span className="text-muted-foreground">
                                  Test:
                                </span>{" "}
                                <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                                  {testResult.testFilePath}
                                </code>
                              </p>
                            </div>

                            {/* Action Buttons */}
                            {step !== "running_tests" && !isEditing && (
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handleCopyCode}
                                  disabled={isRegenerating}
                                >
                                  {copiedCode ? (
                                    <>
                                      <Check className="mr-2 h-4 w-4 text-green-500" />
                                      Copied!
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="mr-2 h-4 w-4" />
                                      Copy Code
                                    </>
                                  )}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handleStartEdit}
                                  disabled={isRegenerating}
                                >
                                  <Edit3 className="mr-2 h-4 w-4" />
                                  Edit Test Code
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={handleRegenerateTest}
                                  disabled={isRegenerating}
                                >
                                  {isRegenerating ? (
                                    <>
                                      <Loader className="mr-2 h-4 w-4 animate-spin" />
                                      Regenerating...
                                    </>
                                  ) : (
                                    <>
                                      <RotateCcw className="mr-2 h-4 w-4" />
                                      Regenerate
                                    </>
                                  )}
                                </Button>
                                {testHistory.length > 0 && (
                                  <Dialog
                                    open={showHistory}
                                    onOpenChange={setShowHistory}
                                  >
                                    <DialogTrigger asChild>
                                      <Button size="sm" variant="ghost">
                                        <History className="mr-2 h-4 w-4" />
                                        History ({testHistory.length})
                                      </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
                                      <DialogHeader>
                                        <DialogTitle>
                                          Test Version History
                                        </DialogTitle>
                                        <DialogDescription>
                                          View and restore previous versions of
                                          generated tests
                                        </DialogDescription>
                                      </DialogHeader>
                                      <div className="space-y-4">
                                        {testHistory.map((item, index) => (
                                          <div
                                            key={index}
                                            className="border border-border rounded-md p-4"
                                          >
                                            <div className="flex items-center justify-between mb-2">
                                              <div className="flex items-center gap-2">
                                                <span className="font-medium text-sm">
                                                  Version {item.version}
                                                </span>
                                                {item.regenerated && (
                                                  <span className="text-xs bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded">
                                                    Regenerated
                                                  </span>
                                                )}
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <span className="text-xs text-muted-foreground">
                                                  {item.timestamp.toLocaleString()}
                                                </span>
                                                <Button
                                                  size="sm"
                                                  variant="outline"
                                                  onClick={() =>
                                                    handleRestoreVersion(
                                                      item.content,
                                                      item.version
                                                    )
                                                  }
                                                >
                                                  Restore
                                                </Button>
                                              </div>
                                            </div>
                                            <pre className="font-code text-xs bg-black/30 p-3 rounded overflow-x-auto max-h-40">
                                              <code>{item.content}</code>
                                            </pre>
                                          </div>
                                        ))}
                                      </div>
                                    </DialogContent>
                                  </Dialog>
                                )}
                              </div>
                            )}

                            {/* Edit Mode */}
                            {isEditing ? (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium text-accent">
                                    ✏️ Editing Test Code
                                  </span>
                                  <div className="flex gap-2">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={handleCancelEdit}
                                    >
                                      Cancel
                                    </Button>
                                    <Button size="sm" onClick={handleSaveEdit}>
                                      Save Changes
                                    </Button>
                                  </div>
                                </div>
                                <Textarea
                                  value={editedTestCode}
                                  onChange={(e) =>
                                    setEditedTestCode(e.target.value)
                                  }
                                  className="font-mono text-sm min-h-[400px] bg-black/30"
                                  placeholder="Edit your test code here..."
                                />
                              </div>
                            ) : (
                              <pre className="font-code text-sm bg-black/30 p-4 rounded-md overflow-x-auto max-h-64">
                                <code>{testResult.testFileContent}</code>
                              </pre>
                            )}
                          </>
                        )}
                      </div>
                    </StatusStep>
                  ) : (
                    <StatusStep
                      icon={<Edit3 className="text-accent" />}
                      title="Fix Production Issue"
                      status={getStatus("fixing")}
                    >
                      <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">
                          The AI will analyze the code and apply a fix based on
                          the Jira ticket.
                        </p>
                        {fixResult && (
                          <div className="space-y-3">
                            <div className="space-y-1 text-sm">
                              <p>
                                <span className="text-muted-foreground">
                                  Fixed File:
                                </span>{" "}
                                <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                                  {fixResult.filePath}
                                </code>
                              </p>
                            </div>
                            <div className="bg-muted/10 p-3 rounded-md text-sm">
                              <span className="font-semibold block mb-1">
                                AI Explanation:
                              </span>
                              {fixResult.explanation}
                            </div>
                            <pre className="font-code text-sm bg-black/30 p-4 rounded-md overflow-x-auto max-h-64">
                              <code>{fixResult.fileContent}</code>
                            </pre>
                          </div>
                        )}
                      </div>
                    </StatusStep>
                  )}

                  {workflowMode === "scaffold" && (
                    <StatusStep
                      icon={<PlayCircle className="text-accent" />}
                      title="Run Unit Tests"
                      status={
                        step === "running_tests"
                          ? "running"
                          : getStatus("running_tests")
                      }
                    >
                      <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">
                          Executing tests to verify everything works correctly
                          before creating PR.
                        </p>
                        {testRunResult && (
                          <>
                            <div
                              className={cn(
                                "p-3 rounded-md border",
                                testRunResult.success
                                  ? "bg-green-500/10 border-green-500/30 text-green-400"
                                  : "bg-red-500/10 border-red-500/30 text-red-400"
                              )}
                            >
                              <div className="flex items-center gap-2 font-medium mb-2">
                                {testRunResult.success ? (
                                  <>
                                    <CheckCircle2 className="h-5 w-5" />
                                    <span>Tests Passed</span>
                                  </>
                                ) : (
                                  <>
                                    <AlertCircle className="h-5 w-5" />
                                    <span>Tests Failed</span>
                                  </>
                                )}
                              </div>

                              {testRunResult.testStats && (
                                <div className="flex gap-4 text-xs mb-2">
                                  <span>
                                    ✓ {testRunResult.testStats.passed} passed
                                  </span>
                                  {testRunResult.testStats.failed > 0 && (
                                    <span className="text-red-400">
                                      ✗ {testRunResult.testStats.failed} failed
                                    </span>
                                  )}
                                  {testRunResult.testStats.skipped > 0 && (
                                    <span className="text-yellow-400">
                                      ⊘ {testRunResult.testStats.skipped}{" "}
                                      skipped
                                    </span>
                                  )}
                                  <span>
                                    Total: {testRunResult.testStats.total}
                                  </span>
                                </div>
                              )}

                              <pre className="font-code text-xs overflow-x-auto mb-3">
                                {testRunResult.output}
                              </pre>
                            </div>

                            {testRunResult.coverage && (
                              <div className="bg-card/50 border border-border rounded-md p-3">
                                <div className="flex items-center gap-2 font-medium text-sm mb-3">
                                  <span className="text-accent">
                                    📊 Code Coverage
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                  {[
                                    {
                                      label: "Lines",
                                      value: testRunResult.coverage.lines,
                                    },
                                    {
                                      label: "Branches",
                                      value: testRunResult.coverage.branches,
                                    },
                                    {
                                      label: "Functions",
                                      value: testRunResult.coverage.functions,
                                    },
                                    {
                                      label: "Statements",
                                      value: testRunResult.coverage.statements,
                                    },
                                  ].map(({ label, value }) => (
                                    <div key={label} className="space-y-1">
                                      <div className="flex justify-between text-xs">
                                        <span className="text-muted-foreground">
                                          {label}
                                        </span>
                                        <span
                                          className={cn(
                                            "font-mono font-medium",
                                            value >= 80
                                              ? "text-green-400"
                                              : value >= 60
                                              ? "text-yellow-400"
                                              : "text-red-400"
                                          )}
                                        >
                                          {value.toFixed(1)}%
                                        </span>
                                      </div>
                                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                        <div
                                          className={cn(
                                            "h-full transition-all",
                                            value >= 80
                                              ? "bg-green-500"
                                              : value >= 60
                                              ? "bg-yellow-500"
                                              : "bg-red-500"
                                          )}
                                          style={{ width: `${value}%` }}
                                        />
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </>
                        )}
                        {step === "running_tests" && !testRunResult && (
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <Loader className="h-4 w-4 animate-spin" />
                            <span>Running tests with coverage analysis...</span>
                          </div>
                        )}
                      </div>
                    </StatusStep>
                  )}

                  <StatusStep
                    icon={<GitPullRequest className="text-accent" />}
                    title="Draft Pull Request"
                    status={
                      step === "creating_pr" ? "running" : getStatus("pr")
                    }
                  >
                    {(step === "pr" || step === "creating_pr") && (
                      <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">
                          Creates a pull request targeting the{" "}
                          <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">
                            master
                          </code>{" "}
                          branch.
                        </p>

                        {testRunResult && (
                          <div
                            className={cn(
                              "p-2 rounded text-xs",
                              testRunResult.success
                                ? "bg-green-500/10 text-green-400"
                                : "bg-yellow-500/10 text-yellow-400"
                            )}
                          >
                            {testRunResult.success ? (
                              testRunResult.coverage &&
                              testRunResult.coverage.lines >= 80 &&
                              testRunResult.coverage.branches >= 80 &&
                              testRunResult.coverage.functions >= 80 &&
                              testRunResult.coverage.statements >= 80 ? (
                                <span>
                                  ✓ Tests passed with 80%+ coverage - Ready to
                                  create PR
                                </span>
                              ) : (
                                <span className="text-yellow-400">
                                  ⚠ Tests passed but coverage below 80% -
                                  Consider adding more tests
                                </span>
                              )
                            ) : (
                              <span>
                                ⚠ Tests failed - You can still create PR for
                                review
                              </span>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <Button
                            onClick={handleCreatePR}
                            disabled={step === "creating_pr"}
                            variant={
                              testRunResult?.success === false
                                ? "outline"
                                : "default"
                            }
                          >
                            Create Pull Request
                          </Button>
                          {testRunResult && (
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="icon">
                                  <Download className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem
                                  onClick={() => handleExportResults("json")}
                                >
                                  Export as JSON
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onClick={() =>
                                    handleExportResults("markdown")
                                  }
                                >
                                  Export as Markdown
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          )}
                        </div>
                      </div>
                    )}
                  </StatusStep>
                </div>
              </>
            )}
          </div>
        )}
      </CardContent>
      {isFinished && (
        <CardFooter className="flex justify-center border-t border-t-border/10 pt-4">
          <Button variant="ghost" onClick={handleReset}>
            <RefreshCw className="mr-2 h-4 w-4" /> Start Another Workflow
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
