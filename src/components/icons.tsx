import type { SVGProps } from "react";

export const Icons = {
  gitlab: (props: SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="m22 13.29-3.33-10a.42.42 0 0 0-.14-.18.38.38 0 0 0-.22-.1H5.7a.38.38 0 0 0-.22.1.42.42 0 0 0-.14.18L2 13.29a.74.74 0 0 0 .27 1l8.37 6.13a.57.57 0 0 0 .66 0l8.37-6.13a.74.74 0 0 0 .27-1Z" />
      <path d="m15.89 8.8-1.57-4.83" />
      <path d="m8.11 8.8-1.57-4.83" />
      <path d="m12 19.5-2.2-6.7h4.4Z" />
      <path d="m2.63 12.5-1.34-4.13" />
      <path d="M21.37 12.5_22.71 8.37" />
    </svg>
  ),
  bitbucket: (props: SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
        <path d="M22 10.23a2.94 2.94 0 0 0-2.09-2.6L12.72 2.2a.59.59 0 0 0-.44 0L5.09 7.63A2.94 2.94 0 0 0 3 10.23v8.54a2.23 2.23 0 0 0 1.2 2.05l6.09 3.4a.59.59 0 0 0 .44 0l6.09-3.4a2.23 2.23 0 0 0 1.2-2.05Z" />
        <path d="M8.28 16.56h4.53a2.6 2.6 0 0 0 2.58-2.6V9.4a2.6 2.6 0 0 0-2.58-2.6H8.28" />
        <path d="M12.45 12.5h-4" />
    </svg>
  ),
  github: (props: SVGProps<SVGSVGElement>) => (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width="24" 
      height="24" 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      {...props}
    >
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  ),
};
