export interface BankTransferAccount {
  id: string;
  bankName: string;
  accountName: string;
  accountNumber: string;
}

export const BANK_TRANSFER_ACCOUNTS: BankTransferAccount[] = [
  {
    id: "kuda",
    bankName: "Kuda MFB",
    accountName: "NOSTRESS ENTERTAINMENT LTD",
    accountNumber: "3003855448",
  },
  {
    id: "moniepoint",
    bankName: "Moniepoint MFB",
    accountName: "Nostress Entertainment Ltd",
    accountNumber: "6742199751",
  },
];
