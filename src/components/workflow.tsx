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
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { Icons } from "./icons";

type WorkflowStep =
  | "idle"
  | "fetching"
  | "branching"
  | "scaffolding"
  | "pr"
  | "creating_pr"
  | "done";

type Status = "pending" | "running" | "done" | "error";

interface JiraTicket {
  id: string;
  title: string;
  description: string;
}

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
  const [jiraId, setJiraId] = useState("");
  const [jiraTicket, setJiraTicket] = useState<JiraTicket | null>(null);
  const [branchName, setBranchName] = useState("");
  const [testFileContent, setTestFileContent] = useState("");
  const [prUrl, setPrUrl] =useState("");

  const { toast } = useToast();

  const handleFetchTicket = async () => {
    if (!jiraId.trim()) {
      toast({
        title: "Error",
        description: "Please enter a Jira ticket ID.",
        variant: "destructive",
      });
      return;
    }
    setStep("fetching");
  };

  const handleCreatePR = async (provider: string) => {
    setStep("creating_pr");
    setTimeout(() => {
      setPrUrl(`https://github.com/example/autopilot/pull/1`);
      setStep("done");
    }, 2000);
  };

  const handleReset = () => {
    setStep("idle");
    setJiraId("");
    setJiraTicket(null);
    setBranchName("");
    setTestFileContent("");
    setPrUrl("");
  };

  useEffect(() => {
    let timeoutId: NodeJS.Timeout;

    if (step === "fetching") {
      timeoutId = setTimeout(() => {
        const fakeTicket = {
          id: jiraId.toUpperCase(),
          title: "Implement New Login Button",
          description: "As a user, I want a new login button on the homepage so I can access my account easily.",
        };
        setJiraTicket(fakeTicket);
        setStep("branching");
      }, 1500);
    } else if (step === "branching" && jiraTicket) {
      timeoutId = setTimeout(() => {
        const formattedTitle = jiraTicket.title.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
        setBranchName(`feature/${jiraTicket.id}-${formattedTitle}`);
        setStep("scaffolding");
      }, 1500);
    } else if (step === "scaffolding" && branchName) {
      timeoutId = setTimeout(() => {
        setTestFileContent(
          `// ${branchName}.test.js\n\ndescribe('${jiraTicket?.title}', () => {\n  it('should render correctly', () => {\n    // Test implementation...\n    expect(true).toBe(true);\n  });\n\n  it('should handle user interactions', () => {\n    // Test implementation...\n  });\n});`
        );
        setStep("pr");
      }, 1500);
    }

    return () => clearTimeout(timeoutId);
  }, [step, jiraTicket, jiraId, branchName]);

  const getStatus = (currentStep: WorkflowStep): Status => {
    const stepOrder: WorkflowStep[] = ["idle", "fetching", "branching", "scaffolding", "pr", "creating_pr", "done"];
    const currentIndex = stepOrder.indexOf(step);
    const targetIndex = stepOrder.indexOf(currentStep);

    if (targetIndex < currentIndex) return "done";
    if (targetIndex === currentIndex) return "running";
    return "pending";
  };
  
  const isFinished = step === 'done';

  return (
    <Card className="w-full max-w-2xl bg-card/50 backdrop-blur-sm shadow-2xl shadow-primary/5">
      <CardHeader>
        <CardTitle className="font-headline text-2xl text-primary/90">
          Development Workflow Automation
        </CardTitle>
        <CardDescription>
          Enter a Jira ticket ID to start the automated workflow.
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
            <div className="flex w-full items-center space-x-2">
              <Input
                type="text"
                placeholder="e.g., AP-123"
                value={jiraId}
                onChange={(e) => setJiraId(e.target.value)}
                disabled={step !== "idle"}
              />
              <Button
                onClick={handleFetchTicket}
                disabled={step !== "idle"}
                className="bg-primary/90 hover:bg-primary text-primary-foreground"
              >
                {step === "fetching" ? (
                  <Loader className="animate-spin" />
                ) : (
                  "Fetch Ticket"
                )}
              </Button>
            </div>

            {step !== "idle" && (
              <>
                <Separator />
                <div className="space-y-6">
                  <StatusStep
                    icon={<div className="font-bold font-mono text-accent bg-accent/10 px-2 py-1 rounded-md">{jiraTicket?.id}</div>}
                    title="Jira Ticket Details"
                    status={getStatus("fetching")}
                  >
                    {jiraTicket && (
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
                    {testFileContent && (
                      <pre className="font-code text-sm bg-black/30 p-4 rounded-md overflow-x-auto">
                        <code>{testFileContent}</code>
                      </pre>
                    )}
                  </StatusStep>

                  <StatusStep
                    icon={<GitPullRequest className="text-accent" />}
                    title="Draft Pull Request"
                    status={step === "creating_pr" ? "running" : getStatus("pr")}
                  >
                    {(step === 'pr' || step === 'creating_pr') && (
                       <div className="flex flex-col gap-3">
                        <p className="text-muted-foreground">Connect to your Git provider to create a pull request targeting the <code className="font-mono text-accent bg-accent/10 px-1.5 py-0.5 rounded">development</code> branch.</p>
                        <div className="flex flex-wrap gap-2">
                            <Button variant="outline" onClick={() => handleCreatePR("github")} disabled={step === 'creating_pr'}>
                                <Icons.github className="mr-2" /> GitHub
                            </Button>
                             <Button variant="outline" onClick={() => handleCreatePR("gitlab")} disabled={step === 'creating_pr'}>
                                <Icons.gitlab className="mr-2" /> GitLab
                            </Button>
                             <Button variant="outline" onClick={() => handleCreatePR("bitbucket")} disabled={step === 'creating_pr'}>
                                <Icons.bitbucket className="mr-2" /> Bitbucket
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
