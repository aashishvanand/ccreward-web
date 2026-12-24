"use client";

import BankPage from '@/features/bank/components/BankPage';

export default function BankClient({ bank, cards, comparison }) {
  return <BankPage bank={bank} cards={cards} comparison={comparison} />;
}
