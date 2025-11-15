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
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { getJiraTickets } from "@/ai/flows/get-jira-tickets-flow";
import type { JiraTicket } from "@/ai/schemas/jira-ticket-schema";
import { scaffoldUnitTest } from "@/ai/flows/scaffold-unit-test-flow";
import type { ScaffoldUnitTestInput } from "@/ai/schemas/scaffold-unit-test-schema";
import { createPR } from "@/ai/flows/create-pr-flow";


type WorkflowStep =
  | "idle"
  | "loading_tickets"
  | "selecting_ticket"
  | "fetching"
  | "branching"
  | "scaffolding"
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
  const [filePathToTest, setFilePathToTest] = useState("");
  const [branchName, setBranchName] = useState("");
  const [testFileContent, setTestFileContent] = useState("");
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
    if (!jiraTicket || !branchName || !testFileContent) return;
    setStep("creating_pr");
    try {
        const url = await createPR({
            branchName,
            filePath: `tests/${branchName.split('/')[1]}.test.ts`,
            fileContent: testFileContent,
            commitMessage: `feat(${jiraTicket.id}): add unit test for ${jiraTicket.title}`,
            prTitle: `[${jiraTicket.id}] ${jiraTicket.title}`,
            prBody: `This PR introduces unit tests for the feature described in Jira ticket ${jiraTicket.id}.`,
        });
        setPrUrl(url);
        setStep("done");
    } catch (error) {
        toast({
            title: "Error Creating PR",
            description: "Failed to create pull request. Please check your GitHub credentials.",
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
    setFilePathToTest("");
    setTestFileContent("");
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
        } else if (step === "scaffolding" && branchName && jiraTicket && filePathToTest) {
            try {
                const content = await scaffoldUnitTest({
                    ticketId: jiraTicket.id,
                    ticketTitle: jiraTicket.title,
                    ticketDescription: jiraTicket.description,
                    branchName: branchName,
                    filePathToTest: filePathToTest,
                });
                setTestFileContent(content);
                setStep("pr");
            } catch (error) {
                toast({
                    title: "Error",
                    description: "Failed to scaffold unit test. Check the file path and your GitHub token.",
                    variant: "destructive",
                });
                setStep("scaffolding"); // Stay on this step if it fails
            }
        }
    };
    
    runWorkflow();

    return () => clearTimeout(timeoutId);
  }, [step, jiraTicket, branchName, filePathToTest, toast]);

  const getStatus = (currentStep: WorkflowStep, errorStep?: boolean): Status => {
    const stepOrder: WorkflowStep[] = ["idle", "loading_tickets", "selecting_ticket", "fetching", "branching", "scaffolding", "pr", "creating_pr", "done"];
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
                        <Input 
                            placeholder="Enter file path to test (e.g., src/components/button.tsx)"
                            value={filePathToTest}
                            onChange={(e) => setFilePathToTest(e.target.value)}
                            disabled={step !== 'scaffolding'}
                        />
                        {testFileContent && (
                          <pre className="font-code text-sm bg-black/30 p-4 rounded-md overflow-x-auto">
                            <code>{testFileContent}</code>
                          </pre>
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
                        <div className="flex flex-wrap gap-2">
                            <Button onClick={handleCreatePR} disabled={step === 'creating_pr'}>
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
