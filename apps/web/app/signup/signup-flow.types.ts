export type SignupStep = "account" | "company" | "branch" | "review";

export type SignupLocale = "en" | "fr";

/** What survives a refresh. The password is deliberately absent. */
export interface SignupDraft {
  ownerName: string;
  phone: string;
  email: string;
  businessName: string;
  branchName: string;
  town: string;
  registrationKey: string;
  awaitingCode: boolean;
}

export type FieldErrors = Partial<Record<"ownerName" | "phone" | "email" | "password" | "businessName" | "branchName" | "town" | "code", string>>;

export interface SignupCopy {
  title: string;
  stepOf: (step: number, total: number) => string;
  close: string;
  confirmLeave: string;
  back: string;
  continue: string;
  haveAccount: string;
  signIn: string;
  language: string;
  account: { heading: string; name: string; phone: string; email: string; emailHint: string; password: string; show: string; hide: string };
  company: { heading: string; placeholder: string; idLabel: string };
  branch: { heading: string; intro: string; name: string; town: string };
  review: {
    heading: string;
    owner: string;
    company: string;
    branch: string;
    edit: string;
    create: string;
    creating: string;
    retry: string;
    codeHeading: (target: string) => string;
    code: string;
    verify: string;
    resend: string;
    resendIn: (seconds: number) => string;
    signedInAs: (name: string) => string;
    passwordAgain: string;
  };
  done: { heading: string; body: string; open: string };
  errors: {
    name: string;
    phone: string;
    email: string;
    password: string;
    company: string;
    branch: string;
    code: string;
    network: string;
    accountExists: string;
  };
}
