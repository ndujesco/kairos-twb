export type BudgetLine = {
  label: string;
  amount: number;
  spent: number;
  vendor: string;
};

export type CauseCardData = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  coverEmoji: string;
  coverColor: string;
  goal: number;
  raised: number;
  /** Money held in escrow right now. */
  escrow: number;
  /** The published budget: what each line costs, how much of it has been paid, and to whom. */
  budget: BudgetLine[];
  upkeepTaken: number;
  donorCount: number;
  vouchCount: number;
  vouchedByMe: boolean;
  isMine: boolean;
  status: string;
  createdAt: string;
  organizer: {
    name: string;
    handle: string;
    emoji: string;
    avatarColor: string;
    verified: boolean;
    ngo: boolean;
  };
};
