export type PasswordRequirement = {
  id: string;
  label: string;
  met: boolean;
};

export type PasswordStrength = {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too short" | "Weak" | "Fair" | "Good" | "Strong";
  requirements: PasswordRequirement[];
  isValid: boolean;
};
