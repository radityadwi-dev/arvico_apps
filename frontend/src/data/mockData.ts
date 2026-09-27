export type Product = {
  id: number;
  sku: string;
  name: string;
  spec: string;
  customer: string;
  category: string;
  unit: string;
  minStock: number;
  price: number;
  description: string;
  initialStock: number;
};
export type TransactionType = 'IN' | 'OUT';
export type Transaction = {
  id: number;
  productId: number;
  type: TransactionType;
  quantity: number;
  date: string;
  /** Delivery Order number; only meaningful for Stock OUT. */
  doNumber?: string | undefined;
  /** Optional PO link. Stock OUT must be linked to its relevant PO. */
  productionOrderId?: number | undefined;
  note: string;
};

const codes = [
  '0114Z-003TM',
  '0126Z-003TS',
  '1113Z-003L',
  '1113Z-003S',
  '1113Z-003T-B00',
  '1122Z-003',
  '0260A-003M-A00',
  '0560-003S-A00',
  '0916L-003S-A00',
  '0923-003-A00',
  '1181Z-003S',
  '0165Z-003S',
  '1181Z-003S-T',
  '0714-003M4-A00',
  '1126Z-003S',
  '1273CZ-003',
  '4351Z-003',
  '0126Z-003TL',
  '0560-003-A00',
  '0686B-003S-B00',
  '0334-003-A00',
  '0563-003B-A00',
  '0563C-003DS-B00',
  '0564-003S-A00',
  '0564-003SL-B00',
  '0657AG-003-A00',
  '0657M-003P-A00',
  '0666AH-003S-A00',
  '0714-003B2-A00',
  '0563C-003DL-B00',
  '0563C-003DM-B00',
  '0657-003M-A00',
  '0657AW-003M-A00',
  '0660-003M-A00',
  '0663-003DS-A00',
  '0665BK-003LP-A00',
  '0666-003LM-A00',
  '0666-003SM-A00',
  '0666AH-003L-A00',
  '0683-003M-A00',
  '0714-003B1-A00',
  '0714-003M1-A00',
  '0714-003M3-A00',
  '0738-003M-A00',
  '0965-003-A00',
  '0965-003D-A00',
];
const openingStock = [
  3000, 5000, 1866, 0, 4000, 0, 4000, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2000, 4200, 0, 35100, 14440, 12500,
  6854, 10000, 4000, 0, 0, 7460, 2000, 5000, 0, 16000, 1453, 0, 16894, 1000, 4000, 8800, 2000, 4500,
  34800, 17497, 0, 2190, 0, 1460,
];

export const products: Product[] = codes.map((code, index) => ({
  id: index + 1,
  sku: code,
  name: code,
  spec: '',
  customer: '',
  category: '',
  unit: 'PCS',
  minStock: 0,
  price: 0,
  description: '',
  initialStock: openingStock[index] ?? 0,
}));

// Opening stock is the current inventory snapshot; no historical dummy transactions are included.
export const transactions: Transaction[] = [];
