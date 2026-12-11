import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
});

export const customerSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  phone: z
    .string()
    .min(8, 'No. telepon terlalu pendek')
    .optional()
    .or(z.literal('')),
  address: z.string().optional(),
  mapsLink: z.string().optional().or(z.literal('')),
  email: z.string().optional().or(z.literal('')),
  notes: z.string().optional(),
});

/** Satu baris employees = profil + akun (email & password wajib saat tambah). */
export const teamMemberSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  isActive: z
    .union([z.literal('on'), z.literal('true'), z.literal('false')])
    .nullish()
    .transform((value) => value === 'on' || value === 'true'),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  role: z.union([
    z.literal('owner'),
    z.literal('admin'),
    z.literal('cashier'),
    z.literal('employee'),
  ]),
});

export const updateTeamMemberSchema = z
  .object({
    name: z.string().min(2, 'Nama minimal 2 karakter'),
    email: z.string().email('Email tidak valid'),
    role: z.union([
      z.literal('owner'),
      z.literal('admin'),
      z.literal('cashier'),
      z.literal('employee'),
    ]),
    isActive: z
      .union([z.literal('on'), z.literal('true'), z.literal('false')])
      .nullish()
      .transform((value) => value === 'on' || value === 'true'),
    password: z.string().optional().or(z.literal('')),
  })
  .superRefine((data, ctx) => {
    const pw = (data.password ?? '').trim();
    if (pw.length > 0 && pw.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Password minimal 6 karakter',
        path: ['password'],
      });
    }
  });

export const serviceTypeSchema = z.object({
  name: z.string().min(2, 'Nama minimal 2 karakter'),
  unit: z.string().min(1, 'Satuan wajib diisi'),
  defaultPrice: z.coerce.number().nonnegative('Harga tidak boleh negatif'),
  isActive: z
    .union([z.literal('on'), z.literal('true'), z.literal('false')])
    .optional()
    .transform((value) => value === 'on' || value === 'true'),
});

export const orderSchema = z.object({
  customerId: z.string().min(1, 'Pelanggan wajib dipilih'),
  receivedDate: z.string().optional(),
  completedDate: z
    .string({ error: 'Tanggal selesai wajib diisi' })
    .trim()
    .min(1, 'Tanggal selesai wajib diisi'),
  items: z
    .array(
      z.object({
        serviceTypeId: z.string().min(1, 'Layanan wajib dipilih'),
        quantity: z.coerce.number().positive('Qty harus lebih dari 0'),
        unitPrice: z.coerce.number().nonnegative('Harga tidak boleh negatif'),
        discount: z.coerce
          .number()
          .nonnegative('Diskon tidak boleh negatif')
          .default(0),
        lengthM: z.coerce.number().positive().optional(),
        widthM: z.coerce.number().positive().optional(),
      }).refine(
        (row) =>
          (row.lengthM === undefined && row.widthM === undefined) ||
          (row.lengthM !== undefined && row.widthM !== undefined),
        { message: 'Panjang dan lebar karpet harus diisi bersamaan' },
      ),
    )
    .min(1, 'Minimal 1 item pesanan'),
  note: z.string().optional(),
  /** Kosong = belum tahu; string true atau false dari select */
  pickupDelivery: z
    .union([z.literal(''), z.literal('true'), z.literal('false')])
    .transform((v): boolean | null => (v === '' ? null : v === 'true')),
  deliveryServiceCategory: z.enum(
    ['express_1', 'express_2', 'express_3', 'cepat', 'reguler'],
    { message: 'Kategori layanan percepatan wajib dipilih' },
  ),
});

export const paymentSchema = z.object({
  orderId: z.string().min(1),
  amount: z.coerce.number().positive('Nominal pembayaran wajib diisi'),
  method: z.enum(['cash', 'qris', 'lainnya'], { message: 'Pilih metode pembayaran' }),
  note: z.string().optional(),
});

export const deletePaymentSchema = z.object({
  orderId: z.string().min(1),
  paymentId: z.string().min(1),
});

export const reportFilterSchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});
