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
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { getJiraTickets } from "@/ai/flows/get-jira-tickets-flow";
import type { JiraTicket } from "@/ai/schemas/jira-ticket-schema";
import { scaffoldUnitTest } from "@/ai/flows/scaffold-unit-test-flow";
import type { ScaffoldUnitTestOutput } from "@/ai/schemas/scaffold-unit-test-schema";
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
      <div className="flex flex-col items-center">
        {statusIcon}
      </div>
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
  const [testResult, setTestResult] = useState<ScaffoldUnitTestOutput | null>(null);
  const [testRunResult, setTestRunResult] = useState<TestRunResult | null>(null);
  const [prUrl, setPrUrl] =useState("");

  const { toast } = useToast();

  const handleFetchTickets = async () => {
    setStep("loading_tickets");
    try {
      const tickets = await getJiraTickets();
      setJiraTickets(tickets);
      setStep("selecting_ticket");
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to fetch Jira tickets. Check your credentials in the .env file.",
        variant: "destructive",
      });
      setStep("idle");
    }
  };

  const handleTicketSelect = (ticketId: string) => {
    const selectedTicket = jiraTickets.find(t => t.id === ticketId);
    if (selectedTicket) {
      setSelectedJiraId(ticketId);
      setJiraTicket(selectedTicket);
      setStep("fetching");
    }
  };
  
  const handleCreatePR = async () => {
    if (!jiraTicket || !branchName || !testResult) return;
    setStep("creating_pr");
    try {
        // Build comprehensive test results section for PR body
        let testResultsSection = '';
        if (testRunResult) {
          const statusEmoji = testRunResult.success ? '✅' : '❌';
          testResultsSection = `\n\n## Test Results ${statusEmoji}\n\n`;
          testResultsSection += `**Status:** ${testRunResult.success ? '✓ All tests passed' : '✗ Some tests failed'}\n`;
          testResultsSection += `**Duration:** ${(testRunResult.duration / 1000).toFixed(2)}s\n`;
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
            const { lines, branches, functions, statements } = testRunResult.coverage;
            testResultsSection += `\n### Code Coverage\n`;
            testResultsSection += `| Metric | Coverage | Status |\n`;
            testResultsSection += `|--------|----------|--------|\n`;
            testResultsSection += `| Lines | ${lines.toFixed(1)}% | ${lines >= 80 ? '🟢 Good' : lines >= 60 ? '🟡 Fair' : '🔴 Low'} |\n`;
            testResultsSection += `| Branches | ${branches.toFixed(1)}% | ${branches >= 80 ? '🟢 Good' : branches >= 60 ? '🟡 Fair' : '🔴 Low'} |\n`;
            testResultsSection += `| Functions | ${functions.toFixed(1)}% | ${functions >= 80 ? '🟢 Good' : functions >= 60 ? '🟡 Fair' : '🔴 Low'} |\n`;
            testResultsSection += `| Statements | ${statements.toFixed(1)}% | ${statements >= 80 ? '🟢 Good' : statements >= 60 ? '🟡 Fair' : '🔴 Low'} |\n`;
            
            // Add coverage warning if below 80%
            const belowThreshold = [
              { name: 'Lines', value: lines },
              { name: 'Branches', value: branches },
              { name: 'Functions', value: functions },
              { name: 'Statements', value: statements },
            ].filter(metric => metric.value < 80);
            
            if (belowThreshold.length > 0) {
              testResultsSection += `\n> ⚠️ **Coverage Warning:** The following metrics are below 80% threshold:\n`;
              belowThreshold.forEach(metric => {
                testResultsSection += `> - ${metric.name}: ${metric.value.toFixed(1)}% (target: 80%+)\n`;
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

        const url = await createPR({
          branchName,
          filePath: testResult.testFilePath,
          fileContent: testResult.testFileContent,
          commitMessage: `feat(${jiraTicket.id}): ${testResult.action === 'update' ? 'update' : 'add'} unit test for ${jiraTicket.title}`,
          prTitle: `[${jiraTicket.id}] ${jiraTicket.title}`,
          prBody: `This PR ${testResult.action === 'update' ? 'updates' : 'introduces'} unit tests for the feature described in Jira ticket ${jiraTicket.id}.

## Jira Ticket
**ID:** ${jiraTicket.id}
**Title:** ${jiraTicket.title}
**Description:** ${jiraTicket.description}

## Test Details
- **Source File:** \`${testResult.sourceFilePath}\`
- **Test File:** \`${testResult.testFilePath}\`
- **Framework:** ${testResult.testFramework}
- **Action:** ${testResult.action === 'create' ? '✨ Created new test file' : '🔄 Updated existing test file'}${testResultsSection}

---
*Generated automatically by AutoPilot 🤖*`,
          baseBranch: "main"
        });
        setPrUrl(url);
        setStep("done");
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
      const hasLowCoverage = result.coverage && (
        result.coverage.lines < 80 ||
        result.coverage.branches < 80 ||
        result.coverage.functions < 80 ||
        result.coverage.statements < 80
      );
      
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
            description: `All tests completed successfully in ${(result.duration / 1000).toFixed(1)}s`,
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
    setTestRunResult(null);
    setPrUrl("");
  };

  useEffect(() => {
    let timeoutId: NodeJS.Timeout | undefined;

    const runWorkflow = async () => {
        if (step === "fetching") {
            timeoutId = setTimeout(() => {
                setStep("branching");
            }, 500); // Short delay to show the "Jira Ticket Details" as running
        } else if (step === "branching" && jiraTicket) {
            timeoutId = setTimeout(() => {
                const formattedTitle = jiraTicket.title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
                setBranchName(`feature/${jiraTicket.id}-${formattedTitle}`);
                setStep("scaffolding");
            }, 1500);
        } else if (step === "scaffolding" && branchName && jiraTicket) {
            try {
                const result = await scaffoldUnitTest({
                    ticketId: jiraTicket.id,
                    ticketTitle: jiraTicket.title,
                    ticketDescription: jiraTicket.description,
                    branchName: branchName,
                });
                setTestResult(result);
                setStep("running_tests");
            } catch (error) {
                toast({
                    title: "Error",
                    description: `${error}`,
                    variant: "destructive",
                });
                setStep("scaffolding"); // Stay on this step if it fails
            }
        } else if (step === "running_tests" && testResult) {
            // Auto-run tests
            handleRunTests();
        }
    };
    
    runWorkflow();

    return () => clearTimeout(timeoutId);
  }, [step, jiraTicket, branchName, toast]);

  const getStatus = (currentStep: WorkflowStep, errorStep?: boolean): Status => {
    const stepOrder: WorkflowStep[] = ["idle", "loading_tickets", "selecting_ticket", "fetching", "branching", "scaffolding", "running_tests", "pr", "creating_pr", "done"];
    const currentIndex = stepOrder.indexOf(step);
    const targetIndex = stepOrder.indexOf(currentStep);

    if (errorStep) return "error";
    if (targetIndex < currentIndex) return "done";
    if (targetIndex === currentIndex) return "running";
    return "pending";
  };
  
  const isFinished = step === 'done';
  const showWorkflow = step !== "idle" && step !== "loading_tickets" && step !== "selecting_ticket";

  return (
    <Card className="w-full max-w-2xl bg-card/50 backdrop-blur-sm shadow-2xl shadow-primary/5">
      <CardHeader>
        <CardTitle className="font-headline text-2xl text-primary/90">
          Development Workflow Automation
        </CardTitle>
        <CardDescription>
          Select a Jira ticket to start the automated workflow.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isFinished ? (
          <div className="flex flex-col items-center justify-center gap-6 p-8 text-center">
            <CheckCircle2 className="h-16 w-16 text-primary" />
            <h3 className="text-2xl font-bold font-headline">Workflow Complete!</h3>
            <p className="text-muted-foreground">The pull request has been successfully drafted.</p>
            <Button asChild>
                <a href={prUrl} target="_blank" rel="noopener noreferrer">
                    View Pull Request <ArrowRight className="ml-2 h-4 w-4" />
                </a>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {step === 'idle' && (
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

            {(step === 'loading_tickets' || step === 'selecting_ticket') && (
                 <div className="flex w-full items-center space-x-2">
                    <Select onValueChange={handleTicketSelect} disabled={step !== 'selecting_ticket'}>
                        <SelectTrigger className="w-full">
                            <SelectValue placeholder="Select a Jira ticket..." />
                        </SelectTrigger>
                        <SelectContent>
                            {jiraTickets.map(ticket => (
                                <SelectItem key={ticket.id} value={ticket.id}>
                                    <span className="font-medium">{ticket.id}</span>
                                    <span className="text-muted-foreground ml-2">{ticket.title}</span>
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
                    icon={<div className="font-bold font-mono text-accent bg-accent/10 px-2 py-1 rounded-md">{jiraTicket?.id}</div>}
                    title="Jira Ticket Details"
                    status={getStatus("fetching")}
                  >
                    {jiraTicket?.description && (
                      <p className="text-muted-foreground pl-10 border-l-2 border-border ml-2.5 "><i className="pl-4">{jiraTicket.description}</i></p>
                    )}
                  </StatusStep>

                  <StatusStep
                    icon={<GitBranch className="text-accent" />}
                    title="Create Git Branch"
                    status={getStatus("branching")}
                  >
                    {branchName && (
                      <p className="font-mono text-accent bg-accent/10 p-2 rounded-md">{branchName}</p>
                    )}
                  </StatusStep>
                  
                  <StatusStep
                    icon={<FilePlus className="text-accent" />}
                    title="Scaffold Unit Test"
                    status={getStatus("scaffolding")}
                  >
                     <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">The AI will determine the file to test based on the Jira ticket and generate the unit test code.</p>
                        {testResult && (
                          <>
                            <div className="flex flex-wrap gap-2 text-xs">
                              <span className="bg-accent/10 text-accent px-2 py-1 rounded">
                                {testResult.action === 'create' ? '✨ New Test' : '🔄 Update Test'}
                              </span>
                              <span className="bg-primary/10 text-primary px-2 py-1 rounded">
                                {testResult.testFramework}
                              </span>
                            </div>
                            <div className="space-y-1 text-sm">
                              <p><span className="text-muted-foreground">Source:</span> <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">{testResult.sourceFilePath}</code></p>
                              <p><span className="text-muted-foreground">Test:</span> <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">{testResult.testFilePath}</code></p>
                            </div>
                            <pre className="font-code text-sm bg-black/30 p-4 rounded-md overflow-x-auto max-h-64">
                              <code>{testResult.testFileContent}</code>
                            </pre>
                          </>
                        )}
                     </div>
                  </StatusStep>

                  <StatusStep
                    icon={<PlayCircle className="text-accent" />}
                    title="Run Unit Tests"
                    status={step === "running_tests" ? "running" : getStatus("running_tests")}
                  >
                    <div className="flex flex-col gap-3">
                      <p className="text-muted-foreground">
                        Executing tests to verify everything works correctly before creating PR.
                      </p>
                      {testRunResult && (
                        <>
                          <div className={cn(
                            "p-3 rounded-md border",
                            testRunResult.success 
                              ? "bg-green-500/10 border-green-500/30 text-green-400" 
                              : "bg-red-500/10 border-red-500/30 text-red-400"
                          )}>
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
                                <span>✓ {testRunResult.testStats.passed} passed</span>
                                {testRunResult.testStats.failed > 0 && (
                                  <span className="text-red-400">✗ {testRunResult.testStats.failed} failed</span>
                                )}
                                {testRunResult.testStats.skipped > 0 && (
                                  <span className="text-yellow-400">⊘ {testRunResult.testStats.skipped} skipped</span>
                                )}
                                <span>Total: {testRunResult.testStats.total}</span>
                              </div>
                            )}
                            
                            <pre className="font-code text-xs overflow-x-auto mb-3">
                              {testRunResult.output}
                            </pre>
                          </div>
                          
                          {testRunResult.coverage && (
                            <div className="bg-card/50 border border-border rounded-md p-3">
                              <div className="flex items-center gap-2 font-medium text-sm mb-3">
                                <span className="text-accent">📊 Code Coverage</span>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                {[
                                  { label: 'Lines', value: testRunResult.coverage.lines },
                                  { label: 'Branches', value: testRunResult.coverage.branches },
                                  { label: 'Functions', value: testRunResult.coverage.functions },
                                  { label: 'Statements', value: testRunResult.coverage.statements },
                                ].map(({ label, value }) => (
                                  <div key={label} className="space-y-1">
                                    <div className="flex justify-between text-xs">
                                      <span className="text-muted-foreground">{label}</span>
                                      <span className={cn(
                                        "font-mono font-medium",
                                        value >= 80 ? "text-green-400" : value >= 60 ? "text-yellow-400" : "text-red-400"
                                      )}>
                                        {value.toFixed(1)}%
                                      </span>
                                    </div>
                                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                      <div 
                                        className={cn(
                                          "h-full transition-all",
                                          value >= 80 ? "bg-green-500" : value >= 60 ? "bg-yellow-500" : "bg-red-500"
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

                  <StatusStep
                    icon={<GitPullRequest className="text-accent" />}
                    title="Draft Pull Request"
                    status={step === "creating_pr" ? "running" : getStatus("pr")}
                  >
                    {(step === 'pr' || step === 'creating_pr') && (
                       <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">Creates a pull request targeting the <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">main</code> branch.</p>
                        
                        {testRunResult && (
                          <div className={cn(
                            "p-2 rounded text-xs",
                            testRunResult.success 
                              ? "bg-green-500/10 text-green-400" 
                              : "bg-yellow-500/10 text-yellow-400"
                          )}>
                            {testRunResult.success ? (
                              testRunResult.coverage && (
                                testRunResult.coverage.lines >= 80 &&
                                testRunResult.coverage.branches >= 80 &&
                                testRunResult.coverage.functions >= 80 &&
                                testRunResult.coverage.statements >= 80
                              ) ? (
                                <span>✓ Tests passed with 80%+ coverage - Ready to create PR</span>
                              ) : (
                                <span className="text-yellow-400">⚠ Tests passed but coverage below 80% - Consider adding more tests</span>
                              )
                            ) : (
                              <span>⚠ Tests failed - You can still create PR for review</span>
                            )}
                          </div>
                        )}
                        
                        <div className="flex flex-wrap gap-2">
                            <Button 
                              onClick={handleCreatePR} 
                              disabled={step === 'creating_pr'}
                              variant={testRunResult?.success === false ? "outline" : "default"}
                            >
                                Create Pull Request
                            </Button>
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
